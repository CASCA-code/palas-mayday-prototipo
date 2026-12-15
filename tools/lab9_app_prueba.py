
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1]; SALA = sys.argv[2]; OUT = "/workspace/mayday/prototipo/capturas/lab9_"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        c = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        errs = []; reqs = []
        pg = await c.new_page()
        pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("response", lambda r: reqs.append((r.status, r.url.split("/")[-1])) if "audio_real" in r.url else None)
        await pg.goto(BASE + "mayday-app/index.html?sala=" + SALA); await pg.wait_for_timeout(2000)
        await pg.screenshot(path=OUT + "app_inicio.png")
        print("opciones transcripcion:", await pg.evaluate("[].slice.call(document.querySelectorAll('#h-trans option')).map(function(o){return o.value})"))
        await pg.evaluate("document.querySelector('#h-trans').value = 'escribir'; document.querySelector('#h-trans').dispatchEvent(new Event('change'))")
        await pg.click("#h-voz-real"); await pg.wait_for_timeout(1500)
        if await pg.query_selector("[data-aviso]"):
            await pg.check("[data-aviso]"); await pg.click("[data-ok]"); print("consentimiento aceptado")
        await pg.wait_for_timeout(1500)
        info = lambda: pg.evaluate("[document.querySelector('#e-num').textContent, document.querySelector('#e-tipo').textContent, document.querySelector('#e-titulo').textContent, document.querySelector('#e-cond').textContent, document.querySelector('#e-tarjeta').textContent].join(' | ')")
        print("ejercicio 1:", await info())
        await pg.screenshot(path=OUT + "app_ejercicio.png")
        await pg.click("#e-play"); await pg.wait_for_timeout(800)
        print("boton:", await pg.evaluate("document.querySelector('#e-play').className"))
        await pg.wait_for_timeout(8000)
        print("boton despues:", await pg.evaluate("document.querySelector('#e-play').className + ' | ' + document.querySelector('#e-play').textContent"))
        for k in range(8):
            rb = await pg.evaluate("MAYDAY_APP.sesion().cur.p.item.rb")
            txt = rb if k % 3 != 2 else rb.replace("heading", "head").split(", ")[0]   # cada tercero, con datos faltantes
            await pg.evaluate("document.querySelector('.escribir').open = true")
            await pg.fill("#e-texto", txt.replace(",", ""))
            await pg.click("#e-enviar"); await pg.wait_for_timeout(700)
            if k == 0:
                await pg.evaluate("window.scrollTo(0, document.body.scrollHeight)")
                await pg.screenshot(path=OUT + "app_resultado.png", full_page=True)
                print("feedback 1:", " ".join((await pg.inner_text("#e-fb")).split())[:500])
            await pg.click("#e-sig"); await pg.wait_for_timeout(500)
            if await pg.is_visible("#fin"): break
            if k == 1: print("ejercicio", k + 2, ":", await info())
        await pg.wait_for_timeout(800)
        print("fin visible:", await pg.is_visible("#fin"), "|", " ".join((await pg.inner_text("#f-resumen")).split()))
        await pg.screenshot(path=OUT + "app_fin.png")
        print("intentos:", await pg.evaluate("JSON.stringify(MAYDAY_APP.datos.intentos.map(function(a){return [a.tipo,a.item,a.puntaje,a.estimulos_aplicados.join('+')]}))"))
        print("niveles:", await pg.evaluate("JSON.stringify(MAYDAY_APP.prefs.niveles)"))
        print("audio_real requests:", reqs[:4], "n=", len(reqs), "status:", sorted(set(r[0] for r in reqs)))
        await pg.goto(BASE + "mayday-app/index.html?sala=" + SALA); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + "app_inicio_despues.png", full_page=True)
        print("ERRORES:", errs[:10])
        await b.close()
asyncio.run(main())
