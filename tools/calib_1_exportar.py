import pyarrow.parquet as pq, os, json, io, subprocess
D = "/workspace/mayday/datos_calibracion/atco2_wav"; os.makedirs(D, exist_ok=True)
t = pq.read_table("/workspace/mayday/datos_calibracion/atco2_1h_test.parquet").to_pylist()
meta = []
for i, x in enumerate(t):
    fn = os.path.join(D, "%04d.wav" % i)
    if not os.path.exists(fn):
        p = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", "16000", fn], input=x["audio"]["bytes"])
    meta.append({"i": i, "id": x["id"], "texto": x["text"], "dur": x["duration"]})
json.dump(meta, open("/workspace/mayday/datos_calibracion/atco2_meta.json", "w"), indent=0)
print(len(meta))
