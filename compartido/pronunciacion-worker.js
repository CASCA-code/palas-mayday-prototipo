/* pronunciacion-worker.js — corre Pronunciada (WebAssembly) fuera del hilo de la pantalla.
   Todo pasa en este equipo: el audio no sale de aquí. */
var BASE = "../vendor/pronunciada/";
var scorer = null, cargando = null;
function bytes(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error("no se pudo leer " + url); return r.arrayBuffer(); }).then(function (b) { return new Uint8Array(b); }); }
function cargar() {
  if (cargando) return cargando;
  cargando = new Promise(function (ok, mal) {
    self.Module = {
      locateFile: function (p) { return BASE + p; },
      onRuntimeInitialized: function () {
        Promise.all([bytes(BASE + "models/model.onnx"), bytes(BASE + "models/pronunciada-en.bin")]).then(function (v) {
          scorer = createPronunciationScorer(self.Module, v[0], v[1]); ok();
        }).catch(mal);
      },
      onAbort: function (e) { mal(new Error("wasm: " + e)); }
    };
    try { importScripts(BASE + "pronunciada.js", BASE + "pronunciada-wasm-main.js"); } catch (e) { mal(e); }
  });
  return cargando;
}
self.onmessage = function (ev) {
  var m = ev.data;
  if (m.tipo === "cargar") { var t0 = Date.now(); cargar().then(function () { self.postMessage({ id: m.id, ok: true, ms: Date.now() - t0 }); }, function (e) { cargando = null; self.postMessage({ id: m.id, ok: false, error: String(e && e.message || e) }); }); return; }
  if (m.tipo === "puntuar") {
    cargar().then(function () {
      var t = Date.now();
      var r = scorer.score(m.pcm, 16000, JSON.stringify(m.target), 0.5);
      self.postMessage({ id: m.id, ok: !r.error, resultado: r, ms: Date.now() - t, error: r.error });
    }, function (e) { self.postMessage({ id: m.id, ok: false, error: String(e && e.message || e) }); });
  }
};
