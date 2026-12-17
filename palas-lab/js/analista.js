/* analista.js — pantalla del analista: línea de tiempo del índice de estrés fusionado, bandas de estímulos,
   pistas de cofactores, puntos críticos, ranking de estímulos y áreas de oportunidad.
   Recibe la sesión en vivo de la pantalla del participante (enlace.js) y las señales de sensores-analista.js.
   El análisis de idioma y el perfil usan el código existente del laboratorio (lab.js: analizar, construirPerfil). */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var E = window.PalasEnlace, SN = window.PalasSensores, LAB = window.PALAS_LAB, D = window.PalasDatos;
  var NOMBRE_EST = LAB.nombres.est, ESTIMULOS = D.ESTIMULOS;
  var Q = new URLSearchParams(location.search);
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function mean(a) { a = a.filter(function (x) { return x != null && !isNaN(x); }); return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function sd(a) { var m = mean(a); a = a.filter(function (x) { return x != null; }); return a.length > 1 ? Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1)) : null; }
  function mmss(t) { var s = Math.max(0, Math.round(t / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function r1(x) { return x == null ? "—" : Math.round(x * 10) / 10; }

  var ABREV = { ruido: "Ruido", alarma: "Alarmas", saturacion: "Frec. saturada", velocidad: "Habla rápida", acento: "Acentos", doble_tarea: "Tarea doble", presion: "Presión", enmienda: "Enmienda", emergencia: "Emergencia", voz_real: "Voz real" };
  var COLOR_EST = { ruido: "#c98b5a", alarma: "#e0533d", saturacion: "#d9b44a", velocidad: "#5aa6c9", acento: "#6fae6b", doble_tarea: "#a978c4", presion: "#c9a86a", enmienda: "#4f7fe0", emergencia: "#b3261e", voz_real: "#2a9d8f" };
  var CANALES = [
    { id: "fc", nombre: "Pulso", color: "#c2410c" },
    { id: "cara", nombre: "Cara y ojos", color: "#7c3aed" },
    { id: "voz", nombre: "Voz", color: "#b8860b" },
    { id: "eda", nombre: "Sudoración", color: "#0f766e" },
    { id: "idioma", nombre: "Inglés (respuestas)", color: "#2563eb" }
  ];
  var PESOS_INI = { fc: 20, cara: 15, voz: 20, eda: 20, idioma: 25 };
  var TAU_INI = 4; // s, constante de tiempo del suavizado EMA
  var K_LOG = 1;   // pendiente de la logística

  // ------------------------------------------------------------------ estado
  var A = {
    sesion: null, pasos: [], eventos: [], voces: {}, marcas: [], estado: "sin sesión", demo: false,
    inicio_unix_ms: null, tAhora: 0, alias: "",
    sensores: { fc: [], rppg: [], cara: [], eda: [] }, edaFuente: null,
    rep: null, perfil: null, terminada: false, ejemploCargado: false,
    visibles: { fusion: true, fc: true, cara: true, voz: true, eda: true, idioma: true },
    simSensores: false,
    puntos: [], seleccion: null, participanteVisto: 0, micro: [], permiso: null
  };
  var cfg = cargarCfg();
  function cargarCfg() {
    var c = { pesos: Object.assign({}, PESOS_INI), umbral: 70, latencia_s: 5, tau_s: TAU_INI };
    try { var g = JSON.parse(localStorage.getItem("PALAS_ANALISTA_CFG")); if (g) { Object.assign(c, g); c.pesos = Object.assign({}, PESOS_INI, g.pesos || {}); } } catch (e) { }
    return c;
  }
  function guardarCfg() { try { localStorage.setItem("PALAS_ANALISTA_CFG", JSON.stringify(cfg)); } catch (e) { } }

  function msg(t) { $("#a-msg").textContent = t || ""; }

  // ------------------------------------------------------------------ enlace con el participante
  function tSesion(unix) { return A.inicio_unix_ms ? unix - A.inicio_unix_ms : null; }

  E.alRecibir(function (m) {
    var d = m.datos || {};
    if (!m.tipo || m.tipo.indexOf("p_") !== 0) return;
    A.participanteVisto = Date.now();
    luzPart();
    if (m.tipo === "p_permiso") { A.permiso = d; pintarPermiso(); return; }
    if (m.tipo === "p_sensor") {
      // rasgos calculados en el equipo del piloto (solo números)
      if (!A.sesion || A.terminada || A.ejemploCargado || !d.m) return;
      A.remotoSensores = true;
      if (d.canal === "cara" && d.m.tension != null) {
        A.sensores.cara.push({ unix: d.m.unix, tension: d.m.tension, parpadeos_min: d.m.parpadeos_min, mirada: d.m.mirada, micro_min: d.m.micro_min, fps: d.m.fps });
        (d.m.micro_nuevos || []).forEach(function (e) { if (!A.micro.some(function (x) { return x.unix === e.unix && x.au === e.au; })) A.micro.push(e); });
        if (d.m.fps) A.fps = d.m.fps;
      }
      if (d.canal === "rppg" && d.m.hr) A.sensores.rppg.push({ unix: d.m.unix, hr: d.m.hr, calidad: d.m.calidad });
      pintarLuces(); programar();
      return;
    }
    if (m.tipo === "p_hola" || m.tipo === "p_latido") {
      // si el analista ya mandó iniciar y el participante sigue en inicio, se repite la orden (la sala pudo conectar tarde)
      if (A.ordenInicio && (!d.estado || d.estado === "inicio") && !A.sesion) E.enviar("a_iniciar", A.ordenInicio);
      return;
    }
    if (m.tipo === "p_sesion_inicio") {
      nuevaSesion(d);
      return;
    }
    var sid = d.sesion && typeof d.sesion === "object" ? d.sesion.id : d.sesion;
    if (!A.sesion && m.tipo === "p_sesion_fin" && d.sesion) nuevaSesion({ sesion: d.sesion.id, inicio_unix_ms: d.sesion.inicio_unix_ms, demo: d.sesion.demo });
    if (!A.sesion || sid !== A.sesion) return;
    if (m.tipo === "p_evento") {
      A.eventos.push(d.e);
      if (d.e.tipo === "estimulo" || d.e.tipo === "instruccion") SN.eventoEDA(d.e, d.e.t0 != null ? d.e.t0 : d.e.t);
      if (d.e.tipo === "marca") A.marcas.push(d.e);
      programar();
    }
    if (m.tipo === "p_paso_inicio") { A.tAhora = Math.max(A.tAhora, d.t); programar(); }
    if (m.tipo === "p_paso_fin") {
      var p = d.paso; A.pasos = A.pasos.filter(function (x) { return x.n !== p.n; }); A.pasos.push(p); A.pasos.sort(function (a, b) { return a.n - b.n; });
      A.tAhora = Math.max(A.tAhora, p.t_fin || 0); programar();
    }
    if (m.tipo === "p_voz") { if (d.voz) A.voces[d.n] = d.voz; programar(); }
    if (m.tipo === "p_reloj" && !A.terminada) { A.tAhora = Math.max(A.tAhora, d.t); $("#a-reloj").textContent = mmss(d.t); $("#a-sesion").textContent = "En curso · " + (d.fase || "") + " · " + (d.estado || ""); programar(); }
    if (m.tipo === "p_marca") { programar(); }
    if (m.tipo === "p_aviso") msg(d.texto);
    if (m.tipo === "p_sesion_fin") terminarSesion(d.sesion);
  });

  function nuevaSesion(d) {
    A.sesion = d.sesion; A.inicio_unix_ms = d.inicio_unix_ms; A.demo = !!d.demo; A.alias = d.alias || "";
    A.pasos = []; A.eventos = []; A.voces = {}; A.marcas = []; A.tAhora = 0; A.rep = null; A.perfil = null; A.terminada = false; A.ejemploCargado = false;
    A.sensores = { fc: [], rppg: [], cara: [], eda: [] }; A.seleccion = null; A.micro = [];
    A.estado = "en curso"; A.config = d.config;
    $("#a-demo").hidden = !A.demo;
    $("#a-sesion").textContent = "En curso" + (A.alias ? " · " + A.alias : "");
    $("#a-iniciar").disabled = true; $("#a-detener").disabled = false; $("#a-marcar").disabled = false; $("#a-enviar").disabled = true;
    msg("");
    programar();
  }

  function terminarSesion(ses) {
    if (!A.sesion) nuevaSesion({ sesion: ses.id, inicio_unix_ms: ses.inicio_unix_ms, demo: ses.demo, alias: ses.piloto && ses.piloto.alias });
    A.terminada = true; A.estado = "terminada";
    ses.eventos = ses.eventos || A.eventos;
    // señales de sensores conectados en el analista, pasadas a tiempo de sesión
    var fc = A.sensores.fc.map(function (m) { return { t: tSesion(m.unix), hr: m.hr, rr: m.rr }; }).filter(function (m) { return m.t != null; });
    var rppg = A.sensores.rppg.map(function (m) { return { t: tSesion(m.unix), hr: m.hr, calidad: m.calidad }; }).filter(function (m) { return m.t != null; });
    var cara = A.sensores.cara.map(function (m) { return { t: tSesion(m.unix), tension: m.tension, parpadeos_min: m.parpadeos_min, mirada: m.mirada }; }).filter(function (m) { return m.t != null; });
    var eda = SN.estado.eda.muestras.map(function (m) { return { t: tSesion(m.unix), us: m.us }; }).filter(function (m) { return m.t != null && m.t >= -5000; });
    if (eda.length) { ses.eda_muestras = eda; ses.eda_fuente = SN.estado.eda.fuente; }
    ses.senales = { fc: fc, rppg: rppg, cara: cara, eda_fuente: ses.eda_fuente || null };
    ses.voces = A.voces;
    A.sesionObj = ses;
    A.eventos = ses.eventos; A.pasos = ses.items || A.pasos;
    A.tAhora = ses.duracion_real_ms || A.tAhora;
    analizarTodo();
    guardarSesion(ses);
    $("#a-sesion").textContent = "Terminada · " + (ses.items || []).length + " reactivos" + (A.alias ? " · " + A.alias : "");
    $("#a-iniciar").disabled = false; $("#a-detener").disabled = true; $("#a-marcar").disabled = true;
    dibujar();
  }

  function guardarSesion(ses) {
    try {
      var datos = D.leer();
      var copia = JSON.parse(JSON.stringify(ses));
      var i = datos.sesiones.findIndex(function (s) { return s.id === ses.id; });
      if (i >= 0) datos.sesiones[i] = copia; else datos.sesiones.push(copia);
      if (A.perfil) { var j = datos.perfiles.findIndex(function (p) { return p.id === A.perfil.id; }); if (j >= 0) datos.perfiles[j] = A.perfil; else datos.perfiles.push(A.perfil); }
      D.guardar(datos);
    } catch (e) { }
  }

  // sensores -> series
  SN.alCambiar(function (canal, m) {
    pintarLuces();
    if (!m || m.error) { if (m && m.error) $("#s-msg").textContent = m.error; return; }
    if (!A.sesion || A.terminada || A.ejemploCargado) return;
    if (canal === "fc" && m.hr) A.sensores.fc.push({ unix: m.unix, hr: m.hr, rr: m.rr });
    if (canal === "rppg" && m.hr) A.sensores.rppg.push({ unix: m.unix, hr: m.hr, calidad: m.calidad });
    if (canal === "cara" && m.tension != null) A.sensores.cara.push({ unix: m.unix, tension: m.tension, parpadeos_min: m.parpadeos_min, mirada: m.mirada, micro_min: m.micro_min, fps: m.fps });
        (m.micro_nuevos || []).forEach(function (e) { A.micro.push(e); });
        if (m.fps && m.fps !== A.fps) { A.fps = m.fps; pintarPermiso(); }
    if (canal === "eda") { }
    programar();
  });

  // ------------------------------------------------------------------ series por cofactor (0 a 100, relativo a la línea base)
  function finBase() {
    var base = A.pasos.filter(function (p) { return p.fase === "base" && p.t_fin != null; });
    if (base.length) return Math.max.apply(null, base.map(function (p) { return p.t_fin; }));
    return Math.min(60000, (durTotal() || 60000) * 0.15);
  }
  function durTotal() {
    if (A.sesionObj && A.terminada && A.sesionObj.duracion_real_ms) return A.sesionObj.duracion_real_ms;
    if (A.sesion && !A.terminada) return Math.max(A.config && A.config.duracion_min ? A.config.duracion_min * 60000 : 0, A.tAhora, 60000);
    var plan = A.config && A.config.duracion_min ? A.config.duracion_min * 60000 : 0;
    return Math.max(plan, A.tAhora, 60000);
  }
  /* z-score contra la línea base y logística a 0–100: s = 100 / (1 + e^(−k·sentido·z)). En la media de la base vale 50. */
  function mediana(a) { a = a.filter(function (x) { return x != null && !isNaN(x); }).sort(function (x, y) { return x - y; }); if (!a.length) return null; var h = Math.floor(a.length / 2); return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; }
  /* Centro robusto: mediana de la base. Escala: desviación de la base, con piso en la dispersión típica de toda la sesión
     (desviación absoluta mediana × 1.4826), para que una base muy quieta no mande todo a 0 o 100. */
  function baseStats(base, todos) {
    var mb = mediana(base);
    if (mb == null) return null;
    var sb = sd(base) || 0;
    var t = (todos || base).filter(function (x) { return x != null && !isNaN(x); });
    var mt = mediana(t), mad = mt == null ? 0 : 1.4826 * mediana(t.map(function (x) { return Math.abs(x - mt); }));
    var escala = Math.max(sb, mad, Math.abs(mb) * 0.02, 1e-6);
    return { m: mb, s: escala };
  }
  function logistica(v, st, sentido) {
    if (v == null || !st) return null;
    var z = (v - st.m) / st.s;
    return 100 / (1 + Math.exp(-K_LOG * sentido * z));
  }
  function escalar(vals, base, sentido) {
    var st = baseStats(base, vals);
    return vals.map(function (v) { return logistica(v, st, sentido); });
  }
  function baseDe(arr, fb, minN, primeros) {
    var b = arr.filter(function (m) { return m.t <= fb; }).map(function (m) { return m.v; });
    return b.filter(function (x) { return x != null; }).length >= minN ? b : arr.slice(0, primeros).map(function (m) { return m.v; });
  }

  /* Sesión de ejemplo en vivo: si no hay banda ni cámara, se simulan pulso y cara a partir de la carga de cada reactivo. Queda marcado como datos de ejemplo. */
  function simularSensoresDemo() {
    A.simSensores = false;
    if (!A.demo || A.ejemploCargado || A.sensores.fc.length || A.sensores.rppg.length || A.sensores.cara.length) return;
    var hasta = A.terminada ? durTotal() : A.tAhora;
    if (!hasta) return;
    var fc = [], cara = [];
    for (var t = 0; t <= hasta; t += 2000) {
      var p = A.pasos.filter(function (x) { return t >= x.t_inicio && t <= (x.t_fin || Infinity); })[0];
      var carga = p && p.carga != null ? p.carga : 0;
      var r1_ = Math.sin(t / 7300) * 0.5 + Math.sin(t / 2900) * 0.5, r2_ = Math.cos(t / 5300) * 0.5 + Math.sin(t / 1700) * 0.5;
      fc.push({ t: t, hr: Math.round(66 + carga * 0.22 + r1_ * 2) });
      cara.push({ t: t, tension: Math.round((8 + carga * 0.35 + r2_ * 3) * 10) / 10 });
    }
    A.sesionObj = A.sesionObj || { id: A.sesion };
    A.sesionObj.senales = { fc: fc, cara: cara, ejemplo: true };
    A.simSensores = true;
  }

  function series() {
    simularSensoresDemo();
    var S = {}, fb = finBase();
    var pasos = A.pasos.filter(function (p) { return p.m; });
    // idioma: deterioro por reactivo (misma fórmula del laboratorio), como escalón durante el reactivo
    var bId = pasos.filter(function (p) { return p.fase === "base"; }).map(function (p) { return p.deterioro; });
    if (mean(bId) == null) bId = pasos.slice(0, 3).map(function (p) { return p.deterioro; });
    var eId = escalar(pasos.map(function (p) { return p.deterioro; }), bId, 1); // deterioro ya sube cuando el inglés empeora: invertido
    S.idioma = pasos.map(function (p, i) { return { t0: p.t_inicio, t1: p.t_fin, v: eId[i], crudo: p.deterioro, n: p.n }; });
    // voz: jitter, shimmer, variación de F0, pausas y titubeos; cada rasgo relativo a la base
    var vz = pasos.filter(function (p) { return A.voces[p.n]; }).map(function (p) { return { p: p, v: A.voces[p.n] }; });
    var rasgos = ["jitter", "shimmer", "f0_cv"];
    var partes = [];
    rasgos.forEach(function (k) {
      var base = vz.filter(function (x) { return x.p.fase === "base"; }).map(function (x) { return x.v[k]; });
      if (mean(base) == null) base = vz.slice(0, 3).map(function (x) { return x.v[k]; });
      var esc_ = escalar(vz.map(function (x) { return x.v[k]; }), base, 1);
      partes.push(esc_);
    });
    var baseP = vz.filter(function (x) { return x.p.fase === "base"; }).map(function (x) { return x.v.pausa_total_ms; });
    partes.push(escalar(vz.map(function (x) { return x.v.pausa_total_ms; }), mean(baseP) == null ? vz.slice(0, 3).map(function (x) { return x.v.pausa_total_ms; }) : baseP, 1));
    var baseT = pasos.filter(function (p) { return p.fase === "base"; }).map(function (p) { return p.m.titubeos; });
    S.voz = vz.map(function (x, i) {
      var vs = partes.map(function (pp) { return pp[i]; }).filter(function (v) { return v != null; });
      var tit = x.p.m && x.p.m.titubeos != null && mean(baseT) != null ? clamp(50 + 10 * (x.p.m.titubeos - mean(baseT)), 0, 100) : null;
      if (tit != null) vs.push(tit);
      return { t0: x.p.t_inicio, t1: x.p.t_fin, v: vs.length ? mean(vs) : null, n: x.p.n, rasgos: x.v };
    });
    if (!vz.length) {
      // sin grabación (modo escribir o demo): titubeos y pausas del puntaje
      S.voz = pasos.filter(function (p) { return p.m.titubeos != null || (p.r && p.r.pausas); }).map(function (p) {
        var pausa = p.r && p.r.pausas ? p.r.pausas.reduce(function (a, b) { return a + b; }, 0) : 0;
        var tit = p.m.titubeos || 0;
        return { t0: p.t_inicio, t1: p.t_fin, v: clamp(50 + 10 * (tit - (mean(baseT) || 0)) + pausa / 100, 0, 100), n: p.n, rasgos: { titubeos: tit, pausa_total_ms: pausa, sin_grabacion: true } };
      });
    }
    // frecuencia cardiaca: banda BLE; si no hay, pulso por cámara (rPPG)
    var fcSrc = A.sensores.fc.length ? A.sensores.fc.map(function (m) { return { t: tSesion(m.unix), v: m.hr }; }) : (A.sensores.rppg || []).map(function (m) { return { t: tSesion(m.unix), v: m.hr }; });
    if ((A.ejemploCargado || A.simSensores) && A.sesionObj && A.sesionObj.senales) fcSrc = (A.sesionObj.senales.fc || []).map(function (m) { return { t: m.t, v: m.hr }; });
    fcSrc = fcSrc.filter(function (m) { return m.t != null && m.v; });
    var baseFc = fcSrc.filter(function (m) { return m.t <= fb; }).map(function (m) { return m.v; });
    var eFc = escalar(fcSrc.map(function (m) { return m.v; }), baseFc.length >= 3 ? baseFc : fcSrc.slice(0, 5).map(function (m) { return m.v; }), 1);
    S.fc = fcSrc.map(function (m, i) { return { t: m.t, v: eFc[i], crudo: m.v }; });
    S.fc_fuente = A.sensores.fc.length ? "banda" : ((A.sensores.rppg || []).length ? "cámara" : (fcSrc.length ? "ejemplo" : null));
    // cara
    var ca = A.sensores.cara.map(function (m) { return { t: tSesion(m.unix), v: m.tension, parp: m.parpadeos_min, mir: m.mirada, micro: m.micro_min }; });
    if ((A.ejemploCargado || A.simSensores) && A.sesionObj && A.sesionObj.senales) ca = (A.sesionObj.senales.cara || []).map(function (m) { return { t: m.t, v: m.tension }; });
    ca = ca.filter(function (m) { return m.t != null && m.v != null; });
    var baseCa = ca.filter(function (m) { return m.t <= fb; }).map(function (m) { return m.v; });
    var bCa = baseCa.length >= 3 ? baseCa : ca.slice(0, 10).map(function (m) { return m.v; });
    var eCa = escalar(ca.map(function (m) { return m.v; }), bCa, 1);
    // parpadeo y mirada, si MediaPipe los dio: cada uno con su propio z contra la base; el canal es el promedio de lo disponible
    var ePa = escalar(ca.map(function (m) { return m.parp; }), baseDe(ca.map(function (m) { return { t: m.t, v: m.parp }; }), fb, 3, 10), 1);
    var eMi = escalar(ca.map(function (m) { return m.mir; }), baseDe(ca.map(function (m) { return { t: m.t, v: m.mir }; }), fb, 3, 10), 1);
    // micro-movimientos por minuto, con su propio z contra la base
    var eMc = escalar(ca.map(function (m) { return m.micro; }), baseDe(ca.map(function (m) { return { t: m.t, v: m.micro }; }), fb, 3, 10), 1);
    // cara = promedio de: tensión (AU), parpadeo, mirada, y tasa de micro-movimientos (lo que haya)
    S.cara = ca.map(function (m, i) { var vs = [eCa[i], ePa[i], eMi[i], eMc[i]].filter(function (v) { return v != null; }); return { t: m.t, v: vs.length ? mean(vs) : null, crudo: m.v }; });
    // eda
    S.eda = []; S.scr = [];
    var edaM = A.ejemploCargado && A.sesionObj ? (A.sesionObj.eda_muestras || []) : SN.estado.eda.muestras.map(function (m) { return { t: tSesion(m.unix), us: m.us }; }).filter(function (m) { return m.t != null; });
    if (A.terminada && A.sesionObj && A.sesionObj.eda_muestras) edaM = A.sesionObj.eda_muestras;
    if (edaM.length > 20 && window.PalasEDA) {
      try {
        var Ea = PalasEDA.analizar(edaM, A.eventos, pasos, durTotal(), A.edaFuente || (A.sesionObj && A.sesionObj.eda_fuente));
        A.edaAnalisis = Ea;
        if (Ea && Ea.disponible) {
          S.scr = Ea.scrs || [];
          var serie = Ea.serie || [];
          var porPaso = Ea.por_paso || [];
          S.eda = pasos.map(function (p) { var pp = porPaso.filter(function (x) { return x.n === p.n; })[0]; return { t0: p.t_inicio, t1: p.t_fin, v: pp ? pp.indice_eda : null, n: p.n }; });
          S.edaSerie = serie;
          // serie continua a 2 Hz: parte fásica (limpio − tónico), relativa a la base
          var fas = serie.map(function (p) { return { t: p[0], v: p[1] - p[2] }; });
          var eFa = escalar(fas.map(function (p) { return p.v; }), baseDe(fas, fb, 5, 20), 1);
          S.edaCont = fas.map(function (p, i) { return { t: p.t, v: eFa[i] }; });
        }
      } catch (e) { A.edaAnalisis = null; }
    }
    return S;
  }

  // valor de una serie en t
  function enT(serie, t, escalon) {
    if (!serie || !serie.length) return null;
    if (escalon) {
      var ult = null;
      for (var i = 0; i < serie.length; i++) { if (t >= serie[i].t0) ult = serie[i]; else break; }
      if (!ult || t > ult.t1 + 15000) return null;
      return ult.v;
    }
    var mejor = null;
    for (var k = 0; k < serie.length; k++) { if (serie[k].t <= t) mejor = serie[k]; else break; }
    if (!mejor || t - mejor.t > 5000) return null;
    return mejor.v;
  }

  /* Índice fusionado cada 1 s:
     1) cada cofactor ya está en 0–100 (z contra la base + logística);
     2) media ponderada de los cofactores disponibles, con pesos renormalizados;
     3) suavizado EMA con constante de tiempo tau: alpha = 1 − e^(−1/tau). */
  function fusion(S) {
    var T = A.terminada ? durTotal() : Math.max(A.tAhora, 1000), paso = 1000, out = [];
    if (!A.terminada && !A.sesion) T = durTotal();
    var tau = cfg.tau_s > 0 ? cfg.tau_s : 0, alpha = tau > 0 ? 1 - Math.exp(-1 / tau) : 1;
    var prev = null;
    for (var t = 0; t <= T; t += paso) {
      var suma = 0, pesos = 0, partes = {};
      CANALES.forEach(function (c) {
        var v;
        if (c.id === "fc" || c.id === "cara") v = enT(S[c.id], t, false);
        else if (c.id === "eda" && S.edaCont && S.edaCont.length) v = enT(S.edaCont, t, false);
        else v = enT(S[c.id], t, true);
        partes[c.id] = v;
        if (v != null && cfg.pesos[c.id] > 0) { suma += v * cfg.pesos[c.id]; pesos += cfg.pesos[c.id]; }
      });
      var crudo = pesos ? suma / pesos : null;
      var suave = crudo == null ? null : (prev == null ? crudo : prev + alpha * (crudo - prev));
      if (suave != null) prev = suave;
      out.push({ t: t, v: suave, crudo: crudo, partes: partes });
    }
    return out;
  }

  // ------------------------------------------------------------------ puntos críticos
  function puntosCriticos(F, S) {
    var pts = [], umbral = cfg.umbral;
    var vals = F.filter(function (p) { return p.v != null; });
    for (var i = 1; i < vals.length - 1; i++) {
      var a = vals[i - 1].v, b = vals[i].v, c = vals[i + 1].v;
      if (b >= a && b > c && b >= umbral) {
        var desde = Math.max(0, i - 10), antes = Math.min.apply(null, vals.slice(desde, i + 1).map(function (p) { return p.v; }));
        if (b - antes >= 8) pts.push({ t: vals[i].t, tipo: "pico", valor: Math.round(b), texto: "Pico del índice: " + Math.round(b) });
      }
    }
    for (var j = 1; j < vals.length; j++) if (vals[j - 1].v < umbral && vals[j].v >= umbral) pts.push({ t: vals[j].t, tipo: "umbral", valor: Math.round(vals[j].v), texto: "Cruza el umbral de " + umbral });
    (S.scr || []).forEach(function (s) {
      var prev = A.eventos.filter(function (e) { return (e.tipo === "estimulo" || e.tipo === "instruccion") && (e.t0 != null ? e.t0 : e.t) <= s.t_inicio; }).sort(function (x, y) { return (y.t0 != null ? y.t0 : y.t) - (x.t0 != null ? x.t0 : x.t); })[0];
      var dt = prev ? s.t_inicio - (prev.t0 != null ? prev.t0 : prev.t) : null;
      if (prev && dt >= 1000 && dt <= 5000 + cfg.latencia_s * 1000) pts.push({ t: s.t_inicio, tipo: "scr", valor: s.amp_us, texto: "SCR de " + s.amp_us + " µS, " + (dt / 1000).toFixed(1) + " s después de " + (prev.tipo === "instruccion" ? "una instrucción" : NOMBRE_EST[prev.sub].toLowerCase()) + (A.edaFuente === "simulado" || (A.sesionObj && A.sesionObj.eda_fuente === "simulado") ? " (EDA simulada)" : "") });
    });
    A.marcas.concat(A.eventos.filter(function (e) { return e.tipo === "marca"; })).forEach(function (m) { pts.push({ t: m.t, tipo: "marca", texto: "Marca del analista" + (m.nota ? ": " + m.nota : "") }); });
    pts.sort(function (a, b) { return a.t - b.t; });
    // juntar repetidos del mismo tipo a menos de 5 s
    var out = [];
    pts.forEach(function (p) { var ult = out.filter(function (q) { return q.tipo === p.tipo; }).pop(); if (ult && p.t - ult.t < 5000 && p.tipo !== "marca") { if (p.tipo === "pico" && p.valor > ult.valor) { ult.t = p.t; ult.valor = p.valor; ult.texto = p.texto; } return; } out.push(p); });
    out.forEach(function (p) { var paso = A.pasos.filter(function (x) { return p.t >= x.t_inicio && p.t <= (x.t_fin || Infinity); })[0]; p.n = paso ? paso.n : null; });
    return out;
  }

  // ------------------------------------------------------------------ ranking de estímulos
  function ranking(F) {
    var lat = cfg.latencia_s * 1000;
    return ESTIMULOS.map(function (c) {
      var evs = A.eventos.filter(function (e) { return e.tipo === "estimulo" && e.sub === c; });
      var deltas = [], dIdioma = [];
      evs.forEach(function (e) {
        var t0 = e.t0 != null ? e.t0 : e.t, t1 = t0 + (e.dur || 0);
        var antes = mean(F.filter(function (p) { return p.t >= t0 - 10000 && p.t < t0; }).map(function (p) { return p.v; }));
        var desp = mean(F.filter(function (p) { return p.t >= t0 && p.t <= t1 + lat; }).map(function (p) { return p.v; }));
        if (antes != null && desp != null) deltas.push(desp - antes);
      });
      var pasos = A.pasos.filter(function (p) { return p.m && p.conds && p.conds[c]; });
      return { tipo: c, n: evs.length, reactivos: pasos.length, delta: mean(deltas), n_delta: deltas.length, desempeno: mean(pasos.map(function (p) { return p.m.desempeno; })) };
    }).sort(function (a, b) { return (b.delta == null ? -Infinity : b.delta) - (a.delta == null ? -Infinity : a.delta); });
  }

  function analizarTodo() {
    if (A.sesionObj && A.sesionObj.items && A.sesionObj.items.some(function (x) { return x.m; })) {
      try {
        A.rep = LAB.analizar(A.sesionObj);
        A.perfil = LAB.construirPerfil(A.sesionObj, A.rep);
        A.pasos = A.sesionObj.items;
        $("#a-enviar").disabled = false;
      } catch (e) { console.error(e); }
    }
  }

  // ------------------------------------------------------------------ dibujo
  var W = 1000;
  function xDe(t, L, R) { return L + (W - L - R) * t / durTotal(); }

  function dibujar() {
    var S = series();
    var F = fusion(S);
    A.S = S; A.F = F;
    A.puntos = puntosCriticos(F, S);
    dibujarTimeline(S, F);
    dibujarPistas(S);
    dibujarRanking(F);
    dibujarPuntos();
    dibujarAreas();
    pintarMicro();
  }
  var pendiente = false;
  function programar() { if (pendiente) return; pendiente = true; setTimeout(function () { pendiente = false; dibujar(); }, 250); }

  /* bandas de estímulos: franjas verticales muy claras; el nombre se escribe arriba solo si cabe */
  function bandas(L, R, y, h) {
    var o = [], usados = [];
    A.eventos.filter(function (e) { return e.tipo === "estimulo"; }).sort(function (a, b) { return (a.t0 != null ? a.t0 : a.t) - (b.t0 != null ? b.t0 : b.t); }).forEach(function (e) {
      var t0 = e.t0 != null ? e.t0 : e.t, x0 = xDe(t0, L, R), x1 = xDe(t0 + (e.dur || 1500), L, R);
      o.push('<rect x="' + x0.toFixed(1) + '" y="' + y + '" width="' + Math.max(3, x1 - x0).toFixed(1) + '" height="' + h + '" class="banda" style="fill:' + (COLOR_EST[e.sub] || "#111") + ';opacity:.16"><title>' + esc(NOMBRE_EST[e.sub]) + "</title></rect>");
      var nom = ABREV[e.sub] || NOMBRE_EST[e.sub], ancho = nom.length * 6.2;
      var choca = usados.some(function (u) { return x0 < u[1] + 6 && x0 + ancho > u[0]; });
      if (!choca) { usados.push([x0, x0 + ancho]); o.push('<text x="' + (x0 + 2).toFixed(1) + '" y="' + (y - 7) + '" class="ax banda-etq">' + esc(nom) + "</text>"); }
    });
    return o.join("");
  }
  function ejeX(L, R, y) {
    var T = durTotal(), o = [], paso = T > 900000 ? 300000 : (T > 300000 ? 60000 : 30000);
    for (var t = 0; t <= T; t += paso) o.push('<text x="' + xDe(t, L, R).toFixed(1) + '" y="' + y + '" class="ax" text-anchor="middle">' + mmss(t) + "</text>");
    return o.join("");
  }

  function lineaContinua(serie, L, R, base, H, salto) {
    var d = "", ab = false, prev = null;
    (serie || []).forEach(function (p) {
      if (p.v == null || (prev != null && p.t - prev > salto)) ab = false;
      if (p.v != null) { d += (ab ? " L" : " M") + xDe(p.t, L, R).toFixed(1) + "," + (base - H * p.v / 100).toFixed(1); ab = true; }
      prev = p.t;
    });
    return d;
  }
  function lineaEscalon(serie, L, R, base, H) {
    var d = "";
    (serie || []).forEach(function (p) {
      if (p.v == null || p.t0 == null) return;
      var y = (base - H * p.v / 100).toFixed(1);
      d += (d ? " M" : "M") + xDe(p.t0, L, R).toFixed(1) + "," + y + " L" + xDe(p.t1 || p.t0, L, R).toFixed(1) + "," + y;
    });
    return d;
  }
  function serieCanal(S, id) {
    if (id === "eda") return (S.edaCont && S.edaCont.length) ? { s: S.edaCont, cont: true } : { s: S.eda, cont: false };
    if (id === "fc" || id === "cara") return { s: S[id], cont: true };
    return { s: S[id], cont: false };
  }

  var TAU_VISTA = 6; // s
  var NOMBRE_AU = { AU4: "ceño", AU1: "cejas arriba al centro", AU7: "párpados tensos", AU23_24: "labios apretados", mandibula: "mandíbula apretada", comisuras: "comisuras", AU9: "nariz arrugada" };
  function suavizarVista(serie, tau) {
    var al = 1 - Math.exp(-1 / tau), out = serie.map(function (p) { return { t: p.t, v: p.v }; }), prev = null;
    for (var i = 0; i < out.length; i++) { if (out[i].v == null) continue; prev = prev == null ? out[i].v : prev + al * (out[i].v - prev); out[i].v = prev; }
    prev = null;
    for (var j = out.length - 1; j >= 0; j--) { if (out[j].v == null) continue; prev = prev == null ? out[j].v : prev + al * (out[j].v - prev); out[j].v = prev; }
    return out;
  }

  function dibujarTimeline(S, F) {
    var L = 40, R = 16, top = 26, H = 270, base = top + H;
    var o = ['<svg viewBox="0 0 ' + W + " " + (base + 30) + '" class="tl" role="img" aria-label="Índice de estrés fusionado y cofactores en el tiempo, con bandas de estímulos">'];
    o.push(bandas(L, R, top, H));
    [0, 25, 50, 75, 100].forEach(function (v) { var y = base - H * v / 100; o.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" class="grid' + (v === 0 ? " eje" : "") + '"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" class="ax" text-anchor="end">' + v + "</text>"); });
    var yu = base - H * cfg.umbral / 100;
    o.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yu + '" y2="' + yu + '" class="umbral"/><text x="' + (W - R - 2) + '" y="' + (yu - 5) + '" class="ax" text-anchor="end">umbral ' + cfg.umbral + "</text>");
    var fb = finBase();
    o.push('<line x1="' + xDe(fb, L, R).toFixed(1) + '" x2="' + xDe(fb, L, R).toFixed(1) + '" y1="' + top + '" y2="' + base + '" class="base-fin"/><text x="' + (xDe(fb, L, R) + 5).toFixed(1) + '" y="' + (base - 8) + '" class="ax">fin de línea base</text>');
    // cofactores: líneas delgadas, suavizadas solo para mostrar (EMA hacia adelante y hacia atrás, sin desfase).
    // Los valores sin suavizar siguen en la fusión, en Detalle y en la exportación.
    CANALES.forEach(function (c) {
      if (!A.visibles[c.id]) return;
      var suave = suavizarVista(F.map(function (p) { return { t: p.t, v: p.partes[c.id] }; }), TAU_VISTA);
      var d = lineaContinua(suave, L, R, base, H, 3000);
      if (d) o.push('<path d="' + d + '" class="cof" data-canal="' + c.id + '" stroke="' + c.color + '"/>');
    });
    // micro-movimientos: marcas pequeñas sobre la línea de cara
    if (A.visibles.cara && A.micro && A.micro.length) {
      var scC = serieCanal(S, "cara");
      A.micro.forEach(function (e) {
        var t = tSesion(e.unix); if (t == null || t < 0) return;
        var v = enT(scC.s, t, false); var y = v == null ? base - 4 : base - H * v / 100;
        o.push('<line class="micro" x1="' + xDe(t, L, R).toFixed(1) + '" x2="' + xDe(t, L, R).toFixed(1) + '" y1="' + (y - 5).toFixed(1) + '" y2="' + (y + 5).toFixed(1) + '"><title>' + esc(mmss(t) + " · micro-movimiento " + (NOMBRE_AU[e.au] || e.au) + " · " + e.dur_ms + " ms") + "</title></line>");
      });
    }
    // índice fusionado: línea gruesa
    if (A.visibles.fusion) o.push('<path d="' + lineaContinua(F, L, R, base, H, 3000) + '" class="fusion-l"/>');
    if (!A.terminada && A.sesion) o.push('<line x1="' + xDe(A.tAhora, L, R).toFixed(1) + '" x2="' + xDe(A.tAhora, L, R).toFixed(1) + '" y1="' + top + '" y2="' + base + '" class="ahora"/>');
    A.puntos.forEach(function (p, k) {
      var x = xDe(p.t, L, R), fp = F.filter(function (q) { return q.t >= p.t; })[0], y = fp && fp.v != null ? base - H * fp.v / 100 : top + 10;
      if (p.tipo === "scr" || p.tipo === "marca") y = base - 8;
      o.push('<g class="punto punto-' + p.tipo + '" data-punto="' + k + '" tabindex="0"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5"/><title>' + esc(mmss(p.t) + " · " + p.texto) + "</title></g>");
    });
    A.pasos.forEach(function (p) { if (p.t_inicio == null) return; o.push('<rect class="zona" pointer-events="none" data-paso="' + p.n + '" x="' + xDe(p.t_inicio, L, R).toFixed(1) + '" y="' + top + '" width="' + Math.max(1, xDe(p.t_fin || p.t_inicio, L, R) - xDe(p.t_inicio, L, R)).toFixed(1) + '" height="' + H + '"><title>Reactivo ' + (p.n + 1) + "</title></rect>"); });
    o.push(ejeX(L, R, base + 20));
    o.push("</svg>");
    var hay = F.some(function (p) { return p.v != null; });
    $("#a-timeline").innerHTML = o.join("") + (hay ? "" : '<p class="vacio">Sin sesión</p>');
    pintarLeyenda(S);
  }
  function pintarLeyenda(S) {
    var items = [{ id: "fusion", nombre: "Índice fusionado", color: "#111111", gruesa: true }].concat(CANALES.map(function (c) {
      var sc = serieCanal(S, c.id), hay = (sc.s || []).some(function (p) { return p.v != null; });
      return { id: c.id, nombre: c.nombre + (c.id === "fc" && S.fc_fuente === "cámara" ? " (cámara)" : ""), color: c.color, sin: !hay };
    }));
    $("#a-leyenda").innerHTML = items.map(function (c) {
      var on = A.visibles[c.id];
      return '<button type="button" class="lg' + (on ? "" : " off") + (c.sin ? " sin" : "") + '" data-linea="' + c.id + '" aria-pressed="' + on + '"' + (c.id === "idioma" ? ' title="Se califica después de cada respuesta: comprensión, readback, estructura y pronunciación, a partir de la transcripción de la voz del piloto."' : "") + '><i style="background:' + c.color + (c.gruesa ? ";height:3px" : "") + '"></i>' + esc(c.nombre) + (c.sin ? " <small>sin dato</small>" : "") + "</button>";
    }).join("") + '<span class="lg-nota"><i class="m-banda"></i>Estímulo</span><span class="lg-nota"><i class="m-punto"></i>Punto crítico</span>';
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-linea]"); if (!b) return;
    var id = b.dataset.linea; A.visibles[id] = !A.visibles[id]; dibujar();
  });

  function dibujarPistas(S) {
    var L = 190, R = 16, hP = 54, sep = 10, o = [];
    var alto = CANALES.length * (hP + sep) + 24;
    o.push('<svg viewBox="0 0 ' + W + " " + alto + '" class="tl pistas" role="img" aria-label="Pistas de cada cofactor">');
    CANALES.forEach(function (c, k) {
      var y0 = k * (hP + sep) + 4, on = A.visibles[c.id];
      o.push('<g class="pista-etq" data-canal="' + c.id + '" tabindex="0" role="switch" aria-checked="' + on + '"><rect x="0" y="' + y0 + '" width="' + (L - 14) + '" height="' + hP + '" rx="10" class="etq-fondo' + (on ? "" : " off") + '"/><circle cx="16" cy="' + (y0 + hP / 2) + '" r="5" fill="' + c.color + '" opacity="' + (on ? 1 : 0.3) + '"/><text x="30" y="' + (y0 + hP / 2 + 4) + '" class="etq-txt' + (on ? "" : " off") + '">' + esc(c.nombre) + "</text></g>");
      o.push('<rect x="' + L + '" y="' + y0 + '" width="' + (W - L - R) + '" height="' + hP + '" class="pista-fondo"/>');
      if (!on) return;
      o.push(bandas(L, R, y0, hP, false));
      var serie = S[c.id] || [], d = "", hay = false;
      if (c.id === "fc" || c.id === "cara") {
        var ab = false;
        serie.forEach(function (p) { if (p.v == null) { ab = false; return; } d += (ab ? " L" : " M") + xDe(p.t, L, R).toFixed(1) + "," + (y0 + hP - 4 - (hP - 8) * p.v / 100).toFixed(1); ab = true; hay = true; });
        o.push('<path d="' + d + '" fill="none" stroke="' + c.color + '" stroke-width="1.6"/>');
      } else {
        serie.forEach(function (p) { if (p.v == null) return; hay = true; var x0 = xDe(p.t0, L, R), x1 = xDe(p.t1, L, R); o.push('<rect data-paso="' + p.n + '" x="' + x0.toFixed(1) + '" y="' + (y0 + hP - 3 - (hP - 6) * p.v / 100).toFixed(1) + '" width="' + Math.max(2, x1 - x0 - 1).toFixed(1) + '" height="' + ((hP - 6) * p.v / 100).toFixed(1) + '" fill="' + c.color + '" opacity="0.75"/>'); });
      }
      if (!hay) {
        var txt = { fc: "Sin frecuencia cardiaca: conecta una banda o la cámara", cara: "Sin cámara: conecta la cara", voz: "Sin respuestas todavía", eda: "Sin sensor de sudoración", idioma: "Sin reactivos todavía" }[c.id];
        o.push('<text x="' + (L + 10) + '" y="' + (y0 + hP / 2 + 4) + '" class="ax">' + txt + "</text>");
      }
      if (c.id === "fc" && S.fc_fuente === "cámara") o.push('<text x="' + (W - R - 6) + '" y="' + (y0 + 14) + '" class="ax" text-anchor="end">pulso por cámara</text>');
    });
    o.push(ejeX(L, R, alto - 6));
    o.push("</svg>");
    $("#a-pistas").innerHTML = o.join("");
  }

  function dibujarRanking(F) {
    var rk = ranking(F);
    A.ranking = rk;
    var max = Math.max.apply(null, rk.map(function (r) { return Math.abs(r.delta || 0); }).concat([1]));
    var conDato = rk.filter(function (r) { return r.delta != null; });
    $("#a-rank-chart").innerHTML = conDato.length ? '<ol class="rk-lista">' + conDato.map(function (r) {
      return '<li><span class="rk-n">' + esc(NOMBRE_EST[r.tipo]) + '</span><span class="rk-v">' + (r.delta > 0 ? "+" : (r.delta < 0 ? "−" : "")) + Math.abs(Math.round(r.delta * 10) / 10) + '</span><span class="rk-c">' + r.n + (r.n === 1 ? " vez" : " veces") + "</span></li>";
    }).join("") + "</ol>" : '<p class="nota">Todavía no hay datos.</p>';
    $("#a-rank-tabla").innerHTML = '<thead><tr><th>Estímulo</th><th>Veces</th><th>Cambio medio del índice</th><th>Desempeño medio</th></tr></thead><tbody>' + rk.map(function (r) {
      return "<tr><td>" + esc(NOMBRE_EST[r.tipo]) + "</td><td>" + r.n + "</td><td>" + (r.delta == null ? "—" : (r.delta > 0 ? "+" : "") + r1(r.delta)) + "</td><td>" + (r.desempeno == null ? "—" : Math.round(r.desempeno)) + "</td></tr>";
    }).join("") + "</tbody>";
    $("#a-rank-nota").textContent = "Cambio medio del índice fusionado entre los 10 s previos al estímulo y el estímulo más " + cfg.latencia_s + " s de latencia.";
  }

  function dibujarPuntos() {
    var NOM = { pico: "Pico", umbral: "Umbral", scr: "SCR", marca: "Marca" };
    $("#a-puntos").innerHTML = '<thead><tr><th>Tiempo</th><th>Tipo</th><th>Detalle</th><th>Reactivo</th></tr></thead><tbody>' + (A.puntos.length ? A.puntos.map(function (p, k) {
      return '<tr data-punto="' + k + '" tabindex="0"><td>' + mmss(p.t) + "</td><td>" + NOM[p.tipo] + "</td><td>" + esc(p.texto) + "</td><td>" + (p.n != null ? p.n + 1 : "—") + "</td></tr>";
    }).join("") : '<tr><td colspan="4" class="nota">Sin puntos críticos todavía.</td></tr>') + "</tbody>";
  }

  function pintarMicro() {
    var e = $("#a-micro"); if (!e) return;
    var ms = (A.micro || []).slice().sort(function (a, b) { return a.unix - b.unix; });
    if (!ms.length) { e.innerHTML = "<p>Micro-movimientos de la cara: ninguno detectado todavía.</p>"; return; }
    var porAU = {}; ms.forEach(function (x) { porAU[x.au] = (porAU[x.au] || 0) + 1; });
    e.innerHTML = "<p>Micro-movimientos de la cara: <b>" + ms.length + "</b> (" + Object.keys(porAU).map(function (k) { return esc(NOMBRE_AU[k] || k) + " " + porAU[k]; }).join(", ") + ")" + (A.fps ? " · cámara a " + A.fps + " cuadros/s" : "") + "</p>" +
      '<div class="tabla-caja"><table class="tabla"><thead><tr><th>Tiempo</th><th>Tipo</th><th>Duración</th></tr></thead><tbody>' + ms.slice(-40).map(function (x) { var t = tSesion(x.unix); return "<tr><td>" + (t == null ? "—" : mmss(t)) + "</td><td>" + esc(NOMBRE_AU[x.au] || x.au) + "</td><td>" + x.dur_ms + " ms</td></tr>"; }).join("") + "</tbody></table></div>";
  }
  function dibujarIngles() {
    var sec = $("#a-ingles"); if (!sec || !window.PalasInglesReporte) return;
    var ai = A.rep && A.rep.areas_ingles; sec.hidden = !ai;
    if (!ai) return;
    var prog = null; try { prog = JSON.parse(localStorage.getItem("PALAS_CONTRATO_progreso")); } catch (e) { }
    var NC = (LAB.nombres && LAB.nombres.cat) || {};
    $("#a-ingles-cuerpo").innerHTML = PalasInglesReporte.html(ai, prog, function (c) { return NC[c] || c; });
  }
  window.PALAS_DIBUJAR_INGLES = dibujarIngles;
  function dibujarAreas() {
    dibujarIngles();
    var ar = A.perfil ? A.perfil.areas_de_oportunidad || [] : [];
    $("#a-areas").innerHTML = ar.length ? ar.map(function (a) { return "<li>" + esc(a.texto) + "</li>"; }).join("") : '<li class="nota">' + (A.terminada ? "No se ve una caída clara con estos datos." : "Aparecen al terminar la sesión.") + "</li>";
  }

  // ------------------------------------------------------------------ detalle
  function estimulosEn(t) {
    return A.eventos.filter(function (e) { return e.tipo === "estimulo" && t >= (e.t0 != null ? e.t0 : e.t) && t <= (e.t0 != null ? e.t0 : e.t) + (e.dur || 1500); }).map(function (e) { return NOMBRE_EST[e.sub]; });
  }
  function detallePunto(k) {
    var p = A.puntos[k]; if (!p) return;
    var paso = p.n != null ? A.pasos.filter(function (x) { return x.n === p.n; })[0] : null;
    var f = A.F.filter(function (q) { return q.t >= p.t; })[0];
    var h = "<p class=\"det-t\">" + mmss(p.t) + " · " + esc(p.texto) + "</p>";
    var est = estimulosEn(p.t);
    h += '<p class="nota">Estímulos en ese momento: ' + (est.length ? esc(est.join(", ")) : "ninguno") + "</p>";
    if (f && f.v != null) {
      h += '<p>Índice fusionado: <b>' + Math.round(f.v) + "</b></p><ul class=\"det-lista\">" + CANALES.map(function (c) { return "<li>" + esc(c.nombre) + ": " + (f.partes[c.id] == null ? "sin dato" : Math.round(f.partes[c.id])) + "</li>"; }).join("") + "</ul>";
    }
    if (paso) h += detallePasoHTML(paso);
    $("#a-detalle").innerHTML = h;
    conectarAudio();
  }
  function detallePasoHTML(p) {
    var b = LAB.byId[p.item] || {}, m = p.m || {};
    var conds = Object.keys(p.conds || {}).map(function (c) { return NOMBRE_EST[c] + " " + p.conds[c]; }).join(", ") || "sin estímulos";
    var v = A.voces[p.n];
    var h = '<div class="det-paso"><p><b>Reactivo ' + (p.n + 1) + "</b> · " + esc(LAB.nombres.tipo[b.tipo] || "") + "</p><p class=\"nota\">" + esc(conds) + "</p>";
    if (m.desempeno != null) h += "<p>Desempeño: <b>" + m.desempeno + "</b>" + (m.latencia_ms != null ? " · respuesta en " + (m.latencia_ms / 1000).toFixed(1) + " s" : "") + "</p>";
    if (p.r && p.r.texto) h += '<p class="nota">Dijo: ' + esc(p.r.texto) + "</p>";
    if (p.voz_real) h += '<p class="nota">Voz real ' + esc(p.voz_real.corpus || "") + " · " + esc(p.voz_real.acento || "") + " · dificultad " + esc(p.voz_real.dificultad || "") + (p.voz_real.ppm ? " · " + p.voz_real.ppm + " palabras por minuto" : "") + (b.atc_texto ? ". El controlador dijo: " + esc(b.atc_texto) : "") + "</p>";
    if (p.enmienda) h += '<p class="nota">Enmienda de último momento: ' + esc(p.enmienda.atc) + "</p>";
    if (p.enmienda ? p.enmienda.rb : b.rb) h += '<p class="nota">Esperado: ' + esc(p.enmienda ? p.enmienda.rb : b.rb) + "</p>";
    h += hablaHTML(p);
    if (v) h += '<p class="nota">Voz: F0 ' + (v.f0_media == null ? "—" : v.f0_media + " Hz") + " · jitter " + (v.jitter == null ? "—" : v.jitter + " %") + " · shimmer " + (v.shimmer == null ? "—" : v.shimmer + " %") + " · variación de F0 " + (v.f0_cv == null ? "—" : v.f0_cv + " %") + " · pausas " + (v.pausas || 0) + "</p>";
    if (p.audio || (A.sesionObj && A.sesionObj.audio_ns && A.sesionObj.audio_ns.indexOf(p.n) >= 0)) h += '<button class="sec mini" data-audio="' + p.n + '">Oír la respuesta</button><audio controls data-audio-el hidden></audio>';
    else h += '<p class="mini-nota">Sin grabación de esta respuesta' + (A.demo || A.ejemploCargado ? " (sesión de ejemplo)" : "") + ".</p>";
    return h + "</div>";
  }
  function hablaHTML(p) {
    var hb = p.habla; if (!hb) return "";
    var f = hb.fluidez || {}, pr = hb.pron;
    function v(x, u) { return x == null ? "—" : x + (u || ""); }
    var filas = [
      ["Inglés de esta respuesta", hb.ingles == null ? "—" : hb.ingles + " de 100"],
      ["Datos clave correctos", v(hb.contenido, " de 100")],
      ["Pronunciación", pr ? v(pr.pronunciacion, " de 100") : ("sin dato" + (hb.pron_nota ? " (" + hb.pron_nota + ")" : ""))],
      ["Fluidez", v(f.fluidez, " de 100")],
      ["Velocidad", f.ppm == null ? "—" : f.ppm + " palabras por minuto" + (f.articulacion_ppm != null ? " · " + f.articulacion_ppm + " sin contar pausas" : "") + (f.fuente_palabras && f.fuente_palabras.indexOf("aprox") >= 0 ? " (aprox.)" : "")],
      ["Pausas", (f.pausas || 0) + (f.pausas ? " · " + (f.pausa_total_ms / 1000).toFixed(1) + " s en total · la más larga " + (f.pausa_max_ms / 1000).toFixed(1) + " s" : "")],
      ["Tiempo antes de hablar", f.latencia_ms == null ? "no habló" : (f.latencia_ms / 1000).toFixed(1) + " s"],
      ["Muletillas y repeticiones", (f.muletillas || 0) + " muletillas · " + (f.repeticiones || 0) + " repeticiones"]
    ];
    if (p.r && p.r.tarea_doble && p.r.tarea_doble.tipo) { var td = p.r.tarea_doble; filas.push(["Tarea doble (" + td.tipo + ")", (td.correcto ? "correcta" : "no correcta") + " · esperado " + td.esperado + (td.respuesta ? " · dijo: " + td.respuesta : "")]); }
    var h = '<div class="det-habla"><dl>' + filas.map(function (x) { return "<dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl>";
    if (pr && pr.palabras && pr.palabras.length) {
      h += '<p class="nota" style="margin-top:10px">Pronunciación palabra por palabra' + (pr.cobertura != null ? " · dijo " + pr.cobertura + " % de las palabras esperadas" : "") + "</p><div class=\"det-palabras\">" +
        pr.palabras.map(function (w) { return '<span class="' + (w.puntaje != null && w.puntaje < 60 ? "baja" : "") + '">' + esc(w.palabra) + " <b>" + (w.puntaje == null ? "—" : w.puntaje) + "</b>" + (w.omitida ? "<small>no se oyó</small>" : "") + "</span>"; }).join("") + "</div>";
    }
    return h + "</div>";
  }
  function conectarAudio() {
    document.querySelectorAll("[data-audio]").forEach(function (b) {
      b.onclick = function () {
        E.leerAudio(A.sesion, +b.dataset.audio).then(function (bl) {
          if (!bl && A.sesionObj && A.sesionObj.audios) bl = A.sesionObj.audios[+b.dataset.audio];
          if (!bl) { b.textContent = "Grabación no disponible en este equipo"; return; }
          var au = b.parentNode.querySelector("[data-audio-el]"); au.src = URL.createObjectURL(bl); au.hidden = false; au.play();
        });
      };
    });
  }
  function detallePaso(n) {
    var p = A.pasos.filter(function (x) { return x.n === n; })[0]; if (!p) return;
    $("#a-detalle").innerHTML = detallePasoHTML(p);
    conectarAudio();
  }

  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-punto]"); if (g) { detallePunto(+g.dataset.punto); return; }
    var z = e.target.closest("[data-paso]"); if (z) { detallePaso(+z.dataset.paso); return; }
    var svg = e.target.closest("#a-timeline svg");
    if (svg) {
      var rc = svg.getBoundingClientRect(), xv = (e.clientX - rc.left) * W / rc.width, L = 40, R = 16;
      var t = (xv - L) / (W - L - R) * durTotal();
      var p = A.pasos.filter(function (x) { return x.t_inicio != null && t >= x.t_inicio && t <= (x.t_fin || x.t_inicio); })[0];
      if (p) detallePaso(p.n);
    }
    var c = e.target.closest("[data-canal]"); if (c) { var id = c.dataset.canal; A.visibles[id] = !A.visibles[id]; dibujar(); }
  });

  // ------------------------------------------------------------------ controles
  $("#a-iniciar").onclick = function () {
    var orden = { alias: $("#a-alias").value.trim(), duracion_min: +$("#a-dur").value, demo: $("#a-demo-chk").checked };
    A.ordenInicio = orden; setTimeout(function () { A.ordenInicio = null; }, 20000);
    if (!A.participanteVisto || Date.now() - A.participanteVisto > 15000) msg("No veo la pantalla del participante. Ábrela con «Abrir pantalla del participante» y vuelve a iniciar.");
    E.enviar("a_iniciar", orden);
    msg($("#a-msg").textContent || "Orden de inicio enviada al participante.");
  };
  $("#a-detener").onclick = function () { E.enviar("a_detener", {}); };
  $("#a-marcar").onclick = function () { E.enviar("a_marcar", { nota: "" }); msg("Momento marcado."); };
  $("#b-fc").onclick = function () { SN.conectarFC(); };
  $("#b-cara").onclick = function () {
    if (SN.estado.cara.estado === "conectado") { SN.detenerCara(); $("#video-caja").hidden = true; return; }
    $("#video-caja").hidden = false; SN.conectarCara($("#cam"));
  };
  $("#b-eda").onchange = function () { SN.conectarEDA($("#b-eda").value, function () { return A.inicio_unix_ms ? Date.now() - A.inicio_unix_ms : 0; }); };

  function luz(id, estado, txt) {
    var e = $(id); if (!e) return;
    e.className = "luz " + (estado === "conectado" ? "on" : (estado === "simulado" ? "sim" : (estado === "conectando" ? "espera" : (estado === "error" || estado === "desconectado" ? "mal" : ""))));
    if (txt) e.title = txt;
  }
  function pintarLuces() {
    var s = SN.estado;
    luz("#s-fc", s.fc.estado, "Frecuencia cardiaca (banda Bluetooth)" + (s.fc.ultima ? " · " + s.fc.ultima.hr + " lpm" : ""));
    luz("#s-cara", s.cara.estado, "Cara (cámara)" + (s.cara.estado === "conectado" && s.cara.vista === false ? " · no se ve la cara" : ""));
    luz("#s-rppg", s.rppg.estado, "Pulso por cámara (respaldo)" + (s.rppg.ultima ? " · " + s.rppg.ultima.hr + " lpm" : ""));
    luz("#s-eda", s.eda.estado, "Sudoración (EDA)" + (s.eda.fuente === "simulado" ? " · simulada" : ""));
    var voz = Object.keys(A.voces).length;
    luz("#s-voz", voz ? "conectado" : "apagado", "Voz (micrófono del participante)" + (voz ? " · " + voz + " respuestas" : ""));
    var idi = A.pasos.filter(function (p) { return p.m; }).length;
    luz("#s-idioma", idi ? "conectado" : "apagado", "Desempeño de idioma" + (idi ? " · " + idi + " reactivos" : ""));
    $("#b-cara").textContent = s.cara.estado === "conectado" ? "Apagar" : "Conectar";
    if (s.cara.ultima && s.cara.ultima.expresion) $("#cara-nota").textContent = "Expresión marcada: " + s.cara.ultima.expresion;
  }
  function luzPart() {
    var on = A.participanteVisto && Date.now() - A.participanteVisto < 15000;
    $("#l-part").className = "luz" + (on ? " on" : "");
    $("#l-part").title = on ? "Participante conectado" : "Participante sin señal";
  }
  setInterval(function () { luzPart(); E.enviar("a_hola", {}); pintarLuces(); }, 4000);

  // pesos
  function pintarPesos() {
    $("#a-pesos").innerHTML = CANALES.map(function (c) { return '<label class="peso">' + esc(c.nombre) + '<input type="number" min="0" max="100" step="1" data-peso="' + c.id + '" value="' + cfg.pesos[c.id] + '"></label>'; }).join("");
    $("#a-umbral").value = cfg.umbral; $("#a-lat").value = cfg.latencia_s; if ($("#a-tau")) $("#a-tau").value = cfg.tau_s;
  }
  $("#a-pesos").addEventListener("input", function (e) { var i = e.target.closest("[data-peso]"); if (!i) return; cfg.pesos[i.dataset.peso] = Math.max(0, +i.value || 0); guardarCfg(); programar(); });
  $("#a-umbral").addEventListener("input", function () { cfg.umbral = clamp(+$("#a-umbral").value || 0, 0, 100); guardarCfg(); programar(); });
  $("#a-lat").addEventListener("input", function () { cfg.latencia_s = clamp(+$("#a-lat").value || 0, 0, 30); guardarCfg(); programar(); });
  if ($("#a-tau")) $("#a-tau").addEventListener("input", function () { cfg.tau_s = clamp(+$("#a-tau").value || 0, 0, 30); guardarCfg(); programar(); });
  $("#a-pesos-reset").onclick = function () { cfg.pesos = Object.assign({}, PESOS_INI); cfg.tau_s = TAU_INI; guardarCfg(); pintarPesos(); programar(); };

  // sesión de ejemplo (demo instantánea del laboratorio, con señales de ejemplo)
  window.PALAS_ANALISTA_FIN = function (s, rep, perfil) { cargarEjemplo(s, rep, perfil); };
  function cargarEjemplo(s, rep, perfil) {
    A.sesion = s.id; A.sesionObj = s; A.inicio_unix_ms = s.inicio_unix_ms; A.demo = true; A.ejemploCargado = true; A.terminada = true;
    A.eventos = s.eventos; A.pasos = s.items; A.voces = {}; A.marcas = []; A.alias = "";
    A.sensores = { fc: [], rppg: [], cara: [], eda: [] };
    // señales de ejemplo: frecuencia cardiaca y tensión facial simuladas a partir de la carga de cada reactivo. No son de una persona.
    var fc = [], cara = [], semilla = 7;
    function rnd() { semilla = (semilla * 9301 + 49297) % 233280; return semilla / 233280; }
    for (var t = 0; t <= s.duracion_real_ms; t += 2000) {
      var p = s.items.filter(function (x) { return t >= x.t_inicio && t <= x.t_fin; })[0], carga = p ? p.carga : 0;
      fc.push({ t: t, hr: Math.round(66 + carga * 0.22 + (rnd() - 0.5) * 4) });
      cara.push({ t: t, tension: Math.round((8 + carga * 0.35 + (rnd() - 0.5) * 6) * 10) / 10 });
    }
    s.senales = { fc: fc, cara: cara, ejemplo: true };
    s.eda_fuente = "simulado";
    A.rep = rep; A.perfil = perfil;
    analizarTodo();
    $("#a-demo").hidden = false;
    $("#a-sesion").textContent = "Sesión de ejemplo · " + s.items.length + " reactivos";
    $("#a-iniciar").disabled = false; $("#a-detener").disabled = true; $("#a-marcar").disabled = true;
    msg("Sesión de ejemplo: respuestas, frecuencia cardiaca, cara y sudoración simuladas. No son datos de una persona.");
    dibujar();
  }
  $("#a-demo-btn").onclick = function () {
    $("#i-dur").value = "10";
    LAB.sesionDemo();
  };

  // exportar
  function descargar(nombre, texto, tipo) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nombre; a.click(); }
  $("#a-json").onclick = function () {
    var out = { formato: "palas.analista.v1", propietario_datos: "PALAS", ejemplo: !!(A.demo || A.ejemploCargado), sesion: A.sesion, inicio_unix_ms: A.inicio_unix_ms,
      pesos: cfg.pesos, umbral: cfg.umbral, latencia_s: cfg.latencia_s, eventos: A.eventos, reactivos: A.pasos.map(function (p) { return { n: p.n, item: p.item, fase: p.fase, conds: p.conds, t_inicio: p.t_inicio, t_fin: p.t_fin, desempeno: p.m ? p.m.desempeno : null }; }),
      voces: A.voces, indice_fusionado: (A.F || []).map(function (p) { return { t: p.t, indice: p.v == null ? null : Math.round(p.v * 10) / 10, partes: p.partes }; }),
      puntos_criticos: A.puntos, ranking: A.ranking, perfil: A.perfil, senales: A.sesionObj ? A.sesionObj.senales || null : null };
    descargar("palas_analista_" + (A.sesion || "sin_sesion") + ".json", JSON.stringify(out, null, 2), "application/json");
  };
  $("#a-csv").onclick = function () {
    var filas = [["t_ms", "tiempo", "indice_fusionado"].concat(CANALES.map(function (c) { return c.id; })).concat(["estimulos"])];
    (A.F || []).forEach(function (p) { filas.push([p.t, mmss(p.t), p.v == null ? "" : Math.round(p.v * 10) / 10].concat(CANALES.map(function (c) { var v = p.partes[c.id]; return v == null ? "" : Math.round(v * 10) / 10; })).concat([estimulosEn(p.t).join(" | ")])); });
    var txt = (A.demo || A.ejemploCargado ? "# DATOS DE EJEMPLO\n" : "") + filas.map(function (f) { return f.map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(","); }).join("\n");
    descargar("palas_analista_" + (A.sesion || "sin_sesion") + ".csv", txt, "text/csv");
  };
  $("#a-enviar").onclick = function () { if (!A.perfil) return; D.publicarPerfil(A.perfil); $("#a-perfil-msg").textContent = "Listo. La app de inglés ya puede leer este perfil en este equipo."; };
  $("#a-perfil").onclick = function () { if (A.perfil) D.descargar("palas_perfil_" + A.sesion + ".json", A.perfil); };
  $("#a-eda-csv").onchange = function (e) {
    var f = e.target.files[0]; if (!f || !A.sesionObj) return;
    f.text().then(function (t) { try { A.sesionObj.eda_muestras = PalasEDA.leerCSV(t, A.sesionObj.inicio_unix_ms, {}); A.sesionObj.eda_fuente = "csv"; A.ejemploCargado = false; analizarTodo(); dibujar(); } catch (err) { msg(String(err.message || err)); } });
  };
  $("#a-sala-btn").onclick = function () { var s = $("#a-sala").value.trim(); if (!s) { E.desconectarRemoto(); $("#a-sala-msg").textContent = "Sala desconectada."; return; } E.conectarRemoto(s, function (st, det) { $("#a-sala-msg").textContent = "Sala " + s + ": " + st; }); };

  if ($("#a-formula")) $("#a-formula").innerHTML =
    '<p class="fx">z<sub>c</sub>(t) = (x<sub>c</sub>(t) − μ<sub>c</sub>) / σ<sub>c</sub></p>' +
    '<p class="fx">s<sub>c</sub>(t) = 100 / (1 + e<sup>−z<sub>c</sub>(t)</sup>)</p>' +
    '<p class="fx">F(t) = Σ<sub>c ∈ D(t)</sub> w<sub>c</sub> · s<sub>c</sub>(t) / Σ<sub>c ∈ D(t)</sub> w<sub>c</sub></p>' +
    '<p class="fx">Î(t) = Î(t−1) + α · (F(t) − Î(t−1)),   α = 1 − e<sup>−1/τ</sup></p>' +
    '<ul class="fx-lista"><li>μ<sub>c</sub> y σ<sub>c</sub>: media y desviación del cofactor en la línea base de esta sesión.</li>' +
    '<li>D(t): cofactores con dato en t. Si falta uno, su peso se reparte entre los demás.</li>' +
    '<li>Idioma: se usa el deterioro, que sube cuando el inglés empeora.</li>' +
    '<li>Cara y ojos: promedio de tensión facial, ritmo de parpadeo y desvío de la mirada, cada uno con su z.</li>' +
    '<li>τ = ' + cfg.tau_s + ' s de inicio. La línea gruesa es Î.</li>' +
    '<li>Latencia: la sudoración (SCR) y el pulso responden 1 a 5 s después del estímulo. Por eso el ranking y los SCR ligados a un estímulo miran desde el inicio del estímulo hasta su fin más ' + cfg.latencia_s + ' s. La línea en vivo no se adelanta: muestra la respuesta cuando ocurre.</li>' +
    '<li>Pesos no calibrados.</li></ul>';

  function pintarPermiso() {
    var e = $("#a-permiso"); if (!e) return;
    var p = A.permiso, t = "";
    if (p) {
      if (p.camara === "sin permiso") t = "Sin cámara: el piloto no dio permiso";
      else if (p.camara === "no disponible") t = "Sin cámara: no disponible en el equipo del piloto";
      if (p.microfono === "sin permiso") t += (t ? " · " : "") + "Sin micrófono: el piloto no dio permiso";
      if (p.fps) { }
    }
    if (A.fps) t += (t ? " · " : "") + "Cámara a " + A.fps + " cuadros/s" + (A.fps < 45 ? " (a 30 cuadros/s cuesta ver movimientos de menos de 100 ms)" : "");
    e.textContent = t; e.hidden = !t;
  }
  if (Q.get("sala")) {
    $("#a-sala").value = Q.get("sala");
    E.conectarRemoto(Q.get("sala"), function (st) { $("#a-sala-msg").textContent = "Sala " + Q.get("sala") + ": " + st; if (st === "conectado") E.enviar("a_hola", {}); });
  }

  // recuperar la última sesión terminada si el analista se abre tarde
  var ult = E.ultimo("participante");
  pintarPesos(); pintarLuces(); dibujar();
  E.enviar("a_hola", {});
  if (Q.get("demo") === "1") $("#a-demo-btn").click();
  window.PALAS_ANALISTA = A;

