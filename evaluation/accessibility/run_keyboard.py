"""Keyboard check: Tab through the phone in English and Arabic; every stop must show a visible focus outline,
and the language switch, tabs, promise and family controls must all be reachable without a mouse."""
import asyncio, json, sys
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173/'
from playwright.async_api import async_playwright
async def run(p, lang):
    b = await p.chromium.launch(); page = await (await b.new_context(viewport={'width': 1280, 'height': 900})).new_page()
    await page.add_init_script("try{sessionStorage.setItem('yumma-first-message','1');sessionStorage.setItem('yumma-tour','seen');localStorage.setItem('yumma-voice','off');localStorage.setItem('yumma-lang','%s')}catch(e){}" % lang)
    await page.goto(BASE); await page.wait_for_timeout(800)
    seen, nofocus = [], []
    for _ in range(80):
        await page.keyboard.press('Tab')
        info = await page.evaluate("""() => { const el = document.activeElement; if (!el || el === document.body) return null;
          const cs = getComputedStyle(el); const name = el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30) || el.id || el.tagName;
          return { id: el.id || el.dataset.tab || el.dataset.go || el.tagName.toLowerCase(), name, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 1, inPhone: !!el.closest('#phone') }; }""")
        if not info: continue
        key = info['id'] + '|' + info['name']
        if key in [s['key'] for s in seen]: break
        seen.append({ 'key': key, **info })
        if not info['outline']: nofocus.append(key)
    await b.close()
    ids = [s['id'] for s in seen]
    need = ['langBtn', 'textSize', 'voiceToggle', 'home', 'chat', 'promises', 'family']
    missing = [n for n in need if n not in ids]
    print(lang, 'tab stops:', len(seen), '| without visible focus:', nofocus, '| key controls missing:', missing)
    return { 'lang': lang, 'stops': len(seen), 'noVisibleFocus': nofocus, 'missing': missing }
async def main():
    async with async_playwright() as p:
        out = [await run(p, 'en'), await run(p, 'ar')]
    json.dump(out, open('keyboard-results.json', 'w'), ensure_ascii=False, indent=1)
asyncio.run(main())
