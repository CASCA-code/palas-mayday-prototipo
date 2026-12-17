#!/usr/bin/env python3
"""Genera js/voz-real-banco.js (lab y app) a partir de compartido/audio_real/manifest.json.
Cada clip de voz real se vuelve un reactivo tipo R: el piloto escucha al controlador y hace el readback.
El objetivo del readback sale de readback_expected (indicativo al final), no se transcribe nada."""
import json, re, os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M = json.load(open(os.path.join(RAIZ, "compartido/audio_real/manifest.json"), encoding="utf-8"))
NATO = dict(zip("abcdefghijklmnopqrstuvwxyz", "alfa bravo charlie delta echo foxtrot golf hotel india juliett kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey xray yankee zulu".split()))
CORTO = {"ATCOSIM": "ATCOSIM", "UWB": "UWB-ATCC", "ATCO2": "ATCO2"}

def corpus(d):
    for k, v in CORTO.items():
        if d.startswith(k) or k in d.split()[0:2] or d.upper().startswith(k):
            return v
    return "ATCOSIM" if "ATCOSIM" in d else ("UWB-ATCC" if "UWB" in d else "ATCO2")

def fon(cs, transcript):
    """Indicativo como se dice por radio: nombre de aerolinea y cifras tal cual; letras sueltas en alfabeto fonetico."""
    palabras = transcript.split()
    out = []
    for tok in cs.strip().split():
        t = tok.lower()
        m = re.fullmatch(r"(\d+)([a-z]+)", t)
        if re.fullmatch(r"[a-z]+", t) and t not in palabras:
            out.append(" ".join(NATO[c] for c in t))       # OKCAP, HEX
        elif m:
            out.append(m.group(1) + " " + " ".join(NATO[c] for c in m.group(2)))   # 670N, 7AB
        else:
            out.append(tok)
    return " ".join(out)

def parte(tipo, v):
    v = str(v)
    if tipo == "heading": return "heading " + v
    if tipo == "altitude": return ("flight level " + v[2:]) if v.upper().startswith("FL") else (re.sub(r"\D", "", v) + " feet")
    if tipo == "speed": return "speed " + re.sub(r"\D", "", v)
    if tipo == "frequency": return "contact " + v
    if tipo == "squawk": return "squawk " + v
    if tipo == "qnh": return "QNH " + v
    if tipo == "runway": return "runway " + v
    return v

items, omitidos = [], []
for c in M["clips"]:
    re_ = c["readback_expected"]
    cs = [x for x in re_ if x["type"] == "callsign"][0]["value"]
    csf = fon(cs, c["transcript"])
    resto = [x for x in re_ if x["type"] != "callsign"]
    crit = [{"tipo": "callsign", "valor": csf}] + [{"tipo": x["type"], "valor": str(x["value"])} for x in resto]
    rb = ", ".join(parte(x["type"], x["value"]) for x in resto) + (", " if resto else "") + csf
    dudoso = c["audio_text_check"].startswith("weak")
    it = {"id": "VR_" + c["id"], "tipo": "R", "cat": "voz_real", "cs": cs, "rb": rb, "crit": crit, "atc_texto": c["transcript"],
          "audio_real": "../compartido/audio_real/" + c["file"], "voz_real": True, "dificultad": c["difficulty"],
          "acento": re.split(r"[,(;]", c["accent"])[0].replace(" controllers", "").strip(), "corpus": corpus(c["dataset"]), "ppm": c["speech_rate_wpm"], "dur_s": c["duration_s"], "real_traffic": bool(c["real_traffic"])}
    if dudoso: it["dudoso"] = True
    items.append(it)
cab = "/* voz-real-banco.js — generado por tools/voz_real_banco.py desde compartido/audio_real/manifest.json. No editar a mano.\n   Audio: ATCOSIM (TU Graz / EUROCONTROL), UWB-ATCC (Univ. of West Bohemia, CC BY-NC-SA 4.0), ATCO2 test set (proyecto ATCO2). Solo prototipo e investigacion. */\n"
datos_js = json.dumps({"version": 1, "items": items}, ensure_ascii=False, separators=(",", ":"))
js = cab + "window.PALAS_VOZ_REAL = " + datos_js + ";\nwindow.MAYDAY_VOZ_REAL = window.PALAS_VOZ_REAL;\n"
open(os.path.join(RAIZ, "palas-lab/js", "voz-real-banco.js"), "w", encoding="utf-8").write(js)
# la app de práctica no lleva el nombre del laboratorio
open(os.path.join(RAIZ, "mayday-app/js", "voz-real-banco.js"), "w", encoding="utf-8").write(cab + "window.MAYDAY_VOZ_REAL = " + datos_js + ";\n")
print(len(items), "reactivos;", sum(1 for i in items if i.get("dudoso")), "dudosos;", len(js), "bytes")
