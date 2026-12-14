import json, subprocess, os, wave
import numpy as np
from faster_whisper import WhisperModel
def leer(w):
    with wave.open(w) as f:
        return np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
D = "/workspace/mayday/datos_voces_reales"
m = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=8)
out = {}
for f in sorted(os.listdir(D)):
    if not f.startswith("src") or "_16k" in f: continue
    sid = f.split(".")[0]; wav = os.path.join(D, sid + "_16k.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(D, f), "-ac", "1", "-ar", "16000", wav], check=True)
    segs, info = m.transcribe(leer(wav), language="en", vad_filter=False, beam_size=5, word_timestamps=True, condition_on_previous_text=False)
    out[sid] = [{"ini": round(s.start, 2), "fin": round(s.end, 2), "texto": s.text.strip(), "logprob": round(s.avg_logprob, 3), "no_speech": round(s.no_speech_prob, 3), "palabras": [[round(w.start,2), round(w.end,2), w.word, round(w.probability,2)] for w in (s.words or [])]} for s in segs]
    print(sid, len(out[sid]), flush=True)
json.dump(out, open(os.path.join(D, "seg_small.json"), "w"), indent=1)
