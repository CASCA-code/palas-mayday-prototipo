/* lab.js — laboratorio PALAS: arma y conduce la sesión sola, mide y genera el reporte y el perfil. */
(function () {
  "use strict";
  var B = window.PALAS_BANCO, P = window.Puntaje, R = window.Radio, T = window.Transcribir, D = window.PalasDatos;
  var VR = ((window.PALAS_VOZ_REAL && window.PALAS_VOZ_REAL.items) || []).filter(function (i) { return !i.dudoso; }); // voz real de controladores (los clips con audio dudoso no se usan)
  var ITEMS = B.items.concat(VR), byId = {}; ITEMS.forEach(function (i) { byId[i.id] = i; });
  window.PALAS_LEXICO = P.buildLexicon(ITEMS.map(function (i) { return (i.rb || "") + " " + (i.atc_texto || ""); }));
  var L5 = window.PALAS_LAB5 || { enmiendas: {}, situaciones: {}, doble: null };
  var VOZ = (window.PALAS_ROL === "participante"); // participante: solo voz, sin botones ni opciones
  var H = window.PalasHabla;
  var NOMBRE_EST = { ruido: "Ruido de cabina y estática", alarma: "Alarmas", saturacion: "Frecuencia saturada", velocidad: "Habla rápida", acento: "Acentos", doble_tarea: "Tarea doble", presion: "Presión de tiempo", enmienda: "Enmienda de último momento", emergencia: "Emergencia (declarar MAYDAY / PAN PAN)", voz_real: "Voz real ATC" };
  var COLOR_EST = { ruido: "#c98b5a", alarma: "#e0533d", saturacion: "#d9b44a", velocidad: "#8fb1c9", acento: "#9cc59a", doble_tarea: "#c79bd1", presion: "#f0e2c8", enmienda: "#5b8def", emergencia: "#b3261e", voz_real: "#4fb3a5" };
  var PESO_EST = { ruido: 1.0, alarma: 1.0, saturacion: 1.2, velocidad: 1.0, acento: 0.8, doble_tarea: 1.5, presion: 1.0, enmienda: 1.3, emergencia: 1.6, voz_real: 1.2 };
  var NOMBRE_HAB = { comprension: "Comprensión", readback: "Readback (precisión)", numeros: "Números críticos", estructura: "Estructura del mensaje", diccion: "Dicción / claridad", inteligibilidad: "Inteligibilidad", completitud: "Completitud", fluidez: "Fluidez (titubeos y pausas)", latencia: "Tiempo de respuesta", plain_english: "Plain English (emergencias y no rutina)", emergencia: "Declarar MAYDAY / PAN PAN" };
  var NOMBRE_CAT = { numeros: "Números en autorizaciones", rodaje: "Rodaje y pista", fijos: "Fijos y rutas", no_estandar: "Vocabulario no estándar", meteo: "Meteorología", trafico: "Tráfico", emergencia: "Emergencias", medico: "Emergencia médica", falla: "Fallas técnicas", combustible: "Combustible", relay: "Relevar mensajes", voz_real: "Voz real de controladores" };
  var TIPO_NOMBRE = { R: "Readback", C: "Comprensión", A: "Responder a ATC", D: "Declarar", Y: "Relevar" };

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function show(id) { document.querySelectorAll(".pantalla").forEach(function (e) { e.hidden = e.id !== id; }); window.scrollTo(0, 0); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function mean(a) { a = a.filter(function (x) { return x != null && !isNaN(x); }); return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function median(a) { a = a.filter(function (x) { return x != null; }).sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor(a.length / 2)] : null; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  var datos = D.leer();
  var Q = new URLSearchParams(location.search);
  var ROL = window.PALAS_ROL || "lab";
  var PART = ROL === "participante";
  function emitir(tipo, datos) { if (window.PalasEnlaceParticipante) { try { window.PalasEnlaceParticipante(tipo, datos); } catch (e) { console.error(e); } } }

  // ------------------------------------------------------------------ carga (eje Y, parte 1)
  function carga(conds) {
    var s = 0; Object.keys(conds).forEach(function (c) { s += (PESO_EST[c] || 1) * conds[c]; });
    return Math.round(clamp(100 * s / 9, 0, 100));
  }

  // ------------------------------------------------------------------ selección de reactivos
  function Picker(cfg) {
    var usados = {}, cuenta = { R: 0, C: 0, A: 0, D: 0, Y: 0 }, meta = { R: 0.35, C: 0.2, A: 0.15, D: 0.15, Y: 0.15 };
    var ciclo = [], baseTipos = ["R", "C", "A", "D"];
    function tipoSiguiente(n) {
      if (baseTipos.length) return baseTipos.shift();
      var best = "R", bd = -1;
      Object.keys(meta).forEach(function (t) { var d = meta[t] * (n + 1) - cuenta[t]; if (d > bd) { bd = d; best = t; } });
      return best;
    }
    function itemDe(tipo) {
      var cand = ITEMS.filter(function (i) { return i.tipo === tipo && !i.voz_real && !usados[i.id]; });
      if (!cand.length) { ITEMS.forEach(function (i) { if (i.tipo === tipo) delete usados[i.id]; }); cand = ITEMS.filter(function (i) { return i.tipo === tipo && !i.voz_real; }); }
      var it = cand[Math.floor(Math.random() * cand.length)]; usados[it.id] = (usados[it.id] || 0) + 1; return it;
    }
    function condSiguiente() {
      if (!ciclo.length) { var l = []; D.ESTIMULOS.forEach(function (e) { for (var k = 0; k < cfg.exposicion[e].peso; k++) l.push(e); }); ciclo = shuffle(l); }
      return ciclo.shift();
    }
    /* Voz real: el nivel del estímulo elige la dificultad del clip (1 fáciles y medios, 2 medios, 3 difíciles y medios). */
    var usadosVR = {};
    function itemVozReal(nivel) {
      var ok = nivel >= 3 ? ["hard", "medium"] : (nivel === 2 ? ["medium"] : ["easy", "medium"]);
      var cand = VR.filter(function (i) { return ok.indexOf(i.dificultad) >= 0 && !usadosVR[i.id]; });
      if (!cand.length) { usadosVR = {}; cand = VR.filter(function (i) { return ok.indexOf(i.dificultad) >= 0; }); }
      var it = cand[Math.floor(Math.random() * cand.length)]; usadosVR[it.id] = 1; return it;
    }
    return function (n, frac) {
      var fase = frac < 0.15 || n < 3 ? "base" : (frac < 0.6 ? "simple" : "combinado");
      if (fase !== "base") baseTipos = [];
      var tipo = tipoSiguiente(n); cuenta[tipo]++;
      var it = itemDe(tipo), conds = {};
      if (fase === "simple") { var c = condSiguiente(); conds[c] = cfg.exposicion[c].nivel; }
      if (fase === "combinado") {
        var k = frac > 0.85 ? 3 : 2;
        while (Object.keys(conds).length < k) { var c2 = condSiguiente(); if (!conds[c2]) conds[c2] = clamp(cfg.exposicion[c2].nivel + (frac > 0.85 ? 1 : 0), 1, 3); }
      }
      if (it.tipo === "C" && conds.presion) { delete conds.presion; conds.velocidad = conds.velocidad || 1; }
      if (conds.enmienda) {
        if (it.tipo !== "R" || !L5.enmiendas[it.id]) { var rr = ITEMS.filter(function (i) { return i.tipo === "R" && L5.enmiendas[i.id]; }); it = rr[Math.floor(Math.random() * rr.length)]; tipo = "R"; }
      }
      if (!it) it = itemDe("R") || ITEMS.filter(function (i) { return !i.voz_real; })[0]; // nunca sin reactivo (antes fallaba al azar)
      if (conds.emergencia || it.tipo === "D") {
        if (it.tipo !== "D") { it = itemDe("D"); }
        if (!conds.emergencia) conds.emergencia = 1;
      }
      if (conds.doble_tarea && it.tipo === "D") delete conds.doble_tarea;
      if (conds.voz_real) {
        if (VR.length) { it = itemVozReal(conds.voz_real); delete conds.enmienda; delete conds.emergencia; delete conds.acento; }
        else delete conds.voz_real;
      }
      return { n: n, fase: fase, item: it.id, conds: conds, carga: carga(conds) };
    };
  }

  // ------------------------------------------------------------------ tarea doble (monitoreo)
  var Doble = (function () {
    var timer = null, st = null, el = null;
    function render() {
      el.innerHTML = '<div class="dt-titulo">Vigila los indicadores: toca el que se ponga en rojo</div><div class="dt-row">' +
        [0, 1, 2].map(function (k) { return '<button class="dt-g" data-k="' + k + '" aria-label="Indicador ' + (k + 1) + '"><span class="dt-zona"></span><span class="dt-aguja"></span></button>'; }).join("") + "</div>";
      el.querySelectorAll(".dt-g").forEach(function (b) { b.addEventListener("pointerdown", function () { tap(+b.dataset.k); }); });
    }
    function tap(k) {
      if (!st) return;
      if (st.alerta && st.alerta.k === k) { st.aciertos++; st.rts.push(performance.now() - st.alerta.t); clearAlert(); }
      else st.fallas++;
    }
    function clearAlert() { if (st.alerta) { var g = el.querySelector('.dt-g[data-k="' + st.alerta.k + '"]'); if (g) g.classList.remove("rojo"); clearTimeout(st.alerta.to); st.alerta = null; } }
    function loop() {
      if (!st) return;
      if (!st.alerta) {
        var k = Math.floor(Math.random() * 3), g = el.querySelector('.dt-g[data-k="' + k + '"]');
        g.classList.add("rojo"); st.alerta = { k: k, t: performance.now() };
        st.alerta.to = setTimeout(function () { if (st && st.alerta && st.alerta.k === k) { st.fallas++; clearAlert(); } }, 2600 - 300 * st.nivel);
      }
      el.querySelectorAll(".dt-aguja").forEach(function (a) { a.style.transform = "rotate(" + (Math.random() * 60 - 30) + "deg)"; });
      timer = setTimeout(loop, (5200 - 900 * st.nivel) * (0.7 + Math.random() * 0.6));
    }
    return {
      start: function (nivel, cont) { el = cont; el.hidden = false; render(); st = { nivel: nivel, aciertos: 0, fallas: 0, rts: [], alerta: null }; timer = setTimeout(loop, 1200); },
      stop: function () { if (!st) return null; clearTimeout(timer); clearAlert(); var r = { aciertos: st.aciertos, fallas: st.fallas, rt_ms: median(st.rts) ? Math.round(median(st.rts)) : null }; st = null; if (el) el.hidden = true; return r; }
    };
  })();

  // ------------------------------------------------------------------ sesión
  var S = null;
  function nuevaSesion(cfg, demo) {
    return { id: "s-" + Date.now().toString(36), contrato_sesion: "palas.sesion.v1", propietario_datos: "PALAS", piloto: datos.piloto, demo: !!demo,
      fecha: new Date().toISOString(), inicio_unix_ms: Date.now(), config: cfg, transcripcion: T.modo, items: [], eventos: [], t0: performance.now(), estado: "corriendo" };
  }
  function ev(tipo, extra) { if (!S) return; var e = { t: Math.round(S.reloj ? S.reloj() : performance.now() - S.t0), tipo: tipo }; for (var k in extra) e[k] = extra[k]; S.eventos.push(e); if (window.PalasEDA && !S.demo) PalasEDA.evento(e, e.t0 != null ? e.t0 : e.t); emitir("evento", { sesion: S.id, e: e }); return e; }

  function audioDe(it, conds) {
    if (it.voz_real) return { url: it.audio_real, rate: conds.velocidad ? 1 + 0.07 * conds.velocidad : 1, acento: it.acento };
    var a = it.audio; if (!a) return null;
    var url = conds.acento ? a.acc : a.us, rate = 1;
    if (conds.velocidad) { if (conds.velocidad === 1) rate = 1.15; else { url = url.replace(".mp3", "_fast.mp3"); rate = conds.velocidad === 3 ? 1.12 : 1.0; } }
    return { url: url, rate: rate, acento: conds.acento ? a.acento : "EE. UU." };
  }

  function opcionesRadio(conds) {
    var o = { estatica: conds.ruido ? 0.25 * conds.ruido : 0.04, cortes: [], heterodino: false, narrow: !!(conds.ruido && conds.ruido >= 3) };
    if (conds.saturacion >= 2) o.cortes.push({ at: 0.55, dur: 0.35 });
    if (conds.saturacion >= 3) { o.heterodino = true; o.cortes.push({ at: 0.2, dur: 0.25 }); }
    return o;
  }

  function setEstado(txt, cls) { var e = $("#s-estado"); e.textContent = txt; e.className = "estado " + (cls || ""); }
  function setNivel(db) { var w = clamp((db + 60) * 2, 0, 100); $("#s-vu").style.width = w + "%"; }

  async function transmitir(step, it, conds) {
    var a = audioDe(it, conds), o = opcionesRadio(conds), t = {};
    var chats = shuffle(B.chatter);
    if (conds.saturacion) {
      ev("estimulo", { sub: "saturacion", t0: Math.round(performance.now() - S.t0), dur: 2500 });
      R.transmit(chats[0], { gain: 0.55, estatica: 0.1 });
      await sleep(1200);
    }
    if (conds.alarma) {
      var kind = conds.alarma === 1 ? "caution" : (conds.alarma === 2 ? "warning" : "bell"), dur = conds.alarma === 1 ? 1.6 : 2 + 2 * conds.alarma;
      setTimeout(function () { R.alarma(kind, dur); ev("estimulo", { sub: "alarma", t0: Math.round(performance.now() - S.t0), dur: dur * 1000 }); }, 600 + Math.random() * 900);
    }
    if (conds.saturacion >= 2) setTimeout(function () { R.transmit(chats[1], { gain: 0.45, estatica: 0.15 }); }, 900);
    if (it.audio_debil) {
      ev("instruccion", { item: it.id, sub: "transmision_debil" });
      await R.transmit(it.audio_debil, { gain: 0.35, estatica: 0.9, narrow: true, cortes: [{ at: 0.3, dur: 0.3 }, { at: 0.7, dur: 0.2 }] });
      await sleep(700);
    }
    var e = ev("instruccion", { item: it.id, acento: a.acento });
    var r = await R.transmit(a.url, { rate: a.rate, estatica: o.estatica, cortes: o.cortes, heterodino: o.heterodino, narrow: o.narrow });
    e.dur = Math.round(r.dur);
    return r;
  }

  async function correrPaso(step) {
    var it = byId[step.item], conds = step.conds, res = { say_again: 0, intentos: [] };
    var enm = conds.enmienda && L5.enmiendas[it.id] ? L5.enmiendas[it.id] : null;
    if (enm) { it = Object.assign({}, it, { rb: enm.rb, crit: enm.crit, el: undefined }); step.enmienda = { atc: enm.atc, rb: enm.rb }; }
    step.it_usado = it;
    $("#s-num").textContent = (step.n + 1);
    $("#s-fase").textContent = step.fase === "base" ? "Línea base" : (step.fase === "simple" ? "Con estímulos" : "Estímulos combinados");
    $("#s-cs").textContent = it.cs; $("#s-tipo").textContent = TIPO_NOMBRE[it.tipo];
    var card = $("#s-tarjeta"); card.hidden = !it.tarjeta; card.textContent = it.tarjeta || "";
    $("#s-opciones").hidden = true; $("#s-escribir").hidden = true; $("#s-acciones").hidden = true; $("#s-texto").textContent = "";
    var tStep = performance.now();
    step.t_inicio = Math.round(tStep - S.t0);
    emitir("paso_inicio", { sesion: S.id, n: step.n, item: step.item, tipo: it.tipo, fase: step.fase, conds: conds, carga: step.carga, t: step.t_inicio, cs: it.cs });
    R.setCabina(conds.ruido || 0);
    if (conds.ruido) ev("estimulo", { sub: "ruido", t0: step.t_inicio, dur: null });
    var dt = null;
    if (conds.doble_tarea && VOZ && L5.doble) {
      // tarea doble hablada: recordar un código squawk o un cálculo mental y decirlo al final
      var clase = Math.random() < 0.5 ? "mem" : "arit", lista = L5.doble[clase], tarea = lista[Math.floor(Math.random() * lista.length)];
      dt = { clase: clase, valor: tarea.valor, dicho: tarea.dicho };
      setEstado("Escucha", "escucha");
      var ed = ev("estimulo", { sub: "doble_tarea", t0: Math.round(performance.now() - S.t0), dur: null });
      await R.transmit(tarea.audio, { estatica: 0.04 });
    } else if (conds.doble_tarea) { Doble.start(conds.doble_tarea, $("#s-doble")); ev("estimulo", { sub: "doble_tarea", t0: step.t_inicio, dur: null }); }
    if (conds.velocidad) ev("estimulo", { sub: "velocidad", t0: step.t_inicio + 500, dur: 4000 });
    if (conds.acento) ev("estimulo", { sub: "acento", t0: step.t_inicio + 500, dur: 4000 });
    if (conds.presion) ev("estimulo", { sub: "presion", t0: step.t_inicio, dur: null });
    if (conds.voz_real && it.voz_real) {
      step.voz_real = { clip: it.id.replace(/^VR_/, ""), dificultad: it.dificultad, acento: it.acento, corpus: it.corpus, ppm: it.ppm, trafico_real: it.real_traffic };
      ev("estimulo", { sub: "voz_real", t0: step.t_inicio, dur: null, clip: step.voz_real.clip, dificultad: it.dificultad });
    }

    if (it.tipo === "D" && VOZ && L5.situaciones[it.id]) {
      setEstado("Escucha", "escucha");
      var es = ev("estimulo", { sub: "emergencia", t0: Math.round(performance.now() - S.t0), dur: null });
      var ei = ev("instruccion", { item: it.id, sub: "situacion" });
      var rs = await R.transmit(L5.situaciones[it.id], { estatica: conds.ruido ? 0.15 * conds.ruido : 0.04 });
      ei.dur = Math.round(rs.dur);
      R.tick(); await sleep(120); R.tick();
      await responder(step, it, conds, res, { t1: performance.now() });
    } else if (it.tipo === "D") {
      setEstado("Lee la situación", "leer");
      await sleep(conds.presion ? 3500 : 6500);
      var e = ev("instruccion", { item: it.id, sub: "situacion" }); e.dur = 0;
      R.tick(); await sleep(120); R.tick();
      var fin = { t1: performance.now() };
      await responder(step, it, conds, res, fin);
    } else {
      setEstado("Escucha", "escucha");
      var r = await transmitir(step, it, conds);
      if (enm) {
        // enmienda de último momento: justo cuando termina la autorización llega la corrección
        await sleep(250);
        setEstado("Escucha", "escucha");
        var ee = ev("estimulo", { sub: "enmienda", t0: Math.round(performance.now() - S.t0), dur: null });
        var re_ = await R.transmit(enm.audio, { estatica: conds.ruido ? 0.2 * conds.ruido : 0.05 });
        ee.dur = Math.round(re_.dur);
        r = re_;
      }
      if (it.tipo === "C" && !VOZ) await opcion(step, it, conds, res, r);
      else await responder(step, it, conds, res, r);
      if (dt) {
        setEstado("Escucha", "escucha");
        await sleep(400);
        var pq = await R.transmit(L5.doble.pregunta[dt.clase], { estatica: 0.04 });
        var rq = { say_again: 0 };
        await responder(step, it, conds, rq, pq, true);
        var oido = rq.texto || "";
        var nums = P.normalize(oido);
        dt.respuesta = oido; dt.correcto = nums.indexOf(dt.valor) >= 0;
        res.tarea_doble = { tipo: dt.clase === "mem" ? "recordar código" : "cálculo mental", esperado: dt.valor, respuesta: oido, correcto: dt.correcto, aciertos: dt.correcto ? 1 : 0, fallas: dt.correcto ? 0 : 1, rt_ms: rq.latencia_ms != null ? Math.round(rq.latencia_ms) : null };
      }
    }
    if (conds.doble_tarea && !(VOZ && L5.doble)) res.tarea_doble = Doble.stop();
    R.setCabina(0);
    step.t_fin = Math.round(performance.now() - S.t0);
    S.eventos.forEach(function (x) { if (x.tipo === "estimulo" && x.dur == null && x.t0 >= step.t_inicio) x.dur = step.t_fin - x.t0; });
    step.r = res;
    if (res.pendiente) res.pendiente.then(function (tx) { res.texto = tx.texto; res.confianza = tx.confianza; res.asr_ms = tx.ms; step.m = P.scoreItem(it, res); delete res.pendiente; guardarParcial(); emitir("paso_fin", { sesion: S.id, paso: pasoPublico(step), actualizado: true }); }).catch(function (err) { res.texto = ""; res.error_asr = String(err); step.m = P.scoreItem(it, res); delete res.pendiente; emitir("paso_fin", { sesion: S.id, paso: pasoPublico(step), actualizado: true }); });
    else { step.m = P.scoreItem(it, res); ajustarComprension(step, it, res); }
    if (res.pendiente) {
      var pend0 = res.pendiente;
      res.pendiente = pend0.then(function (tx) { ajustarComprension(step, it, res); return tx; }, function (e) { ajustarComprension(step, it, res); throw e; });
      // ojo: el manejador original ya quedó encadenado antes; se vuelve a puntuar aquí
      res.pendiente.then(function () { step.m = P.scoreItem(it, res); ajustarComprension(step, it, res); analizarHabla(step, it); }, function () { });
    }
    S.items.push(step);
    emitir("paso_fin", { sesion: S.id, paso: pasoPublico(step) });
    if (!res.pendiente) analizarHabla(step, it);
    if (S.audios && S.audios[step.n] && window.PalasEnlace) {
      var blob = S.audios[step.n], nn = step.n, ses = S;
      PalasEnlace.guardarAudio(ses.id, nn, blob);
      if (window.PalasVoz) PalasVoz.decodificar(blob).then(function (d) {
        var v = PalasVoz.analizar(d.pcm, d.sr);
        v.pausas = (res.pausas || []).length; v.pausa_total_ms = (res.pausas || []).reduce(function (a, b) { return a + b; }, 0);
        step.voz = v; emitir("voz", { sesion: ses.id, n: nn, voz: v });
      }).catch(function (e) { emitir("voz", { sesion: ses.id, n: nn, voz: null, error: String(e && e.message || e) }); });
    }
  }
  function ajustarComprension(step, it, res) {
    if (!VOZ || it.tipo !== "C" || !step.m || !H) return;
    var c = H.comprensionVoz(it.id, res.texto);
    if (c == null) return;
    step.m.comprension = c; step.m.desempeno = c; step.m.comprension_voz = true;
  }

  /* Velocidad, pausas, titubeos y pronunciación de la respuesta. Solo números; el audio no sale de este equipo. */
  function analizarHabla(step, it) {
    if (!H) return;
    var res = step.r || {}, blob = S.audios && S.audios[step.n];
    var h = { fluidez: H.fluidez(res, null, null) };
    step.habla = h;
    var pr = new Promise(function (ok) { h._ok = ok; });
    S.hablaPend = S.hablaPend || []; S.hablaPend.push(pr);
    function cerrar() {
      var contenido = step.m ? (it.tipo === "C" ? step.m.comprension : (step.m.comprension != null && it.crit ? step.m.comprension : step.m.desempeno)) : null;
      if (it.tipo !== "C" && step.m && step.m.readback != null) contenido = Math.round(0.6 * step.m.comprension + 0.4 * step.m.readback);
      h.contenido = contenido;
      var c = H.combinar(contenido, h.fluidez, h.pron);
      h.ingles = c.ingles; h.partes_usadas = c.partes_usadas;
      emitir("paso_fin", { sesion: S.id, paso: pasoPublico(step), actualizado: true });
      if (h._ok) h._ok();
    }
    if (!blob || S.demoVivo) { h.pron = null; h.pron_nota = S.demoVivo ? "sesión de ejemplo" : "sin grabación"; cerrar(); return; }
    var clave = step.enmienda ? step.item + "_ENM" : step.item;
    var sinObjetivo = it.voz_real && !(H.objetivo && H.objetivo(clave)); // clip sin frase en pronunciacion-objetivos.json: se puntúa contenido, fluidez y latencia
    R.aPCM16k(blob).then(function (pcm) {
      h.fluidez = H.fluidez(res, pcm, 16000);
      if (sinObjetivo) { h.pron_nota = "Voz real: sin objetivo de pronunciación, se puntúa contenido, fluidez y latencia."; return null; }
      return H.pronunciar(pcm, clave).then(function (pr) { h.pron = pr && !pr.error ? pr : null; if (pr && pr.error) h.pron_nota = pr.error; });
    }).catch(function (e) { h.pron_nota = String(e && e.message || e); }).then(cerrar);
  }

  function hablaPublica(h) {
    var pr = h.pron;
    return JSON.parse(JSON.stringify({ fluidez: h.fluidez, contenido: h.contenido, ingles: h.ingles, partes_usadas: h.partes_usadas, pron_nota: h.pron_nota || null,
      pron: pr ? { pronunciacion: pr.pronunciacion, frase: pr.frase, cobertura: pr.cobertura, peores: pr.peores, forma: pr.forma || null,
        palabras: pr.palabras.map(function (w) { return { palabra: w.palabra, puntaje: w.puntaje, omitida: w.omitida }; }),
        sonidos_bajos: pr.palabras.reduce(function (a, w) { w.sonidos.forEach(function (f) { if (f.puntaje != null && f.puntaje < 40) a.push({ palabra: w.palabra, ipa: f.ipa, puntaje: f.puntaje }); }); return a; }, []).slice(0, 8) } : null }));
  }
  function pasoPublico(step) {
    var o = JSON.parse(JSON.stringify({ n: step.n, fase: step.fase, item: step.item, conds: step.conds, carga: step.carga, t_inicio: step.t_inicio, t_fin: step.t_fin, m: step.m || null,
      r: step.r ? { texto: step.r.texto || "", say_again: step.r.say_again || 0, latencia_ms: step.r.latencia_ms, pausas: step.r.pausas || [], opcion: step.r.opcion, tarea_doble: step.r.tarea_doble || null, confianza: step.r.confianza } : null, habla: step.habla ? hablaPublica(step.habla) : null, enmienda: step.enmienda || null, voz_real: step.voz_real || null }));
    o.audio = !!(S && S.audios && S.audios[step.n]);
    return o;
  }

  function opcion(step, it, conds, res, r) {
    return new Promise(function (resolve) {
      setEstado(it.q, "turno");
      var orden = shuffle([0, 1, 2]), box = $("#s-opciones");
      box.innerHTML = orden.map(function (k) { return '<button class="op" data-k="' + k + '">' + esc(it.ops[k]) + "</button>"; }).join("");
      box.hidden = false;
      var t1 = r.t1, lim = conds.presion ? 8000 : 15000, to = setTimeout(function () { done(-1); }, lim);
      if (Q.get("auto") === "1" || S.demoVivo) setTimeout(function () { done(Math.random() < 0.75 ? it.ok : (it.ok + 1) % 3); }, 900);
      box.querySelectorAll(".op").forEach(function (b) { b.addEventListener("click", function () { done(+b.dataset.k); }); });
      function done(k) { clearTimeout(to); if (res.opcion != null) return; res.opcion = k; res.latencia_ms = performance.now() - t1; ev("respuesta", { item: it.id, ok: k === it.ok }); box.hidden = true; resolve(); }
    });
  }

  async function responder(step, it, conds, res, r, segunda) {
    var maxMs = (segunda ? 10000 : (it.tipo === "D" ? 30000 : 16000)) * (conds.presion ? 0.6 : 1);
    var t1 = r.t1, modo = T.modo;
    if (VOZ && modo === "escribir" && !S.demoVivo) modo = T.disponibles().webspeech ? "webspeech" : "whisper";
    $("#s-acciones").hidden = VOZ;
    var cuenta = null;
    if (conds.presion) {
      var limite = performance.now() + maxMs;
      cuenta = setInterval(function () { var s = Math.ceil((limite - performance.now()) / 1000); $("#s-cuenta").textContent = s > 0 ? s + " s" : ""; if (s <= 5) R.tick(); }, 1000);
    } else $("#s-cuenta").textContent = "";
    setEstado(VOZ ? "Habla" : (it.tipo === "D" ? "Transmite ahora" : "Tu turno: transmite"), "turno");
    var listoP = null;
    if (modo === "escribir" && !VOZ) { $("#s-escribir").hidden = false; listoP = new Promise(function (ok) { S._listo = ok; }); }
    var wsOn = false;
    if (modo === "webspeech") wsOn = T.iniciarWS(function (txt) { $("#s-texto").textContent = txt; });
    if (VOZ && S.demoVivo) setTimeout(function () { res.texto = segunda ? "" : simularRespuesta(it, conds); R.detener(); }, 1800);
    else if ((Q.get("auto") === "1" || S.demoVivo) && modo === "escribir") setTimeout(function () { var ta = $("#s-escribir textarea"); if (ta) ta.value = simularRespuesta(it, conds); R.detener(); if (S._listo) { S._listo(); S._listo = null; } }, 1800);
    var g;
    try { g = await R.grabar({ maxMs: maxMs, silencioMs: it.tipo === "D" ? 2200 : 1500, sinVozMs: modo === "escribir" ? maxMs : 9000, onNivel: setNivel, onInicio: function () { ev("respuesta_inicio", { item: it.id }); setEstado(VOZ ? "Habla" : "Grabando", "grabando"); } }); }
    catch (err) { g = { inicio_ms: null, pausas: [], error: String(err) }; }
    if (listoP && !S._sa) await listoP;
    if (cuenta) clearInterval(cuenta);
    $("#s-cuenta").textContent = "";
    if (S._sa) { S._sa = false; if (wsOn) await T.detenerWS(); res.say_again++; ev("say_again", { item: it.id }); setEstado("Say again", "escucha"); var r2 = await transmitir(step, it, conds); return responder(step, it, conds, res, r2); }
    res.latencia_ms = g.inicio_ms != null ? g.inicio_ms - t1 : null;
    res.voz_ms = g.voz_ms; res.pausas = g.pausas; res.inicio_ms = g.inicio_ms; res.fin_ms = g.fin_ms;
    ev("respuesta_fin", { item: it.id });
    if (g.blob && !segunda) S.audios[step.n] = g.blob;
    if (segunda) res.segunda = true;
    if (modo === "webspeech" && wsOn) {
      var tx = await T.detenerWS(); res.texto = tx.texto; res.confianza = tx.confianza;
      // si el reconocimiento del navegador no devolvió nada (pasa en algunos teléfonos) y hubo grabación, se transcribe con Whisper
      if (!res.texto && g.blob && T.disponibles().whisper) {
        try { setEstado("Procesando", "proc"); var pcmW = await R.aPCM16k(g.blob); var tw = await T.whisper(pcmW); res.texto = tw.texto || ""; res.confianza = tw.confianza; res.asr_respaldo = "whisper"; } catch (eW) { res.error_asr = String(eW && eW.message || eW); }
      }
      if (/\bsay again\b/i.test(tx.texto) && tx.texto.split(" ").length < 6 && res.say_again < 2) { res.say_again++; ev("say_again", { item: it.id }); var r3 = await transmitir(step, it, conds); return responder(step, it, conds, res, r3); }
    } else if (modo === "whisper" && g.blob) {
      setEstado("Procesando", "proc");
      res.pendiente = R.aPCM16k(g.blob).then(function (pcm) { return T.whisper(pcm); });
    } else if (modo === "escribir" && !(VOZ && S.demoVivo)) {
      res.texto = $("#s-escribir textarea").value.trim(); $("#s-escribir textarea").value = "";
    }
    $("#s-acciones").hidden = true; $("#s-escribir").hidden = true;
  }

  function simularRespuesta(it, conds) {
    var t = it.rb || "";
    if (conds.ruido && Math.random() < 0.5) t = t.replace(/\b(\d)(\d)(\d)\b/, function (m, a, b, c) { return a + ((+b + 1) % 10) + c; });
    if (conds.velocidad && Math.random() < 0.4) t = t.split(", ").slice(0, -1).join(", ");
    if (conds.doble_tarea && Math.random() < 0.5) t = "uh " + t.replace(/, /, ", um, ");
    return t;
  }

  function guardarParcial() { if (!S) return; }

  async function correrSesion(cfg) {
    show("sesion");
    S = nuevaSesion(cfg, !!(cfg.demoVivo)); S.audios = {}; S.demoVivo = !!cfg.demoVivo; S.origen = PART ? "participante" : "lab";
    emitir("sesion_inicio", { sesion: S.id, inicio_unix_ms: S.inicio_unix_ms, config: cfg, demo: S.demo, alias: datos.piloto.alias || "", transcripcion: T.modo });
    var tickEstado = PART ? setInterval(function () { if (!S || S.estado !== "corriendo") return; emitir("reloj", { sesion: S.id, t: Math.round(performance.now() - S.t0), estado: $("#s-estado").textContent, fase: $("#s-fase").textContent, num: $("#s-num").textContent }); }, 1000) : null;
    var pick = Picker(cfg), total = cfg.duracion_min * 60000, n = 0;
    $("#s-total").textContent = cfg.duracion_min + " min";
    var reloj = setInterval(function () { var s = Math.round((performance.now() - S.t0) / 1000); $("#s-reloj").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); $("#s-barra").style.width = clamp(100 * (performance.now() - S.t0) / total, 0, 100) + "%"; }, 500);
    var urls = []; ITEMS.forEach(function (i) { if (i.audio) urls.push(i.audio.us); }); R.preload(urls.concat(B.chatter));
    if (cfg.sensor && cfg.sensor !== "ninguno" && cfg.sensor !== "csv") {
      try { await PalasEDA.conectar(cfg.sensor, function () { return performance.now() - S.t0; }); S.eda_fuente = cfg.sensor; }
      catch (e) { S.eda_error = String(e.message || e); }
    }
    while (S.estado === "corriendo") {
      var frac = (performance.now() - S.t0) / total;
      if (frac >= 1) break;
      var step = pick(n, frac);
      await correrPaso(step);
      n++;
      if (S.estado !== "corriendo") break;
      setEstado("Siguiente", "pausa");
      await sleep(1300);
    }
    clearInterval(reloj); if (tickEstado) clearInterval(tickEstado);
    S.duracion_real_ms = Math.round(performance.now() - S.t0);
    if (S.eda_fuente) { var cap = PalasEDA.detener(); S.eda_muestras = cap.muestras; }
    setEstado("Calculando el reporte", "proc");
    var pend = S.items.filter(function (s) { return s.r && s.r.pendiente; }).map(function (s) { return s.r.pendiente.catch(function () { }); });
    await Promise.all(pend); await sleep(300);
    if (S.hablaPend && S.hablaPend.length) { await Promise.race([Promise.all(S.hablaPend.map(function (p) { return p.catch(function () { }); })), sleep(25000)]); }
    terminar();
  }

  function terminar() {
    S.estado = "terminada";
    if (PART) { terminarParticipante(); return; }
    if (!$("#reporte")) { terminarSinReporte(); return; }
    var audios = S.audios; delete S.audios;
    var rep = analizar(S);
    S.resumen = rep.resumen;
    var perfil = construirPerfil(S, rep);
    S.perfil_id = perfil.id;
    datos.sesiones.push(S); datos.perfiles.push(perfil); D.guardar(datos);
    S.audios = audios;
    if (window.PalasCuenta && !S.demo) {
      var ses = S, perf = perfil;
      PalasCuenta.guardarGrabaciones(ses.id, audios, "palas-lab", ses.items).then(function (g) {
        ses.grabaciones = g;
        if (g.local) $("#r-enviado").textContent = "Grabaciones guardadas en este teléfono: " + g.local + (g.nube ? " · subidas a tu cuenta PALAS: " + g.nube : "");
      }).catch(function () { });
      PalasCuenta.subirSesion(S, perfil).then(function (x) { if (x.ok) $("#r-enviado").textContent = ($("#r-enviado").textContent + " Sesión guardada en tu cuenta PALAS.").trim(); }).catch(function () { });
    }
    pintarReporte(S, rep, perfil);
  }

  /* Pantalla del participante: no muestra resultados de estrés. Guarda la sesión igual que el laboratorio
     y manda la sesión completa (sin audios) al analista, que calcula el reporte y el perfil. */
  function terminarParticipante() {
    var audios = S.audios || {};
    var copia = JSON.parse(JSON.stringify(S, function (k, v) { return k === "audios" ? undefined : v; }));
    copia.audio_ns = Object.keys(audios).map(Number);
    datos.sesiones.push(copia); D.guardar(datos);
    S.audios = audios;
    emitir("sesion_fin", { sesion: copia });
    show("fin");
    var f = $("#f-resumen-p"); if (f) f.textContent = S.demo ? "Fin de la sesión de ejemplo." : "Gracias. La sesión terminó.";
  }

  /* Pantalla del analista: guarda la sesión y el perfil; la pantalla los dibuja con PALAS_LAB. */
  function terminarSinReporte() {
    var audios = S.audios; delete S.audios;
    var rep = analizar(S);
    S.resumen = rep.resumen;
    var perfil = construirPerfil(S, rep);
    S.perfil_id = perfil.id;
    datos.sesiones.push(S); datos.perfiles.push(perfil); D.guardar(datos);
    S.audios = audios;
    if (window.PALAS_ANALISTA_FIN) window.PALAS_ANALISTA_FIN(S, rep, perfil);
  }

  // ------------------------------------------------------------------ análisis
  function analizar(s) {
    var its = s.items.filter(function (x) { return x.m; });
    var base = its.filter(function (x) { return x.fase === "base"; });
    // desempeño de inglés: si hay puntaje de inglés con voz (contenido + pronunciación + fluidez + latencia), se usa ese
    function desemp(x) { return x.habla && x.habla.ingles != null ? x.habla.ingles : x.m.desempeno; }
    var baseD = mean(base.map(desemp)) || mean(its.map(desemp)) || 0;
    var baseL = median(base.filter(function (x) { return x.m.latencia_ms != null; }).map(function (x) { return x.m.latencia_ms; })) || 2500;
    var baseT = mean(base.map(function (x) { return x.m.titubeos; })) || 0;
    its.forEach(function (x) {
      var det = 0.5 * clamp(100 * (baseD - desemp(x)) / Math.max(baseD, 1), 0, 100)
        + 0.3 * clamp(100 * ((x.m.latencia_ms || baseL) / baseL - 1), 0, 100)
        + 0.2 * clamp(20 * ((x.m.titubeos || 0) - baseT), 0, 100);
      if (x.r && x.r.tarea_doble && x.m.tarea_doble != null) det = 0.85 * det + 0.15 * (100 - x.m.tarea_doble);
      x.deterioro = Math.round(det);
      x.indice = Math.round(0.6 * x.carga + 0.4 * det);
    });
    var E = null;
    if (s.eda_muestras && s.eda_muestras.length && window.PalasEDA) {
      E = PalasEDA.analizar(s.eda_muestras, s.eventos, its, s.duracion_real_ms, s.eda_fuente);
      if (E.disponible) its.forEach(function (x) { var pp = E.por_paso.filter(function (p) { return p.n === x.n; })[0]; x.indice_eda = pp ? pp.indice_eda : null; x.indice_fusion = PalasEDA.fusionar(x.indice, x.indice_eda, E.calidad.ok); });
    }
    var est = D.ESTIMULOS.map(function (c) {
      var con = its.filter(function (x) { return x.conds[c]; });
      var d = mean(con.map(function (x) { return x.m.desempeno; }));
      var l = median(con.filter(function (x) { return x.m.latencia_ms != null; }).map(function (x) { return x.m.latencia_ms; }));
      var delta = d == null ? null : Math.round(d - baseD);
      return { tipo: c, n: con.length, desempeno: d == null ? null : Math.round(d), delta_vs_base: delta, latencia_delta_ms: l == null ? null : Math.round(l - baseL),
        efecto: delta == null ? "sin datos" : (delta <= -15 ? "alto" : (delta <= -7 ? "medio" : "bajo")) };
    }).sort(function (a, b) { return (a.delta_vs_base == null ? 99 : a.delta_vs_base) - (b.delta_vs_base == null ? 99 : b.delta_vs_base); });

    function hab(id, f, filtro) {
      var sel = its.filter(filtro || function () { return true; });
      var vals = sel.map(f).filter(function (v) { return v != null; });
      var sb = base.filter(filtro || function () { return true; }).map(f).filter(function (v) { return v != null; });
      var se = sel.filter(function (x) { return x.carga >= 40; }).map(f).filter(function (v) { return v != null; });
      var v = mean(vals);
      return { id: id, valor: v == null ? null : Math.round(v), n: vals.length, sin_estres: mean(sb) == null ? null : Math.round(mean(sb)), bajo_estres: mean(se) == null ? null : Math.round(mean(se)), nivel: v == null ? null : clamp(Math.ceil(v / 20), 1, 5) };
    }
    var noC = function (x) { return byId[x.item].tipo !== "C"; };
    var habs = [
      hab("comprension", function (x) { return x.m.comprension; }),
      hab("readback", function (x) { return x.m.readback; }, function (x) { return byId[x.item].tipo === "R"; }),
      hab("numeros", function (x) { var c = (x.m.criticos || []).filter(function (k) { return k.tipo !== "callsign" && k.tipo !== "phrase" && k.tipo !== "fix"; }); return c.length ? 100 * c.filter(function (k) { return k.estado === "correcto"; }).length / c.length : null; }),
      hab("estructura", function (x) { return x.m.estructura; }, noC),
      hab("diccion", function (x) { return x.m.diccion; }, noC),
      hab("inteligibilidad", function (x) { return x.m.inteligibilidad; }, noC),
      hab("completitud", function (x) { return x.m.completitud; }, noC),
      hab("fluidez", function (x) { return x.m.titubeos == null ? null : clamp(100 - 15 * x.m.titubeos - 10 * (x.m.autocorrecciones || 0), 0, 100); }, noC),
      hab("latencia", function (x) { return x.m.latencia_ms == null ? null : clamp(100 - (x.m.latencia_ms - 1500) / 50, 0, 100); }),
      hab("plain_english", function (x) { return x.m.desempeno; }, function (x) { return ["A", "D", "Y"].indexOf(byId[x.item].tipo) >= 0; }),
      hab("emergencia", function (x) { return x.m.senal_emergencia; }, function (x) { return byId[x.item].tipo === "D"; })
    ];
    var cats = {}; its.forEach(function (x) { var c = byId[x.item].cat; (cats[c] = cats[c] || []).push(x.m.desempeno); });
    var catL = Object.keys(cats).map(function (c) { return { id: c, valor: Math.round(mean(cats[c])), n: cats[c].length }; }).sort(function (a, b) { return a.valor - b.valor; });

    // pares habilidad x estímulo: dónde cae más cada habilidad
    var pares = [];
    habs.forEach(function (h) {
      if (h.sin_estres == null) return;
      var f = { comprension: "comprension", readback: "readback", estructura: "estructura", diccion: "diccion", inteligibilidad: "inteligibilidad", completitud: "completitud" }[h.id];
      if (!f) return;
      D.ESTIMULOS.forEach(function (c) {
        var v = mean(its.filter(function (x) { return x.conds[c] && x.m[f] != null; }).map(function (x) { return x.m[f]; }));
        if (v != null) pares.push({ habilidad: h.id, estimulo: c, valor: Math.round(v), base: h.sin_estres, caida: Math.round(h.sin_estres - v) });
      });
    });
    pares.sort(function (a, b) { return b.caida - a.caida; });
    var dt = its.filter(function (x) { return x.m.tarea_doble != null; }).map(function (x) { return x.m.tarea_doble; });
    var resumen = {
      reactivos: its.length, duracion_min: Math.round(s.duracion_real_ms / 6000) / 10, desempeno: Math.round(mean(its.map(function (x) { return x.m.desempeno; })) || 0),
      linea_base: { desempeno: Math.round(baseD), latencia_ms: Math.round(baseL), titubeos: Math.round(baseT * 10) / 10, n: base.length },
      say_again: its.reduce(function (a, x) { return a + (x.m.say_again || 0); }, 0),
      solo_roger: its.reduce(function (a, x) { return a + (x.m.solo_roger || 0); }, 0),
      lenguaje_mitigado: its.reduce(function (a, x) { return a + (x.m.lenguaje_mitigado || 0); }, 0),
      cambio_idioma: its.reduce(function (a, x) { return a + (x.m.cambio_idioma || 0); }, 0),
      errores_numero: its.reduce(function (a, x) { return a + (x.m.errores_numero || 0); }, 0),
      tarea_doble: dt.length ? Math.round(mean(dt)) : null,
      velocidad_ppm: median(its.map(function (x) { return x.m.velocidad_ppm; }))
    };
    // cinco medidas de inglés bajo estrés (compartido/areas-ingles.js, metricas.md §12)
    var AI = window.AreasIngles, areasIngles = null;
    if (AI) {
      var FR = { R: "readback", Y: "readback", A: "llano", D: "emergencia", C: "comprension" };
      var recsI = its.map(function (x) {
        var b = byId[x.item] || {}, c = x.conds || {}, nv = 0, ad = null;
        Object.keys(c).forEach(function (k) { if (+c[k] > nv) nv = +c[k]; });
        try { ad = audioDe(b, c); } catch (e) { ad = null; }
        return { clave: x.item, cat: b.cat, frase: FR[b.tipo] || "otro", estres: nv > 0, nivel: nv, puntaje: desemp(x), comprension: x.m.comprension,
          latencia_ms: x.m.latencia_ms, titubeos: x.m.titubeos, ppm: x.habla && x.habla.fluidez && x.habla.fluidez.ppm != null ? x.habla.fluidez.ppm : x.m.velocidad_ppm,
          criticos: (x.m.criticos || []).map(function (k) { return { tipo: k.tipo, estado: k.estado }; }),
          estatica: c.ruido || 0, cortes: (c.saturacion >= 2 ? 1 : 0) + (c.saturacion >= 3 ? 1 : 0) + (b.audio_debil ? 1 : 0),
          voz: x.voz_real ? x.voz_real.acento : (ad && ad.acento) || "EE. UU." };
      });
      var actualH = { sesion: s.id, fecha: s.fecha || new Date().toISOString(), piloto: s.piloto && s.piloto.id, items: recsI.map(function (r) { return { clave: r.clave, cat: r.cat, puntaje: r.puntaje }; }) };
      areasIngles = AI.todo(recsI, s.demo ? [] : AI.registrosEntreSesiones(AI.historial(), actualH));
      areasIngles.n_sesiones_previas = s.demo ? 0 : AI.historial().filter(function (h) { return h.sesion !== s.id && (!actualH.piloto || h.piloto === actualH.piloto); }).length;
      Object.defineProperty(areasIngles, "_historial", { value: actualH, enumerable: false });
    }
    return { its: its, estimulos: est, habilidades: habs, categorias: catL, pares: pares, resumen: resumen, eda: E, areas_ingles: areasIngles };
  }

  var EJ = { comprension: ["escucha", "vocab"], readback: ["readback"], numeros: ["escucha", "readback"], estructura: ["declarar", "responder"], diccion: ["readback", "vocab"],
    inteligibilidad: ["readback", "vocab"], completitud: ["declarar", "responder"], fluidez: ["responder", "declarar"], latencia: ["responder", "readback"], plain_english: ["declarar", "responder", "vocab"], emergencia: ["declarar"] };

  function resumenVoz(s) {
    var pal = {}, fallados = [], ing = [], pron = [], ppm = [];
    (s.items || []).forEach(function (x) {
      var h = x.habla; if (!h) return;
      if (h.ingles != null) ing.push(h.ingles);
      if (h.fluidez && h.fluidez.ppm != null) ppm.push(h.fluidez.ppm);
      if (h.pron) {
        if (h.pron.pronunciacion != null) pron.push(h.pron.pronunciacion);
        (h.pron.palabras || []).forEach(function (w) { if (w.puntaje != null && w.puntaje < 60) { var k = String(w.palabra).toLowerCase(); pal[k] = pal[k] || { palabra: k, veces: 0, suma: 0, omitida: 0 }; pal[k].veces++; pal[k].suma += w.puntaje; if (w.omitida) pal[k].omitida++; } });
      }
      var b = byId[x.item] || {};
      if (x.m && b.tipo !== "C" && ((x.m.readback != null && x.m.readback < 70) || (x.m.comprension != null && x.m.comprension < 70))) fallados.push({ item: x.item, tipo: b.tipo, esperado: x.enmienda ? x.enmienda.rb : b.rb, dicho: x.r ? x.r.texto || "" : "", readback: x.m.readback, datos_clave: x.m.comprension, estimulos: Object.keys(x.conds || {}) });
    });
    var lista = Object.keys(pal).map(function (k) { var o = pal[k]; return { palabra: o.palabra, veces: o.veces, puntaje_medio: Math.round(o.suma / o.veces), omitida_veces: o.omitida }; }).sort(function (a, b) { return a.puntaje_medio - b.puntaje_medio; });
    return { ingles_medio: ing.length ? Math.round(mean(ing)) : null, pronunciacion_media: pron.length ? Math.round(mean(pron)) : null, ppm_media: ppm.length ? r1v(mean(ppm)) : null,
      palabras_mal_pronunciadas: lista.slice(0, 15), readbacks_fallados: fallados };
  }
  function r1v(x) { return x == null ? null : Math.round(x * 10) / 10; }

  function construirPerfil(s, rep) {
    var hs = rep.habilidades.filter(function (h) { return h.valor != null; }).slice().sort(function (a, b) { return a.valor - b.valor; });
    var areas = [], vistos = {};
    rep.pares.slice(0, 6).forEach(function (p) {
      if (p.caida < 8 || vistos[p.habilidad]) return; vistos[p.habilidad] = 1;
      areas.push({ habilidad: p.habilidad, estimulo: p.estimulo, categoria: null, valor: p.valor, sin_estres: p.base,
        texto: NOMBRE_HAB[p.habilidad] + " con " + NOMBRE_EST[p.estimulo].toLowerCase() + ": " + p.valor + " (sin estímulos: " + p.base + ")" });
    });
    hs.slice(0, 3).forEach(function (h) { if (!vistos[h.id] && h.valor < 75) { vistos[h.id] = 1; areas.push({ habilidad: h.id, estimulo: null, categoria: null, valor: h.valor, texto: NOMBRE_HAB[h.id] + ": " + h.valor + " de 100" }); } });
    rep.categorias.slice(0, 2).forEach(function (c) { if (c.valor < 75) areas.push({ habilidad: null, estimulo: null, categoria: c.id, valor: c.valor, texto: NOMBRE_CAT[c.id] + ": " + c.valor + " de 100" }); });
    var AI = window.AreasIngles, ai = rep.areas_ingles;
    if (AI && ai) {
      if (!s.demo && ai._historial) AI.guardarEnHistorial(ai._historial);
      var HAB_AI = { caida: "readback", numeros: "numeros", llano: "plain_english", senal: "comprension", voz: "comprension", olvido: null };
      AI.hallazgos(ai, function (c) { return NOMBRE_CAT[c] || c; }).forEach(function (h) {
        var hb = HAB_AI[h.clave];
        if (hb && vistos[hb] && h.clave !== "llano" && h.clave !== "numeros") return;
        if (hb) vistos[hb] = 1;
        areas.push({ habilidad: hb, estimulo: h.clave === "senal" ? "ruido" : (h.clave === "voz" ? "acento" : null), categoria: h.clave === "olvido" ? ai.olvido.olvida_mas_rapido : null, valor: null, medida: h.clave, texto: h.texto });
      });
    }
    areas.forEach(function (a, k) { a.prioridad = k + 1; });
    var peor = rep.estimulos.filter(function (e) { return e.delta_vs_base != null; })[0];
    var ejercicios = [];
    areas.forEach(function (a) {
      (EJ[a.habilidad] || ["readback"]).forEach(function (tipo) {
        ejercicios.push({ tipo: tipo, habilidad: a.habilidad, categoria: a.categoria || (rep.categorias[0] && rep.categorias[0].id) || null, estimulo: a.estimulo || (peor && peor.tipo) || null, nivel_inicial: a.valor != null ? clamp(Math.ceil(a.valor / 25), 1, 4) : 2 });
      });
    });
    return {
      contrato: "palas.perfil.v1", id: "p-" + s.id, propietario_datos: "PALAS", generado_por: "PALAS Lab 0.1", fecha: new Date().toISOString(),
      piloto: { id: s.piloto.id, alias: s.piloto.alias || null }, demo: s.demo,
      sesion: { id: s.id, duracion_min: rep.resumen.duracion_min, reactivos: rep.resumen.reactivos, transcripcion: s.transcripcion },
      linea_base: rep.resumen.linea_base, resumen: rep.resumen,
      estimulos: rep.estimulos, habilidades: rep.habilidades, categorias: rep.categorias,
      areas_de_oportunidad: areas,
      recomendacion_mayday: { minutos_diarios: 10, ejercicios: ejercicios.slice(0, 8) },
      voz: resumenVoz(s),
      areas_ingles: rep.areas_ingles ? JSON.parse(JSON.stringify(rep.areas_ingles)) : null,
      exposicion_lab: JSON.parse(JSON.stringify(s.config.exposicion)),
      eda: rep.eda && rep.eda.disponible ? { propietario_datos: "PALAS", fuente: rep.eda.fuente, simulado: rep.eda.fuente === "simulado", calidad: rep.eda.calidad, scl_base_us: rep.eda.scl_base_us,
        umbral_scr_us: rep.eda.umbral_scr_us, ventana_respuesta_ms: rep.eda.ventana_ms, scr_total: rep.eda.scrs.length, por_estimulo: rep.eda.por_tipo, peso_fusion_eje_y: rep.eda.calidad.ok ? 0.4 : 0 } : null,
      fc: null, simulador: null
    };
  }

  // ------------------------------------------------------------------ reporte
  function barra(label, v, extra, cls) {
    var w = v == null ? 0 : clamp(v, 0, 100);
    return '<div class="fila"><div class="fila-l">' + esc(label) + '</div><div class="fila-b"><span class="' + (cls || (w < 50 ? "mal" : (w < 75 ? "medio" : "bien"))) + '" style="width:' + w + '%"></span></div><div class="fila-v">' + (v == null ? "—" : v) + "</div>" + (extra ? '<div class="fila-x">' + extra + "</div>" : "") + "</div>";
  }

  function timelineSVG(s, rep) {
    var W = 720, H = 300, L = 36, Rr = 10, top = 20, laneH = 8, lanes = D.ESTIMULOS, plotTop = top + lanes.length * (laneH + 3) + 10, plotH = 150, perfTop = plotTop + plotH + 16, perfH = 46;
    var T = Math.max(s.duracion_real_ms || 1, 1), x = function (t) { return L + (W - L - Rr) * t / T; };
    var o = ['<svg viewBox="0 0 ' + W + " " + (perfTop + perfH + 26) + '" class="timeline" style="min-width:' + Math.max(560, Math.min(1600, rep.its.length * 9)) + 'px" role="img" aria-label="Estrés en el tiempo con estímulos y desempeño por reactivo">'];
    lanes.forEach(function (c, k) {
      var y = top + k * (laneH + 3);
      o.push('<text x="' + (L - 4) + '" y="' + (y + 7) + '" class="lane-l" text-anchor="end">' + ({ ruido: "R", alarma: "Al", saturacion: "S", velocidad: "V", acento: "Ac", doble_tarea: "TD", presion: "P" }[c]) + "</text>");
      o.push('<rect x="' + L + '" y="' + y + '" width="' + (W - L - Rr) + '" height="' + laneH + '" class="lane"/>');
      s.eventos.filter(function (e) { return e.tipo === "estimulo" && e.sub === c; }).forEach(function (e) {
        o.push('<rect x="' + x(e.t0).toFixed(1) + '" y="' + y + '" width="' + Math.max(2, x(e.t0 + (e.dur || 1500)) - x(e.t0)).toFixed(1) + '" height="' + laneH + '" fill="' + COLOR_EST[c] + '"><title>' + NOMBRE_EST[c] + "</title></rect>");
      });
    });
    [0, 50, 100].forEach(function (v) { var y = plotTop + plotH - plotH * v / 100; o.push('<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 4) + '" y="' + (y + 3) + '" class="ax" text-anchor="end">' + v + "</text>"); });
    s.eventos.filter(function (e) { return e.tipo === "instruccion"; }).forEach(function (e) { o.push('<line x1="' + x(e.t).toFixed(1) + '" x2="' + x(e.t).toFixed(1) + '" y1="' + plotTop + '" y2="' + (plotTop + plotH) + '" class="instr"/>'); });
    var area = "M" + x(0) + "," + (plotTop + plotH);
    rep.its.forEach(function (it) { var y = plotTop + plotH - plotH * it.carga / 100; area += " L" + x(it.t_inicio).toFixed(1) + "," + y.toFixed(1) + " L" + x(it.t_fin).toFixed(1) + "," + y.toFixed(1); });
    area += " L" + x(T) + "," + (plotTop + plotH) + " Z";
    o.push('<path d="' + area + '" class="carga"/>');
    var line = rep.its.map(function (it, k) { var xm = x((it.t_inicio + it.t_fin) / 2), y = plotTop + plotH - plotH * it.indice / 100; return (k ? "L" : "M") + xm.toFixed(1) + "," + y.toFixed(1); }).join(" ");
    o.push('<path d="' + line + '" class="indice"/>');
    rep.its.forEach(function (it) { var xm = x((it.t_inicio + it.t_fin) / 2), y = plotTop + plotH - plotH * it.indice / 100; o.push('<circle cx="' + xm.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3" class="pt"><title>Índice ' + it.indice + "</title></circle>"); });
    if (rep.eda && rep.eda.disponible) {
      var lf = rep.its.map(function (it, k) { var xm = x((it.t_inicio + it.t_fin) / 2), y = plotTop + plotH - plotH * it.indice_fusion / 100; return (k ? "L" : "M") + xm.toFixed(1) + "," + y.toFixed(1); }).join(" ");
      o.push('<path d="' + lf + '" class="fusion"/>');
    }
    o.push('<text x="' + L + '" y="' + (perfTop - 4) + '" class="ax">Desempeño por reactivo</text>');
    rep.its.forEach(function (it) {
      var x0 = x(it.t_inicio), w = Math.max(3, x(it.t_fin) - x0 - 1), h = perfH * it.m.desempeno / 100, v = it.m.desempeno;
      o.push('<rect x="' + x0.toFixed(1) + '" y="' + (perfTop + perfH - h).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" class="' + (v < 50 ? "mal" : (v < 75 ? "medio" : "bien")) + '"><title>' + esc(it.item + " · " + v) + "</title></rect>");
    });
    for (var m = 0; m <= T / 60000; m += (T > 900000 ? 5 : 1)) o.push('<text x="' + x(m * 60000).toFixed(1) + '" y="' + (perfTop + perfH + 16) + '" class="ax" text-anchor="middle">' + m + "′</text>");
    var hTot = perfTop + perfH + 26;
    if (rep.eda && rep.eda.disponible) {
      var eTop = perfTop + perfH + 34, eH = 56, se = rep.eda.serie, vmin = Infinity, vmax = -Infinity;
      se.forEach(function (p) { vmin = Math.min(vmin, p[1]); vmax = Math.max(vmax, p[1]); }); var rg = Math.max(0.05, vmax - vmin);
      o.push('<text x="' + L + '" y="' + (eTop - 4) + '" class="ax">Sudoración (EDA, µS)' + (rep.eda.fuente === "simulado" ? " · simulada" : "") + "</text>");
      o.push('<path class="eda" d="' + se.map(function (p, k) { return (k ? "L" : "M") + x(p[0]).toFixed(1) + "," + (eTop + eH - eH * (p[1] - vmin) / rg).toFixed(1); }).join(" ") + '"/>');
      rep.eda.scrs.forEach(function (c) { o.push('<line class="scr" x1="' + x(c.t_inicio).toFixed(1) + '" x2="' + x(c.t_inicio).toFixed(1) + '" y1="' + (eTop + eH) + '" y2="' + (eTop + eH + 6) + '"><title>SCR ' + c.amp_us + ' µS</title></line>'); });
      o.push('<text x="' + (L - 4) + '" y="' + (eTop + 8) + '" class="ax" text-anchor="end">' + vmax.toFixed(1) + '</text><text x="' + (L - 4) + '" y="' + (eTop + eH) + '" class="ax" text-anchor="end">' + vmin.toFixed(1) + "</text>");
      hTot = eTop + eH + 16;
    }
    o.push("</svg>");
    o[0] = o[0].replace(/viewBox="0 0 (\d+) (\d+)"/, 'viewBox="0 0 $1 ' + hTot + '"');
    return o.join("");
  }

  function pintarReporte(s, rep, perfil) {
    show("reporte");
    var r = rep.resumen;
    $("#r-demo").hidden = !s.demo;
    $("#r-head").innerHTML = '<div class="kpi"><b>' + r.desempeno + '</b><span>Desempeño medio</span></div><div class="kpi"><b>' + r.linea_base.desempeno + '</b><span>Línea base</span></div><div class="kpi"><b>' + r.reactivos + '</b><span>Reactivos</span></div><div class="kpi"><b>' + r.duracion_min + '</b><span>Minutos</span></div>';
    $("#r-timeline").innerHTML = timelineSVG(s, rep) + '<div class="leyenda">' + D.ESTIMULOS.map(function (c) { return '<span><i style="background:' + COLOR_EST[c] + '"></i>' + NOMBRE_EST[c] + "</span>"; }).join("") + '<span><i class="lg-carga"></i>Carga de estímulos</span><span><i class="lg-indice"></i>Índice de estrés del laboratorio</span><span><i class="lg-instr"></i>Instrucción</span>' + (rep.eda && rep.eda.disponible ? '<span><i class="lg-fusion"></i>Índice con sudoración (EDA)</span>' : "") + "</div>";
    var E = rep.eda;
    $("#r-eda-sec").hidden = !(E);
    if (E) $("#r-eda").innerHTML = !E.disponible ? '<p class="nota">La señal no alcanza para analizar (' + esc(E.calidad.motivo || "") + ').</p>' :
      '<p class="nota">Fuente: ' + esc(E.fuente === "simulado" ? "simulada (no es de un sensor real)" : E.fuente) + " · calidad " + (E.calidad.ok ? "buena" : "baja: " + esc(E.calidad.motivo)) + " · " + E.calidad.fs_hz + " Hz · nivel base " + E.scl_base_us + " µS · " + E.scrs.length + " respuestas (SCR) · peso en el eje Y " + (E.calidad.ok ? "40%" : "0%") + "</p>" +
      E.por_tipo.map(function (p) { return barra(p.tipo === "instruccion" ? "Instrucción de ATC" : NOMBRE_EST[p.tipo], p.tasa, p.respuestas + " de " + p.n + " con respuesta · amplitud media " + p.amp_media_us + " µS" + (p.latencia_media_ms ? " · latencia " + (p.latencia_media_ms / 1000).toFixed(1) + " s" : "")); }).join("");
    $("#r-eda-csv").onchange = function (e) { var f = e.target.files[0]; if (!f) return; f.text().then(function (t) { try { s.eda_muestras = PalasEDA.leerCSV(t, s.inicio_unix_ms, {}); s.eda_fuente = "csv"; var rp = analizar(s); var pf = construirPerfil(s, rp); pf.id = perfil.id; datos.perfiles = datos.perfiles.map(function (x) { return x.id === pf.id ? pf : x; }); D.guardar(datos); pintarReporte(s, rp, pf); } catch (err) { $("#r-enviado").textContent = String(err.message || err); } }); };
    $("#r-estimulos").innerHTML = rep.estimulos.map(function (e) { return barra(NOMBRE_EST[e.tipo], e.desempeno, e.delta_vs_base == null ? "sin datos" : (e.delta_vs_base > 0 ? "+" : "") + e.delta_vs_base + " vs base · " + e.n + " reactivos" + (e.latencia_delta_ms != null ? " · latencia " + (e.latencia_delta_ms > 0 ? "+" : "") + (e.latencia_delta_ms / 1000).toFixed(1) + " s" : "")); }).join("");
    $("#r-habilidades").innerHTML = rep.habilidades.map(function (h) { return barra(NOMBRE_HAB[h.id], h.valor, (h.sin_estres != null ? "sin estímulos " + h.sin_estres : "") + (h.bajo_estres != null ? " · con carga alta " + h.bajo_estres : "")); }).join("");
    $("#r-areas").innerHTML = perfil.areas_de_oportunidad.length ? perfil.areas_de_oportunidad.map(function (a) { return "<li>" + esc(a.texto) + "</li>"; }).join("") : "<li>No se ve una caída clara con estos datos. Repite con más carga.</li>";
    $("#r-conteos").innerHTML = ["Say again: " + r.say_again, "Solo «roger» sin readback: " + r.solo_roger, "Lenguaje mitigado en emergencia: " + r.lenguaje_mitigado, "Palabras en español: " + r.cambio_idioma, "Números equivocados: " + r.errores_numero, "Tarea doble (aciertos): " + (r.tarea_doble == null ? "—" : r.tarea_doble + "%"), "Velocidad de habla: " + (r.velocidad_ppm || "—") + " ppm"].map(function (t) { return "<li>" + t + "</li>"; }).join("");
    $("#r-items").innerHTML = rep.its.map(function (it) {
      var b = byId[it.item], m = it.m, conds = Object.keys(it.conds).map(function (c) { return NOMBRE_EST[c] + " " + it.conds[c]; }).join(", ") || "sin estímulos";
      var det = b.tipo === "C" ? "Respuesta " + (m.comprension ? "correcta" : "incorrecta") : ('<div class="dicho"><b>Dijo:</b> ' + esc((it.r && it.r.texto) || "—") + '</div><div class="esperado"><b>Esperado:</b> ' + esc(b.rb) + "</div>" +
        (m.criticos ? '<div class="crit">' + m.criticos.map(function (c) { return '<span class="c-' + c.estado + '">' + esc(c.tipo + " " + c.valor) + (c.oido ? " (dijo " + esc(c.oido) + ")" : "") + "</span>"; }).join("") + "</div>" : "") +
        (m.elementos ? '<div class="crit">' + m.elementos.map(function (e) { return '<span class="c-' + (e.presente ? "correcto" : "faltante") + '">' + esc(e.nombre) + "</span>"; }).join("") + "</div>" : ""));
      var audio = s.audios && s.audios[it.n] ? '<button class="mini" data-audio="' + it.n + '">Escuchar mi respuesta</button>' : "";
      return '<details><summary><span class="it-n">' + (it.n + 1) + '</span><span class="it-t">' + esc(TIPO_NOMBRE[b.tipo] + " · " + (NOMBRE_CAT[b.cat] || b.cat)) + '</span><span class="it-v ' + (m.desempeno < 50 ? "mal" : (m.desempeno < 75 ? "medio" : "bien")) + '">' + m.desempeno + "</span></summary>" +
        '<div class="it-body"><div class="it-cond">' + esc(conds) + " · carga " + it.carga + " · índice " + it.indice + "</div>" + det +
        '<div class="it-m">' + ["comprension", "readback", "estructura", "diccion", "inteligibilidad", "completitud", "latencia_ms", "titubeos", "velocidad_ppm", "say_again", "tarea_doble"].filter(function (k) { return m[k] != null; }).map(function (k) { return "<span>" + k.replace("_ms", " (ms)").replace("_ppm", " (ppm)").replace("_", " ") + " <b>" + m[k] + "</b></span>"; }).join("") + "</div>" + audio + "</div></details>";
    }).join("");
    document.querySelectorAll("[data-audio]").forEach(function (b) { b.addEventListener("click", function () {
      var n = +b.dataset.audio, blob = s.audios && s.audios[n];
      if (blob) { new Audio(URL.createObjectURL(blob)).play(); return; }
      if (window.PalasCuenta) PalasCuenta.grabacionLocal(s.id, n).then(function (bl) { if (bl) new Audio(URL.createObjectURL(bl)).play(); else b.textContent = "Grabación no disponible"; });
    }); });
    $("#r-json").textContent = JSON.stringify(perfil, null, 2);
    $("#r-descargar").onclick = function () { D.descargar("palas_perfil_" + s.id + ".json", perfil); };
    $("#r-sesion").onclick = function () { var c = JSON.parse(JSON.stringify(s)); delete c.audios; D.descargar("palas_sesion_" + s.id + ".json", c); };
    $("#r-enviar").onclick = function () { D.publicarPerfil(perfil); $("#r-enviado").textContent = "Listo. MAYDAY ya puede leer este perfil en este teléfono."; };
    $("#r-sim").onchange = function (e) { var f = e.target.files[0]; if (!f) return; D.leerArchivo(f).then(function (sim) { var x = D.integrarSimulador(s, sim); $("#r-enviado").textContent = x.error || ("Datos de simulador integrados en " + x.integrados + " reactivos."); if (!x.error) { D.guardar(datos); pintarReporte(s, analizar(s), perfil); } }); };
  }

  // ------------------------------------------------------------------ demostración (sin micrófono)
  function sesionDemo(cfg) {
    S = nuevaSesion(cfg, true); S.audios = {};
    var pick = Picker(cfg), total = cfg.duracion_min * 60000, t = 0, n = 0;
    S.reloj = function () { return t; };
    var debil = { voz_real: 0.55, ruido: 0.9, saturacion: 0.6, doble_tarea: 0.5, velocidad: 0.35, acento: 0.25, alarma: 0.25, presion: 0.45 };
    while (t < total) {
      var step = pick(n, t / total), it = byId[step.item], c = step.conds;
      step.t_inicio = t;
      Object.keys(c).forEach(function (k) { S.eventos.push({ t: t, tipo: "estimulo", sub: k, t0: k === "ruido" || k === "doble_tarea" || k === "presion" ? t : t + 1500, dur: k === "ruido" || k === "doble_tarea" || k === "presion" ? null : (k === "alarma" ? 2500 : 4000) }); });
      t += it.tipo === "D" ? 6500 : 1200;
      S.eventos.push({ t: t, tipo: "instruccion", item: it.id, dur: 4500 }); t += 4500;
      var p = 0; Object.keys(c).forEach(function (k) { p += (debil[k] != null ? debil[k] : 0.5) * (+c[k] || 0) / 2; }); // enmienda y emergencia no estaban en «debil»: daban NaN
      var lat = 1300 + Math.random() * 700 + p * 2600, res = { say_again: c.saturacion && Math.random() < 0.4 ? 1 : 0, latencia_ms: lat, pausas: [] };
      if (it.tipo === "C") res.opcion = Math.random() < 0.9 - p * 0.8 ? it.ok : (it.ok + 1) % 3;
      else {
        var tx = it.rb;
        if (Math.random() < p) tx = tx.replace(/\b(\d)(\d)(\d)\b/, function (m0, a, b2, c2) { return a + ((+b2 + 3) % 10) + c2; });
        if (Math.random() < p * 0.8) tx = tx.split(", ").slice(0, -1).join(", ");
        if (Math.random() < p) { tx = "uh " + tx; res.pausas = [700, 300]; }
        if (it.tipo === "D" && Math.random() < p * 0.6) tx = tx.replace(/Mayday Mayday Mayday,?|Pan Pan, Pan Pan, Pan Pan,?/i, "we have a problem,");
        res.texto = tx; res.confianza = clamp(0.92 - p * 0.4 + Math.random() * 0.05, 0.3, 0.98);
        res.voz_ms = tx.split(" ").length * 420 * (1 - p * 0.3); res.inicio_ms = 0;
      }
      if (c.doble_tarea) res.tarea_doble = { aciertos: Math.round(4 - p * 3), fallas: Math.round(p * 3), rt_ms: Math.round(900 + p * 900) };
      t += lat + (res.voz_ms || 1500) + 1300;
      step.t_fin = t;
      S.eventos.forEach(function (x) { if (x.tipo === "estimulo" && x.dur == null && x.t0 >= step.t_inicio) x.dur = step.t_fin - x.t0; });
      step.r = res; step.m = P.scoreItem(it, res); S.items.push(step); n++;
    }
    S.duracion_real_ms = t;
    { S.eda_fuente = "simulado"; S.eda_muestras = PalasEDA.adaptadores.simulado().generar(S.eventos, t); }
    terminar();
  }

  // ------------------------------------------------------------------ inicio
  function pintarInicio() {
    $("#i-alias").value = datos.piloto.alias || "";
    $("#i-dur").value = String(datos.config.duracion_min || 30);
    var d = T.disponibles();
    $("#i-trans").querySelectorAll("option").forEach(function (o) { if (o.value !== "auto" && !d[o.value]) o.disabled = true; });
    $("#i-trans").value = datos.config.transcripcion || "auto";
    $("#i-sensor").value = datos.config.sensor || "ninguno";
    var aj = datos.ajustes.slice(-1)[0];
    $("#i-ajustes").innerHTML = aj ? "<b>Ajustes por avance en MAYDAY</b> (" + new Date(aj.fecha).toLocaleDateString("es-MX") + "): " + aj.cambios.map(function (c) { return esc(NOMBRE_EST[c.estimulo]) + " nivel " + c.de + " → " + c.a; }).join(", ") : "";
    $("#i-ajustes").hidden = !aj;
    $("#i-exp").innerHTML = D.ESTIMULOS.map(function (e) { return "<span>" + esc(NOMBRE_EST[e]) + " <b>" + datos.exposicion[e].nivel + "</b></span>"; }).join("");
    $("#i-ultima").hidden = !datos.sesiones.length;
  }

  function leerConfig() {
    datos.piloto.alias = $("#i-alias").value.trim();
    var dur = parseFloat($("#i-dur").value); if (!(dur > 0)) dur = 30;
    datos.config.duracion_min = dur; datos.config.transcripcion = $("#i-trans").value; datos.config.sensor = $("#i-sensor").value; D.guardar(datos);
    if (datos.config.transcripcion === "auto") T.elegirAuto(); else if (datos.config.transcripcion === "whisper-atc") { T.modo = "whisper"; T.modeloWhisper = "jlvdoorn/whisper-tiny.en-atco2-asr"; } else T.modo = datos.config.transcripcion;
    return { duracion_min: dur, exposicion: JSON.parse(JSON.stringify(datos.exposicion)), seg_por_item_aprox: 30, sensor: datos.config.sensor || "ninguno" };
  }

  function msg(t) { $("#i-msg").textContent = t; }

  $("#i-empezar").addEventListener("click", async function () {
    if (window.PalasCuentaUI) await PalasCuentaUI.pedirConsentimiento("palas-lab");
    var cfg = leerConfig();
    R.init();
    try { await R.openMic(); } catch (e) { msg("Sin micrófono: " + e.message + " Se usará el modo escribir."); T.modo = "escribir"; }
    if (T.modo === "whisper" && !T.whisperListo) { msg("Cargando Whisper (≈43 MB la primera vez)…"); try { await T.cargarWhisper(function (p) { if (p && p.progress) msg("Cargando Whisper: " + (p.file || "") + " " + Math.round(p.progress) + "%"); }); } catch (e) { msg("Whisper no cargó (" + e.message + "). Uso el modo escribir."); T.modo = "escribir"; } }
    msg("");
    await correrSesion(cfg);
  });
  $("#i-demo").addEventListener("click", function () { var cfg = leerConfig(); sesionDemo(cfg); });
  $("#i-whisper").addEventListener("click", function () {
    msg("Cargando Whisper…"); var t0 = performance.now();
    T.cargarWhisper(function (p) { if (p && p.progress) msg("Cargando Whisper: " + (p.file || "") + " " + Math.round(p.progress) + "%"); })
      .then(function () { msg("Whisper listo en " + Math.round((performance.now() - t0) / 1000) + " s. Ya puedes elegir «Whisper en el teléfono»."); })
      .catch(function (e) { msg("Whisper no cargó: " + e.message); });
  });
  $("#i-progreso-local").addEventListener("click", function () {
    var p = D.leerProgresoLocal(); if (!p) { msg("Todavía no hay avance de MAYDAY en este teléfono."); return; }
    var x = D.aplicarProgreso(datos, p); msg(x.error || (x.repetido ? "Ese avance ya estaba aplicado." : (x.cambios.length ? "Avance aplicado: " + x.cambios.map(function (c) { return NOMBRE_EST[c.estimulo] + " " + c.de + "→" + c.a; }).join(", ") : "Avance leído; sin banderas para subir el reto."))); pintarInicio();
  });
  $("#i-progreso-arch").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    D.leerArchivo(f).then(function (p) { var x = D.aplicarProgreso(datos, p); msg(x.error || (x.cambios.length ? "Avance aplicado: " + x.cambios.map(function (c) { return NOMBRE_EST[c.estimulo] + " " + c.de + "→" + c.a; }).join(", ") : "Avance leído; sin cambios.")); pintarInicio(); }).catch(function () { msg("No pude leer ese archivo."); });
  });
  $("#i-exportar").addEventListener("click", function () { D.descargar("PALAS_DATOS_" + new Date().toISOString().slice(0, 10) + ".json", datos); });
  $("#i-ultima").addEventListener("click", function () { var s = datos.sesiones[datos.sesiones.length - 1]; if (!s.items) { msg("Esa sesión ya no tiene detalle guardado."); return; } var p = datos.perfiles.filter(function (x) { return x.id === s.perfil_id; })[0]; pintarReporte(s, analizar(s), p); });
  function soltarListo() { if (S && S._listo) { var f = S._listo; S._listo = null; f(); } }
  $("#s-sayagain").addEventListener("click", function () { if (!S) return; S._sa = true; R.detener(); soltarListo(); });
  $("#s-listo").addEventListener("click", function () { R.detener(); soltarListo(); });
  $("#s-parar").addEventListener("click", function () { if (S) { S.estado = "detenida"; R.detener(); soltarListo(); } });
  window.PALAS_LAB_CONTROL = {
    parar: function () { if (S && S.estado === "corriendo") { S.estado = "detenida"; R.detener(); soltarListo(); return true; } return false; },
    marcar: function (nota) { if (!S || S.estado !== "corriendo") return null; S.marcas = S.marcas || []; var m = ev("marca", { nota: nota || "" }); S.marcas.push(m); return m; }
  };
  $("#r-inicio").addEventListener("click", function () { pintarInicio(); show("inicio"); });

  pintarInicio(); show("inicio");
  if (Q.get("demo") === "1" && !PART) sesionDemo(leerConfig());
  window.PALAS_LAB = { analizar: analizar, construirPerfil: construirPerfil, pintarReporte: pintarReporte, sesionDemo: function (cfg) { sesionDemo(cfg || leerConfigSeguro()); }, leerConfig: function () { return leerConfigSeguro(); }, byId: byId,
    nombres: { est: NOMBRE_EST, hab: NOMBRE_HAB, cat: NOMBRE_CAT, tipo: TIPO_NOMBRE }, correrSesion: correrSesion, get S() { return S; }, datos: function () { return datos; }, terminada: function () { return S && S.estado !== "corriendo"; } };
  function leerConfigSeguro() { try { return leerConfig(); } catch (e) { return { duracion_min: 3, exposicion: JSON.parse(JSON.stringify(datos.exposicion)), seg_por_item_aprox: 30, sensor: "ninguno" }; } }

  // cuenta PALAS + consentimiento + identidad
  if (window.PalasCuenta) {
    PalasCuenta.iniciar().then(function () {
      if (window.PalasCuentaUI) PalasCuentaUI.montar("palas-lab");
      var be = $("#id-enviar");
      if (be) be.onclick = async function () {
        var m = $("#id-msg");
        if (!$("#id-cons").checked) { m.textContent = "Marca la casilla de consentimiento primero."; return; }
        var lic = $("#id-lic").value.trim(); if (!lic) { m.textContent = "Escribe tu número de licencia."; return; }
        try { await PalasCuenta.registrarConsentimiento("verificacion_identidad", true, "palas-lab"); await PalasCuenta.enviarIdentidad(lic, $("#id-foto").files[0] || null); m.textContent = "Enviado. Queda pendiente de revisión por PALAS."; }
        catch (e) { m.textContent = e.message; }
      };
    });
  }
})();
