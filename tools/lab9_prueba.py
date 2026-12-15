
import asyncio, sys, json
from playwright.async_api import async_playwright
BASE = sys.argv[1]; SALA = sys.argv[2]; OUT = "/workspace/mayday/prototipo/capturas/lab9_"
ARGS = ["--use-file-for-fake-video-capture=/tmp/lab4/cara.y4m", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=/tmp/lab9/fakemic.wav", "--autoplay-policy=no-user-gesture-required"]
IPHONE = {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 2, "is_mobile": True, "has_touch": True,
  "user_agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1"}
# solo voz real en el ciclo de estimulos (los demas con peso 0); nivel 1 (clips faciles y medios)
SEMBRAR = """(function(){ if (localStorage.getItem('PALAS_DATOS')) return; var ex={}; ['ruido','alarma','saturacion','velocidad','acento','doble_tarea','presion','enmienda','emergencia'].forEach(function(e){ex[e]={nivel:1,peso:0};}); ex.voz_real={nivel:1,peso:3};
 localStorage.setItem('PALAS_DATOS', JSON.stringify({version:1, piloto:{id:'piloto-lab9',alias:''}, config:{duracion_min:3,transcripcion:'auto'}, exposicion:ex, sesiones:[], perfiles:[], progresos_mayday:[], ajustes:[]})); })();"""
async def main():
    async with async_playwright() as p:
        b1 = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=ARGS)
        b2 = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=ARGS)
        ca = await b1.new_context(viewport={"width": 1440, "height": 900})
        cp = await b2.new_context(**IPHONE)
        await cp.add_init_script(SEMBRAR)
        errs = []
        def watch(pg, nom):
            pg.on("console", lambda m: errs.append(nom + " " + m.type + ": " + m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(nom + " pageerror: " + str(e)))
        a = await ca.new_page(); watch(a, "analista")
        pp = await cp.new_page(); watch(pp, "participante")
        await a.goto(BASE + "palas-lab/analista.html?sala=" + SALA)
        await pp.goto(BASE + "palas-lab/participante.html?sala=" + SALA)
        await pp.wait_for_timeout(1500)
        await pp.screenshot(path=OUT + "participante_inicio.png")
        if await pp.query_selector("#p-aceptar-cam"): await pp.click("#p-aceptar-cam")
        await pp.wait_for_timeout(5000)
        print("exposicion part:", await pp.evaluate("JSON.stringify(PalasDatos.leer().exposicion.voz_real)"))
        await a.evaluate("document.querySelector('#a-dur').value = '3'")
        await a.click("#a-iniciar")
        await a.wait_for_timeout(3500)
        if await pp.query_selector("#p-listo") and await pp.is_visible("#p-listo"):
            await pp.click("#p-listo"); print("toque listo")
        shot_vr = False; t = 0
        while t < 330:
            await a.wait_for_timeout(2000); t += 2
            n_vr = await a.evaluate("PALAS_ANALISTA.eventos.filter(function(e){return e.tipo==='estimulo'&&e.sub==='voz_real'}).length")
            if n_vr and not shot_vr:
                await pp.wait_for_timeout(1500)
                await pp.screenshot(path=OUT + "participante_voz_real.png"); await a.screenshot(path=OUT + "analista_voz_real.png"); shot_vr = True
                print("t", t, "primer estimulo voz_real; participante:", " ".join((await pp.evaluate("document.body.innerText")).split())[:160])
            st = await a.text_content("#a-sesion")
            if st.startswith("Terminada"): break
        print("t", t, "sesion:", st)
        await a.wait_for_timeout(2500)
        print("pasos:", await a.evaluate("JSON.stringify(PALAS_ANALISTA.pasos.map(function(p){var h=p.habla||{}; var f=h.fluidez||{}; return [p.item, Object.keys(p.conds||{}).join('+')||'base', (p.r&&p.r.texto)||'', 'des='+(p.m&&p.m.desempeno), 'rb='+(p.m&&p.m.readback), 'lat='+(p.m&&p.m.latencia_ms), 'ing='+h.ingles, 'pron='+(h.pron&&h.pron.pronunciacion), 'nota='+(h.pron_nota||''), 'ppm='+f.ppm]}))"))
        print("eventos voz_real:", await a.evaluate("JSON.stringify(PALAS_ANALISTA.eventos.filter(function(e){return e.sub==='voz_real'}))"))
        await a.screenshot(path=OUT + "analista_fin.png", full_page=False)
        try:
            await a.locator("summary", has_text="Detalle").first.click()
            idx = await a.evaluate("PALAS_ANALISTA.pasos.findIndex(function(p){return p.voz_real})")
            pasos = a.locator("[data-paso]")
            print("detalle pasos:", await pasos.count(), "idx vr", idx)
            if await pasos.count():
                await pasos.nth(max(0, idx)).evaluate("e => e.dispatchEvent(new MouseEvent('click', {bubbles: true}))")
            await a.wait_for_timeout(800)
            print("detalle:", " ".join((await a.inner_text("#a-detalle")).split())[:900])
            await a.locator("#a-detalle").scroll_into_view_if_needed()
            await a.screenshot(path=OUT + "analista_detalle.png")
        except Exception as e:
            print("detalle error", e)
        print("ERRORES:", errs[:12])
        await b1.close(); await b2.close()
asyncio.run(main())
