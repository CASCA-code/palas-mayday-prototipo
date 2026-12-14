import wave, numpy as np, json, os, sys
D = "/workspace/mayday/datos_voces_reales"
def leer(w):
    with wave.open(w) as f:
        return np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
def segmentar(x, sr=16000, hop=0.02):
    n = int(sr * hop); fr = x[: len(x) // n * n].reshape(-1, n)
    # energy in speech band via simple spectral: use RMS of signal and zero crossings
    rms = 20 * np.log10(np.sqrt((fr ** 2).mean(1)) + 1e-6)
    lo, hi = np.percentile(rms, 15), np.percentile(rms, 95)
    th = lo + 0.45 * (hi - lo)
    act = rms > th
    # smooth: fill gaps < 0.5 s, drop runs < 0.6 s
    segs = []; i = 0; N = len(act)
    while i < N:
        if act[i]:
            j = i
            while j < N and (act[j] or (j + 25 < N and act[j:j+25].any())): j += 1
            if (j - i) * hop >= 0.8: segs.append([max(0, (i - 10) * hop), min(N * hop, (j + 10) * hop)])
            i = j
        else: i += 1
    return segs, (lo, hi, th)
out = {}
for f in sorted(os.listdir(D)):
    if not f.endswith("_16k.wav"): continue
    sid = f[:5]; x = leer(os.path.join(D, f)); s, st = segmentar(x)
    # split long segs > 14 s
    s2 = []
    for a, b in s:
        while b - a > 14: s2.append([a, a + 12]); a += 12
        s2.append([a, b])
    out[sid] = [[round(a, 2), round(b, 2)] for a, b in s2]
    print(sid, len(s2), "dur media", round(np.mean([b - a for a, b in s2]), 1) if s2 else 0, "umbral", [round(v, 1) for v in st])
json.dump(out, open(os.path.join(D, "cortes.json"), "w"))
