
import asyncio, sys, json
from playwright.async_api import async_playwright
BASE = "http://127.0.0.1:8765/"
OUT = "/workspace/mayday/prototipo/capturas/"
async def main(which):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] + (["--use-file-for-fake-audio-capture=" + sys.argv[2]] if len(sys.argv) > 2 else []))
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, permissions=["microphone"])
        page = await ctx.new_page(); errs = []
        page.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        if which == "demo":
            await page.goto(BASE + "palas-lab/index.html?demo=1"); await page.wait_for_timeout(1500)
            await page.screenshot(path=OUT + "lab_reporte.png", full_page=False)
            el = await page.query_selector("#r-timeline"); await el.scroll_into_view_if_needed(); await page.wait_for_timeout(300)
            await page.screenshot(path=OUT + "lab_reporte_timeline.png")
            await page.screenshot(path=OUT + "lab_reporte_completo.png", full_page=True)
            print(await page.evaluate("document.querySelector('#r-areas').innerText"))
            print(await page.evaluate("document.querySelector('#r-estimulos').innerText.slice(0,600)"))
        if which == "sesion":
            await page.goto(BASE + "palas-lab/index.html?auto=1"); await page.wait_for_timeout(800)
            await page.screenshot(path=OUT + "lab_inicio.png")
            await page.select_option("#i-dur", "3"); await page.select_option("#i-trans", "escribir"); await page.select_option("#i-sensor", "simulado")
            await page.click("#i-empezar")
            shots = 0
            for k in range(200):
                await page.wait_for_timeout(1000)
                est = await page.evaluate("document.querySelector('#s-estado').innerText")
                vis = await page.evaluate("!document.querySelector('#reporte').hidden")
                if vis: break
                if shots < 3 and k > 8 and est in ("Escucha", "Tu turno: transmite", "Transmite ahora", "Lee la situación") and (k % 7 == 0):
                    await page.screenshot(path=OUT + "lab_sesion_%d.png" % shots); shots += 1
            await page.wait_for_timeout(1500)
            await page.screenshot(path=OUT + "lab_reporte_real.png", full_page=True)
            print("EDA:", await page.evaluate("(PALAS_LAB.S.eda_fuente||'-') + ' ' + (PALAS_LAB.S.eda_muestras||[]).length + ' | ' + document.querySelector('#r-eda').innerText.slice(0,400)"))
            print("reporte visible:", vis, "items:", await page.evaluate("PALAS_LAB.S && PALAS_LAB.S.items.length"))
            print(await page.evaluate("JSON.stringify(PALAS_LAB.S.items.map(s=>[s.item, Object.keys(s.conds).join('+'), s.m && s.m.desempeno, s.m && s.m.latencia_ms]))"))
        if which == "sesion_whisper":
            await page.goto(BASE + "palas-lab/index.html?auto=1"); await page.wait_for_timeout(800)
            await page.select_option("#i-dur", "3"); await page.select_option("#i-trans", "whisper")
            await page.click("#i-empezar")
            for k in range(260):
                await page.wait_for_timeout(1000)
                if await page.evaluate("!document.querySelector('#reporte').hidden"): break
                if k == 40: await page.screenshot(path=OUT + "lab_sesion_whisper.png")
            print(await page.evaluate("JSON.stringify(PALAS_LAB.S.items.filter(s=>s.r && s.r.texto!=null).slice(0,6).map(s=>[s.item, Object.keys(s.conds).join('+'), s.r.texto, s.r.asr_ms, s.m.desempeno, s.m.latencia_ms, s.m.pausas_largas, s.m.velocidad_ppm]))"))
        if which == "whisper":
            await page.goto(BASE + "palas-lab/index.html"); await page.wait_for_timeout(500)
            t = await page.evaluate("""async () => { const t0 = performance.now(); await Transcribir.cargarWhisper(); const t1 = performance.now();
                Radio.init(); const r = await fetch('audio/L01_us.mp3'); const blob = await r.blob(); const pcm = await Radio.aPCM16k(blob); const out = await Transcribir.whisper(pcm);
                return {carga_ms: Math.round(t1-t0), texto: out.texto, ms: out.ms, seg_audio: pcm.length/16000}; }""")
            print(json.dumps(t))
        print("ERRORES:", errs[:15])
        await b.close()
asyncio.run(main(sys.argv[1]))
