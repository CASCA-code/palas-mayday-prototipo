import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
PRE = sys.argv[2] if len(sys.argv) > 2 else ""
OUT = "/workspace/mayday/prototipo/capturas/ui_c_" + PRE
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        page = await ctx.new_page(); errs = []
        page.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        await page.goto(BASE + "palas-lab/index.html?demo=1"); await page.wait_for_timeout(3000)
        print("visibles:", await page.evaluate("[].slice.call(document.querySelectorAll('main section, main > div')).filter(function(e){return !e.hidden && e.offsetParent}).map(function(e){return e.id}).join(',')"))
        await page.screenshot(path=OUT + "lab_reporte.png")
        await page.screenshot(path=OUT + "lab_reporte_completo.png", full_page=True)
        ups = await page.evaluate("[].slice.call(document.querySelectorAll('body *')).filter(function(e){return e.children.length==0 && getComputedStyle(e).textTransform=='uppercase' && e.textContent.trim() && e.offsetParent}).map(function(e){return e.className+':'+e.textContent.trim()})")
        print("uppercase:", ups)
        print("fuente:", await page.evaluate("getComputedStyle(document.body).fontFamily"))
        print("ERRORES:", errs[:10])
        await b.close()
asyncio.run(main())
