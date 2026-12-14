/* transcribir.js — tres maneras de pasar la voz a texto:
   1) "webspeech": Web Speech API del navegador (Chrome Android la manda al servicio de Google; iOS Safari usa el de Apple).
   2) "whisper": Whisper tiny.en corriendo dentro del navegador (transformers.js + ONNX WASM). Nada sale del teléfono.
   3) "escribir": el piloto escribe lo que dijo (respaldo).
   Existe en palas-lab/js y una copia en mayday-app/js. */
(function (G) {
  "use strict";
  var SR = G.SpeechRecognition || G.webkitSpeechRecognition;
  var AQUI = (document.currentScript && document.currentScript.src) || location.href;
  /* modeloWhisper: "Xenova/whisper-tiny.en" (general) o "jlvdoorn/whisper-tiny.en-atco2-asr" (afinado con radio ATC real, ATCO2; convertido a ONNX en tools/atc_onnx). */
  var T = { modo: "escribir", whisperListo: false, whisperCargando: false, ultimoError: null, modeloWhisper: "Xenova/whisper-tiny.en" };

  T.disponibles = function () {
    return { webspeech: !!SR, whisper: typeof WebAssembly === "object" && typeof Worker === "function", escribir: true };
  };
  T.elegirAuto = function () {
    var d = T.disponibles();
    T.modo = d.webspeech ? "webspeech" : (d.whisper ? "whisper" : "escribir");
    return T.modo;
  };

  // ---------------------------------------------------------------- Web Speech
  var rec = null, finales = [], confs = [], activo = false, interimCb = null;
  T.iniciarWS = function (onInterim) {
    if (!SR) return false;
    finales = []; confs = []; activo = true; interimCb = onInterim || null;
    rec = new SR(); rec.lang = "en-US"; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = function (e) {
      var interim = "";
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var r = e.results[i];
        if (r.isFinal) { finales.push(r[0].transcript); if (r[0].confidence) confs.push(r[0].confidence); }
        else interim += r[0].transcript;
      }
      if (interimCb) interimCb(finales.join(" ") + " " + interim);
    };
    rec.onerror = function (e) { T.ultimoError = e.error; };
    rec.onend = function () { if (activo) { try { rec.start(); } catch (x) { } } };
    try { rec.start(); } catch (x) { T.ultimoError = String(x); return false; }
    return true;
  };
  T.detenerWS = function () {
    return new Promise(function (resolve) {
      activo = false;
      if (!rec) return resolve({ texto: "", confianza: null });
      var r0 = rec; rec = null;
      var done = false, fin = function () { if (done) return; done = true; resolve({ texto: finales.join(" ").trim(), confianza: confs.length ? confs.reduce(function (a, b) { return a + b; }, 0) / confs.length : null }); };
      r0.onend = fin; try { r0.stop(); } catch (x) { fin(); }
      setTimeout(fin, 1500);
    });
  };

  // ---------------------------------------------------------------- Whisper (worker)
  var worker = null, pend = {}, seq = 0, listoProm = null;
  T.cargarWhisper = function (onProgreso) {
    if (listoProm) return listoProm;
    T.whisperCargando = true;
    listoProm = new Promise(function (resolve, reject) {
      try { worker = new Worker(new URL("whisper-worker.js", AQUI).href, { type: "module" }); }
      catch (e) { reject(e); return; }
      worker.onmessage = function (e) {
        var m = e.data;
        if (m.tipo === "progreso" && onProgreso) onProgreso(m.p);
        else if (m.tipo === "listo") { T.whisperListo = true; T.whisperCargando = false; resolve(true); }
        else if (m.tipo === "error") { T.whisperCargando = false; T.ultimoError = m.error; if (pend[m.id]) { pend[m.id].reject(new Error(m.error)); delete pend[m.id]; } else reject(new Error(m.error)); }
        else if (m.tipo === "texto" && pend[m.id]) { pend[m.id].resolve({ texto: m.texto.trim(), confianza: null, ms: m.ms }); delete pend[m.id]; }
      };
      worker.postMessage({ tipo: "cargar", modelo: T.modeloWhisper });
    });
    return listoProm;
  };
  T.whisper = function (pcm) {
    return T.cargarWhisper().then(function () {
      return new Promise(function (resolve, reject) { var id = ++seq; pend[id] = { resolve: resolve, reject: reject }; worker.postMessage({ tipo: "transcribir", id: id, pcm: pcm }, [pcm.buffer]); });
    });
  };

  G.Transcribir = T;
})(window);
