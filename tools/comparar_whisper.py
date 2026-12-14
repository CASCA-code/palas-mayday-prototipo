import asyncio, sys, json
from playwright.async_api import async_playwright
BASE = "http://127.0.0.1:8765/mayday-app/index.html"
JS = """async (modelo) => {
  Transcribir.modeloWhisper = modelo; Radio.init();
  const t0 = performance.now(); await Transcribir.cargarWhisper(); const carga = performance.now() - t0;
  const out = []; const items = MAYDAY_BANCO.readback.slice(0, 12);
  for (const it of items) for (const v of ['us','acc']) {
    const b = await (await fetch(it.audio[v])).blob(); const pcm = await Radio.aPCM16k(b);
    const r = await Transcribir.whisper(pcm);
    const ref = Puntaje.normalize(it.atc_texto), hyp = Puntaje.normalize(r.texto);
    const crit = Puntaje.checkCritical(hyp, it.crit);
    out.push({id: it.id, v, ms: r.ms, texto: r.texto, rec: Puntaje.contentRecall(it.atc_texto, hyp), crit_ok: crit.filter(c => c.estado === 'correcto').length, crit_n: crit.length});
  }
  return {carga, out};
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
        res = {}
        for m in ["Xenova/whisper-tiny.en", "jlvdoorn/whisper-tiny.en-atco2-asr"]:
            page = await (await b.new_context()).new_page()
            await page.goto(BASE); await page.wait_for_timeout(800)
            res[m] = await page.evaluate(JS, m)
            await page.close()
        json.dump(res, open("/workspace/mayday/prototipo/tools/whisper_comparacion.json","w"), indent=1, ensure_ascii=False)
        for m, r in res.items():
            o = r["out"]
            for v in ["us","acc"]:
                s = [x for x in o if x["v"]==v]
                print(m, v, "carga_ms", round(r["carga"]), "recall", round(sum(x["rec"] for x in s)/len(s)), "criticos", sum(x["crit_ok"] for x in s), "/", sum(x["crit_n"] for x in s), "ms_prom", round(sum(x["ms"] for x in s)/len(s)))
            print("  ej:", o[1]["texto"], "|", o[3]["texto"])
        await b.close()
asyncio.run(main())
