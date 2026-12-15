/* voz-rasgos.js — rasgos de voz por respuesta grabada: F0, jitter, shimmer, variación de F0 y pausas.
   Código propio, en JS sin dependencias. Definiciones tomadas de Praat (Paul Boersma, "Praat: doing phonetics by computer"):
   - F0 por autocorrelación con ventana de 40 ms, paso de 10 ms, búsqueda entre 70 y 400 Hz, umbral de sonoridad 0.45.
   - Jitter (local): media de |T_i − T_(i+1)| / media de T, sobre periodos consecutivos.
   - Shimmer (local): media de |A_i − A_(i+1)| / media de A, con A = amplitud pico a pico de cada periodo.
   No es una implementación de Praat ni está validada contra él: se usa como medida relativa dentro de la misma sesión.
   Pausas y titubeos vienen de la detección de voz del laboratorio (radio.js) y del puntaje (puntaje.js). */
(function (G) {
  "use strict";
  function media(a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function sd(a) { var m = media(a); return a.length > 1 ? Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1)) : null; }

  function f0Ventana(x, sr) {
    var n = x.length, minLag = Math.floor(sr / 400), maxLag = Math.ceil(sr / 70);
    if (n < maxLag * 2) return null;
    var m = media(x), e0 = 0, i;
    for (i = 0; i < n; i++) e0 += (x[i] - m) * (x[i] - m);
    if (e0 < 1e-7) return null;
    var mejor = 0, mejorLag = 0, rs = [];
    for (var lag = minLag; lag <= maxLag; lag++) {
      var s = 0, ea = 0, eb = 0;
      for (i = 0; i + lag < n; i++) { var a = x[i] - m, b = x[i + lag] - m; s += a * b; ea += a * a; eb += b * b; }
      var r = s / Math.sqrt(ea * eb + 1e-12);
      rs[lag] = r;
      if (r > mejor) { mejor = r; mejorLag = lag; }
    }
    if (mejor < 0.45 || !mejorLag) return null;
    /* Evita el error de octava: si un pico más temprano (periodo más corto) llega al 90 % del máximo, se toma ese. */
    for (var l2 = minLag + 1; l2 < mejorLag; l2++) {
      if (rs[l2] >= 0.9 * mejor && rs[l2] >= rs[l2 - 1] && rs[l2] >= rs[l2 + 1]) { mejorLag = l2; break; }
    }
    /* interpolación parabólica del pico */
    var pl = mejorLag;
    if (rs[pl - 1] != null && rs[pl + 1] != null) { var den = rs[pl - 1] - 2 * rs[pl] + rs[pl + 1]; if (den) pl = pl + 0.5 * (rs[pl - 1] - rs[pl + 1]) / den; }
    return { f0: sr / pl, r: mejor, periodo: pl };
  }

  /* periodos ciclo a ciclo: busca picos sucesivos separados por ~1 periodo */
  function periodos(x, sr, lag) {
    var picos = [], i = Math.round(lag);
    while (i < x.length - lag) {
      var ini = i - Math.round(lag * 0.25), fin = i + Math.round(lag * 0.25), mejor = ini;
      for (var k = ini; k <= fin; k++) if (k >= 0 && k < x.length && x[k] > x[mejor]) mejor = k;
      if (mejor >= 0 && (!picos.length || mejor > picos[picos.length - 1])) picos.push(mejor);
      i = mejor + Math.round(lag * 0.8) > i ? mejor + Math.max(2, Math.round(lag * 0.8)) : i + 1;
    }
    var T = [], A = [];
    for (var p = 1; p < picos.length; p++) {
      var a = picos[p - 1], b = picos[p];
      // interpolación parabólica del pico para precisión submuestra
      var ta = a, tb = b;
      if (a > 0 && a < x.length - 1) { var d = x[a - 1] - 2 * x[a] + x[a + 1]; if (d) ta = a + 0.5 * (x[a - 1] - x[a + 1]) / d; }
      if (b > 0 && b < x.length - 1) { var d2 = x[b - 1] - 2 * x[b] + x[b + 1]; if (d2) tb = b + 0.5 * (x[b - 1] - x[b + 1]) / d2; }
      var per = (tb - ta) / sr;
      if (per < 1 / 400 || per > 1 / 70) continue;
      var mn = Infinity, mx = -Infinity;
      for (var j = a; j <= b; j++) { if (x[j] < mn) mn = x[j]; if (x[j] > mx) mx = x[j]; }
      T.push(per); A.push(mx - mn);
    }
    return { T: T, A: A };
  }

  function jitterShimmer(T, A) {
    if (T.length < 4) return { jitter: null, shimmer: null };
    var dT = 0, dA = 0, nA = 0;
    for (var i = 1; i < T.length; i++) {
      dT += Math.abs(T[i] - T[i - 1]);
      // solo pares de periodos casi iguales (evita saltos de octava)
      if (T[i] / T[i - 1] > 0.8 && T[i] / T[i - 1] < 1.25) { dA += Math.abs(A[i] - A[i - 1]); nA++; }
    }
    var mT = media(T), mA = media(A);
    return { jitter: mT ? 100 * (dT / (T.length - 1)) / mT : null, shimmer: mA && nA ? 100 * (dA / nA) / mA : null };
  }

  /* pcm: Float32Array mono; sr: frecuencia de muestreo. Devuelve rasgos o null si no hay voz sonora suficiente. */
  function analizar(pcm, sr) {
    var win = Math.round(0.04 * sr), hop = Math.round(0.01 * sr);
    var f0s = [], sonoras = [];
    for (var s = 0; s + win <= pcm.length; s += hop) {
      var seg = pcm.subarray(s, s + win);
      var r = f0Ventana(seg, sr);
      if (r) { f0s.push(r.f0); sonoras.push({ s: s, lag: r.periodo }); }
    }
    var total = Math.floor((pcm.length - win) / hop) + 1;
    if (f0s.length < 5) return { f0_media: null, f0_sd: null, jitter: null, shimmer: null, fraccion_sonora: total > 0 ? Math.round(100 * f0s.length / total) : null, ventanas: f0s.length };
    // jitter y shimmer sobre tramos sonoros contiguos
    var T = [], A = [];
    sonoras.forEach(function (w, k) {
      if (k && w.s - sonoras[k - 1].s !== hop) { T.push(null); }
      var p = periodos(pcm.subarray(w.s, w.s + win), sr, w.lag);
      p.T.forEach(function (t, j) { T.push(t); A.push(p.A[j]); });
    });
    var Tf = [], Af = [];
    for (var i = 0; i < T.length; i++) if (T[i] != null) { Tf.push(T[i]); Af.push(A[i]); }
    var js = jitterShimmer(Tf, Af);
    var r3 = function (v, d) { return v == null ? null : Math.round(v * Math.pow(10, d)) / Math.pow(10, d); };
    return { f0_media: r3(media(f0s), 1), f0_sd: r3(sd(f0s), 2), f0_cv: r3(100 * sd(f0s) / media(f0s), 2),
      jitter: r3(js.jitter, 3), shimmer: r3(js.shimmer, 3), fraccion_sonora: Math.round(100 * f0s.length / total), ventanas: f0s.length };
  }

  /* Decodifica un blob grabado a mono a su frecuencia original. */
  function decodificar(blob) {
    var AC = G.AudioContext || G.webkitAudioContext, ctx = new AC();
    return blob.arrayBuffer().then(function (ab) { return ctx.decodeAudioData(ab); }).then(function (b) {
      var x = b.getChannelData(0), sr = b.sampleRate; ctx.close();
      return { pcm: x, sr: sr };
    });
  }

  G.PalasVoz = { analizar: analizar, decodificar: decodificar };
})(window);
