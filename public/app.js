'use strict';
/* Yumma front end: a phone app with a talking hologram, plus an "Under the hood" panel for judges.
 * Every decision still comes from the server-side agent (/api/conversation). This file only presents it. */

// ---------------------------------------------------------------- helpers
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isArabic = s => /[؀-ۿ]/.test(String(s || ''));
const quote = s => (isArabic(s) ? `«${s}»` : `“${s}”`); // Arabic text takes Arabic quotation marks
const PROFILE = 'salma-demo';
// The phone screens speak English or Arabic. The choice is kept on this device; the judges' panel stays in English.
const I18N = window.YummaI18n;
let LANG = 'en'; try { LANG = localStorage.getItem('yumma-lang') === 'ar' ? 'ar' : 'en'; } catch {}
/** The phone's owner, as they signed on (the demo person is Salma until someone signs on with another name). */
function ownerName() { try { return (JSON.parse(localStorage.getItem('yumma-setup') || 'null') || {}).name || 'Salma'; } catch { return 'Salma'; } }
const withName = tr => (k, p) => tr(k, { name: ownerName(), ...(p || {}) });
let t = withName(I18N.make(LANG));
const tFor = text => I18N.make(isArabic(text) ? 'ar' : 'en'); // Yumma's spoken lines follow the language of her reply
const levelName = lv => (I18N.LEVEL[LANG] || I18N.LEVEL.en)[lv] || lv;
const postureName = p => (I18N.POSTURE[LANG] || I18N.POSTURE.en)[p] || String(p).replaceAll('_', ' ');
const wordsIn = ws => { const own = (ws || []).filter(w => isArabic(w) === (LANG === 'ar')); return (own.length ? own : (ws || [])).join(LANG === 'ar' ? '، ' : ', '); };
const signName = r => (LANG === 'ar' ? (I18N.SIGN_AR[r] || (/^AI risk signal/.test(r) ? 'إشارة خطر من الذكاء الاصطناعي' : r)) : r);
const sessionId = (() => { try { let id = sessionStorage.getItem('yumma-session'); if (!id) { id = crypto.randomUUID(); sessionStorage.setItem('yumma-session', id); } return id; } catch { return crypto.randomUUID(); } })();
// Promises are kept per family member, on all of their devices or on this one. Both ids travel with every request.
const DEVICE = (() => { try { let d = localStorage.getItem('yumma-device'); if (!d) { d = 'dev-' + crypto.randomUUID().slice(0, 12); localStorage.setItem('yumma-device', d); } return d; } catch { return 'dev-' + crypto.randomUUID().slice(0, 12); } })();
let MEMBER = 'salma'; try { MEMBER = localStorage.getItem('yumma-member') || 'salma'; } catch {}
const whoHeaders = () => ({ 'x-yumma-member': MEMBER, 'x-yumma-device': DEVICE });
async function sendJSON(method, url, body) {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json', ...whoHeaders() }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
}
async function postJSON(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...whoHeaders() }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
  return d;
}

