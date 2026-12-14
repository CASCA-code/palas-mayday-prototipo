import json, wave, numpy as np
from transformers import pipeline
D = "/workspace/mayday/datos_voces_reales"
res = json.load(open(D + "/trans_small.json"))
p = pipeline("automatic-speech-recognition", model="jlvdoorn/whisper-tiny.en-atco2-asr", device="cpu")
for cid, r in res.items():
    with wave.open(D + "/cortes/" + cid + ".wav") as f:
        y = np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    r["atc"] = p({"raw": y, "sampling_rate": 16000}, generate_kwargs={"no_repeat_ngram_size": 4, "max_new_tokens": 120})["text"].strip()
json.dump(res, open(D + "/trans_small.json", "w"), indent=1)
print("ok")
