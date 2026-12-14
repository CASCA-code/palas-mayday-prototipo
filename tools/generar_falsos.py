# -*- coding: utf-8 -*-
"""Falsos amigos español-inglés en contexto de radio. Genera audio con edge-tts (varias voces) y agrega 'falsos' a mayday-app/js/pron.js."""
import asyncio, json, os
import edge_tts
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "mayday-app", "audio", "pron")
VOICES = [("us1", "en-US-GuyNeural"), ("us2", "en-US-AriaNeural"), ("in", "en-IN-PrabhatNeural"), ("gb", "en-GB-RyanNeural")]
# frase, palabra, significado correcto, trampa (lo que sugiere el español), explicación
FALSOS = [
  ("f01", "We are holding at the moment.", "at the moment", "ahora mismo", "al momento", "at the moment = ahora mismo; «al momento» sería right away."),
  ("f02", "Eventually we will return to the gate.", "eventually", "al final", "eventualmente", "eventually = al final, tarde o temprano; no «quizá»."),
  ("f03", "Actually, we need to divert.", "actually", "en realidad", "actualmente", "actually = en realidad; «actualmente» es currently."),
  ("f04", "Advise if you can assist the aircraft.", "assist", "ayudar", "asistir a", "assist = ayudar; «asistir a» un lugar es attend."),
  ("f05", "Exit the runway via bravo.", "exit", "salir de", "éxito", "exit = salida o salir; no tiene que ver con éxito (success)."),
  ("f06", "Notice the birds near the threshold.", "notice", "fíjate en", "noticia", "notice = darse cuenta, fijarse; «noticia» es news."),
  ("f07", "Record the time of the mayday call.", "record", "anota", "recuerda", "record = registrar o anotar; «recordar» es remember."),
  ("f08", "The captain realized the gear was down.", "realized", "se dio cuenta de que", "realizó", "realize = darse cuenta; «realizar» es carry out."),
  ("f09", "Remove the chocks before pushback.", "remove", "quita", "remueve", "remove = quitar; «remover» en español suele ser stir."),
  ("f10", "We will resume the approach shortly.", "resume", "reanudar", "resumir", "resume = reanudar; «resumir» es summarize."),
  ("f11", "The controller was very sensible.", "sensible", "sensato", "sensible", "sensible = sensato; «sensible» es sensitive."),
  ("f12", "Support equipment is on the ramp.", "support", "apoyo", "soportar", "support = apoyo; «soportar» es bear o tolerate."),
]
async def gen(text, voice, path):
    if os.path.exists(path) and os.path.getsize(path) > 1000: return
    await edge_tts.Communicate(text, voice).save(path)
async def main():
    os.makedirs(OUT, exist_ok=True)
    items = []
    tasks = []
    for fid, frase, pal, ok, trampa, nota in FALSOS:
        audio = {}
        for vk, vn in VOICES:
            fn = fid + "_" + vk + ".mp3"; audio[vk] = "audio/pron/" + fn
            tasks.append(gen(frase, vn, os.path.join(OUT, fn)))
        items.append({"id": fid, "frase": frase, "palabra": pal, "ok": ok, "trampa": trampa, "nota": nota, "audio": audio})
    await asyncio.gather(*tasks)
    p = os.path.join(ROOT, "mayday-app", "js", "pron.js")
    s = open(p).read(); d = json.loads(s[s.index("=") + 1:].strip().rstrip(";"))
    d["falsos"] = items
    open(p, "w").write("/* pron.js — pares mínimos, frases para shadowing y falsos amigos (generado por tools/generar_pron.py y tools/generar_falsos.py) */\nwindow.MAYDAY_PRON = " + json.dumps(d, ensure_ascii=False) + ";\n")
    print(len(items), "falsos;", len(os.listdir(OUT)), "archivos en audio/pron")
asyncio.run(main())
