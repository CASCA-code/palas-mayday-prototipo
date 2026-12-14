import asyncio
from playwright.async_api import async_playwright
BASE = "http://127.0.0.1:8765/"
async def idb(page):
    return await page.evaluate("""new Promise(function(res){ var q = indexedDB.open('PALAS_GRABACIONES'); q.onsuccess = function(){ var db = q.result; var names=[].slice.call(db.objectStoreNames); if(!names.length) return res({stores:[]}); var out={stores:names}; var pend=names.length; names.forEach(function(n){ var c=db.transaction(n).objectStore(n).count(); c.onsuccess=function(){out[n]=c.result; if(--pend===0) res(out)}; }); }; q.onerror=function(){res('err')}; })""")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx = await b.new_context(viewport={"width":390,"height":844})
        page = await ctx.new_page(); errs = []; net = []
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        page.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type=="error" else None)
        page.on("response", lambda r: net.append((r.status, r.request.method, r.url.split('?')[0])) if "supabase.co" in r.url else None)
        await page.goto(BASE + "palas-lab/index.html"); await page.evaluate("localStorage.clear()")
        await page.goto(BASE + "palas-lab/index.html?auto=1"); await page.wait_for_timeout(1000)
        await page.select_option("#i-dur", "3"); await page.select_option("#i-trans", "escribir"); await page.select_option("#i-sensor", "simulado")
        await page.click("#i-empezar"); await page.wait_for_timeout(800)
        if await page.query_selector(".hoja [data-aviso]"):
            print("hoja lab:", " ".join((await page.text_content(".hoja h2")).split()))
            await page.check(".hoja [data-aviso]"); await page.check(".hoja [data-audio]")
            await page.click(".hoja [data-ok]"); await page.wait_for_timeout(500)
        for k in range(240):
            await page.wait_for_timeout(1000)
            if await page.evaluate("!document.querySelector('#reporte').hidden"): break
        await page.wait_for_timeout(4000)
        print("grabaciones:", await idb(page))
        print("consent:", await page.evaluate("JSON.stringify(Object.keys(localStorage).filter(function(k){return /cons/i.test(k)}).map(function(k){return [k, localStorage.getItem(k).slice(0,200)]}))"))
        print("enviado:", await page.evaluate("(document.querySelector('#r-enviado')||{}).textContent"))
        print("red supabase:", net[:10])
        print("ERRORES:", errs[:8])
        await b.close()
asyncio.run(main())
