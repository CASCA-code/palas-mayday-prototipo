# -*- coding: utf-8 -*-
"""Genera los audios (edge-tts, solo practica) y los bancos JS de PALAS lab y MAYDAY app.
Uso: python3 tools/generar_audio.py   (desde /workspace/mayday/prototipo)"""
import asyncio, json, os, re, sys
import edge_tts
sys.path.insert(0, os.path.dirname(__file__))
from bancos import LAB, CHATTER, VOCAB, APP_ATC, APP_DECLARE, VOICES_US, VOICES_ACC

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RB_BANK = "/workspace/mayday/readback/bank.json"
D = {"0":"zero","1":"one","2":"two","3":"three","4":"four","5":"five","6":"six","7":"seven","8":"eight","9":"niner"}

def digits(s): return " ".join(D.get(c, "decimal" if c == "." else c) for c in s)

def thousands(n):
    n = int(n); th, rest = divmod(n, 1000); out = []
    if th: out.append(digits(str(th)) + " thousand")
    if rest: out.append(D[str(rest // 100)] + " hundred")
    return " ".join(out)

def spoken(t):
    t = re.sub(r"\[FL(\d+)\]", lambda m: "flight level " + digits(m.group(1)), t)
    t = re.sub(r"\[(\d+)ft\]", lambda m: thousands(m.group(1)) + " feet", t)
    t = re.sub(r"\[([\d.]+)\]", lambda m: digits(m.group(1)), t)
    return t

def plain(t):
    t = re.sub(r"\[FL(\d+)\]", r"flight level \1", t)
    t = re.sub(r"\[(\d+)ft\]", r"\1 feet", t)
    return re.sub(r"\[([\d.]+)\]", r"\1", t)

ES = [(r"^Que ", "¿Qué "), (r"\bSi necesitas", "Sí necesitas"), (r"rapida", "rápida"), (r"\bDonde esta", "¿Dónde está"), (r"\banos\b", "años"), (r"\besta\b", "está"),
      (r"\bComo esta\b", "Cómo está"), (r"\bcomo esta\b", "cómo está"), (r"\bperdida\b", "pérdida"), (r"cion\b", "ción"),
      (r"hidraulico", "hidráulico"), (r"\bavion\b", "avión"), (r"\bmas\b", "más"), (r"^Si\b", "Sí"), (r"\bSi\. ", "Sí. "),
      (r"Torreon", "Torreón"), (r"\bpego\b", "pegó"), (r"estrello", "estrelló"), (r"despues", "después"), (r"minimo", "mínimo"),
      (r"hagalo", "hágalo"), (r"rapido", "rápido"), (r"trafico", "tráfico"), (r"Trafico", "Tráfico"), (r"\bdiga\b", "diga"),
      (r"\bTe cambian a la puerta\b", "Te cambian a la puerta"), (r"Cancun", "Cancún"), (r"\bpidele\b", "pídele")]
def es(s):
    for a, b in ES: s = re.sub(a, b, s)
    if s.startswith("¿") and not s.endswith("?"): s += "?"
    return s

JOBS = []
def job(text, voice, path):
    JOBS.append((spoken(text), voice, path))

def build_lab():
    out_items = []
    adir = os.path.join(ROOT, "palas-lab", "audio")
    for k, it in enumerate(LAB):
        us = VOICES_US[k % len(VOICES_US)]; acc, acc_name = VOICES_ACC[k % len(VOICES_ACC)]
        o = {kk: vv for kk, vv in it.items() if kk not in ("atc", "debil")}
        if "atc" in it:
            o["atc_texto"] = plain(it["atc"])
            job(it["atc"], us, os.path.join(adir, f"{it['id']}_us.mp3"))
            job(it["atc"], acc, os.path.join(adir, f"{it['id']}_acc.mp3"))
            o["audio"] = {"us": f"audio/{it['id']}_us.mp3", "acc": f"audio/{it['id']}_acc.mp3", "acento": acc_name}
        if "debil" in it:
            job(it["debil"], "en-IN-PrabhatNeural", os.path.join(adir, f"{it['id']}_debil.mp3"))
            o["audio_debil"] = f"audio/{it['id']}_debil.mp3"; o["debil_texto"] = plain(it["debil"])
        if "crit" in it: o["crit"] = [{"tipo": a, "valor": b} for a, b in it["crit"]]
        if "el" in it: o["el"] = [{"nombre": a, "re": b} for a, b in it["el"]]
        for f in ("q", "tarjeta"):
            if f in it: o[f] = es(it[f])
        if "ops" in it: o["ops"] = [es(x) for x in it["ops"]]
        out_items.append(o)
    chat = []
    for k, c in enumerate(CHATTER):
        v = (VOICES_US + [x[0] for x in VOICES_ACC])[k % 12]
        p = f"audio/chat_{k:02d}.mp3"; job(c, v, os.path.join(adir, f"chat_{k:02d}.mp3")); chat.append(p)
    js = "/* Banco de reactivos del laboratorio PALAS. Generado por tools/generar_audio.py. Frases de entrenamiento, indicativos inventados. */\nwindow.PALAS_BANCO = " + json.dumps({"items": out_items, "chatter": chat}, ensure_ascii=False, indent=1) + ";\n"
    open(os.path.join(ROOT, "palas-lab", "js", "banco.js"), "w").write(js)

def rb_expected(text):
    m = re.match(r"^([A-Za-z]+ \d+), (.*)$", text)
    if not m: return text
    body = m.group(2).rstrip(".")
    return f"{body[0].upper()}{body[1:]}, {m.group(1)}."

def build_app():
    adir = os.path.join(ROOT, "mayday-app", "audio")
    rb = json.load(open(RB_BANK))["items"]
    drills = []
    for k, it in enumerate(rb):
        us = VOICES_US[k % len(VOICES_US)]; acc, acc_name = VOICES_ACC[(k + 3) % len(VOICES_ACC)]
        job(it["text_spoken"], us, os.path.join(adir, f"{it['id']}_us.mp3"))
        job(it["text_spoken"], acc, os.path.join(adir, f"{it['id']}_acc.mp3"))
        pilot_tx = it["category"] in ("mayday", "pan")
        drills.append({"id": it["id"], "cat": it["category"], "dif": it["difficulty"], "atc_texto": it["text"],
                       "rb": it["text"] if pilot_tx else rb_expected(it["text"]), "modo": "repetir" if pilot_tx else "readback",
                       "crit": [{"tipo": c["type"], "valor": c["value"]} for c in it["critical_items"]],
                       "audio": {"us": f"audio/{it['id']}_us.mp3", "acc": f"audio/{it['id']}_acc.mp3", "acento": acc_name}})
    vocab = []
    for k, (vid, en, esp, cat) in enumerate(VOCAB):
        v = (VOICES_US + [x[0] for x in VOICES_ACC])[k % 12]
        job(en.capitalize() + ".", v, os.path.join(adir, f"{vid}.mp3"))
        vocab.append({"id": vid, "en": en, "es": es(esp), "cat": cat, "audio": f"audio/{vid}.mp3"})
    atc = []
    for k, it in enumerate(APP_ATC):
        us = VOICES_US[k % len(VOICES_US)]; acc, acc_name = VOICES_ACC[(k + 5) % len(VOICES_ACC)]
        job(it["atc"], us, os.path.join(adir, f"{it['id']}_us.mp3")); job(it["atc"], acc, os.path.join(adir, f"{it['id']}_acc.mp3"))
        atc.append({"id": it["id"], "cat": it["cat"], "cs": it["cs"], "atc_texto": plain(it["atc"]), "tarjeta": es(it["tarjeta"]), "rb": it["rb"],
                    "el": [{"nombre": a, "re": b} for a, b in it["el"]],
                    "audio": {"us": f"audio/{it['id']}_us.mp3", "acc": f"audio/{it['id']}_acc.mp3", "acento": acc_name}})
    dec = [{"id": d["id"], "cat": d["cat"], "cs": d["cs"], "estacion": d["estacion"], "tipo_e": d["tipo_e"], "tarjeta": es(d["tarjeta"]), "rb": d["rb"],
            "el": [{"nombre": a, "re": b} for a, b in d["el"]]} for d in APP_DECLARE]
    chat = []
    for k, c in enumerate(CHATTER):
        v = (VOICES_US + [x[0] for x in VOICES_ACC])[(k + 4) % 12]
        job(c, v, os.path.join(adir, f"chat_{k:02d}.mp3")); chat.append(f"audio/chat_{k:02d}.mp3")
    js = "/* Banco de ejercicios de la app MAYDAY. Generado por tools/generar_audio.py. Readback: /workspace/mayday/readback/bank.json. */\nwindow.MAYDAY_BANCO = " + json.dumps({"readback": drills, "vocab": vocab, "atc": atc, "declarar": dec, "chatter": chat}, ensure_ascii=False, indent=1) + ";\n"
    open(os.path.join(ROOT, "mayday-app", "js", "banco.js"), "w").write(js)

async def run():
    sem = asyncio.Semaphore(8)
    async def one(t, v, p):
        if os.path.exists(p) and os.path.getsize(p) > 2000: return
        async with sem:
            for attempt in range(3):
                try:
                    await edge_tts.Communicate(t, v, rate="+5%").save(p); return
                except Exception as e:
                    print("retry", p, e); await asyncio.sleep(2)
    await asyncio.gather(*[one(*j) for j in JOBS])

if __name__ == "__main__":
    build_lab(); build_app()
    print("clips:", len(JOBS))
    asyncio.run(run())
    missing = [p for _, _, p in JOBS if not os.path.exists(p)]
    print("faltan:", missing)
