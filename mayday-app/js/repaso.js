/* repaso.js — repaso espaciado con FSRS-6 (ts-fsrs 6.0.1, MIT, open-spaced-repetition).
   Una tarjeta por reactivo o frase (y por habilidad cuando un reactivo sirve a dos). Cada tarjeta guarda
   S (estabilidad, días), D (dificultad 1–10), estado, próxima fecha, repasos y olvidos; R(t) se calcula al vuelo.
   Nota FSRS desde el puntaje 0–100: <50 Again, 50–69 Hard, 70–89 Good, >=90 Easy (regla nuestra, sin calibrar).
   Retención objetivo 0.9; por categoría puede subir o bajar hasta ±0.05 según la curva de olvido medida
   (compartido/areas-ingles.js). Guardado en localStorage; se exporta en el avance (contrato de progreso, campo repaso). */
(function (G) {
  "use strict";
  var F = G.FSRS;
  var K = "MAYDAY_APP_repaso", KL = "MAYDAY_APP_repaso_log", KR = "MAYDAY_APP_repaso_ret";
  var ESTADOS = ["nueva", "aprendiendo", "repaso", "reaprendiendo"];
  var scheds = {};
  function sched(ret) {
    if (!F) return null;
    ret = Math.round((ret || 0.9) * 100) / 100;
    if (!scheds[ret]) scheds[ret] = F.fsrs(F.generatorParameters({ request_retention: ret, enable_fuzz: !G.REPASO_SIN_AZAR }));
    return scheds[ret];
  }
  function leer(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function guardar(k, d) { try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) { } }
  function clave(hab, id) { return hab + ":" + id; }
  function revivir(c) { if (!c) return null; c = Object.assign({}, c); c.due = new Date(c.due); if (c.last_review) c.last_review = new Date(c.last_review); return c; }
  function nota(puntaje) { if (puntaje == null) return 3; if (puntaje < 50) return 1; if (puntaje < 70) return 2; if (puntaje < 90) return 3; return 4; }
  function retCat(cat) { var m = leer(KR, {}); return cat && m[cat] ? m[cat] : 0.9; }
  function rDe(c, ahora) {
    if (!c || !c.last_review || !c.stability) return null;
    // R(t) de FSRS-6: (1 + F·t/S)^(−c), con c = w[20] de los parámetros y F = 0.9^(−1/c) − 1
    var w = sched(0.9).parameters.w, dec = w && w.length > 20 ? w[20] : 0.1542, fac = Math.pow(0.9, -1 / dec) - 1;
    var t = Math.max(0, ((ahora || new Date()) - new Date(c.last_review)) / 864e5);
    return Math.pow(1 + fac * t / c.stability, -dec);
  }

  var R = { disponible: !!F, ESTADOS: ESTADOS };
  R.nota = nota;
  /* Registra un intento. meta: {categoria, frase}. Devuelve {nota, proxima, dias, estado, S, D, R_antes}. */
  R.registrar = function (hab, id, puntaje, ahora, meta) {
    if (!F) return null;
    ahora = ahora || new Date(); meta = meta || {};
    var d = leer(K, {}), k = clave(hab, id), viejo = d[k];
    var cat = meta.categoria || (viejo && viejo.categoria) || hab;
    var card = revivir(viejo) || F.createEmptyCard(ahora);
    var rAntes = rDe(viejo, ahora), g = nota(puntaje);
    var dias = viejo && viejo.last_review ? (ahora - new Date(viejo.last_review)) / 864e5 : null;
    var out = sched(retCat(cat)).next(card, ahora, g);
    var n = out.card;
    d[k] = Object.assign({}, n, { hab: hab, item: id, categoria: cat, frase: meta.frase || (viejo && viejo.frase) || null, ultimo_puntaje: puntaje,
      prioridad: 0, origen: (viejo && viejo.origen) || "app", sembrada_por: viejo && viejo.sembrada_por || null });
    guardar(K, d);
    if (dias != null) { var log = leer(KL, []); log.push({ clave: k, cat: cat, fecha: ahora.toISOString(), dias: Math.round(dias * 1000) / 1000, r_pred: rAntes == null ? null : Math.round(rAntes * 1000) / 1000, nota: g, recordo: g > 1, puntaje: puntaje }); if (log.length > 3000) log.splice(0, log.length - 3000); guardar(KL, log); }
    return { nota: g, proxima: new Date(n.due), dias: n.scheduled_days, estado: ESTADOS[n.state], S: n.stability, D: n.difficulty, R_antes: rAntes };
  };
  R.tarjeta = function (hab, id) { return revivir(leer(K, {})[clave(hab, id)]); };
  /* Estado legible de una tarjeta: S, D, estado, próxima, repasos, olvidos y R hoy. */
  R.estado = function (hab, id, ahora) {
    var c = leer(K, {})[clave(hab, id)]; if (!c) return null;
    return { S: c.stability, D: c.difficulty, estado: ESTADOS[c.state], due: c.due, reps: c.reps, lapses: c.lapses, R: rDe(c, ahora), categoria: c.categoria, prioridad: c.prioridad || 0 };
  };
  R.recuerdo = function (hab, id, ahora) { return rDe(leer(K, {})[clave(hab, id)], ahora); };
  /* Siembra tarjetas prioritarias desde las áreas de oportunidad (vencen ya; prioridad 1 = la más alta).
     lista: [{hab, item, categoria, frase, prioridad}]. No toca tarjetas que ya tienen repasos. */
  R.sembrar = function (lista, ahora, origenId) {
    if (!F) return 0;
    ahora = ahora || new Date();
    var d = leer(K, {}), n = 0;
    (lista || []).forEach(function (x) {
      var k = clave(x.hab, x.item), c = d[k];
      if (c && c.reps) { c.prioridad = Math.min(c.prioridad || 99, x.prioridad || 1); if (origenId && c.sembrada_por !== origenId) { c.sembrada_por = origenId; if (new Date(c.due) > ahora) c.due = ahora.toISOString(); } return; }
      if (c) { c.prioridad = Math.min(c.prioridad || 99, x.prioridad || 1); return; }
      var e = F.createEmptyCard(ahora);
      d[k] = Object.assign({}, e, { hab: x.hab, item: x.item, categoria: x.categoria || x.hab, frase: x.frase || null, prioridad: x.prioridad || 1, origen: "areas_de_oportunidad", sembrada_por: origenId || null });
      n++;
    });
    guardar(K, d);
    return n;
  };
  /* Pendientes de una habilidad: primero prioridad, luego lo más vencido. */
  R.pendientes = function (hab, ahora) {
    ahora = ahora || new Date();
    var d = leer(K, {}), out = [];
    Object.keys(d).forEach(function (k) {
      var c = d[k]; if (c.hab !== hab) return;
      var due = new Date(c.due);
      if (due <= ahora) out.push({ item: c.item, vencida_desde_ms: ahora - due, recuerdo: rDe(c, ahora), ultimo_puntaje: c.ultimo_puntaje, prioridad: c.prioridad || 0, nueva: !c.reps });
    });
    return out.sort(function (a, b) { var pa = a.prioridad || 99, pb = b.prioridad || 99; return pa - pb || b.vencida_desde_ms - a.vencida_desde_ms; });
  };
  R.resumen = function (ahora) {
    ahora = ahora || new Date();
    var d = leer(K, {}), total = 0, pend = 0, manana = 0, nuevas = 0, finHoy = new Date(ahora); finHoy.setHours(23, 59, 59, 999);
    var finManana = new Date(finHoy.getTime() + 864e5), rs = [];
    Object.keys(d).forEach(function (k) { var c = d[k]; if (!c.reps) { nuevas++; return; } total++; var due = new Date(c.due); if (due <= ahora) pend++; else if (due <= finManana) manana++; var r = rDe(c, ahora); if (r != null) rs.push(r); });
    return { tarjetas: total, pendientes: pend, proximas_24h: manana, prioritarias_nuevas: nuevas, recuerdo_medio: rs.length ? Math.round(100 * rs.reduce(function (a, b) { return a + b; }, 0) / rs.length) : null };
  };
  /* Recuerdo esperado hoy por categoría (media de R de sus tarjetas). */
  R.porCategoria = function (ahora) {
    var d = leer(K, {}), m = {};
    Object.keys(d).forEach(function (k) { var c = d[k]; if (!c.reps) return; var r = rDe(c, ahora); var o = m[c.categoria] = m[c.categoria] || { categoria: c.categoria, n: 0, suma: 0, S: [] }; o.n++; if (r != null) o.suma += r; o.S.push(c.stability); });
    return Object.keys(m).map(function (k) { var o = m[k]; var s = o.S.slice().sort(function (a, b) { return a - b; }); return { categoria: k, tarjetas: o.n, recuerdo_hoy: Math.round(100 * o.suma / o.n), S_mediana: Math.round(s[Math.floor(s.length / 2)] * 10) / 10 }; })
      .sort(function (a, b) { return a.recuerdo_hoy - b.recuerdo_hoy; });
  };
  R.registros = function () { return leer(KL, []); };
  /* Ajuste de retención por categoría (desde la curva de olvido). */
  R.ajustarRetencion = function (mapa) { guardar(KR, mapa || {}); };
  R.retencion = function () { return leer(KR, {}); };
  /* Exportar e importar (sincronizar entre teléfonos o con el laboratorio). */
  R.exportar = function (ahora) {
    var d = leer(K, {});
    return { algoritmo: "FSRS-6", libreria: "ts-fsrs 6.0.1", retencion_objetivo: 0.9, retencion_por_categoria: leer(KR, {}),
      tarjetas: Object.keys(d).map(function (k) { var c = d[k]; return { clave: k, hab: c.hab, item: c.item, categoria: c.categoria, frase: c.frase || null, S: c.stability, D: c.difficulty, estado: ESTADOS[c.state],
        due: new Date(c.due).toISOString(), reps: c.reps, lapses: c.lapses, last_review: c.last_review ? new Date(c.last_review).toISOString() : null, R_hoy: rDe(c, ahora) == null ? null : Math.round(rDe(c, ahora) * 1000) / 1000,
        prioridad: c.prioridad || 0, origen: c.origen || "app", _card: { scheduled_days: c.scheduled_days, elapsed_days: c.elapsed_days, learning_steps: c.learning_steps, state: c.state } }; }),
      registros: leer(KL, []).slice(-500) };
  };
  R.importar = function (x) {
    if (!x || !x.tarjetas) return 0;
    var d = leer(K, {}), n = 0;
    x.tarjetas.forEach(function (t) {
      var c = d[t.clave], tl = t.last_review ? Date.parse(t.last_review) : 0, cl = c && c.last_review ? Date.parse(c.last_review) : 0;
      if (c && cl >= tl) return;
      var k = t._card || {};
      d[t.clave] = { due: t.due, stability: t.S, difficulty: t.D, elapsed_days: k.elapsed_days || 0, scheduled_days: k.scheduled_days || 0, learning_steps: k.learning_steps || 0, reps: t.reps, lapses: t.lapses,
        state: k.state != null ? k.state : Math.max(0, ESTADOS.indexOf(t.estado)), last_review: t.last_review, hab: t.hab, item: t.item, categoria: t.categoria, frase: t.frase, prioridad: t.prioridad, origen: t.origen };
      n++;
    });
    guardar(K, d);
    if (x.registros) { var log = leer(KL, []), vistos = {}; log.forEach(function (r) { vistos[r.clave + r.fecha] = 1; }); x.registros.forEach(function (r) { if (!vistos[r.clave + r.fecha]) log.push(r); }); log.sort(function (a, b) { return Date.parse(a.fecha) - Date.parse(b.fecha); }); guardar(KL, log.slice(-3000)); }
    return n;
  };
  R.textoProxima = function (fecha, ahora) {
    ahora = ahora || new Date();
    var min = Math.round((fecha - ahora) / 60000);
    if (min < 60) return "Vuelve en " + Math.max(1, min) + " min";
    var h = Math.round(min / 60);
    if (h < 24) return "Vuelve en " + h + " h";
    var dd = Math.round(h / 24);
    return dd === 1 ? "Vuelve mañana" : "Vuelve en " + dd + " días";
  };
  G.Repaso = R;
})(typeof window !== "undefined" ? window : globalThis);
