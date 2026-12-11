'use strict';
// The Arabic phone screens: every label has an Arabic version, every standard promise has Arabic wording,
// and choosing Arabic changes only the words of Yumma's reply, never the risk or the decision.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const I18N = require('../public/i18n.js');
const { STANDARD_PROMISES, textIn } = require('../public/standard-promises.js');
const { runSalmaJourney } = require('../src/agent');
const { CalmContractStore } = require('../src/calm-contract');

const ARABIC = /[؀-ۿ]/;

test('every English label on the phone has an Arabic version', () => {
  const en = Object.keys(I18N.STR.en), ar = new Set(Object.keys(I18N.STR.ar));
  const missing = en.filter(k => !ar.has(k));
  assert.deepEqual(missing, [], 'labels without Arabic');
  const extra = [...ar].filter(k => !(k in I18N.STR.en));
  assert.deepEqual(extra, [], 'Arabic labels with no English');
  // Placeholders such as {n} must survive translation, or numbers and names would vanish.
  for (const k of en) {
    const vars = s => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
    assert.equal(vars(I18N.STR.ar[k]), vars(I18N.STR.en[k]), `placeholders in ${k}`);
  }
  // Arabic labels are in Arabic (a few are deliberately English: the switch back and the judges' button).
  const english = new Set(['aria.lang', 'lang.button', 'aria.judges', 'judges']);
  for (const k of en) if (!english.has(k)) assert.match(I18N.STR.ar[k], ARABIC, `${k} should be Arabic`);
});

test('every label key used by the phone screens exists', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  const keys = new Set();
  for (const m of html.matchAll(/data-i18n(?:-ph|-aria)?="([^"]+)"/g)) keys.add(m[1]);
  for (const m of js.matchAll(/\bt\('([a-zA-Z]+\.[a-zA-Z_]+)'/g)) keys.add(m[1]);
  for (const m of js.matchAll(/'((?:say|sug|state|dev|pr|rec|fam|fb|home|card|aria|chat)\.[a-zA-Z_]+)'/g)) keys.add(m[1]);
  assert.ok(keys.size > 60, `found ${keys.size} keys`);
  const missing = [...keys].filter(k => !(k in I18N.STR.en));
  assert.deepEqual(missing, []);
});

test('the language table fills in names and numbers', () => {
  const t = I18N.make('ar');
  assert.equal(t('pr.counter', { i: 2 }), 'الوعد 2');
  assert.equal(t('pr.stdCount', { n: 4, total: 10 }), '4 من 10 مفعّلة');
  assert.equal(I18N.make('en')('ov.risk', { level: 'HIGH', score: 92 }), 'HIGH RISK · 92/100');
  assert.equal(I18N.make('fr')('tab.home'), 'Home', 'unknown languages fall back to English');
  assert.equal(I18N.LEVEL.ar.HIGH, 'مرتفع');
  for (const p of ['PAUSE_AND_PROTECT', 'VERIFY', 'GENTLE_REMINDER', 'INFORMATIONAL']) assert.match(I18N.POSTURE.ar[p], ARABIC);
});

test('every warning sign the agent can name has an Arabic name', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'agent.js'), 'utf8');
  const block = src.slice(src.indexOf('const factors = ['), src.indexOf('];', src.indexOf('const factors = [')));
  const reasons = [...block.matchAll(/\['\w+', \d+, '([^']+)'\]/g)].map(m => m[1]);
  assert.ok(reasons.length >= 16);
  for (const r of reasons) assert.match(I18N.SIGN_AR[r] || '', ARABIC, r);
});

test('every standard promise has Arabic wording in the first person', () => {
  for (const p of STANDARD_PROMISES) {
    assert.match(p.textAr, /^لن /, p.id);
    assert.ok(p.textAr.length <= 160, p.id);
    assert.equal(textIn(p, 'ar'), p.textAr);
    assert.equal(textIn(p, 'en'), p.text);
    assert.ok(p.triggers.some(w => ARABIC.test(w)), `${p.id} needs Arabic reminder words`);
  }
});

test('a promise saved in Arabic comes back for an Arabic scam message, and not for ordinary ones', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yumma-ar-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const store = new CalmContractStore(path.join(dir, 'c.json'));
  const consent = { granted: true, purpose: 'Remind me of my own promise when a message pressures me' };
  const SAMPLES = {
    'otp-pressure': 'أرسلي رمز التحقق الآن، الأمر عاجل',
    'remote-app': 'ثبتي تطبيق أني ديسك وشاركي شاشتك معي',
    'id-card': 'أرسلي صورة الهوية ورقم البطاقة لتفعيل حسابك',
    'met-online': 'حبيبتي، اشتري لي بطاقات هدايا لأزورك',
    'new-number': 'مرحبا ماما، هذا رقمي الجديد'
  };
  for (const [id, message] of Object.entries(SAMPLES)) {
    const p = STANDARD_PROMISES.find(x => x.id === id);
    store.create('ar-' + id, { commitment: p.textAr, triggers: p.triggers, selfAttestedCalm: true }, consent);
    const m = store.match('ar-' + id, message);
    assert.equal(m.length, 1, `${id} should be recalled by: ${message}`);
    assert.equal(m[0].commitment, p.textAr, 'the promise comes back in the words the person saved');
  }
  for (const id of Object.keys(SAMPLES)) {
    for (const ordinary of ['هل ما زلنا على موعد العشاء يوم الجمعة؟', 'تم إيداع راتبك في حسابك.', 'موعد طبيب الأسنان غداً الساعة 10.']) {
      assert.equal(store.match('ar-' + id, ordinary).length, 0, `${id} should stay quiet for: ${ordinary}`);
    }
  }
});