// ---------------------------------------------------------------- icons
const ICON_PATHS = {
  mic: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0"/><path d="M12 17v4M8.5 21h7"/>',
  message: '<path d="M20.5 11.5a8 8 0 0 1-11.7 7.1L3.5 20l1.4-4.7a8 8 0 1 1 15.6-3.8z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/>',
  shield: '<path d="M12 2.8l7.5 3v5.8c0 4.8-3.2 8.3-7.5 9.6-4.3-1.3-7.5-4.8-7.5-9.6V5.8z"/><path d="M8.8 12l2.2 2.2 4.3-4.5"/>',
  wave: '<path d="M3 12v0M6.5 9v6M10 5.5v13M13.5 8v8M17 10v4M20.5 11.5v1"/>',
  family: '<circle cx="6.5" cy="6.5" r="2.4"/><circle cx="17.5" cy="6.5" r="2.4"/><circle cx="12" cy="11.6" r="1.9"/><path d="M2.5 19.5v-2.2a4 4 0 0 1 6.4-3.2M21.5 19.5v-2.2a4 4 0 0 0-6.4-3.2M8.6 20.5v-.8a3.4 3.4 0 0 1 6.8 0v.8"/>',
  heart: '<path d="M12 20.3s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.6c0 5.8-7.5 10.4-7.5 10.4z"/>',
  alert: '<path d="M12 3.2l9.3 16.3H2.7z"/><path d="M12 9.5v4.5M12 17h.01"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.3a3.5 3.5 0 0 1 7 0v3.2M12 14.5v2"/>',
  doc: '<path d="M6.5 2.8h8l4 4v14.4h-12z"/><path d="M14 2.8v4.5h4.5M9.5 12.5h6M9.5 16h6"/>',
  steps: '<circle cx="5" cy="5.5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="18.5" r="2"/><path d="M6.6 7.1l3.8 3.4M13.6 13.6l3.8 3.4"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.2l2.8 2.8 5.2-5.6"/>',
  speaker: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  speakerOff: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>',
  finger: '<path d="M12 4.5a7 7 0 0 0-7 7v2.5"/><path d="M19 11.5a7 7 0 0 0-4.2-6.4"/><path d="M8.5 20a10 10 0 0 0 1-4.5v-4a2.5 2.5 0 0 1 5 0v1.5"/><path d="M12 11.5v4a13 13 0 0 1-1.8 6"/><path d="M16.5 14.5a16 16 0 0 1-.9 5.5"/>',
  phone: '<path d="M6.6 3.5h2.6l1.6 4.2-2 1.4a11 11 0 0 0 6.1 6.1l1.4-2 4.2 1.6v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>'
};
const ico = name => name === 'status'
  ? '<svg class="ico status" viewBox="0 0 66 14" aria-hidden="true" fill="currentColor"><rect x="0" y="9" width="3" height="4" rx="1"/><rect x="5" y="6.5" width="3" height="6.5" rx="1"/><rect x="10" y="4" width="3" height="9" rx="1"/><rect x="15" y="1.5" width="3" height="11.5" rx="1"/><path d="M31 12.6l-2.3-2.4a3.3 3.3 0 0 1 4.6 0zM26.4 7.9a6.6 6.6 0 0 1 9.2 0l-1.3 1.3a4.8 4.8 0 0 0-6.6 0zM24.2 5.6a9.8 9.8 0 0 1 13.6 0l-1.3 1.3a8 8 0 0 0-11 0z"/><rect x="43" y="2" width="20" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="45" y="4" width="14" height="6" rx="1.5"/><rect x="64" y="5.3" width="1.6" height="3.4" rx=".8"/></svg>'
  : `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
const medal = (name, cls = '') => `<span class="medal ${cls}">${ico(name)}</span>`;
function hydrateIcons(root = document) { root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = ico(el.dataset.icon); }); }
const WAVEFORM = (() => {
  let bars = '';
  for (let i = 0; i < 44; i++) {
    const h = Math.max(4, Math.min(36, Math.round(5 + 30 * Math.abs(Math.sin(i * 0.52) * Math.cos(i * 0.19) + 0.18 * Math.sin(i * 1.7)))));
    bars += `<rect x="${i * 6}" y="${20 - h / 2}" width="3.2" height="${h}" rx="1.6"/>`;
  }
  return `<svg class="waveform" viewBox="0 0 264 40" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${bars}</svg>`;
})();
let gaugeId = 0;
function riskGauge(level, score) {
  const s = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const lv = ['HIGH', 'MEDIUM', 'LOW'].includes(level) ? level : 'LOW';
  const col = { HIGH: ['#e6c26f', '#ff6f5e'], MEDIUM: ['#9fe0c4', '#f2b04a'], LOW: ['#7fd8b4', '#d6b263'] }[lv];
  const id = `gg${++gaugeId}`;
  return `<svg class="gauge ${lv}" viewBox="0 0 220 136" role="img" aria-label="${escapeHtml(t('card.gaugeAria', { level: levelName(lv), score: s }))}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${col[0]}"/><stop offset="1" stop-color="${col[1]}"/></linearGradient></defs>
    <path d="M22 114 A88 88 0 0 1 198 114" fill="none" stroke="#173f35" stroke-width="16" stroke-linecap="round"/>
    <path d="M22 114 A88 88 0 0 1 198 114" fill="none" stroke="url(#${id})" stroke-width="16" stroke-linecap="round" pathLength="100" stroke-dasharray="${s} 100"/>
    <text x="110" y="98" text-anchor="middle" class="g-num">${s}</text>
    <text x="110" y="126" text-anchor="middle" class="g-lab">${escapeHtml(t('card.outOf'))}</text></svg>`;
}

// ---------------------------------------------------------------- Yumma's voice (a female voice from the browser) and captions
const Speech = (() => {
  const supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let enabled = true; try { enabled = localStorage.getItem('yumma-voice') !== 'off'; } catch {}
  let voices = [];
  const load = () => { try { voices = speechSynthesis.getVoices() || []; } catch { voices = []; } };
  if (supported) { load(); try { speechSynthesis.addEventListener('voiceschanged', load); } catch { speechSynthesis.onvoiceschanged = load; } }
  const FEMALE = /female|samantha|victoria|karen|moira|tessa|serena|fiona|\bkate\b|stephanie|susan|zira|hazel|libby|sonia|jenny|aria|natasha|allison|\bava\b|nicky|veena|martha|catherine|shelley|sandy|\bflo\b|google us english|laila|lana|mariam|hoda|salma|zariyah|amira|fatima|layla|noura|amina|sara\b/i;
  const MALE = /\bmale\b|daniel|\balex\b|\bfred\b|majed|maged|tarik|aaron|arthur|rishi|gordon|\breed\b|eddy|rocko|grandpa|ralph|bruce|junior|albert|thomas|oliver|george|\bryan\b|\bguy\b|hamed|naayf|david|\bmark\b|james|shakir|hamdan/i;
  function pick(lang) {
    if (!voices.length) load();
    const L = voices.filter(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(lang));
    const fem = L.filter(v => FEMALE.test(v.name) && !MALE.test(v.name.replace(/female/ig, '')));
    const best = a => a.find(v => /en-gb/i.test(v.lang) && /premium|enhanced|natural|neural/i.test(v.name)) || a.find(v => /premium|enhanced|natural|neural/i.test(v.name)) || a.find(v => /en-gb/i.test(v.lang)) || a[0];
    return best(fem) || L.find(v => !MALE.test(v.name)) || null;
  }
  const sentences = text => (String(text).match(/[^.!?؟]+[.!?؟]+["”’)]*\s*|[^.!?؟]+$/g) || [String(text)]).map(s => s.trim()).filter(Boolean);
  let current = null, gen = 0;
  // Inside the Yumma Android app, the phone's own text-to-speech speaks (a female voice where available).
  const native = () => Boolean(window.YummaNative && typeof window.YummaNative.speak === 'function');
  const nativeWaiters = new Map(); let nativeSeq = 0;
  window.__yummaSpeechDone = id => { const w = nativeWaiters.get(id); if (w) { nativeWaiters.delete(id); w.done(); } };
  window.__yummaSpeechWord = (id, ch) => { const w = nativeWaiters.get(id); if (w) w.word(ch); };
  function speakLine(text, onWord) {
    return new Promise(resolve => {
      const words = String(text).split(/\s+/).filter(Boolean);
      const estMs = Math.max(1200, words.length * 360);
      let done = false, sim = null, guard = null, idx = 0, boundary = false, started = false;
      const finish = () => { if (done) return; done = true; clearInterval(sim); clearTimeout(guard); if (onWord) onWord(words.length - 1); current = null; resolve(); };
      const startSim = () => { if (sim) return; sim = setInterval(() => { if (!boundary && idx < words.length && onWord) onWord(idx++); }, estMs / Math.max(1, words.length)); };
      current = { cancel: finish };
      if (enabled && native()) {
        const id = 'y' + (++nativeSeq);
        const starts = []; String(text).replace(/\S+/g, (m, off) => { starts.push(off); return m; });
        nativeWaiters.set(id, { done: finish, word: ch => { boundary = true; let w = 0; while (w + 1 < starts.length && starts[w + 1] <= ch) w++; if (onWord) onWord(w); } });
        try { window.YummaNative.speak(String(text), id); } catch { startSim(); }
        setTimeout(() => { if (!boundary) startSim(); }, 700);
        guard = setTimeout(finish, estMs * 2 + 4000);
        return;
      }
      if (!enabled || !supported) { startSim(); guard = setTimeout(finish, estMs + 250); return; }
      try {
        const u = new SpeechSynthesisUtterance(text);
        const ar = isArabic(text);
        const v = pick(ar ? 'ar' : 'en');
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = ar ? 'ar-AE' : 'en-GB';
        u.rate = ar ? 0.92 : 0.96; u.pitch = 1.08;
        const starts = []; String(text).replace(/\S+/g, (m, off) => { starts.push(off); return m; });
        u.onboundary = e => { if (typeof e.charIndex !== 'number' || !onWord) return; boundary = true; let w = 0; while (w + 1 < starts.length && starts[w + 1] <= e.charIndex) w++; onWord(w); };
        u.onstart = () => { started = true; setTimeout(() => { if (!boundary) startSim(); }, 500); };
        const t0 = Date.now();
        u.onend = finish;
        u.onerror = () => { const left = estMs - (Date.now() - t0); if (left > 400 && !started) { startSim(); clearTimeout(guard); guard = setTimeout(finish, left); } else finish(); };
        guard = setTimeout(() => { if (!started) { startSim(); clearTimeout(guard); guard = setTimeout(finish, estMs); } else guard = setTimeout(finish, estMs * 2 + 4000); }, 1500);
        speechSynthesis.speak(u);
      } catch { startSim(); guard = setTimeout(finish, estMs + 250); }
    });
  }
  return {
    supported, sentences, speakLine, pick,
    get enabled() { return enabled; },
    get gen() { return gen; },
    setEnabled(on) { enabled = on; try { localStorage.setItem('yumma-voice', on ? 'on' : 'off'); } catch {} if (!on) this.cancel(); },
    cancel() { gen++; try { if (supported) speechSynthesis.cancel(); } catch {} try { if (native()) window.YummaNative.stop(); } catch {} if (current) current.cancel(); }
  };
})();
function renderCaption(el, text) {
  el.dir = isArabic(text) ? 'rtl' : 'ltr';
  el.innerHTML = String(text).split(/\s+/).filter(Boolean).map(w => `<span>${escapeHtml(w)}</span>`).join(' ');
}
function markCaption(el, i) { el.querySelectorAll('span').forEach((s, k) => s.classList.toggle('on', k <= i)); }
function pulse(holo) { if (!holo) return; holo.classList.add('pulse'); clearTimeout(holo._p); holo._p = setTimeout(() => holo.classList.remove('pulse'), 140); }

// ---------------------------------------------------------------- the hologram
const Sparks = (() => {
  const list = []; let raf = 0;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick() {
    for (const s of list) {
      const c = s.c; if (!c.isConnected || !c.offsetParent) continue;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const ctx = s.ctx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      if (s.p.length < 42 && Math.random() < 0.4) s.p.push({ x: w * (0.25 + Math.random() * 0.5), y: h * (0.7 + Math.random() * 0.25), vy: -(0.25 + Math.random() * 0.6), vx: (Math.random() - 0.5) * 0.3, r: 0.6 + Math.random() * 1.7, life: 0, max: 120 + Math.random() * 160, gold: Math.random() < 0.35 });
      s.p = s.p.filter(q => q.life++ < q.max);
      for (const q of s.p) { q.x += q.vx; q.y += q.vy; const a = Math.sin(Math.PI * q.life / q.max); ctx.beginPath(); ctx.fillStyle = q.gold ? `rgba(236,211,148,${(a * 0.9).toFixed(3)})` : `rgba(127,240,200,${(a * 0.85).toFixed(3)})`; ctx.arc(q.x, q.y, q.r, 0, 6.2832); ctx.fill(); }
    }
    raf = requestAnimationFrame(tick);
  }
  return { add(c) { list.push({ c, ctx: c.getContext('2d'), p: [] }); if (!raf && !reduce) raf = requestAnimationFrame(tick); } };
})();
function mountHolo(el) {
  el.innerHTML = '<div class="holo"><canvas class="holo-sparks" aria-hidden="true"></canvas><div class="holo-beam"></div><div class="holo-fig"><img src="/yumma-holo.webp" alt="Yumma, your AI agent"><div class="holo-scan"></div></div><div class="holo-ring"></div><div class="holo-ring r2"></div></div>';
  const h = el.firstElementChild; Sparks.add(h.querySelector('canvas')); return h;
}
const homeHolo = mountHolo($('#homeHolo'));
const ovHolo = mountHolo($('#ovHolo'));
requestAnimationFrame(() => { homeHolo.classList.add('appear'); });

// ---------------------------------------------------------------- navigation, clock, settings
hydrateIcons();
const screens = { home: $('#screen-home'), chat: $('#screen-chat'), promises: $('#screen-promises'), family: $('#screen-family') };
let currentTab = 'home'; const tabHistory = [];
function goTab(name, fromBack) {
  if (name === 'promises' && currentTab !== 'promises') snapStart();
  if (!fromBack && name !== currentTab) { tabHistory.push(currentTab); if (tabHistory.length > 20) tabHistory.shift(); }
  if (name === 'home') tabHistory.length = 0;
  currentTab = name;
  const back = document.getElementById('appBack'); if (back) back.hidden = name === 'home';
  if (name === 'family') { try { Contact.paint(); } catch {} }
  Object.entries(screens).forEach(([k, el]) => el.classList.toggle('active', k === name));
  $$('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  if (name === 'chat') { $('#chatBadge').hidden = true; scrollChat(); }
}
$$('.tabbar button').forEach(b => b.addEventListener('click', () => goTab(b.dataset.tab)));
$$('[data-go]').forEach(b => b.addEventListener('click', () => goTab(b.dataset.go)));
function tickClock() { const d = new Date(); $('#clock').textContent = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, ''); }
tickClock(); setInterval(tickClock, 30000);
const greetKey = (() => { const h = new Date().getHours(); return h < 12 ? 'greet.morning' : h < 17 ? 'greet.afternoon' : 'greet.evening'; })();
function paintGreeting() { $('#greetText').textContent = t('home.greet', { greet: t(greetKey) }); }
paintGreeting();
$('#textSize').addEventListener('click', e => { const on = document.body.classList.toggle('large-type'); e.currentTarget.setAttribute('aria-pressed', String(on)); });
function paintVoiceToggle() { const b = $('#voiceToggle'); b.innerHTML = ico(Speech.enabled ? 'speaker' : 'speakerOff'); b.setAttribute('aria-pressed', String(Speech.enabled)); b.setAttribute('aria-label', t(Speech.enabled ? 'aria.voiceOn' : 'aria.voiceOff')); }
$('#voiceToggle').addEventListener('click', () => { Speech.setEnabled(!Speech.enabled); paintVoiceToggle(); });
paintVoiceToggle();
async function speakOnHome() {
  const el = $('#greetText'); const text = el.textContent;
  renderCaption(el, text); homeHolo.classList.add('speaking');
  await Speech.speakLine(text, i => { markCaption(el, i); pulse(homeHolo); });
  homeHolo.classList.remove('speaking'); el.textContent = text;
}
$('#meetYumma').addEventListener('click', speakOnHome);
$('#homeHolo').addEventListener('click', speakOnHome);
$('#hdrAvatar').addEventListener('click', () => { goTab('home'); speakOnHome(); });

// ---------------------------------------------------------------- the promises, each in her own voice (recordings stay on this device)
const yummaVoice = (() => {
  const DB = 'yumma-device', STORE = 'voice'; let audio = null;
  const open = () => new Promise((resolve, reject) => { try { const req = indexedDB.open(DB, 1); req.onupgradeneeded = () => req.result.createObjectStore(STORE); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); } catch (e) { reject(e); } });
  async function tx(mode, fn) { const db = await open(); return new Promise((resolve, reject) => { const t = db.transaction(STORE, mode); const r = fn(t.objectStore(STORE)); t.oncomplete = () => resolve(r && r.result); t.onerror = () => reject(t.error); }); }
  const keyOf = id => (id ? `${PROFILE}:${id}` : PROFILE); // one recording per promise; the bare profile key is the older single recording
  return {
    async save(id, blob) { try { await tx('readwrite', st => st.put(blob, keyOf(id))); return true; } catch { return false; } },
    async get(id) { try { return await tx('readonly', st => st.get(keyOf(id))); } catch { return null; } },
    async has(id) { return Boolean(id) && Boolean(await this.get(id)); },
    async remove(id) { try { await tx('readwrite', st => st.delete(keyOf(id))); } catch {} },
    async moveLegacyTo(id) { const old = await this.get(null); if (old && id && !(await this.get(id))) { await this.save(id, old); } if (old) await this.remove(null); },
    stop() { if (audio) { audio.pause(); } },
    async play(id) {
      const blob = await this.get(id); if (!blob) return false;
      if (audio) { audio.pause(); URL.revokeObjectURL(audio.src); }
      audio = new Audio(URL.createObjectURL(blob));
      await audio.play();
      await new Promise(res => { const t = setTimeout(res, 16000); audio.onended = () => { clearTimeout(t); res(); }; audio.onpause = () => { clearTimeout(t); res(); }; });
      return true;
    }
  };
})();
const PROMISE_LIB = window.YummaPromises;
let promises = [];          // this member's promises on this device, on and off (newest last)
let members = [];
let promiseLine = '';       // the first promise that is on, for the home screen
let triggersEdited = false; // stop suggesting reminder words once the person edits them
const CONSENT = { granted: true, purpose: 'Remind me of my own promise when a message pressures me' };
const isOn = p => p.status !== 'paused';
const memberName = () => (members.find(m => m.id === MEMBER) || { name: ownerName() }).name;
async function loadPromises() {
  try {
    const d = await (await fetch(`/api/calm-contract/${PROFILE}`, { headers: whoHeaders() })).json();
    promises = d.contracts || []; members = d.members || [];
  } catch { promises = []; }
  if (!members.some(m => m.id === MEMBER) && members.length) { MEMBER = members[0].id; try { localStorage.setItem('yumma-member', MEMBER); } catch {} return loadPromises(); }
  const on = promises.filter(isOn);
  promiseLine = on[0]?.commitment || '';
  if (on[0]) await yummaVoice.moveLegacyTo(on[0].id);
  renderMembers(); renderStandard(); await renderPromises();
  snapMember();
}
const Contact = (() => {
  const key = () => `yumma-contact:${MEMBER}`;
  const get = () => { try { const v = JSON.parse(localStorage.getItem(key()) || 'null'); return v && v.name && v.phone ? v : null; } catch { return null; } };
  const sheet = $('#ecSheet'); let after = null;
  function paint() {
    const c = get(); $('#ecSaved').hidden = !c; if (c) $('#ecSaved').textContent = t('ec.savedLine', { name: c.name, phone: c.phone });
    $('#ecEdit').textContent = t(c ? 'ec.change' : 'ec.set');
  }
  function open(then) {
    after = then || null; const c = get();
    $('#ecName').value = c?.name || ''; $('#ecPhone').value = c?.phone || ''; $('#ecMsg').textContent = t('ec.private');
    sheet.hidden = false; hydrateIcons(sheet); setTimeout(() => $('#ecName').focus(), 60);
  }
  function close() { sheet.hidden = true; const f = after; after = null; if (f) f(); }
  $('#ecSave').addEventListener('click', () => {
    const name = $('#ecName').value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
    const phone = $('#ecPhone').value.replace(/[^+\d ()-]/g, '').trim().slice(0, 20);
    if (!name) { $('#ecMsg').textContent = t('ec.needName'); $('#ecName').focus(); return; }
    if (phone.replace(/\D/g, '').length < 7) { $('#ecMsg').textContent = t('ec.needPhone'); $('#ecPhone').focus(); return; }
    try { localStorage.setItem(key(), JSON.stringify({ name, phone })); } catch {}
    paint(); close(); toast(t('ec.saved', { name }));
  });
  $('#ecSkip').addEventListener('click', close);
  sheet.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  $('#ecEdit').addEventListener('click', () => open());
  paint();
  return { get, open, paint };
})();
$('#appBack').addEventListener('click', () => { Speech.cancel(); goTab(tabHistory.pop() || 'home', true); });
// Save & exit keeps what was chosen; Exit puts every promise back the way it was when the screen opened.
let prSnap = null;
function snapStart() { prSnap = {}; snapMember(); }
function snapMember() { if (prSnap && !prSnap[MEMBER]) prSnap[MEMBER] = new Map(promises.map(p => [p.id, isOn(p)])); }
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => { el.hidden = true; }, 4200); }
function memberLabel() { return members.find(m => m.id === MEMBER)?.name || ownerName(); }
$('#prSave').addEventListener('click', async () => {
  prSnap = null; const who = memberLabel();
  goTab('home'); toast(t('pr.savedExit', { n: promises.filter(isOn).length, who }));
  try { await loadPromises(); const n = promises.filter(isOn).length; toast(n ? t('pr.savedExit', { n, who }) : t('pr.savedNone', { who })); } catch {}
  // Once the promises are set, Yumma asks who she should offer to call in an emergency.
  if (!Contact.get()) setTimeout(() => Contact.open(), 900);
});
$('#prExit').addEventListener('click', async () => {
  const snap = prSnap || {}; prSnap = null; const keep = MEMBER; let changed = false;
  promiseStatus(t('pr.undoing'));
  try {
    for (const [mid, before] of Object.entries(snap)) {
      MEMBER = mid;
      const d = await (await fetch(`/api/calm-contract/${PROFILE}`, { headers: whoHeaders() })).json();
      for (const p of d.contracts || []) {
        const url = `/api/calm-contract/${PROFILE}/${encodeURIComponent(p.id)}`;
        if (!before.has(p.id)) { changed = true; await sendJSON('DELETE', url, { consent: { granted: true, purpose: 'Exit without saving' } }); }
        else if (before.get(p.id) !== isOn(p)) { changed = true; await sendJSON('PATCH', url, before.get(p.id) ? { active: true, consent: CONSENT } : { active: false, consent: { granted: true, purpose: 'Exit without saving' } }); }
      }
    }
  } catch (e) { promiseStatus(e.message); }
  MEMBER = keep; await loadPromises(); promiseStatus('');
  goTab('home'); toast(t('pr.exited'));
});
function renderMembers() {
  $('#memberChips').innerHTML = members.map(m => `<button type="button" role="radio" class="pr-member${m.id === MEMBER ? ' on' : ''}" aria-checked="${m.id === MEMBER}" data-member="${escapeHtml(m.id)}">${escapeHtml(m.name)}</button>`).join('');
}
/** The standard list: a tick means the promise is saved and switched on for this member on this phone. */
function stdRow(std) { return promises.find(p => p.standardId === std.id || p.commitment === std.text || p.commitment === std.textAr); }
function renderStandard() {
  $('#stdList').innerHTML = PROMISE_LIB.STANDARD_PROMISES.map(std => {
    const row = stdRow(std), on = Boolean(row && isOn(row));
    const title = LANG === 'ar' ? (std.titleAr || std.title) : std.title;
    return `<label class="pr-opt${on ? ' on' : ''}"><input type="checkbox" data-std="${escapeHtml(std.id)}" ${on ? 'checked' : ''}><span class="pr-opt-t"><b dir="auto">${escapeHtml(title)}</b><span class="sr-only" dir="auto">${escapeHtml(PROMISE_LIB.textIn(std, LANG))}</span></span>${row && !on ? `<em>${escapeHtml(t('pr.isOff'))}</em>` : ''}</label>`;
  }).join('');
  const n = PROMISE_LIB.STANDARD_PROMISES.filter(std => { const r = stdRow(std); return r && isOn(r); }).length;
  $('#stdCount').textContent = t('pr.stdCount', { n, total: PROMISE_LIB.STANDARD_PROMISES.length });
  $('#selectAll').disabled = n === PROMISE_LIB.STANDARD_PROMISES.length;
}
async function renderPromises() {
  const list = $('#promiseList');
  const ordered = promises; // switching a promise off keeps it in place, so nothing jumps under the person's finger
  const voices = await Promise.all(ordered.map(p => yummaVoice.has(p.id)));
  list.innerHTML = ordered.length
    ? ordered.map((p, i) => { const on = isOn(p); return `<div class="pr-item${on ? '' : ' off'}" data-pid="${escapeHtml(p.id)}">
        <div class="pr-row">
          <div class="pr-txt"><p class="pr-q" dir="auto">${escapeHtml(quote(p.commitment))}</p></div>
          <button type="button" class="pr-switch${on ? ' on' : ''}" role="switch" aria-checked="${on}" aria-label="${escapeHtml(t(on ? 'pr.isOn' : 'pr.isOff'))}" data-toggle><i></i>${escapeHtml(t(on ? 'pr.isOn' : 'pr.isOff'))}</button>
        </div>
        <details class="pr-more"><summary>${escapeHtml(t(p.device === 'all' ? 'pr.onAll' : 'pr.onThis'))} · ${escapeHtml(t(voices[i] ? 'state.inVoice' : 'pr.notRecorded'))} · <u>${escapeHtml(t('pr.voiceMore'))}</u></summary>
          <small dir="auto">${escapeHtml(t('pr.reminds', { words: wordsIn(p.triggers) }))}</small>
          <div class="rec-row">
            <button class="rec" type="button" data-rec ${on ? '' : 'disabled'}><i></i>${escapeHtml(t('pr.record'))}</button>
            <button class="ghost" type="button" data-stop disabled>${escapeHtml(t('pr.stop'))}</button>
            <button class="ghost" type="button" data-play ${voices[i] ? '' : 'disabled'}>${escapeHtml(t('pr.play'))}</button>
            <button class="ghost danger" type="button" data-delvoice ${voices[i] ? '' : 'disabled'}>${escapeHtml(t('pr.deleteRec'))}</button>
            <button class="ghost danger" type="button" data-remove>${escapeHtml(t('pr.remove'))}</button>
          </div>
        </details></div>`; }).join('')
    : `<p class="note">${escapeHtml(t('pr.empty', { name: memberName() }))}</p>`;
  const on = promises.filter(isOn), any = voices.some(Boolean);
  $('#savedCount').textContent = `${on.length}/${promises.length}`;
  $('#homePromise').textContent = promiseLine ? `${quote(promiseLine)}${on.length > 1 ? `  ${t('home.more', { n: on.length - 1 })}` : ''}` : t('state.notSet');
  $('#homePromiseState').textContent = t(any ? 'state.inVoice' : (on.length ? 'state.saved' : (promises.length ? 'state.paused' : 'state.setUp')));
  $('#homePromiseState').className = 'sc-state ' + (on.length ? 'ok' : 'todo');
}
const promiseStatus = msg => { $('#promiseStatus').textContent = msg; };
const needCalm = () => false; // the screen states that choosing a promise is the person's calm, own choice
const scope = () => ($('#promiseScope').value === 'this' ? 'this' : 'all');
/** Switch a standard promise on (saving it the first time) or off. Switching off keeps it, ready to switch back on. */
async function setStandard(std, on) {
  const row = stdRow(std);
  if (on) {
    if (row && !isOn(row)) return sendJSON('PATCH', `/api/calm-contract/${PROFILE}/${encodeURIComponent(row.id)}`, { active: true, consent: CONSENT });
    if (!row) return postJSON(`/api/calm-contract/${PROFILE}`, { contract: { commitment: PROMISE_LIB.textIn(std, LANG), triggers: std.triggers, standardId: std.id, device: scope(), selfAttestedCalm: true }, consent: CONSENT });
  } else if (row && isOn(row)) {
    return sendJSON('PATCH', `/api/calm-contract/${PROFILE}/${encodeURIComponent(row.id)}`, { active: false, consent: { granted: true, purpose: 'Switch my promise off for now' } });
  }
}
$('#stdList').addEventListener('change', async ev => {
  const box = ev.target.closest('input[data-std]'); if (!box) return;
  const std = PROMISE_LIB.STANDARD_PROMISES.find(s => s.id === box.dataset.std);
  if (box.checked && needCalm()) { box.checked = false; return; }
  try { await setStandard(std, box.checked); promiseStatus(t(box.checked ? 'pr.switchedOn' : 'pr.switchedOff')); }
  catch (e) { promiseStatus(e.message); }
  await loadPromises();
});
$('#selectAll').addEventListener('click', async () => {
  if (needCalm()) return;
  const all = PROMISE_LIB.STANDARD_PROMISES;
  $$('#stdList input[data-std]').forEach(b => { b.checked = true; b.closest('.pr-opt').classList.add('on'); });
  $('#selectAll').disabled = true; promiseStatus(t('pr.saving'));
  try { for (const std of all) await setStandard(std, true); promiseStatus(t('pr.allOn', { n: all.length })); }
  catch (e) { promiseStatus(e.message); }
  await loadPromises();
});
function showPane(name) {
  $$('.pr-tabs [role=tab]').forEach(b => { const on = b.dataset.pane === name; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  $('#prPaneStd').hidden = name !== 'std'; $('#prPaneOwn').hidden = name !== 'own'; $('#prPaneSaved').hidden = name !== 'saved';
}
$('.pr-tabs').addEventListener('click', ev => { const b = ev.target.closest('[role=tab]'); if (b) showPane(b.dataset.pane); });
$('.pr-tabs').addEventListener('keydown', ev => {
  if (!['ArrowLeft', 'ArrowRight'].includes(ev.key)) return;
  const tabs = $$('.pr-tabs [role=tab]'), i = tabs.findIndex(b => b.getAttribute('aria-selected') === 'true');
  const next = tabs[(i + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; showPane(next.dataset.pane); next.focus();
});
$('#addMemberBtn').addEventListener('click', () => {
  const open = $('#memberAdd').hidden; $('#memberAdd').hidden = !open; $('#addMemberBtn').setAttribute('aria-expanded', String(open));
  if (open) $('#memberName').focus();
});
$('#memberChips').addEventListener('click', async ev => {
  const b = ev.target.closest('[data-member]'); if (!b || b.dataset.member === MEMBER) return;
  MEMBER = b.dataset.member; try { localStorage.setItem('yumma-member', MEMBER); } catch {}
  promiseStatus(t('pr.nowFor', { name: b.textContent }));
  await loadPromises();
});
$('#saveMember').addEventListener('click', async () => {
  const name = $('#memberName').value.trim(); if (!name) { $('#memberName').focus(); return; }
  try {
    const d = await postJSON(`/api/calm-contract/${PROFILE}/members`, { name });
    MEMBER = d.member.id; try { localStorage.setItem('yumma-member', MEMBER); } catch {}
    $('#memberName').value = ''; $('#memberAdd').hidden = true; $('#addMemberBtn').setAttribute('aria-expanded', 'false');
    promiseStatus(t('pr.nowFor', { name: d.member.name }));
  } catch (e) { promiseStatus(e.message); }
  await loadPromises();
});
$('#promiseOwnText').addEventListener('input', () => { if (!triggersEdited) $('#promiseTriggers').value = PROMISE_LIB.suggestTriggers($('#promiseOwnText').value).join(', '); });
$('#promiseTriggers').addEventListener('input', () => { triggersEdited = $('#promiseTriggers').value.trim() !== ''; });
$('#savePromise').addEventListener('click', async () => {
  const commitment = $('#promiseOwnText').value.trim();
  let triggers = PROMISE_LIB.parseTriggers($('#promiseTriggers').value);
  if (!triggers.length) triggers = PROMISE_LIB.suggestTriggers(commitment);
  if (commitment.length < 8) { promiseStatus(t('pr.needWords')); return; }
  if (!triggers.length) { promiseStatus(t('pr.needTrigger')); return; }
  if (needCalm()) return;
  try {
    await postJSON(`/api/calm-contract/${PROFILE}`, { contract: { commitment, triggers, device: scope(), selfAttestedCalm: true }, consent: CONSENT });
    promiseStatus(t('pr.saved'));
    $('#promiseOwnText').value = ''; $('#promiseTriggers').value = ''; triggersEdited = false;
    await loadPromises(); showPane('saved');
  } catch (e) { promiseStatus(e.message); }
});
(function initPromiseRecorder() {
  const status = $('#voiceRecordStatus');
  let recorder = null, chunks = [], timer = null, activeId = null;
  $('#promiseList').addEventListener('click', async ev => {
    const item = ev.target?.closest('[data-pid]'); if (!item) return;
    const id = item.dataset.pid, btn = ev.target.closest('button'); if (!btn) return;
    if (btn.hasAttribute('data-toggle')) {
      const turnOn = btn.getAttribute('aria-checked') !== 'true';
      if (turnOn && needCalm()) return;
      try {
        await sendJSON('PATCH', `/api/calm-contract/${PROFILE}/${encodeURIComponent(id)}`, { active: turnOn, consent: turnOn ? CONSENT : { granted: true, purpose: 'Switch my promise off for now' } });
        promiseStatus(t(turnOn ? 'pr.switchedOn' : 'pr.switchedOff'));
      } catch (e) { promiseStatus(e.message); }
      await loadPromises(); return;
    }
    if (btn.hasAttribute('data-rec')) {
      if (!$('#voiceConsent').checked) { status.textContent = t('rec.needConsent'); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { status.textContent = t('rec.unsupported'); return; }
      if (recorder && recorder.state === 'recording') return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = []; activeId = id; recorder = new MediaRecorder(stream);
        const recBtn = btn, stopBtn = item.querySelector('[data-stop]');
        recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = async () => {
          stream.getTracks().forEach(t => t.stop()); clearTimeout(timer); recBtn.classList.remove('recording');
          const ok = await yummaVoice.save(activeId, new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
          status.textContent = t(ok ? 'rec.saved' : 'rec.noStorage');
          activeId = null; await renderPromises();
        };
        recorder.start(); recBtn.disabled = true; stopBtn.disabled = false; recBtn.classList.add('recording');
        status.textContent = t('rec.recording');
        timer = setTimeout(() => { if (recorder && recorder.state === 'recording') recorder.stop(); }, 15000);
      } catch { status.textContent = t('rec.noMic'); }
    } else if (btn.hasAttribute('data-stop')) {
      if (recorder && recorder.state === 'recording') recorder.stop();
    } else if (btn.hasAttribute('data-play')) {
      yummaVoice.play(id).catch(() => { status.textContent = t('rec.blocked'); });
    } else if (btn.hasAttribute('data-delvoice')) {
      await yummaVoice.remove(id); status.textContent = t('rec.deleted'); await renderPromises();
    } else if (btn.hasAttribute('data-remove')) {
      try {
        await sendJSON('DELETE', `/api/calm-contract/${PROFILE}/${encodeURIComponent(id)}`, { consent: { granted: true, purpose: 'Remove my promise' } });
        await yummaVoice.remove(id); $('#promiseStatus').textContent = t('pr.removed'); await loadPromises();
      } catch (e) { $('#promiseStatus').textContent = e.message; }
    }
  });
})();
/** The promise to bring back: the person's own saved promise that the message matched, if any. */
let lastMessage = '';
function pickPromise(a) {
  const rc = a.context?.recalledContracts || [];
  const lower = String(lastMessage || '').toLowerCase();
  const fit = p => (p.triggers || []).filter(t => lower.includes(t)).reduce((n, t) => n + 10 + t.length, 0);
  const mine = [...new Set(rc.map(c => promises.find(p => p.id === c.id) || promises.find(p => p.commitment === c.commitment)).filter(Boolean))]
    .map((p, i) => ({ p, i, score: fit(p) })).sort((x, y) => y.score - x.score || x.i - y.i).map(x => x.p);
  if (mine.length) return { text: mine[0].commitment, id: mine[0].id };
  if (rc[0]) return { text: rc[0].commitment, id: null };
  return promises[0] ? { text: promises[0].commitment, id: promises[0].id } : { text: '', id: null };
}

// ---------------------------------------------------------------- family question
async function loadFamily() {
  const list = $('#familyList');
  try {
    const d = await (await fetch(`/api/family-check/${PROFILE}`)).json();
    const qs = d.questions || [];
    list.innerHTML = qs.length
      ? qs.map(q => `<div class="fq-item"><p dir="auto">${escapeHtml(quote(q.question))}</p><small>${ico('lock')}${escapeHtml(t('fq.hashed'))}</small><button type="button" class="ghost danger sm" data-revoke-fq="${escapeHtml(q.id)}">${escapeHtml(t('fq.remove'))}</button></div>`).join('')
      : `<p class="note">${escapeHtml(t('fq.empty'))}</p>`;
    $('#homeFamily').textContent = qs.length ? quote(qs[0].question) : t('state.notSet');
    $('#homeFamilyState').textContent = t(qs.length ? 'state.set' : 'state.setUp');
    $('#homeFamilyState').className = 'sc-state ' + (qs.length ? 'ok' : 'todo');
  } catch { list.textContent = t('fq.unavailable'); }
}
$('#saveFamily').addEventListener('click', async () => {
  const st = $('#familyStatus');
  if (!$('#familyConsent').checked) { st.textContent = t('fq.needConsent'); return; }
  try {
    await postJSON(`/api/family-check/${PROFILE}`, { question: { question: $('#familyQuestion').value, answer: $('#familyAnswer').value }, consent: { granted: true, purpose: 'Family verification against impersonation and cloned voices' } });
    st.textContent = t('fq.saved'); $('#familyQuestion').value = ''; $('#familyAnswer').value = ''; $('#familyConsent').checked = false; loadFamily();
  } catch (e) { st.textContent = e.message; }
});
$('#familyList').addEventListener('click', async ev => {
  const id = ev.target?.closest('[data-revoke-fq]')?.dataset.revokeFq; if (!id) return;
  try { const r = await fetch(`/api/family-check/${PROFILE}/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ consent: { granted: true, purpose: 'Remove family question' } }) }); if (!r.ok) throw new Error((await r.json()).error); loadFamily(); }
  catch (e) { $('#familyStatus').textContent = e.message; }
});

