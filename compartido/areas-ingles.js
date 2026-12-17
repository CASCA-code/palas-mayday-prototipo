/* areas-ingles.js — cinco medidas de inglés bajo estrés, compartidas por el laboratorio y la app de práctica.
   (a) caída del inglés bajo estrés por tipo de frase, (b) números y datos críticos según el nivel de estímulo,
   (c) inglés llano contra fraseología, (d) comprensión con mala señal y por voz, (e) curva de olvido entre sesiones.
   Ninguna cifra está calibrada con pilotos: umbrales y pesos se cambian en calibracion.html (se guardan en
   localStorage, clave CALIBRACION_INGLES). Ver metricas.md §12. */
(function (G) {
  "use strict";
  var KEY = "CALIBRACION_INGLES";
  var DEF = {
    min_n: 2,               // mínimo de respuestas por grupo para comparar
    caida_clara: 10,        // puntos que debe caer el inglés con estímulos para marcarlo
    error_numeros: 25,      // % de datos críticos mal o faltantes que se marca
    brecha_llano: 15,       // puntos de diferencia fraseología − inglés llano
    latencia_llano: 1.5,    // veces más lenta la respuesta en inglés llano
    comprension_senal: 70,  // comprensión mínima aceptable con mala señal (0–100)
    olvido_min: 4,          // repasos mínimos por categoría para la curva de olvido
    retencion_base: 0.9,    // retención objetivo de FSRS
    retencion_max_ajuste: 0.05,
    aprobado: 70            // puntaje desde el que se considera recordado
  };
  function leerCal() { try { return JSON.parse(G.localStorage && localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function calibracion() { var c = leerCal(); return { umbrales: Object.assign({}, DEF, c.umbrales || {}), pesos_ingles: c.pesos_ingles || null, fuente: c.fuente || null, actualizado: c.actualizado || null }; }
  function U() { return calibracion().umbrales; }

  function mean(a) { a = a.filter(function (x) { return x != null && isFinite(x); }); return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function median(a) { a = a.filter(function (x) { return x != null && isFinite(x); }).sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor(a.length / 2)] : null; }
  function rnd(x) { return x == null ? null : Math.round(x); }
  function r2(x) { return x == null ? null : Math.round(x * 100) / 100; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var NUMERICOS = ["altitude", "heading", "frequency", "squawk"];
  var OTROS_NUM = ["speed", "qnh", "runway"];
  var NOMBRE_DATO = { altitude: "Altitud o nivel", heading: "Rumbo", frequency: "Frecuencia", squawk: "Squawk", otros: "Otros datos" };
  var NOMBRE_FRASE = { readback: "Readback", numeros: "Números", llano: "Inglés llano", emergencia: "Emergencia (MAYDAY)", comprension: "Escucha de datos" };
  function claseDato(t) { return NUMERICOS.indexOf(t) >= 0 ? t : (OTROS_NUM.indexOf(t) >= 0 ? "otros" : null); }
  function precisionNumeros(r) {
    var c = (r.criticos || []).filter(function (k) { return claseDato(k.tipo); });
    return c.length ? 100 * c.filter(function (k) { return k.estado === "correcto"; }).length / c.length : null;
  }

  /* (a) Caída del inglés bajo estrés: calma contra estímulos, por tipo de frase. */
  function caidaEstres(recs, u) {
    u = u || U();
    var filas = ["readback", "numeros", "llano", "emergencia"].map(function (t) {
      var val = function (r) { return t === "numeros" ? precisionNumeros(r) : (r.frase === t ? r.puntaje : null); };
      var calma = recs.filter(function (r) { return !r.estres; }).map(val).filter(function (v) { return v != null; });
      var estres = recs.filter(function (r) { return r.estres; }).map(val).filter(function (v) { return v != null; });
      var mc = mean(calma), me = mean(estres), ok = calma.length >= u.min_n && estres.length >= u.min_n;
      var delta = ok ? Math.round(me - mc) : null;
      return { tipo: t, nombre: NOMBRE_FRASE[t], calma: rnd(mc), estres: rnd(me), delta: delta, n_calma: calma.length, n_estres: estres.length,
        lectura: !ok ? "faltan datos" : (delta <= -u.caida_clara ? "caída clara" : "sin caída clara") };
    });
    var con = filas.filter(function (f) { return f.delta != null; }).sort(function (a, b) { return a.delta - b.delta; });
    var tc = mean(recs.filter(function (r) { return !r.estres; }).map(function (r) { return r.puntaje; })), te = mean(recs.filter(function (r) { return r.estres; }).map(function (r) { return r.puntaje; }));
    return { filas: filas, total: { calma: rnd(tc), estres: rnd(te), delta: tc != null && te != null ? Math.round(te - tc) : null },
      mayor_caida: con.length && con[0].delta <= -u.caida_clara ? con[0].tipo : null };
  }

  /* (a') Caída calma → presión con dificultad equivalente: solo se comparan respuestas del mismo tipo de frase
     y la misma dificultad del contenido (r.dificultad). La caída es la media de las diferencias por grupo,
     pesada por el lado con menos respuestas. Así un reactivo difícil bajo presión no se compara con uno fácil en calma. */
  function caidaEquivalente(recs, u) {
    u = u || U();
    var g = {};
    recs.forEach(function (r) {
      if (r.puntaje == null || !r.frase || r.frase === "otro") return;
      var k = r.frase + "|" + (r.dificultad == null ? "?" : r.dificultad), o = g[k] = g[k] || { frase: r.frase, dificultad: r.dificultad == null ? null : r.dificultad, calma: [], presion: [] };
      (r.estres ? o.presion : o.calma).push(r.puntaje);
    });
    var grupos = Object.keys(g).map(function (k) { var o = g[k]; var mc = mean(o.calma), mp = mean(o.presion), w = Math.min(o.calma.length, o.presion.length);
      return { frase: o.frase, nombre: NOMBRE_FRASE[o.frase] || o.frase, dificultad: o.dificultad, n_calma: o.calma.length, n_presion: o.presion.length, calma: rnd(mc), presion: rnd(mp), delta: w ? Math.round(mp - mc) : null, peso: w }; })
      .sort(function (a, b) { return (a.delta == null ? 99 : a.delta) - (b.delta == null ? 99 : b.delta); });
    var usa = grupos.filter(function (x) { return x.peso > 0; }), sw = 0, sd = 0, nc = 0, np = 0;
    usa.forEach(function (x) { sw += x.peso; sd += x.peso * x.delta; nc += x.n_calma; np += x.n_presion; });
    var ok = nc >= u.min_n && np >= u.min_n && sw > 0, delta = ok ? Math.round(sd / sw) : null;
    return { delta: delta, grupos: grupos, pares_usados: sw, n_calma: nc, n_presion: np,
      lectura: !ok ? "faltan datos" : (delta <= -u.caida_clara ? "caída clara" : "sin caída clara") };
  }

  /* (b) Números y datos críticos: % de error por tipo de dato y por nivel de estímulo. */
  function numeros(recs, u) {
    u = u || U();
    var tipos = NUMERICOS.concat(["otros"]), por = {}, niveles = {};
    tipos.forEach(function (t) { por[t] = { n: 0, err: 0, niv: {} }; });
    recs.forEach(function (r) {
      var nv = Math.round(r.nivel || 0);
      (r.criticos || []).forEach(function (k) {
        var t = claseDato(k.tipo); if (!t) return;
        var mal = k.estado !== "correcto" ? 1 : 0, o = por[t];
        o.n++; o.err += mal; o.niv[nv] = o.niv[nv] || { n: 0, err: 0 }; o.niv[nv].n++; o.niv[nv].err += mal;
        niveles[nv] = niveles[nv] || { n: 0, err: 0 }; niveles[nv].n++; niveles[nv].err += mal;
      });
    });
    var filas = tipos.map(function (t) {
      var o = por[t];
      return { tipo: t, nombre: NOMBRE_DATO[t], n: o.n, errores: o.err, tasa_error: o.n ? Math.round(100 * o.err / o.n) : null,
        por_nivel: Object.keys(o.niv).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return { nivel: k, n: o.niv[k].n, tasa_error: Math.round(100 * o.niv[k].err / o.niv[k].n) }; }) };
    });
    var porNivel = Object.keys(niveles).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return { nivel: k, n: niveles[k].n, tasa_error: Math.round(100 * niveles[k].err / niveles[k].n) }; });
    var cand = filas.filter(function (f) { return f.n >= u.min_n && f.tasa_error != null; }).sort(function (a, b) { return b.tasa_error - a.tasa_error; });
    var validos = porNivel.filter(function (p) { return p.n >= u.min_n; });
    return { filas: filas, por_nivel: porNivel, falla_mas: cand.length && cand[0].tasa_error > 0 ? cand[0].tipo : null,
      sube_con_estres: validos.length >= 2 ? validos[validos.length - 1].tasa_error - validos[0].tasa_error : null,
      marca: cand.length && cand[0].tasa_error >= u.error_numeros ? cand[0].tipo : null };
  }

  /* (c) Inglés llano contra fraseología estándar. */
  function llanoVsFraseologia(recs, u) {
    u = u || U();
    function grupo(f, est) {
      var g = recs.filter(function (r) { return r.frase === f && (est == null || !!r.estres === est); });
      return { n: g.length, puntaje: rnd(mean(g.map(function (r) { return r.puntaje; }))), latencia_ms: rnd(median(g.map(function (r) { return r.latencia_ms; }))),
        titubeos: r2(mean(g.map(function (r) { return r.titubeos; }))), ppm: rnd(median(g.map(function (r) { return r.ppm; }))) };
    }
    var fr = grupo("readback"), ll = grupo("llano"), ok = fr.n >= u.min_n && ll.n >= u.min_n;
    var brecha = ok && fr.puntaje != null && ll.puntaje != null ? fr.puntaje - ll.puntaje : null;
    var ratio = ok && fr.latencia_ms && ll.latencia_ms ? r2(ll.latencia_ms / fr.latencia_ms) : null;
    var revela = brecha != null && (brecha >= u.brecha_llano || (ratio != null && ratio >= u.latencia_llano));
    return { fraseologia: fr, llano: ll, brecha: brecha, latencia_veces: ratio,
      bajo_estres: { fraseologia: grupo("readback", true), llano: grupo("llano", true) },
      lectura: !ok ? "faltan datos" : (revela ? "se traba fuera del guion" : "sin brecha clara") };
  }

  /* (d) Comprensión con mala señal (estática, cortes) y por voz o acento. */
  function senal(recs, u) {
    u = u || U();
    var cs = recs.filter(function (r) { return r.comprension != null; });
    function porClave(f) {
      var m = {}; cs.forEach(function (r) { var k = f(r); if (k == null) return; (m[k] = m[k] || []).push(r.comprension); });
      return Object.keys(m).map(function (k) { return { nivel: isNaN(+k) ? k : +k, n: m[k].length, comprension: rnd(mean(m[k])) }; });
    }
    var orden = function (a, b) { return a.nivel - b.nivel; };
    var est = porClave(function (r) { return Math.round(r.estatica || 0); }).sort(orden);
    var cor = porClave(function (r) { return Math.round(r.cortes || 0); }).sort(orden);
    var deg = porClave(function (r) { return Math.round((r.estatica || 0) + (r.cortes || 0)); }).sort(orden);
    var voz = porClave(function (r) { return r.voz || null; }).sort(function (a, b) { return a.comprension - b.comprension; });
    function umbral(lista) { for (var i = 0; i < lista.length; i++) if (lista[i].n >= u.min_n && lista[i].comprension < u.comprension_senal) return lista[i].nivel; return null; }
    var vd = voz.filter(function (v) { return v.n >= u.min_n; });
    return { por_estatica: est, por_cortes: cor, por_degradacion: deg, por_voz: voz,
      umbral_degradacion: umbral(deg), umbral_estatica: umbral(est), umbral_cortes: umbral(cor),
      voz_mas_dificil: vd.length && vd[0].comprension < u.comprension_senal ? vd[0].nivel : null, n: cs.length };
  }

  /* (e) Curva de olvido. registros: [{clave, cat, dias (desde el repaso anterior), recordo (bool), r_pred (0–1, opcional)}].
     Se ajusta la estabilidad S por categoría con la curva de FSRS-6: R(t) = (1 + F·t/S)^(−c), c = 0.1542, F = 0.9^(−1/c) − 1. */
  var DECAY = 0.1542, FACTOR = Math.pow(0.9, -1 / DECAY) - 1;
  function rCurva(t, S) { return Math.pow(1 + FACTOR * t / S, -DECAY); }
  function ajustarS(regs) {
    var mejor = null, mejorL = Infinity;
    for (var i = 0; i <= 120; i++) {
      var S = 0.02 * Math.pow(10, i / 120 * 4.3); // 0.02 a ~400 días
      var L = 0; regs.forEach(function (x) { var p = clamp(rCurva(Math.max(x.dias, 0.001), S), 0.001, 0.999); L -= x.recordo ? Math.log(p) : Math.log(1 - p); });
      if (L < mejorL) { mejorL = L; mejor = S; }
    }
    return mejor;
  }
  var CORTES = [{ hasta: 1 / 24, nombre: "menos de 1 h" }, { hasta: 1, nombre: "1 h a 1 día" }, { hasta: 3, nombre: "1 a 3 días" }, { hasta: 7, nombre: "3 a 7 días" }, { hasta: 30, nombre: "1 a 4 semanas" }, { hasta: Infinity, nombre: "más de 4 semanas" }];
  function olvido(registros, u) {
    u = u || U();
    var regs = (registros || []).filter(function (x) { return x && x.dias != null && x.dias >= 0; });
    function resumen(rs) {
      var bins = CORTES.map(function (c, i) {
        var de = i ? CORTES[i - 1].hasta : 0, g = rs.filter(function (x) { return x.dias >= de && x.dias < c.hasta; });
        return { rango: c.nombre, desde_dias: r2(de), n: g.length, recuerdo: g.length ? rnd(100 * g.filter(function (x) { return x.recordo; }).length / g.length) : null,
          pred: g.length ? rnd(100 * (mean(g.map(function (x) { return x.r_pred; })) || 0)) || null : null, dias_medio: g.length ? r2(mean(g.map(function (x) { return x.dias; }))) : null };
      }).filter(function (b) { return b.n; });
      var obs = rs.length ? rs.filter(function (x) { return x.recordo; }).length / rs.length : null, pred = mean(rs.map(function (x) { return x.r_pred; }));
      return { n: rs.length, recuerdo: obs == null ? null : rnd(100 * obs), pred: pred == null ? null : rnd(100 * pred), estabilidad_dias: rs.length >= u.olvido_min ? r2(ajustarS(rs)) : null, bins: bins, _obs: obs, _pred: pred };
    }
    var cats = {}; regs.forEach(function (x) { (cats[x.cat || "otros"] = cats[x.cat || "otros"] || []).push(x); });
    var porCat = Object.keys(cats).map(function (c) { var r = resumen(cats[c]); r.categoria = c; return r; }).sort(function (a, b) { return (a.estabilidad_dias == null ? 1e9 : a.estabilidad_dias) - (b.estabilidad_dias == null ? 1e9 : b.estabilidad_dias); });
    var claves = {}; regs.forEach(function (x) { var k = claves[x.clave] = claves[x.clave] || { clave: x.clave, cat: x.cat, n: 0, olvidos: 0 }; k.n++; if (!x.recordo) k.olvidos++; });
    var frases = Object.keys(claves).map(function (k) { return claves[k]; }).filter(function (k) { return k.olvidos; }).sort(function (a, b) { return b.olvidos / b.n - a.olvidos / a.n || b.olvidos - a.olvidos; }).slice(0, 8);
    var ajuste = {};
    porCat.forEach(function (c) {
      if (c.n < u.olvido_min || c._obs == null) return;
      var dif = (c._pred != null ? c._pred : u.retencion_base) - c._obs; // >0: olvida más rápido de lo que FSRS espera
      ajuste[c.categoria] = r2(clamp(u.retencion_base + 0.5 * dif, u.retencion_base - u.retencion_max_ajuste, u.retencion_base + u.retencion_max_ajuste));
      delete c._obs; delete c._pred;
    });
    porCat.forEach(function (c) { delete c._obs; delete c._pred; });
    var g = resumen(regs); delete g._obs; delete g._pred;
    var rapida = porCat.filter(function (c) { return c.estabilidad_dias != null; })[0];
    return { modelo: "FSRS-6, c = " + DECAY, total: g, por_categoria: porCat, frases_que_mas_se_olvidan: frases, olvida_mas_rapido: rapida ? rapida.categoria : null, retencion_por_categoria: ajuste };
  }

  /* Historial entre sesiones del laboratorio: [{sesion, fecha, piloto, items:[{clave, cat, puntaje}]}].
     Para cada reactivo o categoría ya vista en una sesión anterior se arma un registro de olvido. */
  var KH = "HISTORIAL_INGLES_LAB";
  function historial() { try { return JSON.parse(localStorage.getItem(KH)) || []; } catch (e) { return []; } }
  function guardarEnHistorial(s) {
    if (!s || !s.sesion) return;
    var h = historial().filter(function (x) { return x.sesion !== s.sesion; }); h.push(s); if (h.length > 60) h = h.slice(-60);
    try { localStorage.setItem(KH, JSON.stringify(h)); } catch (e) { }
  }
  function registrosEntreSesiones(previas, actual, u) {
    u = u || U();
    var out = [], ult = {};
    previas.filter(function (p) { return p.sesion !== actual.sesion && (!actual.piloto || p.piloto === actual.piloto); })
      .sort(function (a, b) { return Date.parse(a.fecha) - Date.parse(b.fecha); })
      .forEach(function (p) { p.items.forEach(function (it) { if (it.puntaje >= u.aprobado) ult[it.clave] = { fecha: p.fecha, cat: it.cat }; }); });
    actual.items.forEach(function (it) {
      var a = ult[it.clave]; if (!a || it.puntaje == null) return;
      out.push({ clave: it.clave, cat: it.cat, dias: (Date.parse(actual.fecha) - Date.parse(a.fecha)) / 864e5, recordo: it.puntaje >= u.aprobado, r_pred: null });
    });
    return out;
  }

  function todo(recs, registros) {
    var u = U();
    return { version: 1, umbrales: u, calibrado: false, caida_equivalente: caidaEquivalente(recs, u), caida_estres: caidaEstres(recs, u), numeros: numeros(recs, u), llano_vs_fraseologia: llanoVsFraseologia(recs, u), senal: senal(recs, u), olvido: olvido(registros || [], u) };
  }

  /* Frases cortas para leer el resultado (revelan áreas de oportunidad; no diagnostican). */
  function hallazgos(r, nombreCat) {
    var o = [], nc = nombreCat || function (c) { return c; };
    if (!r) return o;
    var c = r.caida_estres; if (c && c.mayor_caida) { var f = c.filas.filter(function (x) { return x.tipo === c.mayor_caida; })[0]; o.push({ clave: "caida", texto: f.nombre + " baja " + Math.abs(f.delta) + " puntos con estímulos (" + f.calma + " en calma, " + f.estres + " con estímulos)." }); }
    var n = r.numeros; if (n && n.marca) { var g = n.filas.filter(function (x) { return x.tipo === n.marca; })[0]; o.push({ clave: "numeros", texto: g.nombre + ": " + g.tasa_error + " % de error (" + g.errores + " de " + g.n + ")." }); }
    var l = r.llano_vs_fraseologia; if (l && l.lectura === "se traba fuera del guion") o.push({ clave: "llano", texto: "Fuera del guion se traba: inglés llano " + l.llano.puntaje + " contra fraseología " + l.fraseologia.puntaje + (l.latencia_veces ? ", responde " + l.latencia_veces + " veces más lento" : "") + "." });
    var s = r.senal; if (s && s.umbral_degradacion != null) o.push({ clave: "senal", texto: "Con señal de nivel " + s.umbral_degradacion + " o peor, la comprensión baja de " + r.umbrales.comprension_senal + "." });
    if (s && s.voz_mas_dificil) o.push({ clave: "voz", texto: "La voz que menos entiende: " + s.voz_mas_dificil + "." });
    var e = r.olvido; if (e && e.olvida_mas_rapido) { var k = e.por_categoria.filter(function (x) { return x.categoria === e.olvida_mas_rapido; })[0]; o.push({ clave: "olvido", texto: "Lo que más rápido se olvida: " + nc(e.olvida_mas_rapido) + " (se sostiene unos " + fmtDias(k.estabilidad_dias) + ")." }); }
    return o;
  }
  function fmtDias(d) { if (d == null) return "—"; if (d < 1) return Math.max(1, Math.round(d * 24)) + " h"; return Math.round(d) === 1 ? "1 día" : Math.round(d) + " días"; }

  /* Curva de olvido en SVG: una línea por categoría (curva FSRS con la S ajustada) y los puntos observados. */
  function svgCurva(ol, op) {
    op = op || {};
    var W = op.w || 340, H = op.h || 170, L = 30, R = 10, T = 10, B = 24, maxD = op.dias || 14, nc = op.nombreCat || function (c) { return c; };
    var x = function (d) { return L + (W - L - R) * Math.min(d, maxD) / maxD; }, y = function (p) { return T + (H - T - B) * (1 - p); };
    var col = op.colores || ["#c2410c", "#1d4ed8", "#15803d", "#7c3aed"];
    var s = '<svg class="curva-olvido" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Curva de olvido">';
    [0, 0.5, 1].forEach(function (p) { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(p) + '" y2="' + y(p) + '" class="cv-g"/><text x="' + (L - 6) + '" y="' + (y(p) + 4) + '" text-anchor="end" class="cv-t">' + Math.round(p * 100) + "</text>"; });
    [0, maxD / 2, maxD].forEach(function (d) { s += '<text x="' + x(d) + '" y="' + (H - 6) + '" text-anchor="middle" class="cv-t">' + (d === 0 ? "hoy" : Math.round(d) + " d") + "</text>"; });
    var cats = (ol && ol.por_categoria || []).filter(function (c) { return c.estabilidad_dias != null; }).slice(0, col.length), ley = [];
    cats.forEach(function (c, i) {
      var pts = []; for (var k = 0; k <= 40; k++) { var d = maxD * k / 40; pts.push(x(d).toFixed(1) + "," + y(rCurva(d, c.estabilidad_dias)).toFixed(1)); }
      s += '<polyline fill="none" stroke="' + col[i] + '" stroke-width="1.75" points="' + pts.join(" ") + '"/>';
      c.bins.forEach(function (b) { if (b.recuerdo == null || b.dias_medio == null) return; s += '<circle cx="' + x(b.dias_medio).toFixed(1) + '" cy="' + y(b.recuerdo / 100).toFixed(1) + '" r="3" fill="' + col[i] + '"/>'; });
      ley.push('<span><i style="background:' + col[i] + '"></i>' + esc(nc(c.categoria)) + "</span>");
    });
    if (!cats.length) s += '<text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" class="cv-v">Falta repasar en días distintos</text>';
    s += "</svg>";
    return s + (ley.length ? '<div class="cv-ley">' + ley.join("") + "</div>" : "");
  }

  G.AreasIngles = { KEY: KEY, DEF: DEF, calibracion: calibracion, caidaEstres: caidaEstres, caidaEquivalente: caidaEquivalente, numeros: numeros, llanoVsFraseologia: llanoVsFraseologia, senal: senal, olvido: olvido,
    todo: todo, hallazgos: hallazgos, svgCurva: svgCurva, rCurva: rCurva, fmtDias: fmtDias, historial: historial, guardarEnHistorial: guardarEnHistorial,
    registrosEntreSesiones: registrosEntreSesiones, NOMBRE_DATO: NOMBRE_DATO, NOMBRE_FRASE: NOMBRE_FRASE, precisionNumeros: precisionNumeros };
})(typeof window !== "undefined" ? window : globalThis);