/* lab5: ciclo automático con la app MAYDAY por la sala (?sala=) */
(function () {
  var Q2 = new URLSearchParams(location.search), SY = window.PalasSincronia;
  if (!SY) return;
  window.PALAS_SYNC_ROL = "lab";
  var sala = Q2.get("sala");
  if (sala) SY.conectar(sala);
  function publicar() { if (A.perfil && !A.ejemploCargado) SY.publicarPerfil(A.perfil); }
  var finPrevio = window.PALAS_ANALISTA_FIN;
  window.PALAS_ANALISTA_FIN = function (s, rep, perfil) { if (finPrevio) finPrevio(s, rep, perfil); publicar(); };
  // la sesión del participante llega por p_sesion_fin; el perfil se arma en analizarTodo
    var ult = null;
  setInterval(function () { if (A.terminada && A.perfil && A.perfil.id !== ult) { ult = A.perfil.id; publicar(); } }, 1500);
  function aplicar(p) {
    if (!p || D.validarProgreso(p)) return;
    var d = D.leer(), x = D.aplicarProgreso(d, p);
    if (x.cambios && x.cambios.length) { try { msg("Avance de la práctica MAYDAY aplicado: " + x.cambios.map(function (c) { return (LAB.nombres.est[c.estimulo] || c.estimulo) + " " + c.de + " a " + c.a; }).join(", ")); } catch (e) { } }
  }
  SY.alRecibir(function (m) { if (m.tipo === "sync_progreso") { aplicar(m.datos); try { if (m.datos) localStorage.setItem("PALAS_CONTRATO_progreso", JSON.stringify(m.datos)); if (window.PALAS_DIBUJAR_INGLES) PALAS_DIBUJAR_INGLES(); } catch (e) { } } if (m.tipo === "sync_hola" && A.perfil) publicar(); });
  window.addEventListener("storage", function (e) { if (e.key === "PALAS_CONTRATO_progreso") { try { aplicar(JSON.parse(e.newValue)); } catch (x) { } } });
  try { var g = JSON.parse(localStorage.getItem("PALAS_CONTRATO_progreso")); if (g) aplicar(g); } catch (e) { }
})();


  /* lab5: Grove GSR + Arduino UNO por USB (Web Serial). Un botón en Detalle. Líneas "ms,raw" a 115200. */
  (function () {
    var b = document.querySelector("#a-gsr"), m = document.querySelector("#a-gsr-msg");
    if (!b) return;
    if (!navigator.serial) { b.disabled = true; m.textContent = "Este navegador no tiene Web Serial. Usa Chrome o Edge en la laptop."; return; }
    var conectado = false;
    b.onclick = async function () {
      if (conectado) return;
      m.textContent = "Elige el puerto del Arduino…";
      await SN.conectarEDA("serial", function () { return A.inicio_unix_ms ? Date.now() - A.inicio_unix_ms : 0; });
      var st = SN.estado.eda;
      if (st.estado === "conectado") { conectado = true; b.textContent = "Sensor de sudoración conectado"; A.edaFuente = "serial"; }
      m.textContent = st.estado === "conectado" ? "" : ("No se conectó: " + (st.error || st.estado));
    };
    setInterval(function () {
      if (!conectado) return;
      var ms = SN.estado.eda.muestras, u = ms.length ? ms[ms.length - 1] : null;
      m.textContent = ms.length ? (ms.length + " muestras" + (u ? " · " + u.us.toFixed(2) + " µS (sin calibrar)" : "")) : "Esperando datos del Arduino…";
    }, 1000);
  })();
})();
