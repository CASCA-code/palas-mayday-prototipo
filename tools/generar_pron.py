# -*- coding: utf-8 -*-
"""Banco de pronunciación y percepción para hispanohablantes (pares mínimos) + generación de audio con varias voces (HVPT).
Salida: mayday-app/js/pron.js y mayday-app/audio/pron/*.mp3"""
import asyncio, json, os, subprocess
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "mayday-app", "audio", "pron")
VOICES = [("us1", "en-US-GuyNeural"), ("us2", "en-US-AriaNeural"), ("in", "en-IN-PrabhatNeural"), ("gb", "en-GB-RyanNeural"), ("mx", "es-MX-JorgeNeural")]

# contraste, palabra A, palabra B, pista en español
PARES = [
  ("num_teen_ty", "thirteen", "thirty", "13 contra 30: el acento cae en -teen (thirTEEN) o en THIRty"),
  ("num_teen_ty", "fifteen", "fifty", "15 contra 50: fifteen suena /fɪfˈtiːn/, fifty /ˈfɪfti/"),
  ("num_teen_ty", "fourteen", "forty", "14 contra 40"),
  ("num_teen_ty", "sixteen", "sixty", "16 contra 60"),
  ("num_teen_ty", "eighteen", "eighty", "18 contra 80"),
  ("num_teen_ty", "nineteen", "ninety", "19 contra 90"),
  ("th", "three", "tree", "three: lengua entre los dientes. En radio se dice «tree» a propósito"),
  ("th", "thousand", "tousand", "thousand empieza con /θ/"),
  ("th", "north", "nort", "north termina en /θ/"),
  ("vb", "victor", "bictor", "victor con /v/: dientes sobre el labio, no /b/"),
  ("vb", "five", "fibe", "five termina en /v/"),
  ("vb", "above", "abob", "above: /v/ al inicio de -bove y al final"),
  ("vocal", "feet", "fit", "feet: /iː/ larga; fit: /ɪ/ corta"),
  ("vocal", "leave", "live", "leave larga, live corta"),
  ("vocal", "sheep", "ship", "sheep larga, ship corta"),
  ("final", "left", "lef", "di la /t/ final de left"),
  ("final", "hold", "hol", "di la /d/ final de hold"),
  ("final", "knots", "knot", "la /s/ final cambia el sentido: knots"),
  ("final", "cleared", "clear", "cleared termina en /d/"),
  ("ritmo", "descend", "descent", "descend: acento al final (deSCEND); descent: acento al inicio (DEsent)"),
  ("ritmo", "maintain", "mountain", "maintain: acento en -TAIN"),
]
# distractores de pronunciación que un hispanohablante produce: se usan solo como opción escrita, no como audio, salvo los pares de percepción
NO_AUDIO_B = {"tousand", "nort", "bictor", "fibe", "abob", "lef", "hol"}

FRASES_SOMBRA = [
  ("s01", "Descend and maintain flight level two four zero."),
  ("s02", "Turn left heading two seven zero, reduce speed two five zero knots."),
  ("s03", "Taxi to holding point runway two niner via alpha, hold short of runway zero two."),
  ("s04", "Cleared to land runway three zero, wind one five zero degrees, five knots."),
  ("s05", "Squawk four five two one, QNH one zero one three."),
  ("s06", "Mayday, mayday, mayday, engine failure, request vectors to the nearest airport."),
  ("s07", "Pan pan, pan pan, pan pan, medical emergency, request ambulance on arrival."),
  ("s08", "Unable to maintain altitude, we have a rapid decompression."),
]

def slug(w): return w.replace(" ", "_").replace("'", "")

async def gen(text, voice, path):
    if os.path.exists(path) and os.path.getsize(path) > 1000: return
    for k in range(3):
        try:
            await edge_tts.Communicate(text, voice).save(path); return
        except Exception as e:
            await asyncio.sleep(2)
    print("FALLO", text, voice)

async def main():
    os.makedirs(OUT, exist_ok=True)
    jobs, banco = [], []
    for i, (con, a, b, pista) in enumerate(PARES):
        item = {"id": "p%02d" % (i + 1), "contraste": con, "a": a, "b": b, "pista": pista, "audio": {"a": {}, "b": {}}}
        for vk, v in VOICES:
            pa = "audio/pron/%s_%s_a.mp3" % (item["id"], vk)
            jobs.append(gen(a, v, os.path.join(ROOT, "mayday-app", pa))); item["audio"]["a"][vk] = pa
            if b not in NO_AUDIO_B:
                pb = "audio/pron/%s_%s_b.mp3" % (item["id"], vk)
                jobs.append(gen(b, v, os.path.join(ROOT, "mayday-app", pb))); item["audio"]["b"][vk] = pb
        banco.append(item)
    sombra = []
    for sid, t in FRASES_SOMBRA:
        au = {}
        for vk, v in VOICES[:4]:
            p = "audio/pron/%s_%s.mp3" % (sid, vk)
            jobs.append(gen(t, v, os.path.join(ROOT, "mayday-app", p))); au[vk] = p
        sombra.append({"id": sid, "texto": t, "audio": au})
    sem = asyncio.Semaphore(6)
    async def lim(c):
        async with sem: await c
    await asyncio.gather(*[lim(j) for j in jobs])
    with open(os.path.join(ROOT, "mayday-app", "js", "pron.js"), "w") as f:
        f.write("/* pron.js — pares mínimos y frases para shadowing (generado por tools/generar_pron.py) */\n")
        f.write("window.MAYDAY_PRON = " + json.dumps({"pares": banco, "sombra": sombra, "voces": [v[0] for v in VOICES]}, ensure_ascii=False) + ";\n")
    faltan = [j for j in os.listdir(OUT)]
    print("archivos", len(faltan))

asyncio.run(main())
