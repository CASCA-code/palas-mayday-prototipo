# Corre el modelo ATC (jlvdoorn/whisper-tiny.en-atco2-asr, convertido a CTranslate2 int8) con faster-whisper.
# Uso: python3 asr_atc_ct2.py voces|calib
import json, sys, wave, time
import numpy as np
from faster_whisper import WhisperModel
M = WhisperModel("/home/box/tools/ct2-atc-tiny-f32", device="cpu", compute_type="float32", cpu_threads=4)
def leer(w):
    with wave.open(w) as f:
        return np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
def tr(w):
    segs, _ = M.transcribe(leer(w), language="en", beam_size=1, condition_on_previous_text=False, vad_filter=False, no_repeat_ngram_size=4)
    return " ".join(s.text.strip() for s in segs)
t0 = time.time()
if sys.argv[1] == "voces":
    D = "/workspace/mayday/datos_voces_reales"
    res = json.load(open(D + "/trans_small.json"))
    for cid, r in res.items(): r["atc"] = tr(D + "/cortes/" + cid + ".wav")
    json.dump(res, open(D + "/trans_small.json", "w"), indent=1)
else:
    D = "/workspace/mayday/datos_calibracion"
    meta = json.load(open(D + "/atco2_meta.json"))
    res = {x["i"]: tr(D + "/atco2_wav/%04d.wav" % x["i"]) for x in meta}
    json.dump(res, open(D + "/asr_atc_tiny.json", "w"))
print(sys.argv[1], "listo", round(time.time() - t0), "s", flush=True)
