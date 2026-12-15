# Capturas 390x844 del estilo C. Uso: python3 tools/capturas_ui_c.py [base_url] [prefijo]
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
PRE = sys.argv[2] if len(sys.argv) > 2 else ""
OUT = "/workspace/mayday/prototipo/capturas/ui_c_" + PRE
async def hojas(page):
    for _ in range(3):
        if await page.query_selector(".hoja [data-aviso]"):
            await page.check(".hoja [data-aviso]")
            if await page.query_selector(".hoja [data-audio]"): await page.check(".hoja [data-audio]")
            for btn in await page.query_selector_all(".hoja button"):
                if await btn.is_visible() and "continuar" in (await btn.text_content()).lower():
                    await btn.click(); await page.wait_for_timeout(400); break
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        page = await ctx.new_page(); errs = []
        page.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        page.on("requestfailed", lambda r: errs.append("reqfail: "+r.url))
        await page.goto(BASE + "palas-lab/index.html"); await page.evaluate("localStorage.clear()")
        await page.goto(BASE + "palas-lab/index.html?demo=1"); await page.wait_for_timeout(2500)
        await page.evaluate("document.querySelector('#r-enviar').click()")
        await page.goto(BASE + "mayday-app/index.html"); await page.wait_for_timeout(1800)
        await page.screenshot(path=OUT + "inicio.png")
        await page.screenshot(path=OUT + "inicio_completo.png", full_page=True)
        txt = await page.evaluate("document.body.innerText")
        print("menciones:", [w for w in ["PALAS","Palas","MAYDAY"] if w in txt])
        print("plan:", " | ".join((await page.text_content("#h-plan")).split())[:300])
        print("meta:", await page.text_content("#h-meta"), "/", await page.text_content("#h-rep-mini"), "/", await page.text_content("#h-plan-nota"))
        print("perfil:", " ".join((await page.text_content("#h-perfil")).split())[:300])
        ups = await page.evaluate("[].slice.call(document.querySelectorAll('body *')).filter(function(e){return e.children.length==0 && getComputedStyle(e).textTransform=='uppercase' && e.textContent.trim()}).map(function(e){return e.className+':'+e.textContent.trim()})")
        print("uppercase:", ups)
        await page.click("#h-ajustes"); await page.wait_for_timeout(700)
        print("ajustes abierto:", await page.evaluate("document.querySelector('#h-ajustes-caja').open"))
        await page.evaluate("document.querySelector('#h-ajustes-caja').scrollIntoView()")
        await page.wait_for_timeout(300)
        await page.screenshot(path=OUT + "ajustes.png")
        await page.evaluate("document.querySelector('#h-recordatorio').scrollIntoView({block:'start'})")
        await page.wait_for_timeout(300)
        await page.screenshot(path=OUT + "recordatorio.png")
        await page.evaluate("window.scrollTo(0,0)")
        await page.evaluate('document.querySelector("#h-trans").value="escribir"')
        await page.click("#h-empezar"); await page.wait_for_timeout(800)
        if await page.query_selector(".hoja"):
            await page.screenshot(path=OUT + "consentimiento.png")
        await hojas(page)
        await page.wait_for_timeout(600)
        if await page.is_visible("#e-play"):
            await page.click("#e-play"); await page.wait_for_timeout(1200)
        await page.screenshot(path=OUT + "ejercicio.png")
        fb_hecho = False
        for k in range(14):
            if await page.is_visible("#fin"): break
            print(k, (await page.text_content("#e-tipo")).strip(), "| pista:", await page.is_visible("#e-pista"), (await page.text_content("#e-pista-sub")).strip())
            if await page.is_visible("#e-opciones"):
                await page.click("#e-opciones button >> nth=0")
            else:
                await page.evaluate("(function(){var d=document.querySelector('details.escribir'); if(d) d.open=true;})()")
                await page.evaluate("(function(){ var t=document.querySelector('#e-texto'); if(t && !t.value) t.value='roger'; })()")
                if await page.is_visible("#e-enviar"): await page.click("#e-enviar")
            await page.wait_for_timeout(400)
            if not fb_hecho and await page.is_visible("#e-fb"):
                await page.screenshot(path=OUT + "feedback.png")
                await page.screenshot(path=OUT + "feedback_completo.png", full_page=True)
                fb_hecho = True
            if await page.is_visible("#e-sig"): await page.click("#e-sig")
            await page.wait_for_timeout(400)
        await page.wait_for_timeout(500)
        print("fin visible:", await page.is_visible("#fin"))
        await page.evaluate("window.scrollTo(0,0)")
        await page.screenshot(path=OUT + "resultados.png")
        await page.screenshot(path=OUT + "resultados_completo.png", full_page=True)
        print("resumen:", " ".join((await page.text_content("#f-resumen")).split()))
        sw = await page.evaluate("navigator.serviceWorker.getRegistration().then(function(r){return r ? r.active && r.active.scriptURL : null})")
        caches_ = await page.evaluate("caches.keys()")
        print("sw:", sw, "caches:", caches_)
        await page.click("#f-inicio"); await page.wait_for_timeout(600)
        print("tras sesion repaso:", " ".join((await page.text_content("#h-repaso")).split()), "| racha:", await page.text_content("#h-racha"))
        await page.goto(BASE + "palas-lab/index.html"); await page.wait_for_timeout(1500)
        await page.screenshot(path=OUT + "lab.png")
        await page.screenshot(path=OUT + "lab_completo.png", full_page=True)
        swl = await page.evaluate("caches.keys()"); print("caches lab:", swl)
        print("ERRORES:", errs[:12])
        await b.close()
asyncio.run(main())
