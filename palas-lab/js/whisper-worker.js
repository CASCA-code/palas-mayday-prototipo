/* whisper-worker.js — corre Whisper tiny.en (transformers.js, Apache-2.0) en un Web Worker.
   Busca el modelo primero en ../../vendor/whisper/models/ y, si no está, en huggingface.co. */
import { pipeline, env } from "../../vendor/whisper/transformers.min.js";
const base = new URL("../../vendor/whisper/", import.meta.url).href;
env.allowLocalModels = true;
env.localModelPath = base + "models/";
env.allowRemoteModels = true;
env.backends.onnx.wasm.wasmPaths = base;
env.backends.onnx.wasm.numThreads = 1;
let asr = null;
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.tipo === "cargar") {
      if (!asr) asr = await pipeline("automatic-speech-recognition", m.modelo || "Xenova/whisper-tiny.en", {
        dtype: "q8", device: "wasm", progress_callback: (p) => self.postMessage({ tipo: "progreso", p: { status: p.status, file: p.file, progress: p.progress } })
      });
      self.postMessage({ tipo: "listo" });
    } else if (m.tipo === "transcribir") {
      const t0 = performance.now();
      const out = await asr(m.pcm, { chunk_length_s: 30, no_repeat_ngram_size: 4, max_new_tokens: 120 });
      self.postMessage({ tipo: "texto", id: m.id, texto: out.text || "", ms: Math.round(performance.now() - t0) });
    }
  } catch (err) {
    self.postMessage({ tipo: "error", id: m.id, error: String(err && err.message || err) });
  }
};
