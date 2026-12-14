import asyncio, json
from playwright.async_api import async_playwright
B = "http://127.0.0.1:8765/"; D = "/workspace/mayday/prototipo/contrato/ejemplos/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
        page = await (await b.new_context()).new_page()
        await page.goto(B + "palas-lab/index.html?demo=1"); await page.wait_for_timeout(2500)
        await page.evaluate("document.querySelector('#r-enviar').click()")
        perfil = json.loads(await page.evaluate("localStorage.getItem('PALAS_CONTRATO_perfil')"))
        for k in range(3):
            await page.goto(B + "mayday-app/index.html?auto=1&go=1"); await page.wait_for_selector("#fin:not([hidden])", timeout=60000)
        prog = json.loads(await page.evaluate("localStorage.getItem('PALAS_CONTRATO_progreso')"))
        prog["intentos"] = prog["intentos"][-4:]
        json.dump(perfil, open(D + "perfil_ejemplo.json", "w"), indent=1, ensure_ascii=False)
        json.dump(prog, open(D + "progreso_mayday_ejemplo.json", "w"), indent=1, ensure_ascii=False)
        print(list(perfil.keys())); print(json.dumps(perfil["eda"], ensure_ascii=False)[:700]); print(json.dumps(perfil["recomendacion_mayday"], ensure_ascii=False)[:500])
        print(json.dumps(perfil["estimulos"][0], ensure_ascii=False)); print(json.dumps(perfil["habilidades"][0], ensure_ascii=False)); print(json.dumps(perfil["resumen"], ensure_ascii=False)[:500])
        print(len(prog["banderas"]))
        await b.close()
asyncio.run(main())
