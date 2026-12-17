/* habla.js — velocidad, pausas, titubeos y pronunciación de cada respuesta hablada.
   Pronunciación: Pronunciada (moglearn/pronunciada, Apache-2.0; modelo de voz ZIPA CC BY 4.0) en WebAssembly,
   dentro de este equipo. Compara el audio con los sonidos esperados de la frase de radio (objetivos precalculados).
   Las definiciones y la fórmula están en ../metricas.md, sección 9. */
(function (G) {
  "use strict";
  var BASE = new URL(".", (document.currentScript && document.currentScript.src) || location.href).href;
  // Pesos editables, NO calibrados. Se pueden cambiar antes de cargar la página o con PalasHabla.PESOS.
  var PESOS_INI = {
    ingles: { contenido: 0.45, pronunciacion: 0.25, fluidez: 0.15, latencia: 0.15 },
    fluidez: { velocidad: 0.4, pausas: 0.3, titubeos: 0.3 },
    // referencias de la fluidez (sin calibrar)
    ref: { articulacion_ppm: 150, pausa_frac_max: 0.35, titubeos_por_10_palabras: 3, latencia_buena_ms: 1500, latencia_mala_ms: 6000 }
  };
  // calibracion.html guarda pesos y referencias en localStorage (CALIBRACION_INGLES.pesos_ingles); se mezclan sobre los iniciales
  function mezclarPesos(base, c) { var o = JSON.parse(JSON.stringify(base)); if (c) ["ingles", "fluidez", "ref"].forEach(function (k) { if (c[k]) Object.keys(c[k]).forEach(function (j) { if (typeof c[k][j] === "number" && isFinite(c[k][j])) o[k][j] = c[k][j]; }); }); return o; }
  var PESOS_CAL = null; try { var cc = JSON.parse(G.localStorage && localStorage.getItem("CALIBRACION_INGLES")); PESOS_CAL = cc && cc.pesos_ingles; } catch (e) { }
  var PESOS = mezclarPesos(PESOS_INI, G.PALAS_PESOS_INGLES || PESOS_CAL);
  var NUM = ["zero", "oh", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "niner", "tree", "fife"];
  var FILLERS = ["uh", "um", "umm", "uhm", "er", "erm", "eh", "ah", "hmm", "mm", "mmm", "este", "eeh", "ehm"];
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function r1(x) { return x == null || !isFinite(x) ? null : Math.round(x * 10) / 10; }

  // ---------------------------------------------------------------- motor de pronunciación (worker)
  var worker = null, objetivos = null, seq = 0, pend = {}, estado = { motor: "sin cargar", objetivos: false };
  function pedir(msg, transfer) {
    return new Promise(function (ok) {
      var id = ++seq; pend[id] = ok; msg.id = id;
      worker.postMessage(msg, transfer || []);
    });
  }
  function cargar() {
    if (worker) return estado._carga;
    try { worker = new Worker(BASE + "pronunciacion-worker.js"); } catch (e) { estado.motor = "error: " + e.message; return Promise.resolve(false); }
    worker.onmessage = function (e) { var f = pend[e.data.id]; if (f) { delete pend[e.data.id]; f(e.data); } };
    worker.onerror = function (e) { estado.motor = "error: " + (e.message || "worker"); Object.keys(pend).forEach(function (k) { pend[k]({ ok: false, error: estado.motor }); delete pend[k]; }); };
    estado.motor = "cargando";
    var t0 = performance.now();
    estado._carga = Promise.all([
      pedir({ tipo: "cargar" }),
      objetivos ? Promise.resolve(objetivos) : fetch(BASE + "pronunciacion-objetivos.json").then(function (r) { return r.json(); })
    ]).then(function (v) {
      objetivos = v[1]; estado.objetivos = true;
      estado.motor = v[0].ok ? "listo" : "error: " + v[0].error;
      estado.carga_ms = Math.round(performance.now() - t0);
      return v[0].ok;
    }).catch(function (e) { estado.motor = "error: " + (e && e.message || e); return false; });
    return estado._carga;
  }

  function objetivo(itemId) { return objetivos && objetivos[itemId] || null; }

  /* pcm: Float32Array mono 16 kHz. Devuelve puntajes 0–100 por palabra y por sonido. */
  function pronunciar(pcm, itemId) {
    return cargar().then(function (ok) {
      var ob = objetivo(itemId);
      if (!ok) return { error: estado.motor };
      if (!ob) return { error: "sin frase esperada para " + itemId };
      if (!pcm || pcm.length < 1600) return { error: "audio muy corto" };
      function uno(target) { var copia = new Float32Array(pcm); return pedir({ tipo: "puntuar", pcm: copia, target: target }, [copia.buffer]); }
      // alturas en pies: se puntúa contra la forma dígito a dígito y contra «nine thousand»; se queda la mejor
      return uno(ob.target).then(function (r) {
        if (!r.ok) return { error: r.error || "sin resultado" };
        var a = resumirPron(r.resultado, r.ms);
        if (!ob.target_alt) return a;
        return uno(ob.target_alt).then(function (r2) {
          if (!r2.ok) return a;
          var b = resumirPron(r2.resultado, r2.ms);
          var mejor = (b.pronunciacion || 0) > (a.pronunciacion || 0) ? b : a;
          mejor.forma = mejor === b ? "miles" : "digitos";
          return mejor;
        });
      });
    });
  }
  function resumirPron(res, ms) {
    var palabras = (res.words || []).map(function (w) {
      var p = w.omitted ? 0 : (w.prob == null ? null : Math.round(100 * w.prob));
      return { palabra: w.text, puntaje: p, omitida: !!w.omitted,
        sonidos: (w.phones || []).map(function (f) { return { ipa: f.ipa, puntaje: f.prob == null ? null : Math.round(100 * f.prob), inicio: r1(f.start), fin: r1(f.end) }; }) };
    });
    var con = palabras.filter(function (w) { return w.puntaje != null; });
    var media = con.length ? con.reduce(function (a, w) { return a + w.puntaje; }, 0) / con.length : null;
    var dichos = palabras.filter(function (w) { return !w.omitida; }).length;
    var peores = con.slice().sort(function (a, b) { return a.puntaje - b.puntaje; }).slice(0, 3).map(function (w) { return { palabra: w.palabra, puntaje: w.puntaje, omitida: w.omitida }; });
    return { pronunciacion: media == null ? null : Math.round(media), frase: res.prob == null ? null : Math.round(100 * res.prob),
      palabras: palabras, peores: peores, cobertura: palabras.length ? Math.round(100 * dichos / palabras.length) : null, calculo_ms: ms };
  }

  // ---------------------------------------------------------------- fluidez
  /* Palabras dichas: de la transcripción si la hay; si no, núcleos silábicos detectados en el audio (aprox.). */
  function palabrasDe(texto) {
    if (!texto) return null;
    var t = String(texto).toLowerCase().replace(/[^a-z0-9áéíóúñ'.\s]/g, " ").split(/\s+/).filter(Boolean);
    return t;
  }
  function silabasAudio(pcm, sr) {
    // envolvente de energía cada 10 ms; picos separados >= 120 ms cuentan como sílabas (estimación)
    var paso = Math.round(sr * 0.01), env = [];
    for (var i = 0; i + paso <= pcm.length; i += paso) { var s = 0; for (var k = 0; k < paso; k++) s += pcm[i + k] * pcm[i + k]; env.push(Math.sqrt(s / paso)); }
    if (env.length < 5) return 0;
    var mx = Math.max.apply(null, env) || 1, n = 0, ult = -99;
    for (var j = 2; j < env.length - 2; j++) {
      var v = env[j];
      if (v > 0.15 * mx && v >= env[j - 1] && v >= env[j - 2] && v >= env[j + 1] && v >= env[j + 2] && j - ult >= 12) { n++; ult = j; }
    }
    return n;
  }

  /* Puntajes de fluidez y latencia desde rasgos crudos (misma fórmula que usa fluidez()); la usa calibracion.html
     para recalcular con otros pesos sin volver a procesar el audio. raw: {articulacion_ppm, pausa_total_ms, tramo_ms, palabras, titubeos, latencia_ms} */
  function puntuar(raw, P) {
    P = P || PESOS; var ref = P.ref, art = raw.articulacion_ppm, tramo = raw.tramo_ms || 0, nPal = raw.palabras, lat = raw.latencia_ms;
    var sVel = art == null ? null : Math.round(clamp(100 * art / ref.articulacion_ppm, 0, 100));
    var frac = tramo > 0 ? (raw.pausa_total_ms || 0) / tramo : 0;
    var sPau = tramo > 0 ? Math.round(clamp(100 * (1 - frac / ref.pausa_frac_max), 0, 100)) : null;
    var tit = raw.titubeos || 0, por10 = nPal ? tit / nPal * 10 : tit;
    var sTit = nPal == null ? null : Math.round(clamp(100 * (1 - por10 / ref.titubeos_por_10_palabras), 0, 100));
    var sLat = lat == null ? (nPal === 0 || tramo === 0 ? 0 : null) : Math.round(clamp(100 * (ref.latencia_mala_ms - lat) / (ref.latencia_mala_ms - ref.latencia_buena_ms), 0, 100));
    var F = P.fluidez, partes = [[sVel, F.velocidad], [sPau, F.pausas], [sTit, F.titubeos]], sw = 0, sa = 0;
    partes.forEach(function (p) { if (p[0] != null) { sa += p[0] * p[1]; sw += p[1]; } });
    return { vel_puntaje: sVel, pausas_puntaje: sPau, titubeos_puntaje: sTit, latencia_puntaje: sLat, fluidez: sw ? Math.round(sa / sw) : null };
  }

  /* r: respuesta { texto, latencia_ms, pausas:[ms], voz_ms, inicio_ms, fin_ms, voz_activa_ms } */
  function fluidez(r, pcm, sr) {
    r = r || {};
    var toks = palabrasDe(r.texto), fillers = 0, repes = 0, nPal = null, fuente = "sin dato";
    if (toks) {
      var lim = toks.filter(function (w) { if (FILLERS.indexOf(w) >= 0) { fillers++; return false; } return true; });
      for (var i = 1; i < lim.length; i++) if (lim[i] === lim[i - 1] && lim[i].length > 1 && NUM.indexOf(lim[i]) < 0) repes++;
      nPal = lim.length; fuente = "transcripción";
    } else if (pcm && sr) { nPal = silabasAudio(pcm, sr) / 1.5; fuente = "sílabas del audio (aprox.)"; }
    var pausas = (r.pausas || []).filter(function (p) { return p >= 250; });
    var pausaTotal = pausas.reduce(function (a, b) { return a + b; }, 0);
    var tramo = r.inicio_ms != null && r.fin_ms != null ? Math.max(0, r.fin_ms - r.inicio_ms) : (r.voz_ms || 0);
    var hablando = Math.max(0, tramo - pausaTotal);
    var ppm = nPal != null && tramo > 500 ? nPal / (tramo / 60000) : null;
    var art = nPal != null && hablando > 400 ? nPal / (hablando / 60000) : null;
    var sc = puntuar({ articulacion_ppm: art, pausa_total_ms: pausaTotal, tramo_ms: tramo, palabras: nPal, titubeos: fillers + repes, latencia_ms: r.latencia_ms });
    var sVel = sc.vel_puntaje, sPau = sc.pausas_puntaje, sTit = sc.titubeos_puntaje, sLat = sc.latencia_puntaje, lat = r.latencia_ms;
    return { palabras: nPal == null ? null : r1(nPal), fuente_palabras: fuente, ppm: r1(ppm), articulacion_ppm: r1(art),
      pausas: pausas.length, pausa_total_ms: Math.round(pausaTotal), pausa_max_ms: pausas.length ? Math.max.apply(null, pausas) : 0,
      tramo_ms: Math.round(tramo), latencia_ms: lat == null ? null : Math.round(lat),
      muletillas: fillers, repeticiones: repes, titubeos: fillers + repes,
      vel_puntaje: sVel, pausas_puntaje: sPau, titubeos_puntaje: sTit, latencia_puntaje: sLat,
      fluidez: sc.fluidez };
  }

  /* contenido 0–100: datos clave correctos (puntaje.js). pron: resultado de pronunciar(). */
  function combinar(contenido, fl, pron, Pw) {
    var P = (Pw || PESOS).ingles, partes = [
      [contenido, P.contenido],
      [pron && pron.pronunciacion != null ? pron.pronunciacion : null, P.pronunciacion],
      [fl && fl.fluidez != null ? fl.fluidez : null, P.fluidez],
      [fl && fl.latencia_puntaje != null ? fl.latencia_puntaje : null, P.latencia]
    ], sw = 0, sa = 0, usados = [];
    partes.forEach(function (p, i) { if (p[0] != null) { sa += p[0] * p[1]; sw += p[1]; usados.push(["contenido", "pronunciacion", "fluidez", "latencia"][i]); } });
    return { ingles: sw ? Math.round(sa / sw) : null, partes_usadas: usados };
  }

  /* Comprensión dicha en voz (reactivos C): grupos de palabras clave de la respuesta esperada. */
  function comprensionVoz(itemId, texto) {
    var ob = objetivo(itemId); if (!ob || !ob.claves) return null;
    if (!texto) return 0;
    var t = " " + String(texto).toLowerCase().replace(/[^a-z0-9\s]/g, " ") + " ";
    var nums = G.Puntaje ? G.Puntaje.normalize(texto) : [];
    var ok = ob.claves.filter(function (g) { return g.some(function (k) { return t.indexOf(" " + k + " ") >= 0 || nums.indexOf(k) >= 0; }); }).length;
    return Math.round(100 * ok / ob.claves.length);
  }

  G.PalasHabla = { puntuar: puntuar, PESOS: PESOS, PESOS_INI: PESOS_INI, mezclarPesos: mezclarPesos, cargar: cargar, estado: estado, objetivo: objetivo, pronunciar: pronunciar, fluidez: fluidez, combinar: combinar, comprensionVoz: comprensionVoz, resumirPron: resumirPron };
})(typeof window !== "undefined" ? window : globalThis);
