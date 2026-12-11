# Accessibility check for Yumma's phone screens (English and Arabic, desktop and phone sizes).
# Needs: pip install playwright pillow && playwright install chromium && npm install axe-core@4
# Run:   node src/server.js  (in another window), then  python3 evaluation/accessibility/run_axe.py http://localhost:4173/
"""Run axe-core (WCAG 2.0/2.1/2.2 A and AA rules) on every Yumma screen, in English and Arabic.
Writes a JSON summary and prints the violations."""
import asyncio, json, sys
from playwright.async_api import async_playwright

import os
AXE = os.environ.get('AXE_PATH', 'node_modules/axe-core/axe.min.js')  # npm install axe-core@4
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'axe-results.json'
TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async def axe(page, label, results):
    await page.add_script_tag(path=AXE)
    r = await page.evaluate("""async tags => {
        const r = await axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'passes', 'incomplete'] });
        return { violations: r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map(n => ({ target: n.target.join(' '), summary: n.failureSummary, html: n.html.slice(0, 160) })) })),
                 passes: r.passes.length, incomplete: r.incomplete.map(v => ({ id: v.id, nodes: v.nodes.length, targets: v.nodes.map(n => n.target.join(' ')), messages: [...new Set(v.nodes.map(n => (n.any[0] || {}).message || ''))].slice(0, 4) })) };
    }""", TAGS)
    cc = next((i for i in r['incomplete'] if i['id'] == 'color-contrast'), None)
    r['measured'] = await measure(page, cc['targets'] if cc else [])
    results.append({ 'screen': label, **r })
    m = r['measured']; low = [x for x in m if not x['ok']]
    print(f"{label:38s} violations={len(r['violations'])} passes={r['passes']} review={sum(i['nodes'] for i in r['incomplete'])} measured={len(m)} below={len(low)}")
    for x in low[:8]: print(f"   ! contrast {x['ratio']:.2f} < {x['need']} :: {x['target'][:70]} :: {x['text'][:40]}")
    for i in r['incomplete']:
        if i['id'] != 'color-contrast': print(f"   ? {i['id']}: {i['targets'][:4]} {i['messages'][:2]}")
    for v in r['violations']:
        print(f"   - {v['id']} ({v['impact']}): {v['help']}")
        for n in v['nodes'][:6]:
            print(f"       {n['target']} :: {n['html'][:110]}")

