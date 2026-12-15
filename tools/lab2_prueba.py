import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
PRE = sys.argv[2] if len(sys.argv) > 2 else ""
VIVO = len(sys.argv) > 3 and sys.argv[3] == "vivo"
OUT = "/workspace/mayday/prototipo/capturas/lab2_" + PRE
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":1440,"height":900}, device_scale_factor=1)
        errs = []
        def watch(pg, nom):
            pg.on("console", lambda m: errs.append(nom+" "+m.type+": "+m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(nom+" pageerror: "+str(e)))
        a = await ctx.new_page(); watch(a, "analista")
        await a.goto(BASE + "palas-lab/index.html"); await a.evaluate("localStorage.clear()")
        await a.goto(BASE + "palas-lab/analista.html"); await a.wait_for_timeout(1500)
        pp = await ctx.new_page(); watch(pp, "participante")
        await pp.goto(BASE + "palas-lab/participante.html?demo=1"); await pp.wait_for_timeout(1500)
        await pp.bring_to_front()
        if await pp.query_selector(".hoja [data-aviso]"): print("hoja en demo?")
        await a.bring_to_front()
        await a.evaluate("document.querySelector('#a-demo-chk').checked = true")
        await a.evaluate("document.querySelector('#a-dur').value = '3'")
        await a.click("#a-iniciar")
        await a.wait_for_timeout(2500)
        print("msg:", await a.text_content("#a-msg"))
        print("estado part:", await pp.evaluate("[].slice.call(document.querySelectorAll('.pantalla')).filter(function(e){return !e.hidden}).map(function(e){return e.id}).join(',')"))
        if await pp.is_visible("#p-listo"):
            await pp.click("#p-listo"); print("toque listo")
        await a.select_option("#b-eda", "simulado")
        t = 0
        marcado = False
        while t < 260:
            await a.wait_for_timeout(5000); t += 5
            st = await a.text_content("#a-sesion")
            if t == 40:
                await pp.screenshot(path=OUT + "participante_1440.png")
                await a.screenshot(path=OUT + "analista_1440_en_curso.png")
            if t > 45 and not marcado:
                await a.click("#a-marcar"); marcado = True
            if st.startswith("Terminada"): break
        print("t", t, "sesion:", await a.text_content("#a-sesion"), "| reloj", await a.text_content("#a-reloj"))
        await a.wait_for_timeout(1500)
        print("part pantallas:", await pp.evaluate("[].slice.call(document.querySelectorAll('.pantalla')).filter(function(e){return !e.hidden}).map(function(e){return e.id}).join(',')"), "|", await pp.text_content("#f-resumen-p"))
        print("part texto estres:", "estrés" in (await pp.evaluate("document.body.innerText")).lower())
        await pp.screenshot(path=OUT + "participante_fin_1440.png")
        await a.screenshot(path=OUT + "analista_1440.png")
        await a.screenshot(path=OUT + "analista_1440_completo.png", full_page=True)
        info = await a.evaluate("({pasos: PALAS_ANALISTA.pasos.length, puntos: PALAS_ANALISTA.puntos.length, voces: Object.keys(PALAS_ANALISTA.voces).length, perfil: !!PALAS_ANALISTA.perfil, ranking: (PALAS_ANALISTA.ranking||[]).map(function(r){return r.tipo+':'+(r.delta==null?'-':Math.round(r.delta*10)/10)}).join(' '), fc: PALAS_ANALISTA.S.fc.length, eda: (PALAS_ANALISTA.S.eda||[]).length, voz: PALAS_ANALISTA.S.voz.length, marcas: PALAS_ANALISTA.eventos.filter(function(e){return e.tipo==='marca'}).length})")
        print("info:", info)
        pts = await a.query_selector_all("[data-punto]")
        if pts: await pts[0].dispatch_event("click"); await a.wait_for_timeout(500)
        await pp.screenshot(path=OUT + "participante_1440.png")
        print("detalle:", " ".join((await a.text_content("#a-detalle")).split())[:400])
        print("areas:", " ".join((await a.text_content("#a-areas")).split())[:300])
        print("enviar habilitado:", await a.is_enabled("#a-enviar")); await a.click("#a-enviar") if await a.is_enabled("#a-enviar") else None; print("enviar:", await a.text_content("#a-perfil-msg"), "| perfil publicado:", await a.evaluate("(localStorage.getItem('PALAS_CONTRATO_perfil')||'').slice(0,80)"))
        # tablet participante y movil analista
        await pp.set_viewport_size({"width": 820, "height": 1180}); await pp.wait_for_timeout(500)
        await pp.screenshot(path=OUT + "participante_tablet.png")
        await a.set_viewport_size({"width": 390, "height": 844}); await a.wait_for_timeout(500)
        await a.screenshot(path=OUT + "analista_movil.png", full_page=True)
        print("ERRORES:", errs[:15])
        await b.close()
asyncio.run(main())
