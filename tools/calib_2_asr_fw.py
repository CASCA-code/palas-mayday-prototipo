# ASR de los clips ATCO2 con faster-whisper en float32 (int8 da basura en esta máquina).
# Sin "temperature fallback" y con tope de tokens, para que no se atore en clips de puro ruido.
import json, os, sys, wave, time
import numpy as np
from faster_whisper import WhisperModel
D = "/workspace/mayday/datos_calibracion"
meta = json.load(open(D + "/atco2_meta.json"))
def leer(w):
    with wave.open(w) as f:
        return np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
for name in sys.argv[1:]:
    out_fn = D + "/asr_" + name.replace("/", "_") + ".json"
    if os.path.exists(out_fn): continue
    m = WhisperModel(name, device="cpu", compute_type="float32", cpu_threads=8)
    res = {}; t0 = time.time()
    for k, x in enumerate(meta):
        segs, _ = m.transcribe(leer(D + "/atco2_wav/%04d.wav" % x["i"]), language="en", beam_size=1, temperature=0.0,
                               condition_on_previous_text=False, vad_filter=False, without_timestamps=True, max_new_tokens=100)
        res[x["i"]] = " ".join(s.text.strip() for s in segs)
        if k % 50 == 0: print(name, k, round(time.time() - t0), "s", flush=True)
    json.dump(res, open(out_fn, "w"))
    print(name, "listo", round(time.time() - t0), "s", flush=True)