async def measure(page, targets):
    """Estimate each element's real background from the screenshot and compute the WCAG contrast ratio."""
    from PIL import Image
    import io
    if not targets: return []
    shot = Image.open(io.BytesIO(await page.screenshot())).convert('RGB')
    W, H = shot.size
    info = await page.evaluate("""ts => ts.map(t => { const el = document.querySelector(t); if (!el) return null;
        const b0 = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        // measure only the part a person can see: clip to every scrolling or clipping ancestor
        let L = b0.left, T = b0.top, R = b0.right, B = b0.bottom;
        for (let e = el.parentElement; e; e = e.parentElement) { const s = getComputedStyle(e); if (/(auto|scroll|hidden)/.test(s.overflowX + s.overflowY)) { const q = e.getBoundingClientRect(); L = Math.max(L, q.left); T = Math.max(T, q.top); R = Math.min(R, q.right); B = Math.min(B, q.bottom); } }
        const b = { left: L, top: T, right: R, bottom: B, width: Math.max(0, R - L), height: Math.max(0, B - T) };
        const cx = Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2));
        const top = document.elementFromPoint(cx, cy);
        const vis = b.width > 0 && b.height > 0 && b.bottom > 0 && b.right > 0 && b.top < innerHeight && b.left < innerWidth && cs.visibility !== 'hidden' && !!top && (el.contains(top) || top.contains(el));
        let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
        const txt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
        return { t, x: b.left, y: b.top, w: b.width, h: b.height, vis, color: cs.color, size: parseFloat(cs.fontSize), weight: parseInt(cs.fontWeight), opacity: o, text: txt || el.textContent.trim().slice(0, 40) }; })""", targets)
    def rgb(c):
        import re
        v = [float(x) for x in re.findall(r'[\d.]+', c)]
        return (v[0], v[1], v[2], v[3] if len(v) > 3 else 1.0)
    def lum(c):
        def ch(x):
            x /= 255; return x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4
        return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])
    out = []
    for i in info:
        if not i or not i['vis'] or not i['text'] or i['opacity'] < 0.05: continue
        x0, y0 = max(0, int(i['x'])), max(0, int(i['y'])); x1, y1 = min(W, int(i['x'] + i['w'])), min(H, int(i['y'] + i['h']))
        if x1 - x0 < 2 or y1 - y0 < 2: continue
        crop = shot.crop((x0, y0, x1, y1))
        fg = rgb(i['color'])
        # background: the most common colour in the box that is far from the text colour
        px = list(crop.get_flattened_data()) if hasattr(crop, 'get_flattened_data') else list(crop.getdata())
        far = [p for p in px if sum(abs(p[k] - fg[k]) for k in range(3)) > 90] or px
        from collections import Counter
        q = Counter((p[0] // 8, p[1] // 8, p[2] // 8) for p in far).most_common(1)[0][0]
        group = [p for p in far if (p[0] // 8, p[1] // 8, p[2] // 8) == q]
        bg = tuple(sum(p[k] for p in group) / len(group) for k in range(3))
        a = fg[3] * i['opacity']
        fgc = tuple(fg[k] * a + bg[k] * (1 - a) for k in range(3))
        L1, L2 = lum(fgc), lum(bg)
        ratio = (max(L1, L2) + 0.05) / (min(L1, L2) + 0.05)
        large = i['size'] >= 24 or (i['size'] >= 18.66 and i['weight'] >= 700)
        need = 3.0 if large else 4.5
        out.append({ 'target': i['t'], 'text': i['text'], 'ratio': round(ratio, 2), 'need': need, 'ok': ratio >= need - 0.05, 'size': i['size'] })
    return out

async def walk(p, lang, results, vw=1280, vh=900, tag=''):
    b = await p.chromium.launch()
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, bypass_csp=True, is_mobile=vw < 500, has_touch=vw < 500)
    page = await ctx.new_page()
    await page.add_init_script("try{sessionStorage.setItem('yumma-first-message','1');sessionStorage.setItem('yumma-tour','seen');localStorage.setItem('yumma-voice','off');localStorage.setItem('yumma-lang','%s');localStorage.removeItem('yumma-setup');}catch(e){}" % lang)
    await page.goto(BASE)
    await page.wait_for_timeout(300)
    # start each run with no saved promises
    await page.evaluate("""async () => { const d = await (await fetch('/api/calm-contract/salma-demo')).json();
      for (const c of d.contracts || []) await fetch('/api/calm-contract/salma-demo/' + c.id, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ consent: { granted: true, purpose: 'reset' } }) }); }""")
    await page.reload()
    await page.wait_for_timeout(700)
    L = lang.upper() + tag
    # first open: sign on, confirm, choose channels, activate (v2.10.0)
    await axe(page, f'{L} set-up: sign on', results)
    await page.click('[data-ob-go=new]'); await page.wait_for_timeout(300)
    await axe(page, f'{L} set-up: confirm it is you', results)
    await page.click('[data-ob-method=uaepass]'); await page.wait_for_timeout(2800)
    await page.click('#obHhYes'); await page.fill('#obHhName', 'Ahmed'); await page.click('#obHhAddBtn'); await page.wait_for_timeout(300)
    await axe(page, f'{L} set-up: anyone else on this phone', results)
    await page.click('#obHhNext'); await page.wait_for_timeout(300)
    await page.click('#obChBtn'); await page.wait_for_timeout(300)
    await axe(page, f'{L} set-up: welcome and channels', results)
    await page.click('#obActivate'); await page.wait_for_timeout(600)
    await axe(page, f'{L} set-up: Yumma is on', results)
    await page.click('#obStart'); await page.wait_for_timeout(500)
    await axe(page, f'{L} home', results)
    await page.click('.tabbar button[data-tab=promises]'); await page.wait_for_timeout(400)
    await page.click('#selectAll'); await page.wait_for_timeout(1500)
    await page.click('#prTabOwn')
    await page.fill('#promiseOwnText', 'I will never lend money without asking my sister first.' if lang == 'en' else 'لن أُقرض المال أبداً قبل أن أسأل أختي.')
    await page.click('#savePromise'); await page.wait_for_timeout(700)
    await page.click('#promiseList .pr-item [data-toggle]'); await page.wait_for_timeout(600)
    await page.click('#promiseList .pr-item .pr-more summary'); await page.click('#addMemberBtn'); await page.wait_for_timeout(200)
    await axe(page, f'{L} promises (all on, own added, one off)', results)
    await page.click('.tabbar button[data-tab=family]'); await page.click('#screen-family summary')
    await page.fill('#familyQuestion', 'What did we eat at Eid?' if lang == 'en' else 'ماذا أكلنا في العيد؟')
    await page.fill('#familyAnswer', 'Machboos'); await page.check('#familyConsent'); await page.click('#saveFamily')
    await page.wait_for_timeout(600)
    await axe(page, f'{L} family question', results)
    # v2.10.0: the emergency contact Yumma offers to call
    await page.click('#ecEdit'); await page.wait_for_timeout(300)
    await page.fill('#ecName', 'Omar (my son)' if lang == 'en' else 'عمر (ابني)'); await page.fill('#ecPhone', '+971 50 123 4567')
    await axe(page, f'{L} emergency contact', results)
    await page.click('#ecSave'); await page.wait_for_timeout(300)
    await page.click('.tabbar button[data-tab=home]')
    await page.evaluate("notify(PRESET_TEXT['family-new-number'].text, PRESET_TEXT['family-new-number'].from)")
    await page.wait_for_timeout(700)
    await axe(page, f'{L} incoming message', results)
    await page.click('#notifCheck'); await page.wait_for_timeout(1900)
    if await page.evaluate("!document.querySelector('#holoOverlay').hidden"):
        await axe(page, f'{L} Yumma steps in (overlay)', results)
        # v2.9.0: on a high-risk message Continue unlocks after the 30-second calm pause, or the overlay closes itself.
        await page.wait_for_function("() => document.querySelector('#holoOverlay').hidden || !document.querySelector('#ovContinue').disabled", timeout=90000)
        if await page.evaluate("!document.querySelector('#holoOverlay').hidden"): await page.click('#ovContinue')
    await page.wait_for_timeout(1500)
    await page.wait_for_function("document.querySelectorAll('.card').length >= 3", timeout=20000)
    await axe(page, f'{L} chat with swipeable risk, promise, family and next-step cards', results)
    if await page.is_visible('#hoodBtnHdr'):
        await page.click('#hoodBtnHdr'); await page.wait_for_timeout(500)
        await axe(page, f'{L} judges panel open', results)
        await page.click('#hoodClose'); await page.wait_for_timeout(400)
    await page.click('#textSize'); await page.wait_for_timeout(300)
    await axe(page, f'{L} larger text', results)
    await b.close()

async def tour_walk(p, results, vw=1280, vh=900, tag=''):
    """Salma's story and the six-step guided walk-through, as a judge first meets them."""
    b = await p.chromium.launch()
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, bypass_csp=True, is_mobile=vw < 500, has_touch=vw < 500)
    page = await ctx.new_page()
    await page.add_init_script("try{localStorage.setItem('yumma-voice','off');localStorage.setItem('yumma-lang','en');}catch(e){}")
    await page.goto(BASE)
    await page.evaluate("""async () => { for (const [u, k] of [['/api/calm-contract/salma-demo', 'contracts'], ['/api/family-check/salma-demo', 'questions']]) {
      const d = await (await fetch(u)).json();
      for (const c of d[k] || []) await fetch(u + '/' + c.id, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ consent: { granted: true, purpose: 'reset' } }) }); } }""")
    await page.reload(); await page.wait_for_timeout(700)
    L = 'EN' + tag
    await axe(page, f'{L} story (landing)', results)
    await page.click('#tourStart'); await page.wait_for_timeout(500)
    async def next_ready(prefix, timeout=90000):
        await page.wait_for_function("p => { const b = document.querySelector('#tourAction'); return b && !b.disabled && b.textContent.startsWith(p); }", arg=prefix, timeout=timeout)
    await axe(page, f'{L} walk-through 1: switch Yumma on', results)
    await page.click('#tourAction'); await next_ready('Next')
    await page.click('#tourAction'); await page.wait_for_timeout(300)
    for i, label in enumerate(['promise', 'family question', 'message arrives']):
        await axe(page, f'{L} walk-through {i + 2}: {label}', results)
        await page.click('#tourAction')
        await next_ready('Check with Yumma' if i == 2 else 'Next')
        if i < 2: await page.click('#tourAction'); await page.wait_for_timeout(300)
    await page.click('#tourAction'); await page.wait_for_timeout(1900)
    await axe(page, f'{L} walk-through 5: Yumma steps in', results)
    await next_ready('Next', 120000)
    await page.click('#tourAction'); await page.wait_for_timeout(400)
    await axe(page, f'{L} walk-through 6: Salma decides', results)
    await page.click('#tourAction'); await next_ready('See how')
    await page.click('#tourAction'); await page.wait_for_timeout(400)
    await axe(page, f'{L} walk-through complete', results)
    await b.close()

async def main():
    results = []
    async with async_playwright() as p:
        await tour_walk(p, results)
        await tour_walk(p, results, 390, 844, ' phone')
        for lang in ['en', 'ar']:
            await walk(p, lang, results)
            await walk(p, lang, results, 390, 844, ' phone')
    json.dump(results, open(OUT, 'w'), ensure_ascii=False, indent=1)
    total = sum(len(r['violations']) for r in results)
    meas = [m for r in results for m in r['measured']]
    print('TOTAL violations:', total, 'across', len(results), 'screens; contrast measured on', len(meas), 'text elements;', sum(1 for m in meas if not m['ok']), 'below the WCAG AA ratio')

asyncio.run(main())
