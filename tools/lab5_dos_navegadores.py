
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
SALA = sys.argv[2] if len(sys.argv) > 2 else "prueba1"
PRE = sys.argv[3] if len(sys.argv) > 3 else "lab4_"
MOVIL = len(sys.argv) > 4 and sys.argv[4] == "movil"
OUT = "/workspace/mayday/prototipo/capturas/" + PRE
ARGS = ["--use-file-for-fake-video-capture=/tmp/lab4/cara.y4m", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=/tmp/lab4/fakemic.wav", "--autoplay-policy=no-user-gesture-required"]
IPHONE = {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 2, "is_mobile": True, "has_touch": True,
  "user_agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1"}
async def main():
    async with async_playwright() as p:
        b1 = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=ARGS)
        b2 = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=ARGS)
        ca = await b1.new_context(viewport={"width": 1440, "height": 900})
        cp = await b2.new_context(**(IPHONE if MOVIL else {"viewport": {"width": 1440, "height": 900}}))
        errs = []
        def watch(pg, nom):
            pg.on("console", lambda m: errs.append(nom + " " + m.type + ": " + m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(nom + " pageerror: " + str(e)))
        a = await ca.new_page(); watch(a, "analista")
        pp = await cp.new_page(); watch(pp, "participante")
        await a.goto(BASE + "palas-lab/analista.html?sala=" + SALA); await a.evaluate("localStorage.clear()")
        await a.goto(BASE + "palas-lab/analista.html?sala=" + SALA)
        await pp.goto(BASE + "palas-lab/participante.html?sala=" + SALA)
        await pp.wait_for_timeout(1500)
        print("aviso:", await pp.text_content("#p-aviso-cam") if await pp.query_selector("#p-aviso-cam") else None)
        await pp.screenshot(path=OUT + "participante_aviso.png")
        if await pp.query_selector("#p-aceptar-cam"): await pp.click("#p-aceptar-cam")
        await pp.wait_for_timeout(6000)
        print("permiso part:", await pp.evaluate("JSON.stringify(PalasPartSensores.estado, function(k,v){return k==='stream'?undefined:v})"))
        print("cara part:", await pp.evaluate("JSON.stringify({cara: PalasSensores.estado.cara.estado, motor: PalasSensores.estado.cara.motor, fps: PalasSensores.estado.cara.fps, fps_cam: PalasSensores.estado.cara.fps_camara, n: PalasSensores.estado.cara.muestras.length, rppg: PalasSensores.estado.rppg.muestras.length})"))
        await a.wait_for_timeout(3000)
        print("sala analista:", await a.text_content("#a-sala-msg"), "| participante visto:", await a.evaluate("!!PALAS_ANALISTA.participanteVisto"), "| permiso:", await a.evaluate("JSON.stringify(PALAS_ANALISTA.permiso)"))
        await a.evaluate("document.querySelector('#a-dur').value = '3'")
        await a.click("#a-iniciar")
        await a.wait_for_timeout(4000)
        print("msg:", await a.text_content("#a-msg"))
        if await pp.query_selector("#p-listo") and await pp.is_visible("#p-listo"):
            await pp.click("#p-listo"); print("toque listo")
        await pp.wait_for_timeout(3000)
        print("part pantallas:", await pp.evaluate("[].slice.call(document.querySelectorAll('.pantalla')).filter(function(e){return !e.hidden}).map(function(e){return e.id}).join(',')"), "| transcripcion:", await pp.evaluate("Transcribir.modo"))
        t = 0; tomas = 0
        while t < 260:
            await a.wait_for_timeout(2000); t += 2
            if t >= 50 and not tomas:
                await a.screenshot(path=OUT + "analista.png"); await pp.screenshot(path=OUT + "participante.png"); tomas = 1
                print("t50:", await a.evaluate("JSON.stringify({sesion: PALAS_ANALISTA.sesion, pasos: PALAS_ANALISTA.pasos.length, cara: PALAS_ANALISTA.sensores.cara.length, rppg: PALAS_ANALISTA.sensores.rppg.length, micro: PALAS_ANALISTA.micro.length, fps: PALAS_ANALISTA.fps, voces: Object.keys(PALAS_ANALISTA.voces).length, idioma: PALAS_ANALISTA.pasos.filter(function(p){return p.m && p.m.desempeno!=null}).length, remoto: !!PALAS_ANALISTA.remotoSensores})"))
                print("textos part:", " ".join((await pp.evaluate("document.body.innerText")).split())[:200])
            st = await a.text_content("#a-sesion")
            if st.startswith("Terminada"): break
        print("t", t, "sesion:", st)
        await a.wait_for_timeout(1500)
        print("fin:", await a.evaluate("JSON.stringify({pasos: PALAS_ANALISTA.pasos.length, cara: PALAS_ANALISTA.sensores.cara.length, perfil: !!PALAS_ANALISTA.perfil, items: PALAS_ANALISTA.pasos.map(function(p){var h=p.habla||{}; var f=h.fluidez||{}; return [p.item, Object.keys(p.conds||{}).join('+')||'base', (p.r&&p.r.texto)||'', 'ing='+h.ingles, 'pron='+(h.pron&&h.pron.pronunciacion), 'ppm='+f.ppm, 'pausas='+f.pausas, 'dt='+(p.r&&p.r.tarea_doble?p.r.tarea_doble.tipo+':'+p.r.tarea_doble.correcto:'')]})})"))
        print("part fin:", await pp.evaluate("[].slice.call(document.querySelectorAll('.pantalla')).filter(function(e){return !e.hidden}).map(function(e){return e.id}).join(',')"))
        await a.screenshot(path=OUT + "analista_fin.png")
        try:
            d = a.locator("summary", has_text="Detalle")
            if await d.count(): await d.first.click()
            pasos = a.locator("[data-paso]")
            print("detalle pasos clicables:", await pasos.count())
            if await pasos.count():
                idx = await a.evaluate("PALAS_ANALISTA.pasos.findIndex(function(p){return p.habla && p.habla.pron && p.habla.pron.pronunciacion > 0})")
                await pasos.nth(max(0, idx)).evaluate("e => e.dispatchEvent(new MouseEvent(\"click\", {bubbles: true}))")
            await a.wait_for_timeout(800)
            print("detalle:", " ".join((await a.inner_text("#a-detalle")).split())[:1200])
            await a.locator("#a-detalle").scroll_into_view_if_needed()
            await a.screenshot(path=OUT + "analista_detalle.png")
        except Exception as e:
            print("detalle error", e)
        print("ERRORES:", errs[:15])
        await b1.close(); await b2.close()
asyncio.run(main())
