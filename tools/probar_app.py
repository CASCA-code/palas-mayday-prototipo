import asyncio, sys, json
from playwright.async_api import async_playwright
BASE = "http://127.0.0.1:8765/"; OUT = "/workspace/mayday/prototipo/capturas/"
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
        print("perfil publicado:", await page.evaluate("!!localStorage.getItem('PALAS_CONTRATO_perfil')"))
        await page.goto(BASE + "mayday-app/index.html"); await page.wait_for_timeout(1200)
        await page.screenshot(path=OUT + "app_inicio.png")
        await page.screenshot(path=OUT + "app_inicio_completo.png", full_page=True)
        await page.select_option("#h-trans", "escribir")
        await page.click("#h-empezar"); await page.wait_for_timeout(600)
        tipos = []
        for k in range(10):
            t = await page.text_content("#e-tipo"); tipos.append(t)
            if k in (0,1,2,4):
                if await page.is_visible("#e-play"):
                    await page.click("#e-play"); await page.wait_for_timeout(1500)
                await page.screenshot(path=OUT + "app_ejercicio_%d.png" % k)
            if await page.is_visible("#e-opciones"):
                await page.click("#e-opciones button >> nth=0")
            else:
                await page.fill("#e-texto", await page.evaluate("(function(){var p=MAYDAY_APP.plan()[%d];var it=p.item;return p.tipo==='vocab'?it.en:(it.rb_expected||it.rb)})()" % k))
                await page.click("#e-enviar")
            await page.wait_for_timeout(300)
            if k in (1,3): await page.screenshot(path=OUT + "app_feedback_%d.png" % k, full_page=True)
            await page.click("#e-sig"); await page.wait_for_timeout(300)
        print("tipos:", tipos)
        await page.screenshot(path=OUT + "app_fin.png", full_page=True)
        print("fin:", (await page.text_content("#f-resumen"))[:200])
        # varios días simulados en auto para generar banderas
        for d in range(4):
            await page.goto(BASE + "mayday-app/index.html?auto=1&go=1"); await page.wait_for_selector("#fin:not([hidden])", timeout=60000)
        prog = json.loads(await page.evaluate("localStorage.getItem('PALAS_CONTRATO_progreso')"))
        print("progreso:", prog["contrato"], prog["intentos_total"], "banderas:", json.dumps(prog["banderas"], ensure_ascii=False)[:600])
        print("niveles:", await page.evaluate("JSON.stringify(MAYDAY_APP.prefs.niveles)"))
        await page.screenshot(path=OUT + "app_fin_banderas.png", full_page=True)
        await page.goto(BASE + "palas-lab/index.html"); await page.wait_for_timeout(1500)
        await page.evaluate("document.querySelector('#i-progreso-local').click()"); await page.wait_for_timeout(500)
        print("lab:", await page.text_content("#i-msg") if await page.query_selector("#i-msg") else "?")
        print("ERRORES:", errs[:10])
        await b.close()
asyncio.run(main())
