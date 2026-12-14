/* app.js — MAYDAY, práctica diaria de inglés aeronáutico bajo presión (programa de Jorge del Carpio).
   Lee el perfil de áreas de oportunidad que genera el laboratorio PALAS (contrato palas.perfil.v1),
   arma la práctica del día, ajusta la dificultad y devuelve el avance a PALAS (contrato palas.progreso_mayday.v1).
   Los datos de desempeño se guardan con etiqueta de PALAS: MAYDAY no tiene datos propios de pilotos. */
(function () {
  "use strict";
  var B = window.MAYDAY_BANCO, P = window.Puntaje, R = window.Radio, T = window.Transcribir;
  var Q = new URLSearchParams(location.search), AUTO = Q.get("auto") === "1";
  var K_PERFIL = "PALAS_CONTRATO_perfil", K_PROG = "PALAS_CONTRATO_progreso", K_DATOS = "PALAS_DATOS__practica_mayday", K_PREFS = "MAYDAY_APP_prefs";
  var TIPOS = ["escucha", "readback", "responder", "declarar", "vocab"];
  var NOMBRE_TIPO = { escucha: "Escucha números", readback: "Readback", responder: "Responder a ATC", declarar: "Declarar emergencia", vocab: "Vocabulario" };
  var HAB_DE = { escucha: "numeros", readback: "readback", responder: "plain_english", declarar: "emergencia", vocab: "plain_english" };
  var NOMBRE_EST = { ruido: "ruido de cabina y estática", alarma: "alarmas", saturacion: "frecuencia saturada", velocidad: "habla rápida", acento: "acentos", doble_tarea: "tarea doble", presion: "presión de tiempo" };
  var ETQ_CRIT = { heading: "rumbo", altitude: "altitud", fl: "nivel de vuelo", flight_level: "nivel de vuelo", squawk: "código transpondedor", frequency: "frecuencia", qnh: "QNH", runway: "pista", speed: "velocidad", taxiway: "calle de rodaje" };
  var POR_DIA = 10;
  var ETQ_EL = { mayday: "señal MAYDAY", pan: "señal PAN PAN", estacion: "estación", callsign: "indicativo", naturaleza: "qué pasa", intencion: "qué quieres hacer", altitud: "altitud o nivel", posicion: "posición", personas: "personas a bordo", combustible: "combustible", pista: "pista", servicios: "servicios de emergencia" };

  var todos = [];
  B.readback.forEach(function (x) { todos.push(x.atc_texto, x.rb); }); B.atc.forEach(function (x) { todos.push(x.atc_texto, x.rb); });
  B.declarar.forEach(function (x) { todos.push(x.rb); }); B.vocab.forEach(function (x) { todos.push(x.en); });
  window.MAYDAY_LEXICO = P.buildLexicon(todos);

  function leerJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function guardar() { localStorage.setItem(K_DATOS, JSON.stringify(datos)); localStorage.setItem(K_PREFS, JSON.stringify(prefs)); }
  var datos = leerJSON(K_DATOS) || { etiqueta: "DATOS PROPIEDAD DE PALAS. Práctica registrada por la app MAYDAY; el laboratorio PALAS es dueño de estos datos.",
    version: 1, intentos: [], dias: [], banderas_marca: {}, ultimo_progreso: null };
  var prefs = leerJSON(K_PREFS) || { transcripcion: "auto", niveles: {}, desde_cambio: {}, perfil_id: null };
  var perfil = leerJSON(K_PERFIL);

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hoyISO() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function prom(a) { return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length) : null; }
  function mostrar(id) { ["hoy", "ej", "fin"].forEach(function (x) { $("#" + x).hidden = x !== id; }); window.scrollTo(0, 0); }
  function barra(label, v, max, extra) { var w = v == null ? 0 : 100 * v / max; var pct = max === 100 ? v : 100 * v / max; return '<div class="fila"><div>' + esc(label) + '</div><div class="fila-b"><span class="' + (pct < 50 ? "mal" : (pct < 75 ? "medio" : "bien")) + '" style="width:' + w + '%"></span></div><div class="fila-v">' + (v == null ? "—" : v) + "</div>" + (extra ? '<div class="fila-x">' + extra + "</div>" : "") + "</div>"; }

  // ------------------------------------------------------------ perfil y niveles
  function aplicarPerfil(p) {
    perfil = p;
    if (p && prefs.perfil_id !== p.id) {
      prefs.perfil_id = p.id;
      (p.recomendacion_mayday && p.recomendacion_mayday.ejercicios || []).forEach(function (e) {
        if (TIPOS.indexOf(e.tipo) < 0) return;
        var n = clamp(e.nivel_inicial || 2, 1, 5);
        prefs.niveles[e.tipo] = prefs.niveles[e.tipo] ? Math.min(prefs.niveles[e.tipo], n) : n;
      });
    }
    TIPOS.forEach(function (t) { if (!prefs.niveles[t]) prefs.niveles[t] = 2; });
    guardar();
  }
  function validarPerfil(p) { return p && p.contrato === "palas.perfil.v1" ? null : "Ese archivo no es un perfil de PALAS (contrato palas.perfil.v1)."; }
  function estimulosDebiles() {
    if (!perfil || !perfil.estimulos) return [];
    return perfil.estimulos.filter(function (e) { return e.delta_vs_base != null && e.delta_vs_base <= -5; }).sort(function (a, b) { return a.delta_vs_base - b.delta_vs_base; }).map(function (e) { return e.tipo; });
  }

  // ------------------------------------------------------------ elegir reactivos
  function catCoincide(tipo, it, cat) {
    if (!cat) return false;
    if (tipo === "readback" || tipo === "escucha") {
      var c = it.cat;
      if (cat === "rodaje") return /taxi|runway|takeoff|departure/.test(c);
      if (cat === "emergencia" || cat === "falla" || cat === "medico") return /mayday|pan/.test(c);
      if (cat === "trafico") return /traffic|go_around/.test(c);
      if (cat === "numeros") return !/mayday|pan|taxi|traffic/.test(c);
      return false;
    }
    return it.cat === cat;
  }
  function bancoDe(tipo) {
    if (tipo === "escucha") return B.readback.filter(function (x) { return (x.crit || []).some(function (c) { return c.tipo !== "callsign" && /\d/.test(c.valor); }); });
    if (tipo === "readback") return B.readback;
    if (tipo === "responder") return B.atc;
    if (tipo === "declarar") return B.declarar;
    return B.vocab;
  }
  function elegirItem(tipo, cat, usados) {
    var ahora = Date.now(), hist = {};
    datos.intentos.forEach(function (a) { if (a.tipo === tipo) hist[a.item] = a; });
    var mejor = null, mejorS = -1e9;
    bancoDe(tipo).forEach(function (it) {
      if (usados[tipo + it.id]) return;
      var h = hist[it.id], s = Math.random() * 10;
      if (catCoincide(tipo, it, cat)) s += 25;
      if (!h) s += 15;
      else { var dias = (ahora - Date.parse(h.fecha)) / 864e5; s += h.puntaje < 70 ? (dias >= 1 ? 30 : -20) : (dias >= 3 ? 10 : -30); }
      if (s > mejorS) { mejorS = s; mejor = it; }
    });
    usados[tipo + mejor.id] = 1;
    return mejor;
  }
  function armarPlan() {
    var rec = perfil && perfil.recomendacion_mayday ? perfil.recomendacion_mayday.ejercicios.filter(function (e) { return TIPOS.indexOf(e.tipo) >= 0; }) : [];
    var base = rec.length ? rec : TIPOS.map(function (t) { return { tipo: t }; });
    var debiles = estimulosDebiles(), plan = [], usados = {}, k = 0;
    while (plan.length < POR_DIA - 3 && k < 50) { var e = base[k % base.length]; plan.push({ tipo: e.tipo, categoria: e.categoria || null, estimulo: e.estimulo || debiles[k % (debiles.length || 1)] || null, motivo: e.habilidad || null }); k++; }
    TIPOS.forEach(function (t) { if (plan.length < POR_DIA && !plan.some(function (p) { return p.tipo === t; })) plan.push({ tipo: t, categoria: null, estimulo: debiles[plan.length % (debiles.length || 1)] || null }); });
    while (plan.length < POR_DIA) { var e2 = base[plan.length % base.length]; plan.push({ tipo: e2.tipo, categoria: e2.categoria || null, estimulo: debiles[0] || null }); }
    plan.forEach(function (p) { p.item = elegirItem(p.tipo, p.categoria, usados); p.nivel = prefs.niveles[p.tipo] || 2; p.cond = condiciones(p.tipo, p.nivel, p.estimulo); });
    // intercalar para que no salgan tres iguales seguidos
    plan.sort(function (a, b) { return TIPOS.indexOf(a.tipo) - TIPOS.indexOf(b.tipo); });
    var out = [], grupos = {}; plan.forEach(function (p) { (grupos[p.tipo] = grupos[p.tipo] || []).push(p); });
    while (out.length < plan.length) TIPOS.forEach(function (t) { if (grupos[t] && grupos[t].length) out.push(grupos[t].shift()); });
    return out;
  }

  /* Degradación del audio por nivel (1 = radio limpia, 5 = cabina ruidosa, acento, rápido, cortes y alarma).
     El estímulo que más afecta al piloto en PALAS aparece desde el nivel 2. */
  function condiciones(tipo, nivel, est) {
    var c = { estatica: [0, 0, 0.06, 0.12, 0.2, 0.28][nivel], acento: nivel >= 3, rapido: nivel >= 4, cortes: nivel >= 5, cabina: nivel >= 4 ? (nivel - 3) : 0, alarma: nivel >= 5, saturacion: nivel >= 4, presion: nivel >= 5, narrow: nivel >= 4 };
    if (est) {
      if (est === "ruido") { c.cabina = Math.max(c.cabina, 1); c.estatica = Math.max(c.estatica, 0.14); }
      if (est === "alarma") c.alarma = true;
      if (est === "velocidad") c.rapido = true;
      if (est === "acento") c.acento = true;
      if (est === "saturacion") c.saturacion = true;
      if (est === "presion" || est === "doble_tarea") c.presion = true;
    }
    if (tipo === "vocab") { c.rapido = false; c.cortes = false; c.saturacion = false; c.acento = false; }
    if (tipo === "declarar") { c.rapido = false; c.cortes = false; c.saturacion = false; c.acento = false; c.estatica = 0; }
    return c;
  }
  function aplicados(c) {
    var a = []; if (c.cabina || c.estatica >= 0.12 || c.cortes) a.push("ruido"); if (c.alarma) a.push("alarma"); if (c.saturacion) a.push("saturacion");
    if (c.rapido) a.push("velocidad"); if (c.acento) a.push("acento"); if (c.presion) a.push("presion"); return a;
  }
  function textoCond(c) { var a = aplicados(c).map(function (x) { return NOMBRE_EST[x]; }); return a.length ? "Con " + a.join(", ") + "." : "Radio clara."; }

  // ------------------------------------------------------------ inicio
  function racha() {
    var d = datos.dias.slice().sort(), n = 0, cur = new Date();
    if (d.indexOf(hoyISO()) < 0) cur.setDate(cur.getDate() - 1);
    while (true) { var s = cur.getFullYear() + "-" + String(cur.getMonth() + 1).padStart(2, "0") + "-" + String(cur.getDate()).padStart(2, "0"); if (d.indexOf(s) < 0) break; n++; cur.setDate(cur.getDate() - 1); }
    return n;
  }
  var plan = null;
  function pintarInicio() {
    var r = racha(); $("#h-racha").textContent = r ? r + (r === 1 ? " día seguido" : " días seguidos") : "";
    if (perfil) {
      var areas = (perfil.areas_de_oportunidad || []).slice(0, 3).map(function (a) { return "<li>" + esc(a.texto) + "</li>"; }).join("");
      var deb = estimulosDebiles();
      $("#h-perfil").innerHTML = "<b>Tu perfil de PALAS</b> · " + esc(new Date(perfil.fecha).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" })) + (perfil.demo ? " · demostración" : "") +
        (areas ? '<p class="nota">Áreas de oportunidad:</p><ul class="nota">' + areas + "</ul>" : "") +
        (deb.length ? '<p class="nota">Lo que más te baja el desempeño: ' + esc(deb.slice(0, 2).map(function (x) { return NOMBRE_EST[x]; }).join(" y ")) + ". La práctica lo mete poco a poco.</p>" : "");
    } else $("#h-perfil").innerHTML = "<b>Sin perfil todavía</b><p class=\"nota\">Haz una sesión en el laboratorio PALAS para que la práctica apunte a tus áreas de oportunidad. Mientras tanto practicas una mezcla general.</p>";
    plan = armarPlan();
    $("#h-plan").innerHTML = plan.map(function (p) { return "<li><div>" + esc(NOMBRE_TIPO[p.tipo]) + " · nivel " + p.nivel + "<small>" + esc(textoCond(p.cond)) + "</small></div></li>"; }).join("");
    $("#h-min").textContent = Math.round(plan.length * 1);
    $("#h-niveles").innerHTML = TIPOS.map(function (t) {
      var ult = datos.intentos.filter(function (a) { return a.tipo === t; }).slice(-5).map(function (a) { return a.puntaje; });
      return barra(NOMBRE_TIPO[t], prefs.niveles[t], 5, ult.length ? "Promedio reciente: " + prom(ult) + " de 100" : "Sin intentos");
    }).join("");
    $("#h-trans").value = prefs.transcripcion || "auto";
    mostrar("hoy");
  }

  // ------------------------------------------------------------ ejercicio
  var S = null;
  function urlAudio(p) {
    var it = p.item;
    if (p.tipo === "vocab") return it.audio;
    if (!it.audio) return null;
    var u = p.cond.acento && it.audio.acc ? it.audio.acc : it.audio.us;
    return p.cond.rapido ? u.replace(/\.mp3$/, "_fast.mp3") : u;
  }
  function distractores(v) {
    var s = String(v), out = {}, dig = s.split(""), suena = { "5": "9", "9": "5", "4": "2", "2": "4", "3": "8", "8": "3", "1": "7", "7": "1", "0": "6", "6": "0" };
    for (var i = 0; i < dig.length && Object.keys(out).length < 6; i++) {
      if (!/\d/.test(dig[i])) continue;
      var a = dig.slice(); a[i] = suena[dig[i]]; out[a.join("")] = 1;
      if (i + 1 < dig.length && /\d/.test(dig[i + 1]) && dig[i] !== dig[i + 1]) { var b = dig.slice(); b[i] = dig[i + 1]; b[i + 1] = dig[i]; out[b.join("")] = 1; }
      var c = dig.slice(); c[i] = String((+dig[i] + 1) % 10); out[c.join("")] = 1;
    }
    delete out[s];
    return Object.keys(out).sort(function () { return Math.random() - 0.5; }).slice(0, 3);
  }
  function mezclar(a) { return a.map(function (x) { return [Math.random(), x]; }).sort(function (x, y) { return x[0] - y[0]; }).map(function (x) { return x[1]; }); }

  async function empezar() {
    R.init();
    prefs.transcripcion = AUTO ? "escribir" : $("#h-trans").value; guardar();
    if (prefs.transcripcion === "auto") T.elegirAuto(); else if (prefs.transcripcion === "whisper-atc") { T.modo = "whisper"; T.modeloWhisper = "jlvdoorn/whisper-tiny.en-atco2-asr"; } else T.modo = prefs.transcripcion;
    if (T.modo === "whisper" && !T.whisperListo) { $("#h-msg").textContent = "Cargando Whisper (unos 43 MB la primera vez)…"; T.cargarWhisper().catch(function () { T.modo = "escribir"; }); }
    S = { plan: plan, k: 0, resultados: [], inicio: new Date().toISOString(), banderas: [] };
    R.preload(plan.map(urlAudio).filter(Boolean));
    paso();
  }
  function paso() {
    var p = S.plan[S.k]; S.cur = { p: p, oido: 0, t1: null, respondido: false, t_mostrado: performance.now() };
    $("#e-barra").style.width = (100 * S.k / S.plan.length) + "%";
    $("#e-num").textContent = (S.k + 1) + " de " + S.plan.length;
    $("#e-tipo").textContent = NOMBRE_TIPO[p.tipo]; $("#e-nivel").textContent = "Nivel " + p.nivel;
    $("#e-cond").textContent = textoCond(p.cond);
    $("#e-fb").hidden = true; $("#e-sig").hidden = true; $("#e-opciones").hidden = true; $("#e-voz").hidden = true; $("#e-tarjeta").hidden = true;
    $("#e-texto").value = ""; $("#e-vivo").textContent = "";
    var it = p.item, voz = false;
    $("#e-play").hidden = p.tipo === "declarar";
    $("#e-play").disabled = false;
    if (p.tipo === "escucha") {
      var cr = it.crit.filter(function (c) { return c.tipo !== "callsign" && /\d/.test(c.valor); });
      var c = cr[Math.floor(Math.random() * cr.length)]; S.cur.crit = c;
      var etq = ETQ_CRIT[c.tipo] || "dato";
      $("#e-titulo").textContent = "¿Qué " + etq + " te dio el controlador?";
      $("#e-instr").textContent = "Escucha la transmisión una vez. Puedes pedir que la repitan, pero cuenta.";
      S.cur.opciones = mezclar([c.valor].concat(distractores(c.valor))); S.cur.ok = c.valor;
    } else if (p.tipo === "vocab" && p.nivel <= 2) {
      $("#e-titulo").textContent = "¿Qué significa?";
      $("#e-instr").textContent = "Escucha la frase y elige su significado.";
      var otros = mezclar(B.vocab.filter(function (v) { return v.id !== it.id; })).slice(0, 3).map(function (v) { return v.es; });
      S.cur.opciones = mezclar([it.es].concat(otros)); S.cur.ok = it.es;
    } else if (p.tipo === "vocab") {
      $("#e-titulo").textContent = "Dilo en inglés de radio";
      $("#e-instr").textContent = "Di la frase en inglés. Si no te sale, escúchala y repítela.";
      $("#e-tarjeta").hidden = false; $("#e-tarjeta").textContent = it.es; voz = true;
    } else if (p.tipo === "readback") {
      $("#e-titulo").textContent = it.modo === "repetir" ? "Repite la transmisión" : "Haz el readback";
      $("#e-instr").textContent = it.modo === "repetir" ? "Escucha y repite lo esencial, con tu indicativo." : "Escucha la autorización y colaciónala: datos críticos y tu indicativo al final.";
      voz = true;
    } else if (p.tipo === "responder") {
      $("#e-titulo").textContent = "Contesta al controlador";
      $("#e-instr").textContent = "Escucha la pregunta y contesta con los datos de la tarjeta. Termina con tu indicativo.";
      $("#e-tarjeta").hidden = false; $("#e-tarjeta").textContent = it.tarjeta; voz = true;
    } else {
      $("#e-titulo").textContent = "Declara tu " + (it.tipo_e === "PAN" ? "PAN PAN" : "MAYDAY");
      $("#e-instr").textContent = "Transmite a " + it.estacion + " como " + it.cs + ". Orden: señal tres veces, estación, indicativo, qué pasa, qué quieres hacer, posición o nivel, personas y combustible.";
      $("#e-tarjeta").hidden = false; $("#e-tarjeta").textContent = it.tarjeta; voz = true;
      if (p.cond.cabina) R.setCabina(p.cond.cabina);
      if (p.cond.alarma) R.alarma("warning", 4);
    }
    if (S.cur.opciones) {
      $("#e-opciones").innerHTML = S.cur.opciones.map(function (o, i) { return '<button data-i="' + i + '">' + esc(o) + "</button>"; }).join("");
      $("#e-opciones").hidden = false;
    }
    $("#e-voz").hidden = !voz;
    mostrar("ej");
    if (p.cond.presion && voz) iniciarCuenta(p.tipo === "declarar" ? 35 : 20);
    if (AUTO) setTimeout(autoResponder, p.tipo === "declarar" ? 400 : 200);
  }
  var cuenta = null;
  function iniciarCuenta(seg) {
    pararCuenta(); var lim = performance.now() + seg * 1000;
    cuenta = setInterval(function () { var s = Math.ceil((lim - performance.now()) / 1000); $("#e-cond").textContent = textoCond(S.cur.p.cond) + " Te quedan " + Math.max(0, s) + " s."; if (s <= 5 && s > 0) R.tick(); if (s <= 0) { pararCuenta(); if (!S.cur.respondido) revisar(); } }, 1000);
  }
  function pararCuenta() { if (cuenta) clearInterval(cuenta); cuenta = null; }

  async function escuchar() {
    var p = S.cur.p, c = p.cond, url = urlAudio(p); if (!url) return;
    R.init(); $("#e-play").disabled = true; $("#e-play").classList.add("sonando"); $("#e-play span").textContent = "Escuchando";
    S.cur.oido++;
    try {
      R.setCabina(c.cabina || 0);
      if (c.saturacion && p.tipo !== "vocab") await R.transmit(B.chatter[Math.floor(Math.random() * B.chatter.length)], { estatica: c.estatica, gain: 0.8, narrow: c.narrow });
      if (c.alarma) R.alarma("caution", 3);
      var r = await R.transmit(url, { rate: c.rapido ? 1.04 : 1, estatica: c.estatica, cortes: c.cortes ? [{ at: 0.5, dur: 0.22 }] : null, narrow: c.narrow, heterodino: c.cortes && Math.random() < 0.5 });
      S.cur.t1 = r.t1;
    } catch (e) { $("#e-cond").textContent = "No pude reproducir el audio: " + e.message; }
    $("#e-play").disabled = false; $("#e-play").classList.remove("sonando"); $("#e-play span").textContent = S.cur.oido ? "Say again (escuchar otra vez)" : "Escuchar";
    if (p.cond.presion && (p.tipo === "readback" || p.tipo === "responder") && S.cur.oido === 1) iniciarCuenta(15);
  }

  // ------------------------------------------------------------ voz
  var grabando = false, wsOn = false;
  async function microfono() {
    if (S.cur.respondido) return;
    if (grabando) { R.detener(); return; }
    R.init();
    try { await R.openMic(); } catch (e) { $("#e-vivo").textContent = "Sin micrófono (" + e.message + "). Escribe tu respuesta."; return; }
    grabando = true; $("#e-mic").classList.add("grabando"); $("#e-mic span").textContent = "Te escucho… toca para terminar";
    wsOn = T.modo === "webspeech" ? T.iniciarWS(function (t) { $("#e-vivo").textContent = t; }) : false;
    var g;
    try { g = await R.grabar({ maxMs: S.cur.p.tipo === "declarar" ? 40000 : 20000, silencioMs: S.cur.p.tipo === "declarar" ? 2200 : 1600, sinVozMs: 10000, onNivel: function (db) { $("#e-nivel-mic").style.width = clamp((db + 60) * 2, 0, 100) + "%"; } }); }
    catch (e) { g = { error: String(e) }; }
    grabando = false; $("#e-mic").classList.remove("grabando"); $("#e-mic span").textContent = "Toca para hablar otra vez"; $("#e-nivel-mic").style.width = "0";
    S.cur.voz = g;
    if (wsOn) { var tx = await T.detenerWS(); $("#e-texto").value = tx.texto; S.cur.confianza = tx.confianza; }
    else if (T.modo === "whisper" && g.blob) {
      $("#e-vivo").textContent = "Procesando…";
      try { var pcm = await R.aPCM16k(g.blob); var w = await T.whisper(pcm); $("#e-texto").value = typeof w === "string" ? w : (w.texto || ""); $("#e-vivo").textContent = ""; }
      catch (e) { $("#e-vivo").textContent = "No pude transcribir (" + e.message + "). Escribe lo que dijiste."; return; }
    }
    if ($("#e-texto").value.trim()) revisar();
  }

  function autoResponder() {
    var p = S.cur.p, it = p.item, bueno = Math.random() < 0.55 + 0.08 * (5 - p.nivel);
    if (S.cur.opciones) { var b = [].slice.call(document.querySelectorAll("#e-opciones button")).filter(function (x) { return (x.textContent === S.cur.ok) === bueno; })[0]; if (b) b.click(); return; }
    var t = p.tipo === "vocab" ? it.en : (it.rb_expected || it.rb);
    if (!bueno) t = t.replace(/\b(\d)(\d)(\d)\b/, function (m, a, b2, c) { return a + ((+b2 + 1) % 10) + c; }).split(", ").slice(0, -1).join(", ");
    $("#e-texto").value = t; revisar();
  }

  // ------------------------------------------------------------ calificar
  function itemPuntaje(p) {
    var it = p.item;
    if (p.tipo === "readback") return { tipo: "R", modo: it.modo, rb: it.rb_expected || it.rb, crit: it.crit };
    if (p.tipo === "responder") return { tipo: "A", rb: it.rb, el: it.el };
    if (p.tipo === "declarar") return { tipo: "D", rb: it.rb, el: it.el, tipo_e: it.tipo_e };
    return null;
  }
  function revisar(opcion) {
    if (S.cur.respondido) return; S.cur.respondido = true; pararCuenta(); R.setCabina(0);
    if (grabando) R.detener();
    var p = S.cur.p, it = p.item, M, puntaje, html = "";
    if (S.cur.opciones) {
      var ok = opcion === S.cur.ok; puntaje = ok ? 100 : 0; M = { comprension: puntaje };
      [].slice.call(document.querySelectorAll("#e-opciones button")).forEach(function (b) { b.disabled = true; if (b.textContent === S.cur.ok) b.classList.add("ok"); else if (b.textContent === opcion) b.classList.add("no"); });
      html = ok ? "<div class=\"p si\">Correcto</div>" : "<div class=\"p falta\">No era</div><div>Era <b>" + esc(S.cur.ok) + "</b>.</div>";
      html += '<div class="ref">' + esc(p.tipo === "vocab" ? it.en + " = " + it.es : it.atc_texto) + "</div>";
    } else {
      var texto = $("#e-texto").value.trim(), g = S.cur.voz || {};
      var r = { texto: texto, say_again: Math.max(0, S.cur.oido - 1), latencia_ms: g.inicio_ms != null && S.cur.t1 != null ? g.inicio_ms - S.cur.t1 : null, pausas: g.pausas || null, voz_ms: g.voz_ms, inicio_ms: g.inicio_ms, fin_ms: g.fin_ms, confianza: S.cur.confianza };
      if (p.tipo === "vocab") {
        var heard = P.normalize(texto); puntaje = P.contentRecall(it.en, heard); M = { inteligibilidad: puntaje };
        html = '<div class="p">' + puntaje + "</div><div class=\"ref\">La frase: <b>" + esc(it.en) + "</b></div>";
      } else {
        M = P.scoreItem(itemPuntaje(p), r); puntaje = M.desempeno;
        html = '<div class="p">' + puntaje + ' <small>de 100</small></div><ul>';
        (M.criticos || []).forEach(function (c) { html += '<li class="' + (c.estado === "correcto" ? "si" : "falta") + '">' + esc((ETQ_CRIT[c.tipo] || c.tipo) + " " + c.valor) + (c.estado === "correcto" ? ": bien" : (c.estado === "incorrecto" ? ": lo dijiste distinto" : ": faltó")) + "</li>"; });
        (M.elementos || []).forEach(function (e) { html += '<li class="' + (e.presente ? "si" : "falta") + '">' + esc(ETQ_EL[e.nombre] || e.nombre.replace(/_/g, " ")) + (e.presente ? "" : ": faltó") + "</li>"; });
        html += "</ul>";
        var tips = [];
        if (M.solo_roger) tips.push("Roger no basta: repite los datos críticos y tu indicativo.");
        if (M.lenguaje_mitigado) tips.push("Empieza con MAYDAY MAYDAY MAYDAY. Frases como «we have a small problem» no declaran emergencia.");
        if (p.tipo === "declarar" && M.senal_emergencia < 100 && !M.lenguaje_mitigado) tips.push("La señal va tres veces al inicio: " + (it.tipo_e === "PAN" ? "PAN PAN, PAN PAN, PAN PAN." : "MAYDAY MAYDAY MAYDAY."));
        if (M.cambio_idioma) tips.push("Se coló español. En la frecuencia internacional todo va en inglés.");
        if (M.titubeos >= 3) tips.push("Muchas muletillas o pausas largas. Piensa el mensaje antes de apretar el botón.");
        if (tips.length) html += "<div>" + tips.map(esc).join("<br>") + "</div>";
        html += '<div class="ref">Lo esperado: ' + esc(itemPuntaje(p).rb) + (texto ? "<br>Lo que entendí: " + esc(texto) : "") + "</div>";
      }
    }
    var a = { fecha: new Date().toISOString(), dia: hoyISO(), tipo: p.tipo, item: it.id, habilidad: HAB_DE[p.tipo], categoria: p.categoria, estimulo_objetivo: p.estimulo,
      estimulos_aplicados: aplicados(p.cond), nivel: p.nivel, puntaje: puntaje, transcripcion: S.cur.opciones ? "opcion" : T.modo,
      metricas: { comprension: M.comprension, readback: M.readback, estructura: M.estructura, completitud: M.completitud, inteligibilidad: M.inteligibilidad, titubeos: M.titubeos, latencia_ms: M.latencia_ms, say_again: Math.max(0, S.cur.oido - 1) } };
    datos.intentos.push(a); if (datos.intentos.length > 2000) datos.intentos.splice(0, datos.intentos.length - 2000);
    if (datos.dias.indexOf(a.dia) < 0) datos.dias.push(a.dia);
    S.resultados.push(a);
    var cambio = adaptar(p.tipo);
    if (cambio) html += '<div class="ref"><b>' + (cambio > 0 ? "Subes" : "Bajas") + " a nivel " + prefs.niveles[p.tipo] + "</b> en " + esc(NOMBRE_TIPO[p.tipo]) + ".</div>";
    guardar();
    $("#e-fb").innerHTML = html; $("#e-fb").hidden = false;
    $("#e-sig").hidden = false; $("#e-sig").textContent = S.k + 1 < S.plan.length ? "Siguiente" : "Ver resumen";
    if (AUTO) setTimeout(function () { $("#e-sig").click(); }, 150);
  }

  /* Dificultad adaptativa: cada 3 intentos de un tipo, promedio >= 85 sube un nivel; < 50 baja uno. */
  function adaptar(tipo) {
    prefs.desde_cambio[tipo] = (prefs.desde_cambio[tipo] || 0) + 1;
    if (prefs.desde_cambio[tipo] < 3) return 0;
    var ult = datos.intentos.filter(function (a) { return a.tipo === tipo; }).slice(-3).map(function (a) { return a.puntaje; }), m = prom(ult), n0 = prefs.niveles[tipo];
    if (m >= 85 && n0 < 5) prefs.niveles[tipo] = n0 + 1; else if (m < 50 && n0 > 1) prefs.niveles[tipo] = n0 - 1; else return 0;
    prefs.desde_cambio[tipo] = 0; return prefs.niveles[tipo] - n0;
  }

  /* Banderas para PALAS: con un estímulo aplicado en nivel >= 3, si los últimos 5 intentos promedian >= 80,
     se pide al laboratorio subir ese estímulo. Si promedian < 50, se avisa que sigue siendo área de oportunidad. */
  function banderas() {
    var out = [];
    ["ruido", "alarma", "saturacion", "velocidad", "acento", "presion"].forEach(function (e) {
      var con = datos.intentos.filter(function (a) { return a.nivel >= 3 && a.estimulos_aplicados.indexOf(e) >= 0; });
      var marca = datos.banderas_marca[e] || 0;
      if (con.length - marca < 5) return;
      var ult = con.slice(-5), m = prom(ult.map(function (a) { return a.puntaje; }));
      var habs = {}; ult.forEach(function (a) { habs[a.habilidad] = (habs[a.habilidad] || 0) + 1; });
      var hab = Object.keys(habs).sort(function (x, y) { return habs[y] - habs[x]; })[0];
      if (m >= 80) out.push({ tipo: "subir_reto", estimulo: e, habilidad: hab, motivo: "Promedio de " + m + " en los últimos 5 ejercicios con " + NOMBRE_EST[e] + " en nivel 3 o más.", evidencia: { intentos: 5, promedio: m } });
      else if (m < 50) out.push({ tipo: "sigue_area_de_oportunidad", estimulo: e, habilidad: hab, motivo: "Promedio de " + m + " en los últimos 5 ejercicios con " + NOMBRE_EST[e] + ".", evidencia: { intentos: 5, promedio: m } });
      else return;
      datos.banderas_marca[e] = con.length;
    });
    return out;
  }

  function construirProgreso(bs) {
    var porTipo = TIPOS.map(function (t) { var a = datos.intentos.filter(function (x) { return x.tipo === t; }); return { tipo: t, habilidad: HAB_DE[t], intentos: a.length, promedio: prom(a.map(function (x) { return x.puntaje; })), promedio_ultimos_5: prom(a.slice(-5).map(function (x) { return x.puntaje; })), nivel_actual: prefs.niveles[t] }; });
    var porEst = ["ruido", "alarma", "saturacion", "velocidad", "acento", "presion"].map(function (e) { var a = datos.intentos.filter(function (x) { return x.estimulos_aplicados.indexOf(e) >= 0; }); return { estimulo: e, intentos: a.length, promedio: prom(a.map(function (x) { return x.puntaje; })), nivel_max: a.length ? Math.max.apply(null, a.map(function (x) { return x.nivel; })) : null }; });
    var ds = datos.dias.slice().sort();
    return { contrato: "palas.progreso_mayday.v1", id: "pm-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6), propietario_datos: "PALAS", etiqueta: datos.etiqueta,
      generado_por: "MAYDAY app 0.1", fecha: new Date().toISOString(), piloto: { id: perfil && perfil.piloto ? perfil.piloto.id : null }, perfil_origen: perfil ? perfil.id : null,
      periodo: { desde: ds[0] || null, hasta: ds[ds.length - 1] || null }, dias_practica: ds.length, intentos_total: datos.intentos.length,
      por_tipo: porTipo, por_estimulo: porEst, banderas: bs || [], intentos: datos.intentos.slice(-150) };
  }
  function descargar(obj, nombre) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" })); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function exportar(msgSel) {
    var p = datos.ultimo_progreso || construirProgreso([]);
    descargar(p, "palas_progreso_mayday_" + hoyISO() + ".json");
    $(msgSel).textContent = "Archivo listo. Ábrelo en el laboratorio PALAS con «Importar avance de MAYDAY».";
  }

  function terminar() {
    pararCuenta(); R.setCabina(0);
    var bs = banderas(), prog = construirProgreso(bs);
    datos.ultimo_progreso = prog; guardar();
    localStorage.setItem(K_PROG, JSON.stringify(prog));
    var m = prom(S.resultados.map(function (a) { return a.puntaje; }));
    $("#f-resumen").innerHTML = "<b>" + S.resultados.length + " ejercicios</b> · promedio " + m + " de 100<p class=\"nota\">" + (racha() > 1 ? racha() + " días seguidos practicando." : "Primer día de la racha.") + "</p>";
    $("#f-detalle").innerHTML = TIPOS.map(function (t) { var a = S.resultados.filter(function (x) { return x.tipo === t; }); if (!a.length) return ""; return barra(NOMBRE_TIPO[t], prom(a.map(function (x) { return x.puntaje; })), 100, a.length + (a.length === 1 ? " ejercicio" : " ejercicios") + " · ahora en nivel " + prefs.niveles[t]); }).join("");
    if (bs.length) { $("#f-banderas").hidden = false; $("#f-banderas").innerHTML = "<b>Avisos para el laboratorio PALAS</b><ul class=\"nota\">" + bs.map(function (b) { return "<li>" + (b.tipo === "subir_reto" ? "Listo para más " + esc(NOMBRE_EST[b.estimulo]) + " en el laboratorio. " : "Sigue costando: " + esc(NOMBRE_EST[b.estimulo]) + ". ") + esc(b.motivo) + "</li>"; }).join("") + "</ul>"; }
    else $("#f-banderas").hidden = true;
    $("#f-msg").textContent = "Tu avance quedó guardado en este teléfono para PALAS.";
    mostrar("fin");
  }

  // ------------------------------------------------------------ eventos
  $("#h-empezar").addEventListener("click", empezar);
  $("#e-play").addEventListener("click", escuchar);
  $("#e-mic").addEventListener("click", microfono);
  $("#e-enviar").addEventListener("click", function () { if ($("#e-texto").value.trim()) revisar(); else $("#e-vivo").textContent = "Habla o escribe tu respuesta primero."; });
  $("#e-opciones").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b && !b.disabled) revisar(b.textContent); });
  $("#e-sig").addEventListener("click", function () { S.k++; if (S.k < S.plan.length) paso(); else terminar(); });
  $("#e-salir").addEventListener("click", function () { pararCuenta(); R.setCabina && R.ctx() && R.setCabina(0); if (S && S.resultados.length) terminar(); else pintarInicio(); });
  $("#f-inicio").addEventListener("click", pintarInicio);
  $("#f-exportar").addEventListener("click", function () { exportar("#f-msg"); });
  $("#h-exportar").addEventListener("click", function () { exportar("#h-msg"); });
  $("#h-trans").addEventListener("change", function () { prefs.transcripcion = this.value; guardar(); });
  $("#h-perfil-local").addEventListener("click", function () { var p = leerJSON(K_PERFIL); if (!p) { $("#h-msg").textContent = "No hay perfil de PALAS en este teléfono. Haz una sesión en el laboratorio o importa el archivo."; return; } aplicarPerfil(p); pintarInicio(); $("#h-msg").textContent = "Perfil leído."; });
  $("#h-perfil-arch").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (t) { var p = JSON.parse(t), err = validarPerfil(p); if (err) { $("#h-msg").textContent = err; return; } localStorage.setItem(K_PERFIL, t); aplicarPerfil(p); pintarInicio(); $("#h-msg").textContent = "Perfil importado."; })
      .catch(function () { $("#h-msg").textContent = "No pude leer ese archivo."; });
  });

  aplicarPerfil(perfil && !validarPerfil(perfil) ? perfil : null);
  pintarInicio();
  window.MAYDAY_APP = { datos: datos, prefs: prefs, plan: function () { return plan; }, empezar: empezar, construirProgreso: construirProgreso };
  if (AUTO && Q.get("go") === "1") setTimeout(empezar, 300);
})();
