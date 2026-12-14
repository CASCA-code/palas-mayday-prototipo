import asyncio, json, base64
from playwright.async_api import async_playwright
B = "https://casca-code.github.io/palas-mayday-prototipo/"
EMAIL = "piloto.prueba@palas-prueba.invalid"; PW = open("/tmp/palas_test_pw.txt").read().strip()
async def login(page):
    return await page.evaluate("""async function(a){ var r = await PalasCuenta.sb().auth.signInWithPassword({email:a[0], password:a[1]}); await new Promise(function(ok){setTimeout(ok,800)}); return r.error ? 'ERR ' + r.error.message : ('ok ' + r.data.user.id); }""", [EMAIL, PW])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":390,"height":844})
        page = await ctx.new_page(); errs = []; net = []
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        page.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type=="error" else None)
        page.on("response", lambda r: net.append((r.status, r.request.method, r.url.split('?')[0].replace('https://gksarnxwmsjdtgaezmla.supabase.co',''))) if "supabase.co" in r.url else None)
        # magic link request to an invalid address (nobody receives it)
        await page.goto(B + "mayday-app/index.html"); await page.wait_for_timeout(2000)
        ml = await page.evaluate("""async function(){ try { await PalasCuenta.enviarEnlace('nadie@palas-prueba.invalid'); return 'enviado'; } catch(e) { return 'ERR ' + e.message; } }""")
        print("magic link:", ml)
        # LAB
        await page.goto(B + "palas-lab/index.html?auto=1"); await page.wait_for_timeout(2500)
        print("login lab:", await login(page))
        await page.reload(); await page.wait_for_timeout(2500)
        print("cuenta lab:", " ".join((await page.text_content("#cuenta-slot")).split())[:120])
        print("mi perfil:", await page.evaluate("PalasCuenta.miPerfil().then(function(x){return JSON.stringify(x)})"))
        await page.select_option("#i-dur", "3"); await page.select_option("#i-trans", "escribir"); await page.select_option("#i-sensor", "simulado")
        await page.click("#i-empezar"); await page.wait_for_timeout(1000)
        if await page.query_selector(".hoja [data-aviso]"):
            await page.check(".hoja [data-aviso]"); await page.check(".hoja [data-audio]"); await page.click(".hoja [data-ok]")
        for k in range(260):
            await page.wait_for_timeout(1000)
            if await page.evaluate("!document.querySelector('#reporte').hidden"): break
        await page.wait_for_timeout(8000)
        print("lab enviado:", await page.evaluate("(document.querySelector('#r-enviado')||{}).textContent"))
        # identidad
        png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
        open("/tmp/foto_prueba.png","wb").write(png)
        await page.goto(B + "palas-lab/index.html"); await page.wait_for_timeout(2500)
        await page.evaluate("document.querySelector('#i-identidad').open = true")
        await page.check("#id-cons"); await page.fill("#id-lic", "PRUEBA-0001"); await page.set_input_files("#id-foto", "/tmp/foto_prueba.png")
        await page.click("#id-enviar"); await page.wait_for_timeout(4000)
        print("identidad:", await page.text_content("#id-msg"))
        # APP
        await page.goto(B + "mayday-app/index.html"); await page.wait_for_timeout(2500)
        await page.evaluate("document.querySelector('details.ajustes').open = true")
        print("cuenta app:", " ".join((await page.text_content("#cuenta-slot")).split())[:120])
        await page.check("#h-cons-mayday"); await page.click("#h-perfil-cuenta"); await page.wait_for_timeout(4000)
        print("traer perfil:", await page.text_content("#h-msg"))
        print("hero:", " ".join((await page.text_content("#h-perfil")).split())[:200])
        await page.goto(B + "mayday-app/index.html?auto=1&go=1"); await page.wait_for_selector("#fin:not([hidden])", timeout=120000); await page.wait_for_timeout(5000)
        print("app fin:", await page.text_content("#f-msg"))
        await page.screenshot(path="/workspace/mayday/prototipo/capturas/live_cuenta_app.png", full_page=True)
        await page.evaluate("PalasCuenta.salir()")
        agg = {}
        for s,m,u in net: agg[(s,m,u)] = agg.get((s,m,u),0)+1
        for k,v in sorted(agg.items(), key=lambda x: x[0][2]): print("  ", k, v)
        print("ERRORES:", errs[:10])
        await b.close()
asyncio.run(main())
