import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
PRE = sys.argv[2] if len(sys.argv) > 2 else ""
OUT = "/workspace/mayday/prototipo/capturas/lab3_" + PRE
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":1440,"height":900})
        errs = []
        def watch(pg, nom):
            pg.on("console", lambda m: errs.append(nom+" "+m.type+": "+m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(nom+" pageerror: "+str(e)))
        a = await ctx.new_page(); watch(a, "analista")
        await a.goto(BASE + "palas-lab/index.html"); await a.evaluate("localStorage.clear()")
        await a.goto(BASE + "palas-lab/analista.html"); await a.wait_for_timeout(1500)
        await a.screenshot(path=OUT + "analista_inicio.png")
        pp = await ctx.new_page(); watch(pp, "participante")
        await pp.goto(BASE + "palas-lab/participante.html?demo=1"); await pp.wait_for_timeout(1500)
        await pp.bring_to_front()
        await a.evaluate("document.querySelector('#a-demo-chk').checked = true")
        await a.evaluate("document.querySelector('#a-dur').value = '3'")
        await a.click("#a-iniciar")
        await a.wait_for_timeout(2500)
        print("msg:", await a.text_content("#a-msg"))
        if await pp.is_visible("#p-listo"):
            await pp.bring_to_front(); await pp.click("#p-listo"); print("toque listo")
        await a.evaluate("document.querySelector('#b-eda').value='simulado'; document.querySelector('#b-eda').dispatchEvent(new Event('change'))")
        t = 0; marcado = False; vistos = set(); tomas = 0
        while t < 280:
            await a.wait_for_timeout(1000); t += 1
            if await pp.is_visible("#sesion"):
                e = await pp.get_attribute("#sesion", "data-estado")
                if e and e not in vistos and t > 5:
                    vistos.add(e); await pp.wait_for_timeout(600)
                    await pp.screenshot(path=OUT + "participante_" + e + ".png")
                if t > 60 and not tomas:
                    await a.screenshot(path=OUT + "analista_en_curso.png"); await pp.screenshot(path=OUT + "participante_en_curso.png"); tomas = 1
                if e in ("turno", "grabando") and t > 60 and tomas < 2:
                    await pp.wait_for_timeout(800); await pp.screenshot(path=OUT + "participante.png"); tomas = 2
            st = await a.text_content("#a-sesion")
            if t > 50 and not marcado:
                await a.evaluate("document.querySelector('#a-menu').open = true"); await a.click("#a-marcar"); marcado = True
                await a.evaluate("document.querySelector('#a-menu').open = false")
            if st.startswith("Terminada"): break
        print("t", t, "sesion:", st, "| estados part:", sorted(vistos))
        await a.wait_for_timeout(1500)
        print("part pantallas:", await pp.evaluate("[].slice.call(document.querySelectorAll('.pantalla')).filter(function(e){return !e.hidden}).map(function(e){return e.id}).join(',')"))
        print("part texto estres:", "estrés" in (await pp.evaluate("document.body.innerText")).lower())
        await pp.screenshot(path=OUT + "participante_fin.png")
        await a.screenshot(path=OUT + "analista.png")
        info = await a.evaluate("({pasos: PALAS_ANALISTA.pasos.length, puntos: PALAS_ANALISTA.puntos.length, sim: PALAS_ANALISTA.simSensores, ranking: (PALAS_ANALISTA.ranking||[]).map(function(r){return r.tipo+':'+(r.delta==null?'-':Math.round(r.delta*10)/10)}).join(' '), fc: PALAS_ANALISTA.S.fc.length, cara: PALAS_ANALISTA.S.cara.length, eda: (PALAS_ANALISTA.S.edaCont||[]).length, voz: PALAS_ANALISTA.S.voz.length, idioma: PALAS_ANALISTA.S.idioma.length, F: PALAS_ANALISTA.F.filter(function(p){return p.v!=null}).slice(-3).map(function(p){return Math.round(p.v)}), marcas: PALAS_ANALISTA.eventos.filter(function(e){return e.tipo==='marca'}).length})")
        print("info:", info)
        # leyenda toggle
        await a.click('[data-linea="fc"]'); print("fc off:", await a.evaluate("PALAS_ANALISTA.visibles.fc"), "lineas cof:", await a.evaluate("document.querySelectorAll('#a-timeline .cof').length"))
        await a.click('[data-linea="fc"]')
        await a.click("#a-detalle-toggle > summary")
        pts = await a.query_selector_all("#a-timeline [data-punto]")
        if pts: await pts[0].dispatch_event("click"); await a.wait_for_timeout(500)
        print("detalle:", " ".join((await a.text_content("#a-detalle")).split())[:300])
        print("areas:", " ".join((await a.text_content("#a-areas")).split())[:200])
        print("enviar habilitado:", await a.is_enabled("#a-enviar"))
        if await a.is_enabled("#a-enviar"): await a.click("#a-enviar")
        print("perfil publicado:", await a.evaluate("(localStorage.getItem('PALAS_CONTRATO_perfil')||'').slice(0,60)"))
        await a.screenshot(path=OUT + "analista_detalle.png", full_page=True)
        # exportar
        async with a.expect_download() as dl:
            await a.evaluate("document.querySelector('#a-menu').open = true"); await a.click("#a-csv")
        d = await dl.value; print("csv:", d.suggested_filename)
        await a.evaluate("document.querySelector('#a-menu').open = false")
        await pp.set_viewport_size({"width": 820, "height": 1180}); await pp.wait_for_timeout(400)
        await pp.screenshot(path=OUT + "participante_tablet.png")
        print("ERRORES:", errs[:15])
        await b.close()
asyncio.run(main())
