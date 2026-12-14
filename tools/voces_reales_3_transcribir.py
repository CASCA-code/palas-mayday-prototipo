import json, os, wave, numpy as np
from faster_whisper import WhisperModel
D = "/workspace/mayday/datos_voces_reales"; C = D + "/cortes"; os.makedirs(C, exist_ok=True)
def leer(w):
    with wave.open(w) as f:
        return np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
cortes = json.load(open(D + "/cortes.json"))
m = WhisperModel("small", device="cpu", compute_type="float32", cpu_threads=8)
res = {}
for sid, segs in cortes.items():
    x = leer(D + "/%s_16k.wav" % sid)
    for k, (a0, b0) in enumerate(segs):
        y = x[int(a0 * 16000): int(b0 * 16000)]
        cid = "%s_%03d" % (sid, k)
        with wave.open(C + "/" + cid + ".wav", "w") as f:
            f.setnchannels(1); f.setsampwidth(2); f.setframerate(16000); f.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
        ss, _ = m.transcribe(y, language="en", beam_size=5, condition_on_previous_text=False, initial_prompt="Air traffic control radio. Heading, flight level, runway, contact, squawk, cleared.")
        ss = list(ss)
        res[cid] = {"ini": a0, "fin": b0, "small": " ".join(s.text.strip() for s in ss), "no_speech": max([s.no_speech_prob for s in ss] or [1]), "logprob": min([s.avg_logprob for s in ss] or [-9])}
json.dump(res, open(D + "/trans_small.json", "w"), indent=1)
print(len(res))