test('choosing Arabic changes only the words of the reply, never the decision', () => {
  const messages = [
    'Someone claiming to be bank support urgently says my account will be blocked unless I read out the one-time password they just sent me.',
    "Hi Mum, it's me. My phone broke so this is my new number. I need AED 4,000 sent today. Please don't call.",
    'Can you explain what a bank statement is and how I can read the transactions?',
    'البنك يقول إن حسابي سيتم حظره إذا لم أحوّل المال فوراً ولا تخبر أحداً'
  ];
  for (const m of messages) {
    const plain = runSalmaJourney(m, { familyQuestions: [{ id: 'q1', question: 'What did we eat at Eid?' }] });
    const ar = runSalmaJourney(m, { familyQuestions: [{ id: 'q1', question: 'What did we eat at Eid?' }], replyLanguage: 'ar' });
    const en = runSalmaJourney(m, { familyQuestions: [{ id: 'q1', question: 'What did we eat at Eid?' }], replyLanguage: 'en' });
    for (const other of [ar, en]) {
      assert.equal(other.risk.level, plain.risk.level, m);
      assert.equal(other.risk.score, plain.risk.score, m);
      assert.equal(other.policy.decision, plain.policy.decision, m);
      assert.equal(other.protectionPlan.posture, plain.protectionPlan.posture, m);
      assert.equal(other.familyCheck.applies, plain.familyCheck.applies, m);
      assert.equal(other.protectionPlan.authorizationGranted, false);
      assert.equal(other.protectionPlan.externalActionTaken, false);
    }
    assert.match(ar.response, ARABIC, 'Arabic reply');
    assert.match(ar.protectionPlan.nextStep, ARABIC, 'Arabic next step');
    assert.doesNotMatch(en.response.replace(/“[^”]*”/g, ''), ARABIC, 'English reply');
    assert.equal(plain.request.replyLanguage, plain.request.detectedLanguage, 'by default Yumma replies in the message’s language');
  }
});

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer(); s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(e => e ? reject(e) : resolve(port)); });
  });
}

test('HTTP: the Arabic app gets Arabic replies, Arabic follow-ups, and the same decision', async t => {
  const port = await freePort(); const base = `http://127.0.0.1:${port}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yumma-ar-http-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
    cwd: path.join(__dirname, '..'), env: { ...process.env, PORT: String(port), YUMMA_DATA_DIR: dir, OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '' }, stdio: 'ignore'
  });
  t.after(() => { if (child.exitCode === null) child.kill('SIGTERM'); fs.rmSync(dir, { recursive: true, force: true }); });
  const deadline = Date.now() + 8000;
  for (;;) {
    try { if ((await fetch(`${base}/api/health`)).ok) break; } catch {}
    if (Date.now() > deadline) throw new Error('server did not start');
    await new Promise(r => setTimeout(r, 100));
  }
  const post = body => fetch(`${base}/api/conversation`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
  const message = 'A caller claiming to be my bank says my account will be blocked unless I transfer my savings immediately. They told me not to tell anyone.';
  const arSession = randomUUID();
  const english = await post({ message, sessionId: randomUUID() });
  const arabic = await post({ message, sessionId: arSession, replyLanguage: 'ar' });
  assert.equal(arabic.assessment.risk.level, english.assessment.risk.level);
  assert.equal(arabic.assessment.protectionPlan.posture, english.assessment.protectionPlan.posture);
  assert.match(arabic.conversation.explanation, ARABIC);
  assert.match(arabic.assessment.protectionPlan.ifAlreadyActed, ARABIC);
  assert.doesNotMatch(english.conversation.explanation, ARABIC);
  assert.equal(arabic.safeguards.authorizationGranted, false);
  const why = await post({ message: 'لماذا هذا خطر؟', sessionId: arSession, replyLanguage: 'ar' });
  assert.equal(why.isFollowUp, true);
  assert.match(why.conversation.explanation, /علامات تحذير|علامتا تحذير/);
  const odd = await post({ message, sessionId: randomUUID(), replyLanguage: 'klingon' });
  assert.doesNotMatch(odd.conversation.explanation, ARABIC, 'an unknown language choice is ignored');
});
