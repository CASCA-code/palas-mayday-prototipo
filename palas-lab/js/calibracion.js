/* calibracion.js — revisar distribuciones reales, cargar evaluaciones de referencia y ajustar pesos y umbrales
   del puntaje de inglés sin tocar código. Guarda en localStorage (CALIBRACION_INGLES), que leen habla.js y areas-ingles.js. */
(function () {
  "use strict";
  var H = window.PalasHabla, A = window.AreasIngles, KEY = A.KEY;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mean(a) { a = a.filter(function (x) { return x != null && isFinite(x); }); return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function q(a, p) { a = a.filter(function (x) { return x != null && isFinite(x); }).sort(function (x, y) { return x - y; }); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : null; }
  function rnd(x, d) { if (x == null) return null; var k = Math.pow(10, d || 0); return Math.round(x * k) / k; }

  var sesiones = [], refs = [];
  var guardada = (function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  var P = H.mezclarPesos(H.PESOS_INI, guardada.pesos_ingles);
  var Uq = Object.assign({}, A.DEF, guardada.umbrales || {});

  var CAMPOS = [
    { g: "Peso de cada parte del inglés", k: "ingles", c: [["contenido", "Contenido (datos correctos)"], ["pronunciacion", "Pronunciación"], ["fluidez", "Fluidez"], ["latencia", "Latencia"]], step: 0.05 },
    { g: "Peso dentro de la fluidez", k: "fluidez", c: [["velocidad", "Velocidad"], ["pausas", "Pausas"], ["titubeos", "Titubeos"]], step: 0.05 },
    { g: "Referencias de la fluidez", k: "ref", c: [["articulacion_ppm", "Palabras por minuto para 100"], ["pausa_frac_max", "Fracción de pausa que da 0"], ["titubeos_por_10_palabras", "Titubeos por 10 palabras que dan 0"], ["latencia_buena_ms", "Latencia que da 100 (ms)"], ["latencia_mala_ms", "Latencia que da 0 (ms)"]], step: 1 },
    { g: "Umbrales de las cinco medidas", k: "umbrales", c: [["min_n", "Respuestas mínimas por grupo"], ["caida_clara", "Caída con estímulos que se marca (puntos)"], ["error_numeros", "Error en números que se marca (%)"], ["brecha_llano", "Brecha llano − fraseología (puntos)"], ["latencia_llano", "Latencia llano ÷ fraseología"], ["comprension_senal", "Comprensión mínima con mala señal"], ["olvido_min", "Repasos mínimos para la curva de olvido"], ["retencion_base", "Retención objetivo de FSRS"], ["retencion_max_ajuste", "Ajuste máximo de retención por categoría"], ["aprobado", "Puntaje de aprobado (recordado)"]], step: 0.01 }
  ];
  function valor(k, c) { return k === "umbrales" ? Uq[c] : P[k][c]; }
  function inicial(k, c) { return k === "umbrales" ? A.DEF[c] : H.PESOS_INI[k][c]; }
  function pintarPesos() {
    $("#c-pesos").innerHTML = CAMPOS.map(function (g) {
      return "<fieldset><legend>" + esc(g.g) + "</legend>" + g.c.map(function (c) {
        var v = valor(g.k, c[0]), cam = v !== inicial(g.k, c[0]);
        return '<label' + (cam ? ' class="cambiado"' : "") + "><span>" + esc(c[1]) + '</span><input type="number" step="any" data-k="' + g.k + '" data-c="' + c[0] + '" value="' + v + '"></label>';
      }).join("") + "</fieldset>";
    }).join("");
  }
  $("#c-pesos").addEventListener("input", function (e) {
    var i = e.target.closest("input"); if (!i) return; var v = parseFloat(i.value); if (!isFinite(v)) return;
    if (i.dataset.k === "umbrales") Uq[i.dataset.c] = v; else P[i.dataset.k][i.dataset.c] = v;
    i.parentNode.classList.toggle("cambiado", v !== inicial(i.dataset.k, i.dataset.c));
    recalcular();
  });

  // ---------------------------------------------------------------- respuestas
  function respuestas() {
    var out = [];
    sesiones.forEach(function (s) {
      (s.items || []).forEach(function (x) {
        if (!x.m) return;
        var h = x.habla || null, fl = h && h.fluidez, sc = fl ? H.puntuar(fl, P) : null;
        var fl2 = sc ? Object.assign({}, fl, sc) : null;
        var cont = h && h.contenido != null ? h.contenido : (x.m.comprension != null && x.m.readback != null ? Math.round(0.6 * x.m.comprension + 0.4 * x.m.readback) : (x.m.comprension != null ? x.m.comprension : x.m.desempeno));
        var ing = h ? H.combinar(cont, fl2, h.pron && h.pron.pronunciacion != null ? h.pron : null, P).ingles : null;
        out.push({ sesion: s.id, piloto: s.piloto && s.piloto.id, n: x.n, item: x.item, it: x.it_usado || {}, x: x, ingles: ing != null ? ing : x.m.desempeno, con_voz: ing != null, contenido: cont,
          pron: h && h.pron ? h.pron.pronunciacion : null, fluidez: sc ? sc.fluidez : null, latencia: sc ? sc.latencia_puntaje : null, ppm: fl ? fl.ppm : x.m.velocidad_ppm, latencia_ms: x.m.latencia_ms });
      });
    });
    return out;
  }

  function hist(vals, titulo, max) {
    max = max || 100; var bins = 10, c = new Array(bins).fill(0), v = vals.filter(function (x) { return x != null && isFinite(x); });
    v.forEach(function (x) { c[Math.min(bins - 1, Math.max(0, Math.floor(x / max * bins)))]++; });
    var W = 260, Hh = 110, mx = Math.max.apply(null, c.concat([1])), bw = (W - 20) / bins, s = '<svg viewBox="0 0 ' + W + " " + (Hh + 18) + '" role="img" aria-label="' + esc(titulo) + '">';
    c.forEach(function (k, i) { var h = (Hh - 8) * k / mx; s += '<rect x="' + (10 + i * bw + 1) + '" y="' + (Hh - h) + '" width="' + (bw - 2) + '" height="' + h + '" fill="#111" rx="1"/>'; });
    s += '<line x1="10" x2="' + (W - 10) + '" y1="' + Hh + '" y2="' + Hh + '" stroke="#d9d9d5"/>';
    [0, max / 2, max].forEach(function (t, i) { s += '<text x="' + (10 + (W - 20) * i / 2) + '" y="' + (Hh + 14) + '" font-size="10" fill="#8a8a86" text-anchor="' + ["start", "middle", "end"][i] + '">' + t + "</text>"; });
    s += "</svg>";
    return '<div class="hist"><h3>' + esc(titulo) + "</h3>" + (v.length ? s + '<p class="st">n ' + v.length + " · media " + rnd(mean(v)) + " · p10 " + rnd(q(v, 0.1)) + " · mediana " + rnd(q(v, 0.5)) + " · p90 " + rnd(q(v, 0.9)) + "</p>" : '<p class="vacio">Sin datos de esta parte.</p>') + "</div>";
  }

  function refDe(r) {
    var m = refs.filter(function (f) { return (f.sesion === r.sesion || !f.sesion) && (String(f.n) === String(r.n) || (f.item && f.item === r.item && f.n == null)); });
    return m.length ? mean(m.map(function (f) { return f.puntaje; })) : null;
  }
  function acuerdo(rs, apr) {
    var pares = rs.map(function (r) { return [r.ingles, refDe(r)]; }).filter(function (p) { return p[0] != null && p[1] != null; });
    if (!pares.length) return null;
    var mae = mean(pares.map(function (p) { return Math.abs(p[0] - p[1]); }));
    var ma = mean(pares.map(function (p) { return p[0]; })), mb = mean(pares.map(function (p) { return p[1]; })), sab = 0, sa = 0, sb = 0;
    pares.forEach(function (p) { sab += (p[0] - ma) * (p[1] - mb); sa += Math.pow(p[0] - ma, 2); sb += Math.pow(p[1] - mb, 2); });
    var r = sa && sb ? sab / Math.sqrt(sa * sb) : null;
    var a = 0, ya = 0, yb = 0; pares.forEach(function (p) { var x = p[0] >= apr, y = p[1] >= apr; if (x === y) a++; if (x) ya++; if (y) yb++; });
    var n = pares.length, po = a / n, pe = (ya / n) * (yb / n) + (1 - ya / n) * (1 - yb / n), k = pe < 1 ? (po - pe) / (1 - pe) : null;
    return { n: n, mae: mae, r: r, kappa: k, acuerdo: po, pares: pares };
  }
  function scatter(pares) {
    var W = 280, s = '<svg viewBox="0 0 ' + W + " " + W + '" style="max-width:280px;width:100%" role="img" aria-label="App contra referencia">';
    var x = function (v) { return 24 + (W - 34) * v / 100; }, y = function (v) { return W - 20 - (W - 34) * v / 100; };
    s += '<line x1="' + x(0) + '" y1="' + y(0) + '" x2="' + x(100) + '" y2="' + y(100) + '" stroke="#e6e6e3"/>';
    s += '<text x="' + x(50) + '" y="' + (W - 4) + '" font-size="10" fill="#8a8a86" text-anchor="middle">app</text><text x="10" y="' + y(50) + '" font-size="10" fill="#8a8a86" transform="rotate(-90 10 ' + y(50) + ')" text-anchor="middle">referencia</text>';
    pares.forEach(function (p) { s += '<circle cx="' + x(p[0]) + '" cy="' + y(p[1]) + '" r="3" fill="#111" fill-opacity=".7"/>'; });
    return s + "</svg>";
  }

  function recs(rs) {
    var FR = { R: "readback", Y: "readback", A: "llano", D: "emergencia", C: "comprension" };
    return rs.map(function (r) {
      var c = r.x.conds || {}, nv = 0; Object.keys(c).forEach(function (k) { if (+c[k] > nv) nv = +c[k]; });
      return { clave: r.item, cat: r.it.cat, frase: FR[r.it.tipo] || "otro", estres: nv > 0, nivel: nv, puntaje: r.ingles, comprension: r.x.m.comprension, latencia_ms: r.latencia_ms, titubeos: r.x.m.titubeos, ppm: r.ppm,
        criticos: r.x.m.criticos || [], estatica: c.ruido || 0, cortes: (c.saturacion >= 2 ? 1 : 0) + (c.saturacion >= 3 ? 1 : 0), voz: r.x.voz_real ? r.x.voz_real.acento : (c.acento && r.it.audio ? r.it.audio.acento : "EE. UU.") };
    });
  }

  function recalcular() {
    var rs = respuestas();
    if (!rs.length) return;
    $("#c-dist").innerHTML = hist(rs.map(function (r) { return r.ingles; }), "Inglés (puntaje final)") + hist(rs.map(function (r) { return r.contenido; }), "Contenido") +
      hist(rs.map(function (r) { return r.pron; }), "Pronunciación") + hist(rs.map(function (r) { return r.fluidez; }), "Fluidez") + hist(rs.map(function (r) { return r.latencia; }), "Latencia (puntaje)") +
      hist(rs.map(function (r) { return r.ppm; }), "Palabras por minuto", 250);
    var a = acuerdo(rs, Uq.aprobado);
    $("#c-acuerdo").innerHTML = !a ? '<p class="vacio">' + (refs.length ? "Ninguna referencia coincide con las respuestas cargadas (revisa sesion y n)." : "Sin referencias cargadas.") + "</p>" :
      '<div class="kpis"><div><b>' + a.n + "</b><span>respuestas con referencia</span></div><div><b>" + rnd(a.mae, 1) + "</b><span>error absoluto medio (puntos)</span></div><div><b>" + (a.r == null ? "—" : rnd(a.r, 2)) + "</b><span>Pearson r</span></div><div><b>" + (a.kappa == null ? "—" : rnd(a.kappa, 2)) + "</b><span>kappa con aprobado " + Uq.aprobado + "</span></div><div><b>" + Math.round(100 * a.acuerdo) + " %</b><span>mismo veredicto</span></div></div>" + scatter(a.pares);
    $("#c-sugerir").disabled = !a || a.n < 10;
    var guard = { umbrales: Uq };
    var porSes = {}; rs.forEach(function (r) { (porSes[r.sesion] = porSes[r.sesion] || []).push(r); });
    var viejo = localStorage.getItem(KEY); localStorage.setItem(KEY, JSON.stringify(Object.assign({}, guardada, guard))); // A.todo lee umbrales de aquí
    try {
      $("#c-medidas").innerHTML = '<table class="t"><thead><tr><th>Sesión</th><th>Respuestas</th><th>Lo que revela</th></tr></thead><tbody>' + Object.keys(porSes).map(function (k) {
        var h = A.hallazgos(A.todo(recs(porSes[k]), [])); return "<tr><td>" + esc(k) + (porSes[k][0].piloto ? "<br><small>" + esc(porSes[k][0].piloto) + "</small>" : "") + "</td><td>" + porSes[k].length + "</td><td>" + (h.length ? h.map(function (x) { return esc(x.texto); }).join("<br>") : '<span class="nota">Nada marcado.</span>') + "</td></tr>";
      }).join("") + "</tbody></table>";
    } finally { if (viejo == null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, viejo); }
  }

  // ---------------------------------------------------------------- archivos
  function leer(f) { return f.text(); }
  $("#c-ses").addEventListener("change", function (e) {
    Promise.all([].slice.call(e.target.files).map(leer)).then(function (ts) {
      var n = 0; ts.forEach(function (t) { try { var s = JSON.parse(t); var lista = Array.isArray(s) ? s : (s.sesion && s.sesion.items ? [s.sesion] : [s]); lista.forEach(function (x) { if (x && x.items) { sesiones = sesiones.filter(function (y) { return y.id !== x.id; }); sesiones.push(x); n++; } }); } catch (er) { } });
      estado(); $("#c-plantilla").disabled = !sesiones.length; recalcular(); if (!n) $("#c-estado").textContent = "Esos archivos no traen sesiones del laboratorio.";
    });
  });
  function csv(t) {
    var ls = t.replace(/\r/g, "").split("\n").filter(function (l) { return l.trim(); }); if (!ls.length) return [];
    var sep = ls[0].indexOf(";") >= 0 && ls[0].indexOf(",") < 0 ? ";" : ",";
    function campos(l) { var o = [], cur = "", d = false; for (var i = 0; i < l.length; i++) { var ch = l[i]; if (ch === '"') { if (d && l[i + 1] === '"') { cur += '"'; i++; } else d = !d; } else if (ch === sep && !d) { o.push(cur); cur = ""; } else cur += ch; } o.push(cur); return o.map(function (x) { return x.trim(); }); }
    var cab = campos(ls[0]).map(function (h) { return h.toLowerCase(); });
    return ls.slice(1).map(function (l) { var c = campos(l), o = {}; cab.forEach(function (h, i) { o[h] = c[i]; }); return o; });
  }
  $("#c-ref").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    leer(f).then(function (t) {
      refs = csv(t).map(function (o) {
        var p = o.puntaje_ref !== undefined && o.puntaje_ref !== "" ? parseFloat(o.puntaje_ref) : (o.nivel_icao ? (parseFloat(o.nivel_icao) - 1) * 20 : NaN);
        return { sesion: o.sesion || null, n: o.n !== undefined && o.n !== "" ? +o.n : null, item: o.item || null, puntaje: p, evaluador: o.evaluador || null };
      }).filter(function (r) { return isFinite(r.puntaje); });
      estado(); recalcular();
    });
  });
  function estado() { $("#c-estado").textContent = sesiones.length + " sesiones · " + respuestas().length + " respuestas · " + refs.length + " referencias"; }
  function descargar(nombre, texto, tipo) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  $("#c-plantilla").addEventListener("click", function () {
    var q2 = function (s) { s = String(s == null ? "" : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var l = ["sesion,n,item,tipo,lo_que_dijo,puntaje_app,puntaje_ref,nivel_icao,evaluador"];
    respuestas().forEach(function (r) { l.push([r.sesion, r.n, r.item, r.it.tipo || "", (r.x.r && r.x.r.texto) || "", r.ingles, "", "", ""].map(q2).join(",")); });
    descargar("referencias_plantilla.csv", l.join("\n"), "text/csv");
  });

  // ---------------------------------------------------------------- guardar
  function paquete() { return { version: 1, actualizado: new Date().toISOString(), fuente: refs.length ? "ajustado con " + refs.length + " referencias" : "ajuste manual", pesos_ingles: P, umbrales: Uq }; }
  $("#c-guardar").addEventListener("click", function () { guardada = paquete(); localStorage.setItem(KEY, JSON.stringify(guardada)); msg("Guardado. Se aplica al abrir de nuevo el laboratorio o la app en este navegador."); });
  $("#c-exportar").addEventListener("click", function () { descargar("calibracion_ingles.json", JSON.stringify(paquete(), null, 2), "application/json"); });
  $("#c-importar").addEventListener("change", function (e) { var f = e.target.files[0]; if (!f) return; leer(f).then(function (t) { try { var c = JSON.parse(t); P = H.mezclarPesos(H.PESOS_INI, c.pesos_ingles); Uq = Object.assign({}, A.DEF, c.umbrales || {}); pintarPesos(); recalcular(); msg("Calibración importada. Falta «Guardar» para aplicarla."); } catch (er) { msg("Ese archivo no es una calibración."); } }); });
  $("#c-reset").addEventListener("click", function () { P = H.mezclarPesos(H.PESOS_INI, null); Uq = Object.assign({}, A.DEF); pintarPesos(); recalcular(); msg("Valores iniciales. Falta «Guardar» para aplicarlos."); });
  $("#c-sugerir").addEventListener("click", function () {
    var rs = respuestas(), mejor = null, orig = JSON.parse(JSON.stringify(P.ingles)), paso = 0.05;
    for (var a = 0; a <= 1.0001; a += paso) for (var b = 0; a + b <= 1.0001; b += paso) for (var c = 0; a + b + c <= 1.0001; c += paso) {
      P.ingles = { contenido: rnd(a, 2), pronunciacion: rnd(b, 2), fluidez: rnd(c, 2), latencia: rnd(1 - a - b - c, 2) };
      var ac = acuerdo(respuestas(), Uq.aprobado); if (ac && (!mejor || ac.mae < mejor.mae)) mejor = { mae: ac.mae, w: JSON.parse(JSON.stringify(P.ingles)) };
    }
    P.ingles = mejor ? mejor.w : orig; pintarPesos(); recalcular();
    msg(mejor ? "Sugerencia con error medio " + rnd(mejor.mae, 1) + " puntos. Revísala; falta «Guardar»." : "No se pudo sugerir.");
  });
  function msg(t) { $("#c-msg").textContent = t; }
  pintarPesos();
  window.PALAS_CALIBRACION = { sesiones: function () { return sesiones; }, refs: function () { return refs; }, respuestas: respuestas, P: function () { return P; }, U: function () { return Uq; } };
})();
