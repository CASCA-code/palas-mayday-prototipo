import json, os, time, wave
import numpy as np
from transformers import pipeline
D = "/workspace/mayday/datos_calibracion"
out_fn = D + "/asr_atc_tiny.json"
meta = json.load(open(D + "/atco2_meta.json"))
p = pipeline("automatic-speech-recognition", model="jlvdoorn/whisper-tiny.en-atco2-asr", device="cpu")
def leer(w):
    with wave.open(w) as f:
        return np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
res = {}; t0 = time.time()
for x in meta:
    r = p({"raw": leer(D + "/atco2_wav/%04d.wav" % x["i"]), "sampling_rate": 16000}, generate_kwargs={"no_repeat_ngram_size": 4, "max_new_tokens": 120})
    res[x["i"]] = r["text"].strip()
json.dump(res, open(out_fn, "w"))
print("atc_tiny listo", round(time.time() - t0), "s")