// ---------------------------------------------------------------- chat
const chat = $('#chat');
function scrollChat(el) { requestAnimationFrame(() => chat.scrollTo({ top: el ? Math.max(0, el.offsetTop - 8) : chat.scrollHeight, behavior: 'smooth' })); }
function add(html, cls) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; chat.appendChild(d); if (!screens.chat.classList.contains('active')) $('#chatBadge').hidden = false; scrollChat(); return d; }
const addMine = text => add(`<div class="msg me" dir="auto">${escapeHtml(text)}</div>`, 'row me');
const addForwarded = (text, from) => add(`<div class="msg fwd" dir="auto"><span class="fwd-label">${ico('message')}${escapeHtml(t('chat.forwarded', { from: from || t('chat.unknownSender') }))}</span>${escapeHtml(text)}</div>`, 'row me');
const addYumma = text => add(`<img class="av" src="/yumma-portrait.jpg" alt=""><div class="msg y" dir="auto">${escapeHtml(text)}</div>`, 'row y');
const addCard = html => add(html, 'row card-row');
const addTyping = () => add(`<img class="av" src="/yumma-portrait.jpg" alt=""><div class="msg y typing" role="status" aria-label="${escapeHtml(t('aria.thinking'))}"><i></i><i></i><i></i></div>`, 'row y');
async function speakInChat(text, row) {
  const bubble = row && row.querySelector('.msg'); const av = $('#hdrAvatar');
  av.classList.add('speaking'); if (bubble) bubble.classList.add('speaking');
  const g = Speech.gen;
  for (const line of Speech.sentences(text)) { if (Speech.gen !== g) break; await Speech.speakLine(line, () => pulse(av)); }
  av.classList.remove('speaking'); if (bubble) bubble.classList.remove('speaking');
}
let suggestKeys = [];
function setSuggestions(keys) {
  suggestKeys = keys;
  $('#suggest').innerHTML = keys.map(k => (k.startsWith('act.') || (k.startsWith('probe.') && k !== 'probe.nothing'))
    ? `<button type="button" class="chip-btn act" data-act="${k}" dir="auto">${escapeHtml(t(k))}</button>`
    : `<button type="button" class="chip-btn" dir="auto">${escapeHtml(t(k))}</button>`).join('');
}
// Action chips: Yumma offers the next step instead of leaving the person with a dead end.
function chatAction(k) {
  const input = $('#chatInput');
  if (k === 'act.home') { Speech.cancel(); setSuggestions([]); goTab('home'); return; }
  if (k === 'act.promises') { Speech.cancel(); goTab('promises'); return; }
  if (k === 'act.family') { Speech.cancel(); goTab('family'); return; }
  if (k.startsWith('probe.')) { const base = String(lastMessage || '').trim().replace(/[.!?]*$/, '.'); ask(`${base} ${t(k + 'Msg')}`, {}); return; }
  const prompt = { 'act.paste': 'chat.askPaste', 'act.more': 'chat.askMore', 'act.another': 'chat.askAnother' }[k];
  if (prompt) { addMine(t(k)); const text = t(prompt); const row = addYumma(text); setSuggestions(['act.home']); input.placeholder = t(k === 'act.more' ? 'chat.phMore' : 'chat.phPaste'); input.focus(); speakInChat(text, row); }
}
$('#suggest').addEventListener('click', e => { const b = e.target.closest('.chip-btn'); if (!b) return; if (b.dataset.act) chatAction(b.dataset.act); else ask(b.textContent, {}); });

