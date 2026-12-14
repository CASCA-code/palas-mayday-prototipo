/* repaso.js — programación del repaso con FSRS-6 (ts-fsrs 6.0.1, MIT, open-spaced-repetition).
   Una tarjeta por reactivo (y por habilidad cuando el mismo reactivo sirve a dos habilidades).
   La calificación del ejercicio (0–100) se convierte en la nota FSRS: <50 Again, 50–69 Hard, 70–89 Good, >=90 Easy.
   Retención objetivo 0.9 (valor por defecto de FSRS). Ver ../aprendizaje.md */
(function (G) {
  "use strict";
  var F = G.FSRS;
  var K = "MAYDAY_APP_repaso";
  var sched = F ? F.fsrs(F.generatorParameters({ request_retention: 0.9, enable_fuzz: true })) : null;

  function leer() { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } }
  function guardar(d) { try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { } }
  function clave(hab, id) { return hab + ":" + id; }
  function revivir(c) { if (!c) return null; c = Object.assign({}, c); c.due = new Date(c.due); if (c.last_review) c.last_review = new Date(c.last_review); return c; }

  function nota(puntaje) {
    if (puntaje == null) return 3;
    if (puntaje < 50) return 1;
    if (puntaje < 70) return 2;
    if (puntaje < 90) return 3;
    return 4;
  }

  var R = { disponible: !!sched };
  R.nota = nota;
  /* Registra un intento. Devuelve {nota, proxima (Date), dias, estado}. */
  R.registrar = function (hab, id, puntaje, ahora) {
    if (!sched) return null;
    ahora = ahora || new Date();
    var d = leer(), k = clave(hab, id);
    var card = revivir(d[k]) || F.createEmptyCard(ahora);
    var g = nota(puntaje);
    var out = sched.next(card, ahora, g);
    d[k] = out.card; d[k].hab = hab; d[k].item = id; d[k].ultimo_puntaje = puntaje;
    guardar(d);
    return { nota: g, proxima: new Date(out.card.due), dias: out.card.scheduled_days, estado: out.card.state };
  };
  R.tarjeta = function (hab, id) { return revivir(leer()[clave(hab, id)]); };
  /* Probabilidad de recordar hoy (0–1), o null si es nueva. */
  R.recuerdo = function (hab, id, ahora) {
    var c = R.tarjeta(hab, id); if (!c || !sched) return null;
    try { return sched.get_retrievability(c, ahora || new Date(), false); } catch (e) { return null; }
  };
  /* Pendientes de una habilidad, del más vencido al menos: [{item, vencida_desde_ms, recuerdo}] */
  R.pendientes = function (hab, ahora) {
    ahora = ahora || new Date();
    var d = leer(), out = [];
    Object.keys(d).forEach(function (k) {
      var c = d[k]; if (c.hab !== hab) return;
      var due = new Date(c.due);
      if (due <= ahora) out.push({ item: c.item, vencida_desde_ms: ahora - due, recuerdo: R.recuerdo(hab, c.item, ahora), ultimo_puntaje: c.ultimo_puntaje });
    });
    return out.sort(function (a, b) { return b.vencida_desde_ms - a.vencida_desde_ms; });
  };
  R.resumen = function (ahora) {
    ahora = ahora || new Date();
    var d = leer(), total = 0, pend = 0, manana = 0, finHoy = new Date(ahora); finHoy.setHours(23, 59, 59, 999);
    var finManana = new Date(finHoy.getTime() + 864e5);
    Object.keys(d).forEach(function (k) { total++; var due = new Date(d[k].due); if (due <= ahora) pend++; else if (due <= finManana) manana++; });
    return { tarjetas: total, pendientes: pend, proximas_24h: manana };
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
})(window);
