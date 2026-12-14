# Capturas 390x844 para comparar la UI. Uso: python3 tools/capturas_ui_v3.py antes|despues [base_url]
import asyncio, sys
from playwright.async_api import async_playwright
PRE = sys.argv[1]; BASE = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8765/"
OUT = "/workspace/mayday/prototipo/capturas/ui_v3_" + PRE + "_"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        page = await ctx.new_page(); errs = []
        page.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        await page.goto(BASE + "palas-lab/index.html"); await page.evaluate("localStorage.clear()")
        await page.goto(BASE + "palas-lab/index.html?demo=1"); await page.wait_for_timeout(2500)
        await page.evaluate("document.querySelector('#r-enviar').click()")
        await page.goto(BASE + "mayday-app/index.html"); await page.wait_for_timeout(1500)
        await page.screenshot(path=OUT + "inicio.png")
        await page.screenshot(path=OUT + "inicio_completo.png", full_page=True)
        txt = await page.evaluate("document.body.innerText")
        print("menciones:", [w for w in ["PALAS","Palas","MAYDAY"] if w in txt])
        await page.evaluate('document.querySelector("#h-trans").value="escribir"')
        await page.click("#h-empezar"); await page.wait_for_timeout(800)
        for _ in range(3):
            if await page.query_selector(".hoja [data-aviso]"):
                await page.check(".hoja [data-aviso]")
                if await page.query_selector(".hoja [data-audio]"): await page.check(".hoja [data-audio]")
                for btn in await page.query_selector_all(".hoja button"):
                    if await btn.is_visible():
                        t = (await btn.text_content()).strip().lower()
                        if any(w in t for w in ["acept", "continuar", "entendido", "de acuerdo", "empezar"]):
                            await btn.click(); await page.wait_for_timeout(400); break
        await page.wait_for_timeout(600)
        if await page.is_visible("#e-play"):
            await page.click("#e-play"); await page.wait_for_timeout(1200)
        await page.screenshot(path=OUT + "ejercicio.png")
        for k in range(12):
            if await page.is_visible("#fin"): break
            if await page.is_visible("#e-opciones"):
                await page.click("#e-opciones button >> nth=0")
            else:
                await page.evaluate("(function(){var d=document.querySelector('details.escribir'); if(d) d.open=true;})()")
                await page.evaluate("(function(){ var t=document.querySelector('#e-texto'); if(t && !t.value) t.value='roger'; })()")
                if await page.is_visible("#e-enviar"): await page.click("#e-enviar")
            await page.wait_for_timeout(400)
            if k == 1: await page.screenshot(path=OUT + "retro.png", full_page=True)
            if await page.is_visible("#e-sig"): await page.click("#e-sig")
            await page.wait_for_timeout(400)
        await page.wait_for_timeout(500)
        print("fin visible:", await page.is_visible("#fin"))
        await page.screenshot(path=OUT + "fin.png")
        await page.screenshot(path=OUT + "fin_completo.png", full_page=True)
        await page.goto(BASE + "palas-lab/index.html"); await page.wait_for_timeout(1500)
        await page.screenshot(path=OUT + "lab.png")
        await page.goto(BASE + "palas-lab/index.html?demo=1"); await page.wait_for_timeout(2500)
        await page.screenshot(path=OUT + "lab_demo.png", full_page=True)
        print("ERRORES:", errs[:12])
        await b.close()
asyncio.run(main())
