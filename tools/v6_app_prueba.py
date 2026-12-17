# Prueba headless de la app rediseñada (fase base y vista completa ?todo=1) y del reporte del laboratorio.
# python3 tools/v6_app_prueba.py http://127.0.0.1:8765/
import asyncio, sys, json, re
from playwright.async_api import async_playwright
BASE = sys.argv[1]; OUT = "/workspace/mayday/prototipo/capturas/v6_"
WAV = "/workspace/mayday/prototipo/tools/fake_pilot.wav"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + WAV])
        c = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        errs = []
        def hook(pg, tag):
            pg.on("console", lambda m: errs.append(tag + " " + m.type + ": " + m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(tag + " pageerror: " + str(e)))
        pg = await c.new_page(); hook(pg, "app")
        await pg.goto(BASE + "mayday-app/index.html"); await pg.wait_for_timeout(1800)
        await pg.screenshot(path=OUT + "app_inicio_vacio.png")
        # tres sesiones automáticas para tener datos (respuestas escritas simuladas, ?auto=1)
        for k in range(3):
            await pg.goto(BASE + "mayday-app/index.html?auto=1&go=1"); 
            await pg.wait_for_function("!document.querySelector('#fin').hidden", timeout=90000)
        await pg.screenshot(path=OUT + "app_fin.png")
        n = await pg.evaluate("MAYDAY_APP.datos.intentos.length")
        prog = await pg.evaluate("JSON.parse(localStorage.getItem('PALAS_CONTRATO_progreso'))")
        print("intentos:", n, "| fase:", prog.get("fase"), "| medidas_base:", json.dumps(prog["medidas_base"]["caida_equivalente"]["delta"]), prog["medidas_base"]["numeros"]["falla_mas"], "| prioridad:", prog["prioridad_categorias"][:2], "| repaso:", prog["repaso"] is not None)
        # vista piloto (fase base)
        await pg.goto(BASE + "mayday-app/index.html"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + "app_inicio.png")
        txt = await pg.evaluate("document.body.innerText")
        print("PALAS visible en inicio:", bool(re.search("palas", txt, re.I)), "| FSRS visible:", "FSRS" in txt)
        await pg.click(".tabs [data-ir=prog]"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT + "app_progreso.png", full_page=True)
        await pg.screenshot(path=OUT + "app_progreso_vista.png")
        t2 = await pg.evaluate("document.querySelector('#prog').innerText")
        print("progreso base:", "Calma contra presión" in t2, "Números críticos" in t2, "| curva/FSRS ocultas:", "Curva de olvido" not in t2 and "FSRS" not in t2)
        await pg.click(".tabs [data-ir=cuenta]"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=OUT + "app_cuenta.png", full_page=True)
        print("PALAS visible en cuenta:", bool(re.search("palas", await pg.evaluate("document.body.innerText"), re.I)))
        # ejercicio real con micrófono falso: audio crudo WAV
        await pg.click(".tabs [data-ir=hoy]"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('#h-trans').value = 'escribir'; document.querySelector('#h-trans').dispatchEvent(new Event('change'))")
        await pg.click("#h-empezar"); await pg.wait_for_timeout(1200)
        if await pg.query_selector("[data-aviso]"):
            await pg.check("[data-aviso]")
            if await pg.query_selector("[data-audio]"): await pg.check("[data-audio]")
            await pg.click("[data-ok]")
        await pg.wait_for_timeout(1200)
        # avanzar hasta un ejercicio con voz
        for k in range(10):
            voz = await pg.evaluate("!document.querySelector('#e-voz').hidden")
            if voz: break
            await pg.click("#e-opciones button"); await pg.wait_for_timeout(300); await pg.click("#e-sig"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT + "app_ejercicio.png")
        await pg.click("#e-play"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=OUT + "app_ejercicio_sonando.png")
        await pg.wait_for_function("!document.querySelector('#e-play').disabled", timeout=30000)
        await pg.click("#e-mic"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=OUT + "app_ejercicio_grabando.png")
        await pg.click("#e-mic"); await pg.wait_for_timeout(2000)
        crudo = await pg.evaluate("(function(){var S=MAYDAY_APP.sesion(); var k=S.crudos?Object.keys(S.crudos):[]; if(!k.length) return null; var w=S.crudos[k[0]]; return {n:k.length, tipo:w.type, bytes:w.size, sr:S.cur.voz.sr}})()")
        print("audio crudo:", crudo)
        cons = await pg.evaluate("navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}}).then(function(s){var t=s.getAudioTracks()[0].getSettings(); return [t.echoCancellation,t.noiseSuppression,t.autoGainControl].join(',')})")
        print("ajustes de pista (eco, ruido, ganancia):", cons)
        await pg.evaluate("document.querySelector('#e-texto').value='Turn left heading 270, Aeromexico 452'; document.querySelector('.escribir').open=true")
        await pg.click("#e-enviar"); await pg.wait_for_timeout(800)
        await pg.screenshot(path=OUT + "app_ejercicio_fb.png")
        # vista completa
        pg2 = await c.new_page(); hook(pg2, "app-todo")
        await pg2.goto(BASE + "mayday-app/index.html?todo=1"); await pg2.wait_for_timeout(1500)
        await pg2.click(".tabs [data-ir=prog]"); await pg2.wait_for_timeout(600)
        await pg2.screenshot(path=OUT + "app_progreso_todo.png", full_page=True)
        await pg2.evaluate("document.querySelector('.separa').scrollIntoView()"); await pg2.wait_for_timeout(300)
        await pg2.screenshot(path=OUT + "app_progreso_todo_vista.png")
        await pg2.evaluate("window.scrollBy(0, 560)"); await pg2.wait_for_timeout(300)
        await pg2.screenshot(path=OUT + "app_progreso_todo_vista2.png")
        t3 = await pg2.evaluate("document.querySelector('#prog').innerText")
        print("vista completa:", "Curva de olvido" in t3, "FSRS-6" in t3, "Inglés llano" in t3, "mala señal" in t3)
        # laboratorio: analista con sesión de ejemplo
        d = await b.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1)
        la = await d.new_page(); hook(la, "lab")
        await la.goto(BASE + "palas-lab/analista.html?demo=1"); await la.wait_for_timeout(6000)
        vis = await la.evaluate("!document.querySelector('#a-ingles').hidden")
        print("analista sección inglés visible:", vis)
        el = await la.query_selector("#a-ingles")
        if vis: await el.screenshot(path=OUT + "lab_ingles.png")
        await la.screenshot(path=OUT + "lab_analista.png")
        await la.screenshot(path=OUT + "lab_cabecera.png", clip={"x": 0, "y": 0, "width": 1280, "height": 70})
        ses = await la.evaluate("JSON.stringify(PALAS_ANALISTA.sesionObj)")
        open("/tmp/v6_sesion_demo.json", "w").write(ses)
        perfil = await la.evaluate("PALAS_ANALISTA.perfil && PALAS_ANALISTA.perfil.areas_ingles ? Object.keys(PALAS_ANALISTA.perfil.areas_ingles) : null")
        print("perfil.areas_ingles:", perfil)
        # calibración
        ca = await d.new_page(); hook(ca, "calib")
        await ca.goto(BASE + "palas-lab/calibracion.html"); await ca.wait_for_timeout(800)
        await ca.set_input_files("#c-ses", "/tmp/v6_sesion_demo.json"); await ca.wait_for_timeout(800)
        print("calibración:", await ca.evaluate("document.querySelector('#c-estado').textContent"))
        await ca.screenshot(path=OUT + "lab_calibracion.png", full_page=True)
        print("ERRORES:", len(errs)); [print("  ", e[:220]) for e in errs[:15]]
        await b.close()
asyncio.run(main())
