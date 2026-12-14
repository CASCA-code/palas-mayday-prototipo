
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"])
        page = await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
        page.on("console", lambda m: errs.append(m.type+": "+m.text))
        page.on("pageerror", lambda e: errs.append("pageerror: "+str(e)))
        page.on("requestfailed", lambda r: errs.append("reqfail: "+r.url+" "+str(r.failure)))
        page.on("request", lambda r: errs.append("req: "+r.url))
        await page.goto("http://127.0.0.1:8765/" + sys.argv[1], wait_until="load"); await page.wait_for_timeout(int(sys.argv[3]) if len(sys.argv)>3 else 1500)
        print(await page.evaluate(sys.argv[2]))
        print("\n".join(errs[:25]))
        await b.close()
asyncio.run(main())
