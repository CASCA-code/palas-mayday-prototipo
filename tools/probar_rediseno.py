import asyncio, sys, json
from playwright.async_api import async_playwright
BASE = "http://127.0.0.1:8765/"; OUT = "/workspace/mayday/prototipo/capturas/"
async def cerrar_hojas(page):
    for sel in [".hoja button"]:
        btns = await page.query_selector_all(sel)
        for b in btns:
            if await b.is_visible():
                t = (await b.text_content()).strip()
                if any(w in t.lower() for w in ["acept", "continuar", "entendido", "de acuerdo"]):
                    await b.click(); await page.wait_for_timeout(300); return t
    return None
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        page = await ctx.new_page(); errs = []
        page.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type in ("error","warning") else None)
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        await page.goto(BASE + "palas-lab/index.html"); await page.evaluate("localStorage.clear()")
        await page.goto(BASE + "palas-lab/index.html?demo=1"); await page.wait_for_timeout(2500)
        await page.evaluate("document.querySelector('#r-enviar').click()")
        await page.goto(BASE + "mayday-app/index.html"); await page.wait_for_timeout(1500)
        await page.screenshot(path=OUT + "despues_app_inicio.png")
        await page.screenshot(path=OUT + "despues_app_inicio_completo.png", full_page=True)
        txt = await page.evaluate("document.body.innerText")
        print("menciones en UI inicio:", [w for w in ["PALAS","Palas","MAYDAY","laboratorio","Laboratorio"] if w in txt])
        await page.evaluate('document.querySelector("#h-trans").value="escribir"')
        await page.click("#h-empezar"); await page.wait_for_timeout(800)
        if await page.query_selector(".hoja [data-aviso]"):
            await page.screenshot(path=OUT + "despues_app_consentimiento.png")
            print("hoja texto:", " ".join((await page.text_content(".hoja")).split())[:900])
            await page.check(".hoja [data-aviso]"); await page.check(".hoja [data-audio]")
        print("hoja:", await cerrar_hojas(page))
        await page.wait_for_timeout(500)
        tipos = []
        for k in range(10):
            t = (await page.text_content("#e-tipo")).strip(); tipos.append(t)
            if await page.is_visible("#e-play"):
                await page.click("#e-play"); await page.wait_for_timeout(1200)
            await page.screenshot(path=OUT + "despues_app_ejercicio_%d.png" % k, full_page=False)
            if await page.is_visible("#e-opciones"):
                await page.click("#e-opciones button >> nth=0")
            else:
                await page.evaluate("(function(){var d=document.querySelector('details.escribir'); if(d) d.open=true;})()")
                if not await page.is_visible("#e-texto"): print("  e-texto no visible en", k)
                await page.fill("#e-texto", await page.evaluate("(function(){var pl=MAYDAY_APP.plan();var k=pl.findIndex(function(x){return true}); var tp=document.querySelector('#e-tipo').textContent; return '';})()") or "x")
                # use JS to submit a plausible answer
                await page.evaluate("""(function(){var tp=document.querySelector('#e-tipo').textContent;})()""")
                ans = await page.evaluate("""(function(){
                  var plan = MAYDAY_APP.plan(); var tipo = document.querySelector('#e-tipo').textContent;
                  return null; })()""")
                await page.evaluate("""(function(){ var t=document.querySelector('#e-texto'); if(!t.value) t.value='roger'; })()""")
                await page.click("#e-enviar")
            await page.wait_for_timeout(300)
            fb = await page.text_content("#e-fb")
            print(k, t, "|", " ".join(fb.split())[:160])
            if k in (0,1,3,5,7): await page.screenshot(path=OUT + "despues_app_feedback_%d.png" % k, full_page=True)
            await page.click("#e-sig"); await page.wait_for_timeout(300)
        print("tipos:", tipos)
        await page.screenshot(path=OUT + "despues_app_fin.png", full_page=True)
        txt = await page.evaluate("document.body.innerText")
        print("menciones en UI fin:", [w for w in ["PALAS","Palas","MAYDAY"] if w in txt])
        rp = await page.evaluate("localStorage.getItem('MAYDAY_APP_repaso')"); print("repaso:", (rp or '')[:700])
        await page.click("#f-inicio"); await page.wait_for_timeout(500)
        print("meta:", await page.text_content("#h-meta"), "| repaso:", " ".join((await page.text_content("#h-repaso")).split()))
        await page.screenshot(path=OUT + "despues_app_inicio_tras_sesion.png", full_page=True)
        await page.goto(BASE + "mayday-app/index.html?auto=1&go=1"); await page.wait_for_selector("#fin:not([hidden])", timeout=90000)
        print("auto fin:", " ".join((await page.text_content("#f-resumen")).split())[:200])
        print("ERRORES:", errs[:12])
        await b.close()
asyncio.run(main())
