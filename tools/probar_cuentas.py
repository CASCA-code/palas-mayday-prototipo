import asyncio, json, base64
from playwright.async_api import async_playwright
BASE = "http://127.0.0.1:8765/"; OUT = "/workspace/mayday/prototipo/capturas/"
async def idb_count(page):
    return await page.evaluate("""new Promise(function(res){ try { var q = indexedDB.open('PALAS_GRABACIONES'); q.onsuccess = function(){ var db = q.result; if (!db.objectStoreNames.length) return res(0); var n = db.transaction(db.objectStoreNames[0]).objectStore(db.objectStoreNames[0]).count(); n.onsuccess=function(){res(n.result)}; n.onerror=function(){res(-1)}; }; q.onerror=function(){res(-2)}; } catch(e){ res(-3); } })""")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        page = await ctx.new_page(); errs = []; reqs = []
        page.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type in ("error","warning") else None)
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        page.on("request", lambda r: reqs.append(r.url) if "supabase" in r.url else None)
        await page.goto(BASE); await page.wait_for_timeout(1500)
        print("raiz redirige a:", page.url)
        print("modo cuenta:", await page.evaluate("window.PalasCuenta ? PalasCuenta.modo() : 'sin cuenta'"))
        await page.evaluate("document.querySelector('details.ajustes').open = true"); await page.wait_for_timeout(500)
        print("cuenta:", " ".join((await page.text_content("#cuenta-slot")).split())[:300])
        await page.screenshot(path=OUT + "despues_app_cuenta.png", full_page=True)
        # local mode
        await page.goto(BASE + "mayday-app/index.html?local=1"); await page.wait_for_timeout(1200)
        print("modo local:", await page.evaluate("PalasCuenta.modo()"))
        # lab
        await page.goto(BASE + "palas-lab/index.html"); await page.wait_for_timeout(1500)
        print("lab modo cuenta:", await page.evaluate("window.PalasCuenta ? PalasCuenta.modo() : 'sin cuenta'"), "| cuenta lab:", " ".join((await page.text_content("#cuenta-slot")).split())[:200])
        print("lab identidad:", await page.query_selector("#i-identidad") is not None)
        await page.screenshot(path=OUT + "lab_cuenta.png", full_page=True)
        print("grabaciones locales:", await idb_count(page))
        print("peticiones supabase:", len(reqs), sorted(set(u.split('?')[0] for u in reqs))[:6])
        print("ERRORES:", errs[:10])
        await b.close()
asyncio.run(main())
