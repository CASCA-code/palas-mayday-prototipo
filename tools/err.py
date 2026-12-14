
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
        page = await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
        page.on("console", lambda m: errs.append(m.type+": "+m.text))
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)+" "+str(e.stack)[:600]))
        await page.goto("http://127.0.0.1:8765/" + sys.argv[1]); await page.wait_for_timeout(2000)
        print("\n".join(errs[:10]))
        await b.close()
asyncio.run(main())