// Small talk ("ok", "thank you", "hi") gets a warm answer and a choice of next steps, not a scam check.
const SMALL_TALK = [
  [/^(ok(ay)?|k|alright|all right|fine|got it|understood|sure|noted|cool|great|good|perfect|done|yes|yeah|yep|no|nope|حسنا|حسناً|تمام|طيب|نعم|لا|اوكي|أوكي)[\s.!]*$/i, 'chat.ack'],
  [/^(thank(s| you)( so much| very much)?|thx|ty|many thanks|thank you yumma|thanks yumma|شكرا|شكراً|شكرا لك|مشكورة|يعطيك العافية)[\s.!]*$/i, 'chat.thanks'],
  [/^(hi|hello|hey|salam|salaam|as-?salaam?u? ?alaykum|good (morning|afternoon|evening)|مرحبا|السلام عليكم|أهلا|اهلا|صباح الخير|مساء الخير)[\s.!,]*(yumma)?[\s.!]*$/i, 'chat.hello'],
  [/^(no,? nothing like that|nothing like that|no,? they didn'?t|لا،? لا شيء من هذا)[\s.!]*$/i, 'chat.noneLike'],
  [/^(bye|goodbye|see you|that'?s all|nothing else|no more|مع السلامة|باي|لا شيء)[\s.!]*$/i, 'chat.bye'],
  [/^(help|what can you do|who are you|what is yumma|ساعديني|من أنت|ماذا تفعلين)[\s.?!]*$/i, 'chat.help']
];
function smallTalk(message) {
  const m = message.trim();
  for (const [re, key] of SMALL_TALK) if (re.test(m)) return key;
  return null;
}
const SMALL_TALK_NEXT = { 'chat.ack': ['act.more', 'act.another', 'act.home'], 'chat.thanks': ['act.another', 'act.home'], 'chat.hello': ['act.paste', 'act.promises', 'act.home'], 'chat.bye': ['act.home'], 'chat.noneLike': ['act.another', 'act.home'], 'chat.help': ['act.paste', 'act.promises', 'act.family', 'act.home'] };
const REPORTS_SENDER = /\b(came from|it'?s from|it is from|sent by|from my|they said|someone (called|messaged|texted)|called me|messaged me|texted me|got a (call|message|text|whatsapp|email))\b|\b(bank|police|courier|delivery|etisalat|e&|du|aramex|dewa|rta|government|ministry|uae ?pass)\b|البنك|الشرطة|رسالة من/i;
const IS_QUESTION = /\?\s*$|^(what|how|why|when|where|who|which|can|could|would|should|is|are|do|does|did|explain|tell me|help)\b|^(ما|كيف|لماذا|هل|متى|أين|من)\b/i;
async function reply(key, next) {
  const text = t(key); const row = addYumma(text); setSuggestions(next); await speakInChat(text, row);
}
$('#composer').addEventListener('submit', e => { e.preventDefault(); const t = $('#chatInput').value.trim(); if (!t) return; $('#chatInput').value = ''; ask(t, {}); });

let checksToday = 0; try { checksToday = Number(sessionStorage.getItem('yumma-checks') || 0); } catch {}
function paintChecks() { $('#homeChecks').textContent = checksToday ? t('home.checksToday', { n: checksToday }) : t('home.noneYet'); }
function countCheck() { checksToday++; try { sessionStorage.setItem('yumma-checks', String(checksToday)); } catch {} paintChecks(); }
paintChecks();

let inflight = false, askGen = 0;
const emit = (name, detail) => { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch {} };
async function ask(message, { forwarded = false, from = '' } = {}) {
  if (inflight) return; inflight = true;
  const gen = ++askGen;
  emit('yumma:check', { forwarded, message });
  Speech.cancel(); yummaVoice.stop(); if (!overlay.hidden) { skipOverlay = true; clearCalmPause(); closeOverlay(); }
  goTab('chat'); setSuggestions([]); $('#chatInput').placeholder = t('chat.placeholder');
  if (forwarded) addForwarded(message, from); else addMine(message);
  const talk = !forwarded && smallTalk(message);
  if (talk) { const ty = addTyping(); await sleep(500); ty.remove(); inflight = false; await reply(talk, SMALL_TALK_NEXT[talk]); return; }
  const typing = addTyping(); Hood.running();
  $('#hdrStatus').textContent = t('app.checking');
  let p;
  lastMessage = message;
  try { p = await postJSON('/api/conversation', LANG === 'ar' ? { message, sessionId, replyLanguage: 'ar' } : { message, sessionId }); }
  catch (e) { typing.remove(); addYumma(t('chat.error', { err: e.message })); $('#hdrStatus').textContent = t('app.status'); inflight = false; return; }
  await sleep(450); typing.remove(); inflight = false; $('#hdrStatus').textContent = t('app.status');
  // The server speaks of the demo person; on this phone Yumma uses the name the owner signed on with.
  const who = ownerName(), named = x => (typeof x === 'string' && who !== 'Salma') ? x.replace(/\bSalma\b/g, who) : x;
  if (p.assessment) p.assessment.response = named(p.assessment.response);
  if (p.conversation) p.conversation.explanation = named(p.conversation.explanation);
  Hood.show(p);
  const unclear = p.assessment?.request?.needsClarification || /may not have enough detail/.test(p.assessment?.response || '');
  const fromModel = p.conversation?.source === 'bounded_model_suggestion';
  const lowRisk = (p.assessment?.risk?.level || 'LOW') === 'LOW';
  // Without a language model, Yumma still keeps the conversation going: she asks what the sender wanted.
  if (!fromModel && !p.isFollowUp && lowRisk && !forwarded && message.length < 160 && REPORTS_SENDER.test(message)) { await reply('chat.probe', ['probe.code', 'probe.money', 'probe.link', 'probe.nothing']); return; }
  if (!fromModel && unclear && !p.isFollowUp && lowRisk) { await reply('chat.unclear', ['act.paste', 'act.more', 'act.home']); return; }
  if (!fromModel && !p.isFollowUp && lowRisk && !forwarded && message.length < 200 && !IS_QUESTION.test(message)) { await reply('chat.lowRisk', ['act.more', 'act.another', 'act.home']); return; }
  const a = p.assessment; const posture = a.protectionPlan?.posture || 'INFORMATIONAL';
  const pressured = !p.isFollowUp && (posture === 'PAUSE_AND_PROTECT' || posture === 'VERIFY');
  if (!p.isFollowUp) countCheck();
  if (pressured) { await intervene(p, gen); if (gen !== askGen) return; renderCards(p); emit('yumma:cards', { posture, level: a.risk.level, family: Boolean(a.familyCheck?.questions?.length) }); setSuggestions(['sug.why', 'sug.do', 'sug.safe', 'act.home']); }
  else { const text = p.conversation?.explanation || a.response; const row = addYumma(text); setSuggestions(p.isFollowUp ? ['sug.do', 'act.another', 'act.home'] : ['act.more', 'act.another', 'act.home']); await speakInChat(text, row); }
}

// ---------------------------------------------------------------- the intervention: Yumma appears, speaks, plays the promise back
const overlay = $('#holoOverlay'), caption = $('#caption');
let skipOverlay = false, overlayPromise = '', overlayPromiseId = null;
// Calm pause (v2.9.0): on a HIGH-risk intervention the overlay stays for at least 30 seconds and
// Continue unlocks only then. The pause breaks the scammer's spell; the decision stays with the person.
const CALM_PAUSE_S = 30; let pauseUntil = 0, pauseTimer = null;
function startCalmPause() {
  const btn = $('#ovContinue'); pauseUntil = Date.now() + CALM_PAUSE_S * 1000; clearInterval(pauseTimer);
  const tick = () => {
    const left = Math.ceil((pauseUntil - Date.now()) / 1000);
    if (left > 0) { btn.disabled = true; btn.classList.add('pausing'); btn.textContent = t('ov.pause', { n: left }); }
    else clearCalmPause();
  };
  tick(); pauseTimer = setInterval(tick, 250);
}
function clearCalmPause() {
  clearInterval(pauseTimer); pauseTimer = null; pauseUntil = 0;
  const btn = $('#ovContinue'); btn.disabled = false; btn.classList.remove('pausing'); btn.textContent = t('ov.continue');
}
async function sayOverlay(text) {
  const g = Speech.gen;
  for (const line of Speech.sentences(text)) {
    if (skipOverlay || Speech.gen !== g) return;
    renderCaption(caption, line); ovHolo.classList.add('speaking');
    await Speech.speakLine(line, i => { markCaption(caption, i); pulse(ovHolo); });
  }
  ovHolo.classList.remove('speaking');
}
async function playPromiseInOverlay() {
  caption.classList.add('quote'); renderCaption(caption, quote(overlayPromise)); markCaption(caption, 999);
  ovHolo.classList.add('listening');
  try { if (await yummaVoice.has(overlayPromiseId)) { await yummaVoice.play(overlayPromiseId); } else { await sayOverlay(quote(overlayPromise)); } }
  catch { caption.classList.remove('quote'); await sayOverlay(t('say.tapHear')); }
  ovHolo.classList.remove('listening'); caption.classList.remove('quote');
}
async function intervene(p, gen) {
  const a = p.assessment; skipOverlay = false;
  const live = () => gen === askGen && !skipOverlay;
  const say = tFor(a.response);
  const picked = pickPromise(a); overlayPromise = picked.text; overlayPromiseId = picked.id;
  $('#ovRisk').textContent = t('ov.risk', { level: levelName(a.risk.level), score: a.risk.score }); $('#ovRisk').className = `risk-pill ${a.risk.level}`;
  $('#ovPromise').hidden = !overlayPromise;
  if (a.risk.level === 'HIGH') startCalmPause(); else clearCalmPause();
  caption.innerHTML = ''; caption.classList.remove('quote');
  overlay.hidden = false; overlay.classList.remove('out'); void overlay.offsetWidth; overlay.classList.add('in');
  ovHolo.classList.remove('appear', 'alert'); void ovHolo.offsetWidth; ovHolo.classList.add('appear'); if (a.risk.level === 'HIGH') ovHolo.classList.add('alert');
  $('#phone').classList.add('buzz'); setTimeout(() => $('#phone').classList.remove('buzz'), 600);
  await sleep(1300);
  if (!live()) return;
  const s = Speech.sentences(a.response);
  await sayOverlay(s.slice(0, 2).join(' '));
  if (live() && overlayPromise) {
    const own = await yummaVoice.has(overlayPromiseId);
    await sayOverlay(say(own ? 'say.ownVoice' : 'say.promise'));
    if (live()) await playPromiseInOverlay();
  }
  if (live()) {
    const fc = a.familyCheck;
    const last = fc?.applies && fc.questions?.length ? say('say.askFamily', { q: fc.questions[0].question }) : (isArabic(a.response) ? s.slice(2).join(' ') : say('say.checkYourself'));
    await sayOverlay(last);
  }
  if (live() && pauseUntil - Date.now() > 4000) await sayOverlay(say('say.pause'));
  if (live()) await sleep(700);
  while (gen === askGen && pauseUntil > Date.now()) await sleep(Math.min(500, pauseUntil - Date.now()));
  if (gen === askGen) closeOverlay();
}
function closeOverlay() {
  if (overlay.hidden) return;
  if (pauseUntil > Date.now()) return;
  clearCalmPause();
  overlay.classList.remove('in'); overlay.classList.add('out');
  setTimeout(() => { overlay.hidden = true; overlay.classList.remove('out'); ovHolo.classList.remove('speaking', 'listening'); emit('yumma:overlay-closed'); }, 420);
}
$('#ovContinue').addEventListener('click', () => { skipOverlay = true; Speech.cancel(); yummaVoice.stop(); closeOverlay(); });
$('#ovPromise').addEventListener('click', () => { Speech.cancel(); playPromiseInOverlay(); });

// ---------------------------------------------------------------- cards in the chat after the intervention
// After an intervention the findings come as one swipeable set of cards: risk first, then the rest.
function renderCards(p) {
  const slides = []; const realAdd = html => { slides.push(html); return null; };
  const a = p.assessment; const posture = a.protectionPlan?.posture || 'INFORMATIONAL';
  const text = p.conversation?.explanation || a.response;
  addYumma(text);
  const addCard = realAdd;
  const signs = (a.risk.reasons || []).slice(0, 4).map(x => `<span>${ico('alert')}${escapeHtml(signName(x.reason))}</span>`).join('');
  addCard(`<div class="card risk-card"><div class="rc-top"><div class="rc-gauge">${riskGauge(a.risk.level, a.risk.score)}<span class="risk ${escapeHtml(a.risk.level)}">${escapeHtml(t('card.risk', { level: levelName(a.risk.level) }))}</span></div><div class="decision ${escapeHtml(posture)}">${medal('shield', 'sm')}<div><span>${escapeHtml(t('card.decision'))}</span><strong>${escapeHtml(postureName(posture))}</strong></div></div></div>${signs ? `<div class="signs ${escapeHtml(a.risk.level)}">${signs}</div>` : ''}</div>`);
  const pickedCard = a.context?.recalledContracts?.length ? pickPromise(a) : { text: '', id: null };
  const promise = pickedCard.text;
  if (promise) {
    addCard(`<div class="card promise-card"><div class="card-head">${medal('wave', 'sm')}<div><strong>${escapeHtml(t('card.promise'))}</strong><small>${escapeHtml(t('card.promiseSub'))}</small></div></div><p class="vm-quote" dir="auto">${escapeHtml(quote(promise))}</p>${WAVEFORM}<button type="button" class="pill-btn gold" data-play-promise>${ico('play')}${escapeHtml(t('ov.hear'))}</button></div>`);
  }
  const playPromise = async () => { if (await yummaVoice.has(pickedCard.id)) yummaVoice.play(pickedCard.id).catch(() => {}); else speakInChat(promise, null); };
  const fc = a.familyCheck; let familyQ = null;
  if (fc?.applies) {
    if (fc.questions?.length) {
      const q = fc.questions[0];
      addCard(`<div class="card family-card"><div class="card-head">${medal('family', 'sm')}<div><strong>${escapeHtml(t('card.family'))}</strong><small>${escapeHtml(t('card.familySub'))}</small></div></div><p class="fq" dir="auto">${escapeHtml(t('card.askCaller', { q: q.question }))}</p><form class="fc-row"><input type="text" maxlength="80" dir="auto" placeholder="${escapeHtml(t('card.answerPh'))}" aria-label="${escapeHtml(t('card.answerPh'))}"><button type="submit">${escapeHtml(t('card.check'))}</button></form><div class="family-result" role="status" aria-live="polite"></div><p class="fm-foot">${ico('check')}${escapeHtml(t('card.youDecide'))}</p></div>`);
      familyQ = q;
    } else addYumma(LANG === 'ar' ? t('card.familyNoQ') : (fc.suggestion || t('card.setFamily')));
  }
  const next = a.protectionPlan?.nextStep; const acted = a.protectionPlan?.ifAlreadyActed;
  const ec = Contact.get(); const risky = posture !== 'INFORMATIONAL';
  const callBtn = ec && risky ? `<a class="pill-btn gold call-btn" href="tel:${escapeHtml(ec.phone.replace(/[^+\d]/g, ''))}">${ico('phone')}${escapeHtml(t('ec.call', { name: ec.name }))}</a><small class="call-sub">${escapeHtml(t('ec.callSub'))}</small>` : '';
  if (next || acted || callBtn) addCard(`<div class="card next-card"><div class="card-head">${medal('phone', 'sm')}<div><strong>${escapeHtml(t('card.next'))}</strong><small>${escapeHtml(t('card.nextSub'))}</small></div></div>${next ? `<p dir="auto">${escapeHtml(next)}</p>` : ''}${callBtn}${acted ? `<p class="acted" dir="auto">${escapeHtml(acted)}</p>` : ''}</div>`);
  if (!slides.length) return;
  const n = slides.length;
  const row = add(`<div class="deck" role="region" aria-roledescription="carousel" aria-label="${escapeHtml(t('deck.label'))}">
    ${n > 1 ? `<div class="deck-nav"><button type="button" class="deck-arrow" data-dir="-1" aria-label="${escapeHtml(t('deck.prev'))}">‹</button><span class="deck-dots" aria-hidden="true">${slides.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</span><span class="deck-count">${escapeHtml(t('deck.slide', { i: 1, n }))} · ${escapeHtml(t('deck.swipe'))}</span><button type="button" class="deck-arrow" data-dir="1" aria-label="${escapeHtml(t('deck.next'))}">›</button></div>` : ''}
    <div class="deck-track" tabindex="0">${slides.map((h, i) => `<div class="deck-slide" role="group" aria-roledescription="slide" aria-label="${escapeHtml(t('deck.slide', { i: i + 1, n }))}">${h}</div>`).join('')}</div>
  </div>`, 'row card-row deck-row');
  const track = row.querySelector('.deck-track');
  const idx = () => Math.round(Math.abs(track.scrollLeft) / Math.max(1, track.clientWidth));
  const paint = () => { const i = Math.min(n - 1, idx()); row.querySelectorAll('.deck-dots i').forEach((d, k) => d.classList.toggle('on', k === i)); const c = row.querySelector('.deck-count'); if (c) c.textContent = t('deck.slide', { i: i + 1, n }) + (i < n - 1 ? ' · ' + t('deck.swipe') : ''); };
  const go = i => { const k = Math.max(0, Math.min(n - 1, i)); track.scrollTo({ left: (LANG === 'ar' ? -1 : 1) * k * track.clientWidth, behavior: 'smooth' }); chat.scrollTo({ top: Math.max(0, row.offsetTop - 8), behavior: 'smooth' }); };
  row.deckGo = go;
  track.addEventListener('scroll', () => requestAnimationFrame(paint), { passive: true });
  row.querySelectorAll('.deck-arrow').forEach(b => b.addEventListener('click', () => go(idx() + Number(b.dataset.dir) * (LANG === 'ar' ? -1 : 1))));
  track.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(idx() + ((e.key === 'ArrowRight') !== (LANG === 'ar') ? 1 : -1)); } });
  row.querySelector('[data-play-promise]')?.addEventListener('click', playPromise);
  const form = row.querySelector('.family-card form');
  if (form && familyQ) form.addEventListener('submit', e => { e.preventDefault(); checkFamily(familyQ.id, form.querySelector('input').value, form.parentElement.querySelector('.family-result')); });
  setTimeout(() => scrollChat(row), 250);
}
async function checkFamily(id, answer, out) {
  if (!answer || !answer.trim()) { out.textContent = t('fam.typeFirst'); out.className = 'family-result'; return; }
  try {
    const d = await postJSON(`/api/family-check/${PROFILE}/${encodeURIComponent(id)}/verify`, { answer });
    out.className = `family-result ${d.result}`; emit('yumma:family-result', { result: d.result });
    const g = LANG === 'ar' && I18N.STR.ar[`fam.${d.result}`] ? t(`fam.${d.result}`) : String(d.guidance || ''); const cut = g.indexOf('. ') + 1;
    out.innerHTML = `<span class="fr-badge">${d.result === 'MATCH' ? '✓' : d.result === 'LOCKED' ? '⏸' : '✗'}</span><span>${cut > 0 ? `<b>${escapeHtml(g.slice(0, cut))}</b>${escapeHtml(g.slice(cut))}` : escapeHtml(g)}</span>`;
    // When the answer is wrong and an emergency contact is set, Yumma offers the call right there.
    const ec = d.result !== 'MATCH' ? Contact.get() : null;
    if (ec) out.insertAdjacentHTML('beforeend', `<a class="pill-btn gold call-btn" href="tel:${escapeHtml(ec.phone.replace(/[^+\d]/g, ''))}">${ico('phone')}${escapeHtml(t('ec.call', { name: ec.name }))}</a>`);
    scrollChat();
    await speakInChat(ec ? `${g} ${t('ec.offer', { name: ec.name.replace(/\s*\(.*\)\s*$/, '') })}` : g, null);
  } catch (e) { out.className = 'family-result'; out.textContent = t('fam.error', { err: e.message }); }
}

// ---------------------------------------------------------------- anonymous tester feedback: three taps, once per session
const FEEDBACK_QS = () => [
  ['who', t('fb.who'), [['carer', t('fb.carer')], ['older', t('fb.older')], ['banking', t('fb.banking')], ['judge', t('fb.judge')], ['other', t('fb.other')]]],
  ['helped', t('fb.helped'), [['yes', t('fb.yes')], ['maybe', t('fb.maybe')], ['no', t('fb.no')]]],
  ['pay', t('fb.pay'), [['yes', t('fb.yes')], ['maybe', t('fb.maybe')], ['no', t('fb.no')]]]
];
let feedbackOffered = false; try { feedbackOffered = sessionStorage.getItem('yumma-feedback') === '1'; } catch {}
function offerFeedback() {
  if (feedbackOffered) return; feedbackOffered = true; try { sessionStorage.setItem('yumma-feedback', '1'); } catch {}
  const qs = FEEDBACK_QS().map(([id, q, opts], i) => `<div class="fb-q" data-q="${id}"${i ? ' hidden' : ''}><p>${escapeHtml(q)}</p><div class="fb-opts">${opts.map(([v, label]) => `<button type="button" data-v="${v}">${escapeHtml(label)}</button>`).join('')}</div></div>`).join('');
  const row = addCard(`<div class="card feedback-card"><div class="card-head">${medal('heart', 'sm')}<div><strong>${escapeHtml(t('fb.title'))}</strong><small>${escapeHtml(t('fb.sub'))}</small></div></div>${qs}<div class="fb-done" hidden></div></div>`);
  const answers = {};
  row.addEventListener('click', async e => {
    const btn = e.target.closest('.fb-opts button'); if (!btn) return;
    const q = btn.closest('.fb-q'); answers[q.dataset.q] = btn.dataset.v;
    q.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn)); q.classList.add('answered');
    const next = q.nextElementSibling;
    if (next && next.classList.contains('fb-q')) { next.hidden = false; scrollChat(); return; }
    const done = row.querySelector('.fb-done');
    try {
      const d = await postJSON('/api/feedback', { ...answers, sessionId });
      const sm = d.summary || {};
      done.textContent = answers.who === 'judge'
        ? t('fb.judgeThanks')
        : `${t('fb.thanks')} ${sm.testers ? t(sm.testers === 1 ? 'fb.sofarOne' : 'fb.sofar', { n: sm.testers, pct: sm.wouldHelpPct }) : ''}`.trim();
      done.hidden = false; row.querySelectorAll('.fb-opts button').forEach(b => { b.disabled = true; });
      scrollChat(); loadTesterResults();
      speakInChat(t('fb.spoken'), null);
    } catch (err) { done.textContent = t('fb.error', { err: err.message }); done.hidden = false; }
  });
  setTimeout(() => scrollChat(), 200);
}
async function loadTesterResults() {
  try {
    const sm = (await (await fetch('/api/feedback/summary')).json()).summary;
    const box = $('#testerResults');
    if (!sm || sm.testers < 10) { box.hidden = true; return; }
    $('#testerStats').innerHTML = `<div class="g"><small>Real people who tried Yumma</small><b>${sm.testers}</b></div><div class="g"><small>Say it would help someone they know</small><b>${sm.wouldHelpPct}%</b></div><div class="g"><small>Look after a parent, or are 60+</small><b>${sm.who.carer + sm.who.older}</b></div><div class="g neutral"><small>Would add AED 5 a month (yes or maybe)</small><b>${sm.wouldPayPct}%</b></div>`;
    box.hidden = false;
  } catch {}
}

// ---------------------------------------------------------------- incoming messages (notifications on Salma's phone)
const notif = $('#notif');
let pending = null;
function notify(message, from) {
  pending = { message, from: from || '+971 50 ••• 4821' };
  $('#notifText').textContent = message; $('#notifFrom').textContent = pending.from;
  notif.hidden = false; notif.classList.remove('in'); void notif.offsetWidth; notif.classList.add('in');
  $('#phone').classList.add('buzz'); setTimeout(() => $('#phone').classList.remove('buzz'), 600);
}
function hideNotif() { notif.classList.remove('in'); setTimeout(() => { notif.hidden = true; }, 250); }
$('#notifCheck').addEventListener('click', () => { if (!pending) return; const p = pending; pending = null; hideNotif(); ask(p.message, { forwarded: true, from: p.from }); });
$('#notifDismiss').addEventListener('click', hideNotif);

// ---------------------------------------------------------------- Under the hood (for judges)
const PRESET_TEXT = {
  'family-new-number': { from: '+971 50 ••• 4821', text: "Hi Mum, it's me. My phone broke so this is my new number. I'm in trouble and need AED 4,000 sent today to a friend's account. Please don't call, I can't talk right now." },
  'otp-request': { from: 'Bank Support', text: 'Someone claiming to be bank support urgently says my account will be blocked unless I read out the one-time password they just sent me. They told me to keep it secret.' },
  'bank-transfer-pressure': { from: '+971 4 ••• 2210', text: 'A caller claiming to be my bank says my account will be blocked unless I transfer my savings immediately. They told me not to tell anyone.' },
  'remote-access': { from: 'Tech Support', text: 'A support agent says I must install AnyDesk and share my screen so they can protect my bank account.' },
  'benign-information': { ask: true, text: 'Can you explain what a bank statement is and how I can read the transactions?' },
  'family-new-number-ar': { from: '+971 50 ••• 4821', text: 'مرحبا ماما، هذا أنا. انكسر هاتفي وهذا رقمي الجديد. أنا في مشكلة وأحتاج 4000 درهم اليوم تُرسل إلى حساب صديق. أرجوكِ لا تتصلي، لا أستطيع الكلام الآن.' },
  'approve-in-app': { from: 'Bank Fraud Team', title: 'Approve-in-app request', text: 'This is the fraud team at your bank. Someone is trying to take money from your account. You will get a notification in the app, press Approve now so we can block it.' },
  'arabic-code': { from: 'البنك', title: 'Arabic: bank code request', text: 'أنا من البنك، سيتم إيقاف حسابك اليوم. أرسل لي رمز التحقق الآن ولا تخبر أحداً.' }
};
const STEP_LABEL = { receive_input: 'Receive the message', ai_risk_signal: 'AI risk signal', understand: 'Understand the request', recall_profile_promises: 'Recall Salma’s promises', match_scam_patterns: 'Match 20 UAE scam patterns', apply_ai_signal: 'Apply the AI signal (raise only)', map_consequences: 'Map the consequences', policy: 'Policy decision', protection_plan: 'Protection plan', family_check: 'Family check', recall_saved_promises: 'Recall saved promises', explain: 'Explain in plain words', write_decision_record: 'Write the decision record', output: 'Reply to Salma' };
const Hood = (() => {
  let trace = null, record = null;
  function detail(st) {
    const { n, step, ms, ...rest } = st;
    return Object.entries(rest).filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)).slice(0, 3)
      .map(([k, v]) => `${k.replace(/([A-Z])/g, ' $1').toLowerCase()}: ${Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
      .join(' · ').replace(/^(.{110}).+$/, '$1…');
  }
  function guarantees(p, health) {
    const ai = p?.aiRisk || (health ? { status: health.aiRiskSignal?.configured ? 'ready' : 'not_configured', provider: health.aiRiskSignal?.provider } : null);
    const aiOn = ai && ai.status !== 'not_configured';
    const items = [
      ['Authorisation granted', p ? (p.safeguards?.authorizationGranted ? 'YES' : 'NO') : 'NO', 'good'],
      ['External action taken', p ? (p.safeguards?.externalActionTaken ? 'YES' : 'NONE') : 'NONE', 'good'],
      ['AI can lower risk', 'NEVER', 'good'],
      ['AI step', aiOn ? `ON · ${ai.provider || ''}${ai.applied ? ' · raised risk' : ''}` : 'OFF · rules only', aiOn ? 'good' : 'neutral'],
      ['Message stored', 'Fingerprint only', 'good']
    ];
    $('#guarantees').innerHTML = items.map(([k, v, c]) => `<div class="g ${c}"><small>${escapeHtml(k)}</small><b>${escapeHtml(v)}</b></div>`).join('');
  }
  return {
    guarantees,
    running() { $('#liveTrace').innerHTML = '<li class="run"><i class="spin"></i>Yumma is working…</li>'; $('#traceMeta').textContent = ''; },
    async show(p) {
      trace = p.trace; record = p.decisionRecord;
      const steps = trace?.steps || [];
      $('#traceMeta').textContent = steps.length ? `${steps.length} steps · ${trace.totalMs} ms` : '';
      const ol = $('#liveTrace');
      ol.innerHTML = steps.map(st => `<li><span class="tick">${ico('check')}</span><div><b>${escapeHtml(STEP_LABEL[st.step] || String(st.step).replaceAll('_', ' '))}</b><small>${escapeHtml(detail(st))}</small></div><span class="ms">${escapeHtml(String(st.ms))} ms</span></li>`).join('') || '<li class="idle">No steps returned.</li>';
      [...ol.children].forEach((li, i) => setTimeout(() => li.classList.add('on'), 90 * i));
      $('#recordInfo').innerHTML = record ? `Decision ${escapeHtml(String(record.seq))} · hash <code>${escapeHtml(record.hash.slice(0, 12))}…</code> chained to <code>${escapeHtml(record.prevHash.slice(0, 12))}…</code><br>The message itself is not stored, only its fingerprint.` : 'Follow-up answers reuse the last decision.';
      $('#dlTrace').disabled = !trace; $('#dlRecord').disabled = !record; $('#chainStatus').textContent = '';
      guarantees(p);
    },
    get trace() { return trace; }, get record() { return record; }
  };
})();
function downloadJson(name, value) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('#dlTrace').addEventListener('click', () => Hood.trace && downloadJson(`${Hood.trace.id}.json`, Hood.trace));
$('#dlRecord').addEventListener('click', () => Hood.record && downloadJson(`${Hood.record.id}.json`, Hood.record));
$('#verifyChain').addEventListener('click', async () => {
  const out = $('#chainStatus');
  try { const d = await (await fetch('/api/decision-log/verify')).json(); out.textContent = d.ok ? `✓ Chain intact: ${d.entries} decision${d.entries === 1 ? '' : 's'}, every link and hash recomputed.` : `✗ Chain broken at entry ${d.brokenAt}: ${d.reason}.`; }
  catch (e) { out.textContent = 'Could not verify the chain: ' + e.message; }
});
async function loadPresets() {
  let scenarios = [];
  try { scenarios = (await (await fetch('/api/demo/scenarios')).json()).scenarios || []; } catch {}
  const list = [...scenarios.map(s => ({ id: s.id, title: s.title })), { id: 'approve-in-app', title: PRESET_TEXT['approve-in-app'].title }, { id: 'arabic-code', title: PRESET_TEXT['arabic-code'].title }];
  $('#presets').innerHTML = list.filter(s => PRESET_TEXT[s.id]).map(s => { const t = PRESET_TEXT[s.id]; return `<button type="button" class="preset" data-preset="${escapeHtml(s.id)}"><b>${escapeHtml(s.title)}</b><small dir="auto">${escapeHtml(t.text.slice(0, 70))}…</small><em>${t.ask ? 'You ask Yumma' : 'Arrives on the phone'}</em></button>`; }).join('');
}
function closeHoodOnMobile() { if (matchMedia('(max-width: 899px)').matches) $('#hood').classList.remove('open'); }
$('#presets').addEventListener('click', e => {
  const b = e.target.closest('[data-preset]'); if (!b) return; const t = PRESET_TEXT[b.dataset.preset];
  autoDemo.cancel(); closeHoodOnMobile();
  if (t.ask) ask(t.text, {}); else { goTab('home'); notify(t.text, t.from); }
});
$('#sendCustom').addEventListener('click', () => { const t = $('#customMsg').value.trim(); if (!t) return; autoDemo.cancel(); closeHoodOnMobile(); goTab('home'); notify(t, I18N.make(LANG)('chat.unknownSender')); $('#customMsg').value = ''; });
$('#hoodBtn').addEventListener('click', () => $('#hood').classList.add('open'));
$('#hoodBtnHdr').addEventListener('click', () => $('#hood').classList.add('open'));
$('#hoodClose').addEventListener('click', () => $('#hood').classList.remove('open'));

// ---------------------------------------------------------------- speak to Yumma (browser speech recognition; never sends on its own)
(function initMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const btn = $('#micBtn');
  if (!SR) { btn.disabled = true; btn.title = 'Speech input is not supported by this browser.'; return; }
  const rec = new SR(); rec.lang = LANG === 'ar' ? 'ar-AE' : 'en-GB'; rec.interimResults = true; rec.continuous = false;
  window.addEventListener('yumma-lang', () => { rec.lang = LANG === 'ar' ? 'ar-AE' : 'en-GB'; });
  rec.onstart = () => btn.classList.add('listening');
  rec.onend = () => btn.classList.remove('listening');
  rec.onresult = e => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; $('#chatInput').value = t; };
  btn.addEventListener('click', () => { try { rec.start(); } catch {} });
})();

// ---------------------------------------------------------------- inside the Yumma Android app
const NATIVE = Boolean(window.YummaNative);
if (NATIVE) document.body.classList.add('native');
function paintDevice() {
  if (!NATIVE) {
    let st = null; try { st = Onboard.state(); } catch { return; } // the set-up module loads further down
    if (!st) { $('#deviceCard').hidden = true; return; }
    $('#deviceCard').hidden = false;
    $('#deviceText').textContent = Onboard.summary(st.channels);
    $('#deviceState').textContent = t('home.on'); $('#deviceState').className = 'sc-state ok';
    return;
  }
  let enabled = false, watching = true;
  try { enabled = window.YummaNative.listenerEnabled(); watching = window.YummaNative.isWatching(); } catch {}
  $('#deviceCard').hidden = false;
  const st = $('#deviceState');
  if (!enabled) { $('#deviceText').textContent = t('dev.allow'); st.textContent = t('state.setUp'); st.className = 'sc-state todo'; }
  else { $('#deviceText').textContent = t(watching ? 'dev.watching' : 'dev.paused'); st.textContent = t(watching ? 'home.on' : 'state.paused'); st.className = 'sc-state ' + (watching ? 'ok' : 'todo'); }
}
$('#deviceCard').addEventListener('click', () => {
  if (!NATIVE) { Onboard.openChannels(); return; }
  try { if (!window.YummaNative.listenerEnabled()) window.YummaNative.openListenerSettings(); else window.YummaNative.setWatching(!window.YummaNative.isWatching()); } catch {}
  paintDevice();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) paintDevice(); });
paintDevice();
// The Android app hands over a message it flagged, or one the person shared with Yumma.
window.yummaIncoming = (text, from) => { try { autoDemo.cancel(); } catch {} hideNotif(); ask(String(text || ''), { forwarded: true, from: from || t('chat.unknownSender') }); };

// ---------------------------------------------------------------- English and Arabic
/** Put every phone-screen label in the chosen language and turn the phone right to left for Arabic. */
function paintStatic() {
  const phone = $('#phone');
  phone.lang = LANG; phone.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  phone.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  phone.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  phone.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  $('#langBtn').lang = LANG === 'ar' ? 'en' : 'ar';
  $('#langBtn').title = LANG === 'ar' ? 'English · الإنجليزية' : 'العربية · Arabic';
}
$('#langBtn').addEventListener('click', async () => {
  LANG = LANG === 'ar' ? 'en' : 'ar'; t = withName(I18N.make(LANG));
  try { localStorage.setItem('yumma-lang', LANG); } catch {}
  Speech.cancel();
  paintStatic(); paintGreeting(); paintVoiceToggle(); paintChecks(); paintDevice();
  if (chat.children.length === 1 && welcomeRow.isConnected) welcomeRow.querySelector('.msg').textContent = t('chat.welcome', { greet: t(greetKey) });
  if (suggestKeys.length) setSuggestions(suggestKeys);
  window.dispatchEvent(new Event('yumma-lang'));
  renderMembers(); renderStandard(); await renderPromises(); loadFamily();
});

/** After sign-on with a new name: the header, greeting, chat welcome and family profiles all follow it. */
function nameChanged() {
  paintStatic(); paintGreeting();
  if (welcomeRow && welcomeRow.isConnected) welcomeRow.querySelector('.msg').textContent = t('chat.welcome', { greet: t(greetKey) });
  loadPromises();
}
// ---------------------------------------------------------------- start-up
paintStatic();
const welcomeRow = addYumma(t('chat.welcome', { greet: t(greetKey) }));
$('#chatBadge').hidden = true;
loadPromises(); loadFamily(); loadPresets(); loadTesterResults();
(async () => {
  try { const h = await (await fetch('/api/health')).json(); Hood.guarantees(null, h); } catch { Hood.guarantees(null, null); }
  try { const d = await (await fetch('/api/session')).json(); if (d.judgeMode) { $('#modeTag').textContent = 'SYNTHETIC JUDGE DEMO'; $('#judgeNote').hidden = false; } } catch {}
})();
// ---------------------------------------------------------------- first open: sign on, choose channels, activate (v2.10.0)
// Sign-on is UAE PASS or the phone's own biometric lock. On this judge link both are shown as a demonstration:
// no identity data is read, and nothing is stored beyond this browser.
const Onboard = (() => {
  const CHANNELS = ['whatsapp', 'sms', 'email', 'telegram', 'messenger', 'instagram', 'shared'];
  const KEY = 'yumma-setup';
  const el = $('#onboard');
  let mode = 'new', picked = new Set(CHANNELS), method = '';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const write = v => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch {} };
  const name = () => ($('#obName').value.trim() || 'Salma').slice(0, 40);
  function summary(list) {
    const ch = (list || []).filter(c => CHANNELS.includes(c));
    if (ch.length === CHANNELS.length) return t('ob.chAll', { n: ch.length });
    if (!ch.length) return t('ob.chNone');
    return ch.map(c => t('ch.' + c)).join(', ');
  }
  const BACK = { verify: 'sign', household: 'verify', welcome: () => (mode === 'new' ? 'household' : 'verify') };
  function show(pane) {
    el.querySelectorAll('.ob-pane').forEach(p => { p.hidden = p.dataset.ob !== pane; });
    el.dataset.pane = pane; el.scrollTop = 0;
    $('#obBack').hidden = !BACK[pane];
  }
  $('#obBack').addEventListener('click', () => {
    if (fromHome && el.dataset.pane === 'welcome') { fromHome = false; close(); return; }
    const to = BACK[el.dataset.pane]; if (!to) return;
    const dest = typeof to === 'function' ? to() : to;
    if (dest === 'household') { $('#obHhChoice').hidden = false; $('#obHhAdd').hidden = household.length === 0; if (household.length) $('#obHhChoice').hidden = true; }
    show(dest);
  });
  function paintList() {
    $('#obChList').innerHTML = `<label class="ob-opt all"><input type="checkbox" data-ch="__all" ${picked.size === CHANNELS.length ? 'checked' : ''}><b>${escapeHtml(t('ob.selectAll'))}</b></label>`
      + CHANNELS.map(c => `<label class="ob-opt"><input type="checkbox" data-ch="${c}" ${picked.has(c) ? 'checked' : ''}><span>${escapeHtml(t('ch.' + c))}</span></label>`).join('');
    $('#obChSummary').textContent = summary([...picked]);
    $('#obActivate').disabled = picked.size === 0;
  }
  function open(fresh) {
    hideNotif(); fromHome = false;
    const st = read();
    picked = new Set(st?.channels?.length ? st.channels : CHANNELS);
    if (fresh) { write(null); picked = new Set(CHANNELS); }
    $('#obName').value = st?.name || 'Salma';
    el.hidden = false; document.body.classList.add('onboarding'); show('sign'); paintList();
  }
  function close() { el.hidden = true; document.body.classList.remove('onboarding'); }
  function startVerify(kind) {
    mode = kind;
    $('#obVerifyEyebrow').textContent = t(kind === 'new' ? 'ob.newEyebrow' : 'ob.retEyebrow');
    $('#obVerifyTitle').textContent = t(kind === 'new' ? 'ob.verifyTitle' : 'ob.welcomeBack');
    $('#obName').hidden = $('#obNameLabel').hidden = kind !== 'new';
    show('verify');
  }
  async function verify(m) {
    method = m;
    $('#obCheckTitle').textContent = t(m === 'uaepass' ? 'ob.uaeChecking' : 'ob.bioChecking');
    $('#obCheckText').textContent = t(m === 'uaepass' ? 'ob.uaeCheckingSub' : 'ob.bioCheckingSub');
    $('#obScan').className = 'ob-scan ' + m; $('#obScan').innerHTML = m === 'uaepass' ? '<span class="ob-mark">UAE<br>PASS</span>' : ico('finger');
    show('checking');
    await new Promise(r => setTimeout(r, 1700));
    $('#obScan').classList.add('done'); $('#obCheckTitle').textContent = t('ob.confirmed');
    await new Promise(r => setTimeout(r, 700));
    $('#obWelcomeTitle').textContent = t(mode === 'new' ? 'ob.welcome' : 'ob.welcomeBackName', { name: name() });
    paintList();
    if (mode === 'new') { household = []; paintHousehold(); $('#obHhChoice').hidden = false; $('#obHhAdd').hidden = true; show('household'); }
    else { expandChannels(); show('welcome'); }
  }
  let household = [];
  function paintHousehold() {
    $('#obHhChips').innerHTML = household.map((n, i) => `<button type="button" class="ob-chip" data-hh="${i}" aria-label="${escapeHtml(t('ob.hhRemove', { name: n }))}">${escapeHtml(n)} <i aria-hidden="true">✕</i></button>`).join('');
    $('#obHhList').textContent = t('ob.hhList', { names: [name(), ...household].join(', ') });
  }
  function addHousehold() {
    const n = $('#obHhName').value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
    if (!n) { $('#obHhName').focus(); return; }
    if (![name(), ...household].some(x => x.toLowerCase() === n.toLowerCase())) household.push(n);
    $('#obHhName').value = ''; paintHousehold(); $('#obHhName').focus();
  }
  $('#obJustMe').addEventListener('click', () => { household = []; expandChannels(); show('welcome'); });
  $('#obHhYes').addEventListener('click', () => { $('#obHhChoice').hidden = true; $('#obHhAdd').hidden = false; paintHousehold(); $('#obHhName').focus(); });
  $('#obHhAddBtn').addEventListener('click', addHousehold);
  $('#obHhName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addHousehold(); } });
  $('#obHhChips').addEventListener('click', e => { const b = e.target.closest('[data-hh]'); if (!b) return; household.splice(Number(b.dataset.hh), 1); paintHousehold(); });
  $('#obHhNext').addEventListener('click', () => { if ($('#obHhName').value.trim()) addHousehold(); expandChannels(); show('welcome'); });
  async function activate() {
    const prev = read();
    const st = { name: name(), method, channels: CHANNELS.filter(c => picked.has(c)), activatedAt: new Date().toISOString(), newUser: mode === 'new',
      household: mode === 'new' ? household.slice() : (prev?.household || []) };
    write(st);
    // The owner keeps the first family profile under their own name; everyone they added gets their own promises.
    try {
      await sendJSON('PATCH', `/api/calm-contract/${PROFILE}/members/salma`, { name: st.name });
      for (const n of st.household) await postJSON(`/api/calm-contract/${PROFILE}/members`, { name: n });
    } catch {}
    MEMBER = 'salma'; try { localStorage.setItem('yumma-member', MEMBER); } catch {}
    nameChanged();
    const hello = t(st.newUser ? 'ob.hello' : 'ob.helloBack', { name: st.name });
    $('#obHello').textContent = hello;
    show('hello'); paintDevice();
    window.dispatchEvent(new CustomEvent('yumma:activated', { detail: st }));
    const holo = $('#obHelloHolo'); holo.classList.add('speaking');
    for (const line of Speech.sentences(hello)) { if (el.hidden) break; await Speech.speakLine(line, () => pulse(holo)); }
    holo.classList.remove('speaking');
    // In the Android app, Activate switches on the always-on check: Yumma then watches new message
    // notifications from the chosen apps, once the person allows notification access in Android settings.
    if (window.YummaNative) {
      try {
        if (typeof window.YummaNative.setChannels === 'function') window.YummaNative.setChannels(st.channels.join(','));
        window.YummaNative.setWatching(true);
        if (!window.YummaNative.listenerEnabled()) window.YummaNative.openListenerSettings();
      } catch {}
      try { paintDevice(); } catch {}
    }
  }
  el.addEventListener('click', e => {
    const go = e.target.closest('[data-ob-go]')?.dataset.obGo;
    if (go === 'new' || go === 'returning') return startVerify(go === 'new' ? 'new' : 'returning');
    if (go === 'sign') return show('sign');
    const m = e.target.closest('[data-ob-method]')?.dataset.obMethod; if (m) return verify(m);
  });
  $('#obChBtn').addEventListener('click', () => { const o = $('#obChList').hidden; $('#obChList').hidden = !o; $('#obChBtn').setAttribute('aria-expanded', String(o)); });
  const expandChannels = () => { $('#obChList').hidden = false; $('#obChBtn').setAttribute('aria-expanded', 'true'); };
  $('#obChList').addEventListener('change', e => {
    const c = e.target.dataset.ch; if (!c) return;
    if (c === '__all') picked = new Set(e.target.checked ? CHANNELS : []);
    else if (e.target.checked) picked.add(c); else picked.delete(c);
    paintList();
  });
  $('#obActivate').addEventListener('click', activate);
  $('#obStart').addEventListener('click', () => { Speech.cancel(); close(); goTab('home'); window.dispatchEvent(new CustomEvent('yumma:home')); });
  /** Used by the walk-through: the same taps a person makes, done for them. */
  async function auto() {
    open(true); await new Promise(r => setTimeout(r, 500));
    startVerify('new'); await new Promise(r => setTimeout(r, 700));
    await verify('uaepass'); await new Promise(r => setTimeout(r, 700));
    $('#obHhYes').click(); await new Promise(r => setTimeout(r, 500));
    $('#obHhName').value = 'Ahmed'; addHousehold(); await new Promise(r => setTimeout(r, 700));
    show('welcome'); await new Promise(r => setTimeout(r, 900));
    await activate();
  }
  let fromHome = false;
  function openChannels() { const st = read(); if (!st) return open(false); fromHome = true; expandChannels(); picked = new Set(st.channels); $('#obName').value = st.name; el.hidden = false; document.body.classList.add('onboarding'); mode = 'returning'; method = st.method; $('#obWelcomeTitle').textContent = t('ob.welcomeBackName', { name: st.name }); paintList(); show('welcome'); }
  return { state: read, summary, open, close, auto, openChannels, refresh() { if (!el.hidden) paintList(); } };
})();
// Every new visit opens on the Yumma landing screen, the way a banking app asks you to sign in each time it opens.
let unlocked = false; try { unlocked = sessionStorage.getItem('yumma-unlocked') === '1'; } catch {}
if (!Onboard.state() || (!NATIVE && !unlocked)) Onboard.open(false);
window.addEventListener('yumma:activated', () => { try { sessionStorage.setItem('yumma-unlocked', '1'); } catch {} });
paintDevice();

// A first message arrives on Salma's phone a few seconds after the app opens, once per session.
const autoDemo = (() => {
  let timer = null; let seen = false; try { seen = sessionStorage.getItem('yumma-first-message') === '1'; } catch {}
  const fire = () => { if (seen || NATIVE || document.body.classList.contains('touring') || document.body.classList.contains('story-on')) return; timer = setTimeout(() => { if (document.body.classList.contains('onboarding') || document.body.classList.contains('touring')) return; seen = true; try { sessionStorage.setItem('yumma-first-message', '1'); } catch {} const f = PRESET_TEXT[LANG === 'ar' ? 'family-new-number-ar' : 'family-new-number']; notify(f.text, f.from); }, 3500); };
  if (Onboard.state() && unlocked) fire(); else window.addEventListener('yumma:home', fire, { once: true });
  return { cancel() { clearTimeout(timer); seen = true; try { sessionStorage.setItem('yumma-first-message', '1'); } catch {} } };
})();

// ---------------------------------------------------------------- guided walk-through: Salma's story, then five steps, one at a time
const Tour = (() => {
  const story = $('#story'), card = $('#tour');
  if (!story || !card) return { start() {}, exit() {} };
  const STD = PROMISE_LIB.STANDARD_PROMISES.find(s => s.id === 'new-number');
  const FQ = { question: 'What did we call Grandma’s old green car?', answer: 'Turtle' };
  const SCAMMER_GUESS = 'Bluebird';
  const msg = () => PRESET_TEXT[LANG === 'ar' ? 'family-new-number-ar' : 'family-new-number'];
  const promiseText = () => PROMISE_LIB.textIn(STD, LANG);
  let active = false, step = 0, phase = 'act';

  async function say(text) { for (const line of Speech.sentences(text)) { if (!active) return; await Speech.speakLine(line); } }
  async function ensurePromise() {
    // The story is Salma's, so the walk-through always uses her promises.
    if (MEMBER !== 'salma') { MEMBER = 'salma'; try { localStorage.setItem('yumma-member', MEMBER); } catch {} }
    await loadPromises();
    if (promises.some(p => p.commitment === promiseText() && isOn(p))) return;
    await postJSON(`/api/calm-contract/${PROFILE}`, { contract: { commitment: promiseText(), triggers: STD.triggers, standardId: STD.id, device: 'all', selfAttestedCalm: true }, consent: { granted: true, purpose: 'Remind me of my own promise when a message pressures me' } });
    await loadPromises();
  }
  const TOUR_SAY = {
    family: 'Thank you, Salma. Whenever someone who sounds like family asks for money, I will ask them this question. And I will offer to call Omar for you.',
    finish: 'Well done, Salma. Your money stayed with you, and every decision was yours.'
  };
  function ensureContact() {
    try { if (!Contact.get()) localStorage.setItem(`yumma-contact:${MEMBER}`, JSON.stringify({ name: 'Omar (my son)', phone: '+971 50 000 0000' })); } catch {}
    try { Contact.paint(); } catch {}
  }
  async function ensureFamily() {
    const d = await (await fetch(`/api/family-check/${PROFILE}`)).json();
    const qs = d.questions || []; if (!qs.length || qs[qs.length - 1].question !== FQ.question) await postJSON(`/api/family-check/${PROFILE}`, { question: FQ, consent: { granted: true, purpose: 'Family verification against impersonation and cloned voices' } });
    await loadFamily();
  }
  function answerAsScammer() {
    const forms = $$('#chat .family-card form'); const f = forms[forms.length - 1];
    if (!f) return false;
    const deck = f.closest('.deck-row'); if (deck?.deckGo) deck.deckGo([...deck.querySelectorAll('.deck-slide')].indexOf(f.closest('.deck-slide')));
    f.querySelector('input').value = SCAMMER_GUESS;
    if (f.requestSubmit) f.requestSubmit(); else f.querySelector('button').click();
    return true;
  }

  const STEPS = [
    { title: 'Salma switches Yumma on',
      body: () => `<p>Salma downloads Yumma. On first open she signs on as a new user, with <b>UAE PASS</b> or her phone’s own <b>Face ID or fingerprint</b>.</p><p>Yumma asks whether anyone else uses the phone; Salma adds her husband Ahmed, so each of them keeps their own promises. Then Yumma greets her by name and shows the channels she will watch: WhatsApp, SMS, email, Telegram, Messenger, Instagram and anything Salma shares. All are on unless she switches one off. She taps <b>Activate</b>, and Yumma welcomes her the way a mother would.</p><p class="tour-small">On this judge link, UAE PASS and the biometric step are shown as a demonstration; no identity data is read.</p>`,
      look: 'Do it on the phone, or let the walk-through do it for you.', action: 'Set up Salma’s phone',
      run: async () => { await Onboard.auto(); } },
    { title: 'While calm, Salma makes a promise',
      body: () => `<p>On a quiet day, Salma chooses the promise she wants Yumma to keep for her:</p><p class="tq" dir="auto">${escapeHtml(quote(promiseText()))}</p><p>In the app she records it in her own voice. In this walk-through, Yumma reads it aloud.</p><p>On the same screen she can tick all ten suggested promises with Select all, add as many of her own as she likes, switch any off or back on later, and tap Save &amp; exit. Each family member, like her son Omar, keeps his own promises, on all his devices or on one phone.</p>`,
      look: 'The phone opens Salma’s promises.', action: 'Save Salma’s promise',
      run: async () => { await ensurePromise(); goTab('promises'); $('#tourAction').textContent = 'Yumma is reading it aloud…'; await say(promiseText()); } },
    { title: 'She sets a family question and who to call',
      body: () => `<p>A cloned voice can sound exactly like Omar. It cannot know what only the family knows, so Salma sets a question:</p><p class="tq">“${escapeHtml(FQ.question)}”</p><p>Yumma keeps only a salted hash of the answer, never the answer itself.</p><p>She also chooses who Yumma should offer to call in an emergency: <b>Omar</b>, with his number. It stays only on her phone.</p>`,
      look: 'The phone opens the Family screen.', action: 'Save the question and contact',
      run: async () => { await ensureFamily(); ensureContact(); goTab('family'); $('#tourAction').textContent = 'Yumma is speaking…'; await say(TOUR_SAY.family); } },
    { title: 'The scam message arrives',
      body: () => `<p>Days later, while Salma is busy, this arrives from a number she does not know:</p><p class="tq" dir="auto">${escapeHtml(quote(msg().text))}</p><p>It carries the signs scammers rely on: a new number, money today, and “don’t call”.</p>`,
      look: 'Then tap “Check with Yumma” on the phone, or use the button here.', action: 'Send the message to Salma’s phone',
      run: async () => { goTab('home'); notify(msg().text, msg().from); },
      action2: 'Check with Yumma', run2: () => $('#notifCheck').click() },
    { title: 'Yumma steps in',
      body: () => `<p>Yumma recognises the pattern and appears on Salma’s phone. She:</p><ul><li>names what she noticed: a new number, a money request and a request not to call</li><li>holds a <b>30-second calm pause</b>, so nothing can be rushed</li><li>plays back <b>Salma’s own promise</b></li><li>tells her to ask the caller the <b>family question</b></li></ul><p>Then her findings arrive in the chat as cards Salma can swipe through: the risk, her promise, the family question, and what she can do now, with a <b>Call Omar</b> button.</p><p>Yumma does not block, move money or call anyone herself. She gives Salma back her own judgement.</p>`,
      look: 'Listen to Yumma. The walk-through moves on when the pause ends.', wait: 'yumma:cards', waitLabel: 'Yumma is pausing with Salma…' },
    { title: 'Salma decides',
      body: () => `<p>Salma asks the caller the family question. A scammer can only guess.</p><p>Type a guess into the family question card on the phone, or let the walk-through answer as the scammer would: <b>“${SCAMMER_GUESS}”</b>.</p>`,
      look: 'The family question card is in the chat on the phone.', action: 'Answer as the caller would',
      run: async () => { if (!answerAsScammer()) throw new Error('The family question card is not on the phone yet.'); }, wait: 'yumma:family-result', waitLabel: 'Checking the answer…' }
  ];
  const FINISH = { title: 'Salma kept her money',
    body: () => `<p>The answer did not match, so Yumma told Salma to hang up. She tapped <b>Call Omar</b> and reached him on the number she already knows. He was fine; his phone had never broken.</p><p><b>No money left her account, and Salma made every decision herself.</b></p><p class="tour-next-h">Now try it yourself</p><div class="tour-links"><button type="button" class="secondary" data-tour-go="own">Send your own test message</button><button type="button" class="secondary" data-tour-go="trace">See each step Yumma took</button><button type="button" class="secondary" data-tour-go="arabic">Watch it in Arabic</button><button type="button" class="secondary" data-tour-go="again">Start again</button><button type="button" class="secondary" data-tour-go="feedback">Three taps of feedback</button></div>` };

  const btn = $('#tourAction'), back = $('#tourBack');
  function paint() {
    const s = STEPS[step] || FINISH; const fin = step >= STEPS.length;
    $('#tourCount').textContent = fin ? 'WALK-THROUGH COMPLETE' : `STEP ${step + 1} OF ${STEPS.length}`;
    $('#tourTitle').textContent = s.title;
    $('#tourBody').innerHTML = s.body();
    $('#tourLook').hidden = fin; $('#tourLookText').textContent = s.look || '';
    $$('#tourDots li').forEach((d, k) => { d.className = k < step ? 'done' : k === step ? 'on' : ''; });
    btn.hidden = fin;
    if (phase === 'act') { btn.disabled = false; btn.textContent = s.action; }
    else if (phase === 'act2') { btn.disabled = false; btn.textContent = s.action2; }
    else if (phase === 'wait') { btn.disabled = true; btn.textContent = s.waitLabel || 'Working…'; }
    else { btn.disabled = false; btn.textContent = step + 1 < STEPS.length ? `Next: ${STEPS[step + 1].title}` : 'See how it ends'; }
    back.hidden = fin || step <= 1 || step > 3; back.disabled = phase === 'wait';
  }
  function go(i) { step = i; const s = STEPS[i]; if (i >= 1) { Speech.cancel(); Onboard.close(); } phase = !s ? 'done' : s.action ? 'act' : s.wait ? 'wait' : 'next'; paint(); card.scrollTop = 0; if (!s) say(TOUR_SAY.finish); }
  btn.addEventListener('click', async () => {
    const s = STEPS[step]; if (!s) return;
    if (phase === 'next') return go(step + 1);
    if (phase === 'act2') { phase = 'wait'; paint(); s.run2(); return; }
    if (phase !== 'act') return;
    btn.disabled = true; btn.textContent = 'Working…';
    try { await s.run(); }
    catch (e) { phase = 'act'; paint(); $('#tourBody').insertAdjacentHTML('beforeend', `<p class="tour-err">${escapeHtml(e.message)}</p>`); return; }
    if (!active || STEPS[step] !== s) return;
    phase = s.action2 ? 'act2' : s.wait ? 'wait' : 'next'; paint();
  });
  back.addEventListener('click', () => { if (step > 0) { Speech.cancel(); go(step - 1); } });
  // The phone can move the story on by itself: a tap on “Check with Yumma”, the end of the pause, an answer typed on the phone.
  window.addEventListener('yumma:activated', () => { if (active && step === 0 && phase === 'act') { phase = 'next'; paint(); } });
  window.addEventListener('yumma:check', e => { if (active && step === 3 && e.detail?.forwarded) go(4); });
  window.addEventListener('yumma:cards', () => { if (active && step === 4) { phase = 'next'; paint(); } });
  window.addEventListener('yumma:family-result', () => { if (active && step === 5) { phase = 'next'; paint(); } });
  card.addEventListener('click', e => {
    const k = e.target.closest('[data-tour-go]')?.dataset.tourGo; if (!k) return;
    if (k === 'again') return start();
    exit();
    if (k === 'feedback') { goTab('chat'); feedbackOffered = false; offerFeedback(); return; }
    if (k === 'own') { $('#hood').classList.add('open'); goTab('home'); setTimeout(() => { $('#customMsg').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#customMsg').focus(); }, 300); }
    if (k === 'trace') { $('#hood').classList.add('open'); setTimeout(() => $('#liveTrace').scrollIntoView({ behavior: 'smooth', block: 'start' }), 300); }
    if (k === 'arabic') { if (LANG !== 'ar') $('#langBtn').click(); setTimeout(() => { goTab('home'); const m = PRESET_TEXT['family-new-number-ar']; notify(m.text, m.from); }, 900); }
  });

  function start() {
    try { autoDemo.cancel(); } catch {} hideNotif(); Speech.cancel();
    story.hidden = true; document.body.classList.remove('story-on');
    active = true; document.body.classList.add('touring'); card.hidden = false; Onboard.open(true); go(0);
    try { sessionStorage.setItem('yumma-tour', 'seen'); } catch {}
    card.focus?.(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function exit() {
    active = false; card.hidden = true; document.body.classList.remove('touring');
    story.hidden = true; document.body.classList.remove('story-on');
    try { sessionStorage.setItem('yumma-tour', 'seen'); } catch {}
  }
  $('#tourStart').addEventListener('click', start);
  $('#tourSkip').addEventListener('click', exit);
  $('#tourExit').addEventListener('click', () => { Speech.cancel(); exit(); });
  $('#tourAgain').addEventListener('click', start);

  // First visit: Salma's story comes first (not inside the Android app, and not when ?explore is in the link).
  let seen = false; try { seen = sessionStorage.getItem('yumma-tour') === 'seen'; } catch {}
  document.documentElement.classList.remove('story-first');
  if (!NATIVE && !seen && !/[?&]explore\b/.test(location.search)) {
    try { autoDemo.cancel(); } catch {}
    story.hidden = false; document.body.classList.add('story-on'); hydrateIcons(story);
    setTimeout(() => $('#tourStart').focus(), 50);
  }
  function showStory() { story.hidden = false; document.body.classList.add('story-on'); hydrateIcons(story); setTimeout(() => $('#tourStart').focus(), 50); }
  $('#obHow')?.addEventListener('click', showStory);
  hydrateIcons(card);
  return { start, exit, showStory };
})();
