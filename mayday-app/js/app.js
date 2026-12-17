/* app.js — práctica diaria de inglés de radio bajo presión (programa de Jorge del Carpio).
   Lee el perfil de áreas de oportunidad de la evaluación (contrato de perfil, ver ../contrato/CONTRATO.md),
   arma la práctica del día, ajusta la dificultad y devuelve el avance (contrato de progreso).
   Nombres de módulos y llaves del contrato: ../compartido/app-puente.js. */
(function () {
  "use strict";
  var VRB = ((window.MAYDAY_VOZ_REAL && window.MAYDAY_VOZ_REAL.items) || []).filter(function (i) { return !i.dudoso; }); // voz real de controladores (clips con audio dudoso fuera)
  var B = window.MAYDAY_BANCO, P = window.Puntaje, R = window.Radio, T = window.Transcribir;
  var Q = new URLSearchParams(location.search), AUTO = Q.get("auto") === "1";
  var FULL = Q.get("todo") === "1" || Q.get("fase") === "3"; // vista completa solo para revisión interna (compuertas en aprendizaje.md §7)
  var CT = window.CONTRATO, K_PERFIL = CT.K_PERFIL, K_PROG = CT.K_PROG, K_DATOS = CT.K_DATOS, K_PREFS = "MAYDAY_APP_prefs";
  var TIPOS = ["escucha", "readback", "responder", "declarar", "vocab", "pares", "pronunciar", "sombra", "falsos", "voz_real"];
  var NOMBRE_TIPO = { escucha: "Escucha números", readback: "Readback", responder: "Responder a ATC", declarar: "Declarar emergencia", vocab: "Vocabulario", pares: "Pares mínimos", pronunciar: "Pronunciar", sombra: "Shadowing", falsos: "Falsos amigos", voz_real: "Voz real ATC" };
  var DESC_TIPO = { escucha: "Oye la transmisión y elige el dato", readback: "Colaciona de memoria", responder: "Contesta con los datos de la tarjeta", declarar: "Declara sin suavizar el mensaje", vocab: "Frases de radio y su significado", pares: "Distingue sonidos parecidos con varias voces", pronunciar: "Di la palabra para que se entienda", sombra: "Repite pegado al audio", falsos: "Palabras que parecen español y no lo son" };
  DESC_TIPO.voz_real = "Colaciona a controladores reales, con su acento y su prisa";
  var CONTRASTE_L1 = { num_teen_ty: "números -teen/-ty", th: "sonido th", vb: "v y b", vocal: "vocal larga y corta", final: "consonantes finales", ritmo: "acento de la palabra" };
  var FS = window.Repaso;
  var HAB_DE = { escucha: "numeros", readback: "readback", responder: "plain_english", declarar: "emergencia", vocab: "plain_english", pares: "percepcion", pronunciar: "pronunciacion", sombra: "pronunciacion", falsos: "vocabulario", voz_real: "voz_real" };
  var FRASE_DE = { readback: "readback", voz_real: "readback", escucha: "comprension", responder: "llano", declarar: "emergencia" };
  /* Categoría para el repaso y la prioridad: el dato crítico numérico principal, o el tema del reactivo. */
  function categoriaDe(p) {
    var it = p.item;
    if (p.tipo === "escucha" && p.item && S && S.cur && S.cur.crit) return S.cur.crit.tipo;
    if (it.crit) { var c = it.crit.filter(function (k) { return ["altitude", "heading", "frequency", "squawk"].indexOf(k.tipo) >= 0; })[0]; if (c) return c.tipo; }
    if (p.tipo === "pares" || p.tipo === "pronunciar") return it.contraste || "sonidos";
    if (p.tipo === "declarar") return "emergencia";
    return it.cat || p.tipo;
  }
  var NOMBRE_CAT = { altitude: "Altitud", heading: "Rumbo", frequency: "Frecuencia", squawk: "Squawk", emergencia: "Emergencia", no_estandar: "No estándar", falla: "Fallas", medico: "Médico", meteo: "Meteorología", trafico: "Tráfico", rodaje: "Rodaje y pista", runway: "Pista", qnh: "QNH", sonidos: "Sonidos", num_teen_ty: "-teen / -ty", th: "Sonido th", vb: "V y B", vocal: "Vocales", final: "Consonantes finales", ritmo: "Acento de palabra" };
  var NOMBRE_EST = { ruido: "ruido de cabina y estática", alarma: "alarmas", saturacion: "frecuencia saturada", velocidad: "habla rápida", acento: "acentos", doble_tarea: "tarea doble", presion: "presión de tiempo", voz_real: "voz real de controladores" };
  var ETQ_CRIT = { heading: "rumbo", altitude: "altitud", fl: "nivel de vuelo", flight_level: "nivel de vuelo", squawk: "código transpondedor", frequency: "frecuencia", qnh: "QNH", runway: "pista", speed: "velocidad", taxiway: "calle de rodaje" };
  var POR_DIA = 10;
  var ETQ_EL = { mayday: "señal MAYDAY", pan: "señal PAN PAN", estacion: "estación", callsign: "indicativo", naturaleza: "qué pasa", intencion: "qué quieres hacer", altitud: "altitud o nivel", posicion: "posición", personas: "personas a bordo", combustible: "combustible", pista: "pista", servicios: "servicios de emergencia" };

  var todos = [];
  B.readback.forEach(function (x) { todos.push(x.atc_texto, x.rb); }); B.atc.forEach(function (x) { todos.push(x.atc_texto, x.rb); });
  B.declarar.forEach(function (x) { todos.push(x.rb); }); B.vocab.forEach(function (x) { todos.push(x.en); }); VRB.forEach(function (x) { todos.push(x.rb, x.atc_texto); });
  window.MAYDAY_LEXICO = P.buildLexicon(todos);

  function leerJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function guardar() { localStorage.setItem(K_DATOS, JSON.stringify(datos)); localStorage.setItem(K_PREFS, JSON.stringify(prefs)); }
  var datos = leerJSON(K_DATOS) || { etiqueta: CT.ETIQUETA,
    version: 1, intentos: [], dias: [], banderas_marca: {}, ultimo_progreso: null };
  var prefs = leerJSON(K_PREFS) || { transcripcion: "auto", niveles: {}, desde_cambio: {}, perfil_id: null };
  var perfil = leerJSON(K_PERFIL);

  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hoyISO() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function prom(a) { return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length) : null; }
  function mostrar(id) { ["hoy", "ej", "fin", "prog", "cuenta"].forEach(function (x) { $("#" + x).hidden = x !== id; }); document.body.dataset.pantalla = id; [].forEach.call(document.querySelectorAll(".tabs [data-ir]"), function (b) { b.setAttribute("aria-current", b.dataset.ir === id ? "page" : "false"); }); window.scrollTo(0, 0); }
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
      // tarjetas prioritarias desde las áreas de oportunidad: reactivos con el dato que más falló en la evaluación
      var fm = p.areas_ingles && p.areas_ingles.numeros && p.areas_ingles.numeros.falla_mas;
      if (FS && FS.disponible && fm && fm !== "otros") FS.sembrar(B.readback.filter(function (x) { return (x.crit || []).some(function (c) { return c.tipo === fm; }); }).slice(0, 4).map(function (x) { return { hab: "readback", item: x.id, categoria: fm, frase: x.rb, prioridad: 1 }; }), null, p.id);
    }
    TIPOS.forEach(function (t) { if (!prefs.niveles[t]) prefs.niveles[t] = 2; });
    guardar();
  }
  function validarPerfil(p) { return p && p.contrato === CT.PERFIL ? null : "Ese archivo no es un resultado de tu evaluación."; }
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
    if (tipo === "sombra") return window.MAYDAY_PRON ? window.MAYDAY_PRON.sombra : [];
    if (tipo === "pares" || tipo === "pronunciar") return window.MAYDAY_PRON ? window.MAYDAY_PRON.pares : [];
    if (tipo === "voz_real" && !VR_OK) return [];
    if (tipo === "voz_real") { // el nivel elige la dificultad del clip: 1 fáciles y medios, 2 medios, 3 o más difíciles y medios
      var nv = prefs.niveles.voz_real || 2, ok = nv >= 3 ? ["hard", "medium"] : (nv === 2 ? ["medium"] : ["easy", "medium"]);
      return VRB.filter(function (x) { return ok.indexOf(x.dificultad) >= 0; });
    }
    if (tipo === "falsos") return window.MAYDAY_PRON && window.MAYDAY_PRON.falsos ? window.MAYDAY_PRON.falsos : [];
    return B.vocab;
  }
  function elegirItem(tipo, cat, usados) {
    var hab = HAB_DE[tipo];
    if (FS && FS.disponible && FULL) {
      var pend = FS.pendientes(hab).filter(function (x) { return !usados[tipo + x.item.replace(/-[ab]$/, "")]; });
      for (var q = 0; q < pend.length; q++) { var fid = pend[q].item.replace(/-[ab]$/, ""); var f = bancoDe(tipo).filter(function (it) { return it.id === fid; })[0]; if (f) { usados[tipo + f.id] = 1; return { it: f, repaso: true }; } }
    }
    var ahora = Date.now(), hist = {};
    datos.intentos.forEach(function (a) { if (a.tipo === tipo) hist[a.item] = a; });
    var mejor = null, mejorS = -1e9;
    bancoDe(tipo).forEach(function (it) {
      if (usados[tipo + it.id]) return;
      var h = hist[it.id], s = Math.random() * 10;
      if (catCoincide(tipo, it, cat)) s += 25;
      if (PRIO.length && it.crit) PRIO.forEach(function (pc, k) { if (it.crit.some(function (c) { return c.tipo === pc; })) s += 20 - 6 * k; });
      if (!h) s += 15;
      else { var dias = (ahora - Date.parse(h.fecha)) / 864e5; s += h.puntaje < 70 ? (dias >= 1 ? 30 : -20) : (dias >= 3 ? 10 : -30); }
      if (s > mejorS) { mejorS = s; mejor = it; }
    });
    usados[tipo + mejor.id] = 1;
    return { it: mejor, repaso: false };
  }
  /* Plan del día (POR_DIA ejercicios):
     1. El resultado de la evaluación manda: sus ejercicios recomendados (por área de oportunidad) llenan la mayor parte.
     2. Pronunciación y percepción para hispanohablantes: pares mínimos (escuchar y decir) y shadowing.
     3. Cada espacio toma primero un reactivo vencido según FSRS de esa habilidad; si no hay, uno nuevo o flojo.
     4. Se intercalan los tipos (Brunmair & Richter 2019: intercalar ayuda a distinguir cosas parecidas). */
  var PRIO = [];
  function calcularPrioridad() {
    var mb = medidasBase(), l = prioridadCategorias(mb).map(function (x) { return x.categoria; });
    var pf = perfil && perfil.areas_ingles && perfil.areas_ingles.numeros && perfil.areas_ingles.numeros.falla_mas;
    if (pf && pf !== "otros" && l.indexOf(pf) < 0) l.unshift(pf);
    PRIO = l.slice(0, 3);
  }
  function armarPlan() {
    calcularPrioridad();
    var rec = perfil && perfil.recomendacion_mayday ? perfil.recomendacion_mayday.ejercicios.filter(function (e) { return TIPOS.indexOf(e.tipo) >= 0; }) : [];
    var base = rec.length ? rec : TIPOS.slice(0, 5).map(function (t) { return { tipo: t }; });
    var debiles = estimulosDebiles(), slots = [], k = 0;
    var nRadio = POR_DIA - (window.MAYDAY_PRON && window.MAYDAY_PRON.falsos ? 4 : 3);
    while (slots.length < nRadio && k < 60) { var e = base[k % base.length]; slots.push({ tipo: e.tipo, categoria: e.categoria || null, estimulo: e.estimulo || debiles[k % (debiles.length || 1)] || null }); k++; }
    if (window.MAYDAY_PRON) { slots.push({ tipo: "pares" }, { tipo: "pronunciar" }, { tipo: "sombra" }); if (window.MAYDAY_PRON.falsos) slots.push({ tipo: "falsos" }); }
    var usados = {}, plan = [];
    slots.forEach(function (sl) {
      if (!prefs.niveles[sl.tipo]) prefs.niveles[sl.tipo] = 2;
      var el = elegirItem(sl.tipo, sl.categoria, usados);
      if (!el || !el.it) return;
      var p = { tipo: sl.tipo, categoria: sl.categoria || null, estimulo: sl.estimulo || null, item: el.it, repaso: el.repaso, nivel: prefs.niveles[sl.tipo] || 2 };
      p.cond = condiciones(p.tipo, p.nivel, p.estimulo);
      plan.push(p);
    });
    var grupos = {}; plan.forEach(function (p) { (grupos[p.tipo] = grupos[p.tipo] || []).push(p); });
    var out = [];
    while (out.length < plan.length) TIPOS.forEach(function (t) { if (grupos[t] && grupos[t].length) out.push(grupos[t].shift()); });
    return out;
  }

  /* Degradación del audio por nivel (1 = radio limpia, 5 = cabina ruidosa, acento, rápido, cortes y alarma).
     El estímulo que más afecta al piloto en su evaluación aparece desde el nivel 2. */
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
    if (tipo === "pares" || tipo === "pronunciar" || tipo === "sombra" || tipo === "falsos") { c = { estatica: 0, acento: false, rapido: false, cortes: false, cabina: 0, alarma: false, saturacion: false, presion: false, narrow: false }; }
    if (tipo === "declarar") { c.rapido = false; c.cortes = false; c.saturacion = false; c.acento = false; c.estatica = 0; }
    if (tipo === "voz_real") { c = { estatica: nivel >= 4 ? 0.1 : 0, acento: false, rapido: nivel >= 5, cortes: false, cabina: nivel >= 5 ? 1 : 0, alarma: false, saturacion: false, presion: nivel >= 5, narrow: false, voz_real: true }; }
    return c;
  }
  function aplicados(c) {
    var a = []; if (c.cabina || c.estatica >= 0.12 || c.cortes) a.push("ruido"); if (c.alarma) a.push("alarma"); if (c.saturacion) a.push("saturacion");
    if (c.rapido) a.push("velocidad"); if (c.acento) a.push("acento"); if (c.presion) a.push("presion"); if (c.voz_real) a.push("voz_real"); return a;
  }
  function textoCond(c) { var a = aplicados(c).map(function (x) { return NOMBRE_EST[x]; }); return a.length ? "Con " + a.join(", ") + "." : "Audio limpio, sin ruido."; }

  // ------------------------------------------------------------ inicio
  function racha() {
    var d = datos.dias.slice().sort(), n = 0, cur = new Date();
    if (d.indexOf(hoyISO()) < 0) cur.setDate(cur.getDate() - 1);
    while (true) { var s = cur.getFullYear() + "-" + String(cur.getMonth() + 1).padStart(2, "0") + "-" + String(cur.getDate()).padStart(2, "0"); if (d.indexOf(s) < 0) break; n++; cur.setDate(cur.getDate() - 1); }
    return n;
  }
  var plan = null;
  /* Mini forma de onda decorativa por tipo (siempre la misma para cada tipo). */
  function miniOnda(tipo) { var semilla = 0; String(tipo).split("").forEach(function (c) { semilla = (semilla * 31 + c.charCodeAt(0)) % 9973; }); var o = ""; for (var i = 0; i < 5; i++) { semilla = (semilla * 9301 + 49297) % 233280; o += '<i style="height:' + Math.round(6 + 14 * semilla / 233280) + 'px"></i>'; } return o; }
  /* Forma de onda decorativa del reproductor. No representa el audio: solo indica si ya sonó. */
  function pintarOnda(el, sono) { if (el.childNodes.length !== 48) { var o = "", semilla = 17; for (var i = 0; i < 48; i++) { semilla = (semilla * 9301 + 49297) % 233280; var env = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.55)); o += '<i style="height:' + Math.round(6 + 70 * (semilla / 233280) * env) + 'px"></i>'; } el.innerHTML = o; } Array.prototype.forEach.call(el.children, function (b) { b.className = sono ? "on" : ""; }); }
  function puntos(n) { var o = ""; for (var i = 1; i <= 5; i++) o += '<i class="' + (i <= n ? "on" : "") + '"></i>'; return '<span class="puntos" aria-label="Nivel ' + n + ' de 5">' + o + "</span>"; }
  function lectura(v, etq, extra) { return '<div class="lect"><b>' + (v == null ? "—" : esc(String(v))) + "</b><span>" + esc(etq) + "</span>" + (extra ? "<small>" + esc(extra) + "</small>" : "") + "</div>"; }
  function subDe(p) {
    var sub = (p.tipo === "pares" || p.tipo === "pronunciar") ? (CONTRASTE_L1[p.item.contraste] || "") : textoCond(p.cond).replace(/\.$/, "");
    if (p.tipo === "sombra") sub = "Repite pegado al audio";
    if (p.tipo === "falsos") sub = "«" + p.item.palabra + "»";
    return sub;
  }
  function pintarInicio() {
    var r = racha();
    $("#h-racha").textContent = r ? r + (r === 1 ? " día" : " días") : "";
    $("#h-racha").title = r ? "Días seguidos practicando" : "";
    plan = armarPlan();
    var nRep = plan.filter(function (p) { return p.repaso; }).length, min = Math.max(5, Math.round(plan.length * 1.2));
    $("#h-fecha").textContent = new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
    $("#h-lecturas").innerHTML = lectura(plan.length, "ejercicios") + lectura(min, "minutos") + lectura(nRep, "de repaso");
    $("#h-plan-nota").textContent = perfil ? "Enfocada en tus áreas de oportunidad" : "Mezcla general, sin evaluación todavía";
    var vis = plan.slice(0, 4);
    $("#h-plan").innerHTML = vis.map(function (p) {
      return '<li><div><span class="t">' + esc(NOMBRE_TIPO[p.tipo]) + '</span><small>' + esc(subDe(p)) + '</small></div><span class="niv" aria-label="Nivel ' + p.nivel + '">N' + p.nivel + "</span>" + (p.repaso ? '<span class="tag">repaso</span>' : "") + "</li>";
    }).join("") + (plan.length > vis.length ? '<li class="mas">y ' + (plan.length - vis.length) + " más</li>" : "");
    if (perfil) {
      var areas = (perfil.areas_de_oportunidad || []).slice(0, 3);
      var fecha = new Date(perfil.fecha).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
      $("#h-perfil").innerHTML = '<div class="cab"><h2>Tus áreas de oportunidad</h2><span class="meta">' + esc(fecha) + (perfil.demo ? " · ejemplo" : "") + "</span></div>" +
        (areas.length ? '<ul class="areas">' + areas.map(function (a) { return "<li>" + esc(String(a.texto || "")) + "</li>"; }).join("") + "</ul>" : '<p class="nota">Tu evaluación no marcó una caída clara.</p>');
    } else $("#h-perfil").innerHTML = '<div class="cab"><h2>Tus áreas de oportunidad</h2></div><p class="nota">Cuando hagas tu evaluación, entra con tu cuenta y la práctica se enfoca en lo que más te cuesta.</p><button type="button" class="enlace" data-ir="cuenta">Entrar con mi cuenta</button>';
    pintarOnda($("#h-onda"), true);
    $("#h-trans").value = prefs.transcripcion || "auto";
    mostrar("hoy");
  }
  function pintarProgreso() {
    var mb = medidasBase(), n = mb && mb.numeros, c = mb && mb.caida_equivalente;
    var h = "";
    // calma contra presión
    h += '<section class="bloque"><div class="cab"><h2>Calma contra presión</h2><span class="meta">misma dificultad</span></div>';
    if (c && c.delta != null) {
      h += '<div class="lecturas">' + lectura((c.delta > 0 ? "+" : "") + c.delta, "puntos con presión", c.lectura) + lectura(c.n_calma, "en calma") + lectura(c.n_presion, "con presión") + "</div>";
      h += '<ul class="filas">' + c.grupos.filter(function (g) { return g.delta != null; }).slice(0, 4).map(function (g) { return '<li><span>' + esc(g.nombre) + (g.dificultad ? ' <small>' + esc({ easy: "fácil", medium: "media", hard: "difícil" }[g.dificultad] || g.dificultad) + "</small>" : "") + '</span><span class="num">' + g.calma + " → " + g.presion + '</span></li>'; }).join("") + "</ul>";
    } else h += '<p class="nota">Hace falta practicar el mismo tipo de ejercicio en calma y con ruido, alarma o prisa. Se compara solo lo de igual dificultad.</p>';
    h += "</section>";
    // números críticos
    h += '<section class="bloque"><div class="cab"><h2>Números críticos</h2><span class="meta">error por dato</span></div>';
    var fil = n ? n.filas.filter(function (f) { return f.n; }) : [];
    if (fil.length) {
      h += '<ul class="barras">' + fil.map(function (f) { var w = f.tasa_error || 0; return '<li' + (f.tipo === n.falla_mas ? ' class="peor"' : "") + '><span>' + esc(window.AreasIngles.NOMBRE_DATO[f.tipo]) + '</span><span class="barra"><i style="width:' + w + '%"></i></span><span class="num">' + w + ' %</span><small>' + f.errores + " de " + f.n + "</small></li>"; }).join("") + "</ul>";
      if (n.por_nivel.length >= 2) h += '<p class="nota">Error por nivel: ' + n.por_nivel.map(function (p) { return "N" + p.nivel + " " + p.tasa_error + " %"; }).join(" · ") + "</p>";
      if (PRIO.length) h += '<p class="nota">Va primero en tu práctica: ' + esc(PRIO.map(function (x) { return window.AreasIngles.NOMBRE_DATO[x] || x; }).join(", ")) + ".</p>";
    } else h += '<p class="nota">Aparece cuando colaciones altitudes, rumbos, frecuencias o squawks.</p>';
    h += "</section>";
    // repaso: FSRS-6 se muestra solo en la vista completa (bloque FSRS-6 de pintarCompleto)
    if (false) { var rs = FS.resumen(); h += '<section class="bloque"><div class="cab"><h2>Repaso</h2></div><div class="lecturas">' + lectura(rs.pendientes, "para hoy") + lectura(rs.proximas_24h, "para mañana") + lectura(rs.tarjetas, "vistos") + "</div></section>"; }
    // habilidades
    h += '<section class="bloque"><div class="cab"><h2>Niveles</h2><span class="meta">suben solos con tu promedio</span></div><ul class="habs">' + TIPOS.filter(function (t) { return bancoDe(t).length; }).map(function (t) {
      var ult = datos.intentos.filter(function (a) { return a.tipo === t; }).slice(-5).map(function (a) { return a.puntaje; }), nv = prefs.niveles[t] || 2;
      return '<li><span>' + esc(NOMBRE_TIPO[t]) + "<small>" + (ult.length ? "Promedio reciente " + prom(ult) : esc(DESC_TIPO[t])) + "</small></span>" + puntos(nv) + "</li>";
    }).join("") + "</ul></section>";
    if (FULL) h += pintarCompleto();
    h += '<p class="pie">Medidas sin calibrar con pilotos: revelan áreas de oportunidad, no son una calificación oficial.</p>';
    $("#p-cuerpo").innerHTML = h;
    mostrar("prog");
  }
  /* Vista completa (?todo=1 o ?fase=3): las cinco medidas, la curva de olvido y FSRS-6. Para revisión interna;
     el piloto ve solo las dos medidas base hasta pasar las compuertas de aprendizaje.md §7. */
  function recsCompletos() {
    return datos.intentos.filter(function (a) { return a.puntaje != null; }).map(function (a) {
      var m = a.metricas || {}, v = m.voz || {};
      return { clave: a.item, cat: a.categoria, frase: a.frase || FRASE_DE[a.tipo] || "otro", dificultad: a.dificultad, estres: (a.estimulos_aplicados || []).length > 0, nivel: (a.estimulos_aplicados || []).length ? a.nivel : 0,
        puntaje: v.ingles != null ? v.ingles : a.puntaje, comprension: m.comprension, latencia_ms: m.latencia_ms, titubeos: v.titubeos != null ? v.titubeos : m.titubeos, ppm: v.ppm,
        criticos: m.criticos || [], estatica: a.radio ? a.radio.estatica : 0, cortes: a.radio ? a.radio.cortes : 0, voz: a.voz || null };
    });
  }
  function areasCompletas() { var AI = window.AreasIngles; if (!AI) return null; return AI.todo(recsCompletos(), FS && FS.disponible ? FS.registros().map(function (x) { return { clave: x.clave, cat: x.cat, dias: x.dias, recordo: x.recordo, r_pred: x.r_pred }; }) : []); }
  function pintarCompleto() {
    var AI = window.AreasIngles, ai = areasCompletas(); if (!ai) return "";
    var nc = function (c) { return NOMBRE_CAT[c] || AI.NOMBRE_DATO[c] || c; };
    var h = '<div class="separa"><span>Vista completa · revisión interna</span></div>';
    var l = ai.llano_vs_fraseologia;
    h += '<section class="bloque"><div class="cab"><h2>Inglés llano y fraseología</h2><span class="meta">' + esc(l.lectura) + '</span></div><div class="lecturas">' + lectura(l.fraseologia.puntaje, "fraseología", "n " + l.fraseologia.n) + lectura(l.llano.puntaje, "inglés llano", "n " + l.llano.n) + lectura(l.brecha, "diferencia") + "</div></section>";
    var sn = ai.senal;
    h += '<section class="bloque"><div class="cab"><h2>Comprensión con mala señal</h2><span class="meta">corte ' + ai.umbrales.comprension_senal + '</span></div>' + (sn.por_degradacion.length ? '<ul class="barras">' + sn.por_degradacion.map(function (p) { return '<li><span>' + (p.nivel === 0 ? "Radio limpia" : "Degradación " + p.nivel) + '</span><span class="barra"><i style="width:' + (p.comprension || 0) + '%"></i></span><span class="num">' + v0(p.comprension) + '</span><small>n ' + p.n + "</small></li>"; }).join("") + "</ul>" : '<p class="nota">Sin ejercicios de escucha todavía.</p>') + "</section>";
    var o = ai.olvido;
    h += '<section class="bloque"><div class="cab"><h2>Curva de olvido</h2><span class="meta">' + esc(o.modelo) + "</span></div>" + AI.svgCurva(o, { nombreCat: nc, w: 340, h: 170, colores: ["#d9480f", "#141414", "#1d7a4c", "#5b6b8a"] }) +
      (o.frases_que_mas_se_olvidan.length ? '<p class="nota">Lo que más se olvida: ' + esc(o.frases_que_mas_se_olvidan.slice(0, 3).map(function (f) { return f.clave; }).join(", ")) + ".</p>" : "") + "</section>";
    if (FS && FS.disponible) {
      var rs = FS.resumen(), pc = FS.porCategoria();
      h += '<section class="bloque"><div class="cab"><h2>FSRS-6</h2><span class="meta">retención 0.9</span></div><div class="lecturas">' + lectura(rs.pendientes, "para hoy") + lectura(rs.proximas_24h, "para mañana") + lectura(rs.recuerdo_medio, "recuerdo medio") + "</div>" +
        (pc.length ? '<ul class="filas">' + pc.slice(0, 6).map(function (c) { return "<li><span>" + esc(nc(c.categoria)) + " <small>" + c.tarjetas + (c.tarjetas === 1 ? " tarjeta" : " tarjetas") + '</small></span><span class="num">R ' + c.recuerdo_hoy + " · S " + c.S_mediana + " d</span></li>"; }).join("") + "</ul>" : "") + "</section>";
    }
    return h;
  }
  function v0(x) { return x == null ? "—" : x; }
  function pintarCuenta() {
    var crudos = datos.intentos.filter(function (x) { return x.audio_crudo; }).length;
    $("#c-crudo").textContent = crudos ? crudos + " respuestas guardadas con audio crudo en este teléfono." : "Todavía no hay respuestas grabadas.";
    mostrar("cuenta");
  }

  // ------------------------------------------------------------ ejercicio
  var S = null, S_inicio_id = null;
  function vozHVPT() { var vs = ["us1", "us2", "in", "gb"]; return vs[Math.floor(Math.random() * vs.length)]; }
  function urlAudio(p) {
    var it = p.item;
    if (p.tipo === "pares" || p.tipo === "pronunciar") { var lado = S && S.cur && S.cur.lado ? S.cur.lado : "a"; var m = it.audio[lado] || {}; var v = (S && S.cur && S.cur.voz) || "us1"; return m[v] || m.us1 || m[Object.keys(m)[0]]; }
    if (p.tipo === "falsos") { var v3 = (S && S.cur && S.cur.voz) || "us1"; return it.audio[v3] || it.audio.us1; }
    if (p.tipo === "sombra") { var v2 = (S && S.cur && S.cur.voz) || "us1"; return it.audio[v2] || it.audio.us1; }
    if (p.tipo === "vocab") return it.audio;
    if (p.tipo === "voz_real") return it.audio_real;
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

  /* Práctica con voz real: 8 transmisiones reales de controladores, a la dificultad de tu nivel en «Voz real ATC». */
  function armarPlanVozReal() {
    var usados = {}, out = [], nivel = prefs.niveles.voz_real || 2;
    for (var k = 0; k < 8; k++) {
      var el = elegirItem("voz_real", null, usados);
      if (!el || !el.it) break;
      var p = { tipo: "voz_real", categoria: null, estimulo: "voz_real", item: el.it, repaso: el.repaso, nivel: nivel };
      p.cond = condiciones("voz_real", nivel, null);
      out.push(p);
    }
    return out;
  }
  function empezarVozReal() { var pl = armarPlanVozReal(); if (pl.length) return empezar(pl); }
  async function empezar(planElegido) {
    var pl = Array.isArray(planElegido) ? planElegido : plan;
    if (window.CuentaUI && !AUTO) await CuentaUI.pedirConsentimiento("mayday-app");
    S_inicio_id = "m-" + Date.now().toString(36);
    R.init();
    prefs.transcripcion = AUTO ? "escribir" : $("#h-trans").value; guardar();
    if (prefs.transcripcion === "auto") T.elegirAuto(); else if (prefs.transcripcion === "whisper-atc") { T.modo = "whisper"; T.modeloWhisper = "jlvdoorn/whisper-tiny.en-atco2-asr"; } else T.modo = prefs.transcripcion;
    if (T.modo === "whisper" && !T.whisperListo) { $("#h-msg").textContent = "Cargando Whisper (unos 43 MB la primera vez)…"; T.cargarWhisper().catch(function () { T.modo = "escribir"; }); }
    S = { plan: pl, k: 0, modo: Array.isArray(planElegido) ? "voz_real" : "hoy", resultados: [], inicio: new Date().toISOString(), banderas: [] };
    R.preload(pl.map(urlAudio).filter(Boolean));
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
    $("#e-pista").hidden = p.tipo === "declarar";
    $("#e-pista-sub").textContent = p.tipo === "pronunciar" ? "Modelo" : (p.tipo === "pares" || p.tipo === "falsos" || p.tipo === "sombra" || p.tipo === "vocab" ? "Audio" : "Transmisión del controlador");
    pintarOnda($("#e-onda"), false);
    $("#e-play").disabled = false; $("#e-play").querySelector("span:last-child").textContent = "Escuchar";
    $("#e-fb").className = "fb";
    $("#e-opciones").classList.remove("pares");
    $("#e-opciones").classList.toggle("numeros", p.tipo === "escucha");
    if (p.tipo === "pares" || p.tipo === "pronunciar" || p.tipo === "sombra" || p.tipo === "falsos") { S.cur.voz = vozHVPT(); }
    if (p.tipo === "falsos") {
      $("#e-titulo").textContent = "¿Qué quiere decir «" + it.palabra + "»?";
      $("#e-instr").textContent = "Escucha la frase y elige el significado en este contexto.";
      var otras = mezclar(bancoDe("falsos").filter(function (f) { return f.id !== it.id; })).slice(0, 1).map(function (f) { return f.ok; });
      S.cur.opciones = mezclar([it.ok, it.trampa].concat(otras)); S.cur.ok = it.ok;
    }
    if (p.tipo === "falsos") { /* ya preparado arriba */ }
    else if (p.tipo === "pares") {
      var tieneB = it.audio.b && Object.keys(it.audio.b).length;
      S.cur.lado = tieneB && Math.random() < 0.5 ? "b" : "a";
      S.cur.ok = it[S.cur.lado];
      $("#e-titulo").textContent = "¿Qué palabra oíste?";
      $("#e-instr").textContent = "Escucha y elige. Cada vez cambia la voz.";
      S.cur.opciones = mezclar([it.a, it.b]);
      $("#e-opciones").classList.add("pares");
    } else if (p.tipo === "pronunciar") {
      var tieneB2 = it.audio.b && Object.keys(it.audio.b).length;
      S.cur.lado = tieneB2 && Math.random() < 0.5 ? "b" : "a";
      S.cur.objetivo = it[S.cur.lado];
      $("#e-titulo").textContent = "Di esta palabra";
      $("#e-instr").textContent = "Dila claro, como en el radio. Luego puedes escuchar cómo suena.";
      $("#e-tarjeta").hidden = false; $("#e-tarjeta").textContent = S.cur.objetivo;
      $("#e-play").querySelector("span:last-child").textContent = "Escuchar modelo";
      voz = true;
    } else if (p.tipo === "sombra") {
      $("#e-titulo").textContent = "Shadowing";
      $("#e-instr").textContent = "Escucha y repite casi al mismo tiempo, copiando ritmo y acento.";
      voz = true;
    } else if (p.tipo === "escucha") {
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
    } else if (p.tipo === "voz_real") {
      $("#e-titulo").textContent = "Haz el readback de una transmisión real";
      $("#e-instr").textContent = "Escucha al controlador de verdad y colaciona: datos críticos y el indicativo al final. Puedes escuchar otra vez.";
      if (p.nivel <= 2) { $("#e-tarjeta").hidden = false; $("#e-tarjeta").textContent = "Tu indicativo: " + it.cs + (String(it.crit[0].valor).toLowerCase() !== it.cs.toLowerCase() ? " (" + it.crit[0].valor + ")" : ""); }
      $("#e-cond").textContent = textoCond(p.cond) + " Controlador: " + it.acento + ".";
      voz = true;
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
      $("#e-opciones").innerHTML = S.cur.opciones.map(function (o, i) { return '<button type="button" data-i="' + i + '">' + esc(o) + "</button>"; }).join("");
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
    R.init(); $("#e-play").disabled = true; $("#e-play").classList.add("sonando"); $("#e-play").querySelector("span:last-child").textContent = "Escuchando";
    S.cur.oido++;
    try {
      R.setCabina(c.cabina || 0);
      if (c.saturacion && p.tipo !== "vocab") await R.transmit(B.chatter[Math.floor(Math.random() * B.chatter.length)], { estatica: c.estatica, gain: 0.8, narrow: c.narrow });
      if (c.alarma) R.alarma("caution", 3);
      var r = await R.transmit(url, { rate: c.rapido ? 1.04 : 1, estatica: c.estatica, cortes: c.cortes ? [{ at: 0.5, dur: 0.22 }] : null, narrow: c.narrow, heterodino: c.cortes && Math.random() < 0.5 });
      S.cur.t1 = r.t1;
      pintarOnda($("#e-onda"), true);
    } catch (e) { $("#e-cond").textContent = "No pude reproducir el audio: " + e.message; }
    $("#e-play").disabled = false; $("#e-play").classList.remove("sonando"); $("#e-play").querySelector("span:last-child").textContent = (S.cur.p.tipo === "pronunciar") ? "Escuchar modelo" : (S.cur.oido ? "Escuchar otra vez" : "Escuchar");
    if (p.cond.presion && (p.tipo === "readback" || p.tipo === "responder") && S.cur.oido === 1) iniciarCuenta(15);
  }

  // ------------------------------------------------------------ voz
  var grabando = false, wsOn = false;
  async function microfono() {
    if (S.cur.respondido) return;
    if (grabando) { R.detener(); return; }
    R.init();
    try { await R.openMic(); } catch (e) { $("#e-vivo").textContent = "Sin micrófono (" + e.message + "). Escribe tu respuesta."; return; }
    grabando = true; $("#e-mic").classList.add("grabando"); $("#e-mic .mic-t").textContent = "Te escucho. Toca para terminar";
    wsOn = T.modo === "webspeech" ? T.iniciarWS(function (t) { $("#e-vivo").textContent = t; }) : false;
    var g;
    try { g = await R.grabar({ maxMs: S.cur.p.tipo === "declarar" ? 40000 : 20000, silencioMs: S.cur.p.tipo === "declarar" ? 2200 : 1600, sinVozMs: 10000, onNivel: function (db) { $("#e-nivel-mic").style.width = clamp((db + 60) * 2, 0, 100) + "%"; } }); }
    catch (e) { g = { error: String(e) }; }
    grabando = false; $("#e-mic").classList.remove("grabando"); $("#e-mic .mic-t").textContent = "Toca para hablar otra vez"; $("#e-nivel-mic").style.width = "0";
    S.cur.voz = g;
    if (g.blob) { S.audios = S.audios || {}; S.audios[S.k + 1] = g.blob; }
    if (g.wav) { S.crudos = S.crudos || {}; S.crudos[S.k + 1] = g.wav; S.cur.crudo = { sr: g.sr, bytes: g.wav.size }; }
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
    if (p.tipo === "pronunciar") { $("#e-texto").value = bueno ? S.cur.objetivo : it[S.cur.lado === "a" ? "b" : "a"]; revisar(); return; }
    if (p.tipo === "sombra") { $("#e-texto").value = bueno ? it.texto : it.texto.split(" ").slice(1).join(" "); revisar(); return; }
    if (S.cur.opciones) { var b = [].slice.call(document.querySelectorAll("#e-opciones button")).filter(function (x) { return (x.textContent === S.cur.ok) === bueno; })[0]; if (b) b.click(); return; }
    var t = p.tipo === "vocab" ? it.en : (it.rb_expected || it.rb);
    if (!bueno) t = t.replace(/\b(\d)(\d)(\d)\b/, function (m, a, b2, c) { return a + ((+b2 + 1) % 10) + c; }).split(", ").slice(0, -1).join(", ");
    $("#e-texto").value = t; revisar();
  }

  // ------------------------------------------------------------ calificar
  function itemPuntaje(p) {
    var it = p.item;
    if (p.tipo === "voz_real") return { tipo: "R", rb: it.rb, crit: it.crit };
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
      if (p.tipo === "falsos") html += '<div class="ref"><b>' + esc(it.frase) + "</b><br>" + esc(it.nota) + "</div>";
      else if (p.tipo === "pares") html += '<div class="ref">Contraste: ' + esc(CONTRASTE_L1[it.contraste] || it.contraste) + '. <button type="button" class="enlace" id="e-oir-par">Oír las dos palabras</button></div>';
      else html += '<div class="ref">' + esc(p.tipo === "vocab" ? it.en + " = " + it.es : it.atc_texto) + "</div>";
    } else {
      var texto = $("#e-texto").value.trim(), g = S.cur.voz || {};
      var r = { texto: texto, say_again: Math.max(0, S.cur.oido - 1), latencia_ms: g.inicio_ms != null && S.cur.t1 != null ? g.inicio_ms - S.cur.t1 : null, pausas: g.pausas || null, voz_ms: g.voz_ms, inicio_ms: g.inicio_ms, fin_ms: g.fin_ms, confianza: S.cur.confianza };
      if (p.tipo === "pronunciar") {
        var oido = P.normalize(texto).join(" "), obj = P.normalize(S.cur.objetivo).join(" "), otro = P.normalize(it[S.cur.lado === "a" ? "b" : "a"]).join(" ");
        var bien = (" " + oido + " ").indexOf(" " + obj + " ") >= 0 && (" " + oido + " ").indexOf(" " + otro + " ") < 0;
        puntaje = bien ? 100 : ((" " + oido + " ").indexOf(" " + otro + " ") >= 0 ? 0 : Math.round(P.contentRecall(S.cur.objetivo, P.normalize(texto)) * 0.5));
        M = { inteligibilidad: puntaje };
        html = bien ? "<div class=\"p si\">Se entendió <b>" + esc(S.cur.objetivo) + "</b></div>" : "<div class=\"p falta\">No se entendió como <b>" + esc(S.cur.objetivo) + "</b></div>";
        html += '<div class="ref">Lo que entendí: ' + esc(oido || "(nada)") + (it.pista ? "<br>" + esc(it.pista) : "") + '<br><button type="button" class="enlace" id="e-oir-par">Oír el modelo y su par</button></div>';
      } else if (p.tipo === "sombra") {
        var hs = P.normalize(texto); puntaje = Math.round(P.contentRecall(it.texto, hs)); M = { inteligibilidad: puntaje };
        html = '<div class="p">' + puntaje + ' <small>de 100</small></div><div class="ref">La frase: <b>' + esc(it.texto) + "</b>" + (texto ? "<br>Lo que entendí: " + esc(hs.join(" ")) : "") + '<br><button type="button" class="enlace" id="e-oir-par">Escuchar otra vez y repetir</button></div>';
      } else if (p.tipo === "vocab") {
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
        if (p.tipo === "voz_real") html += '<div class="ref">El controlador dijo: ' + esc(it.atc_texto) + "<br>" + esc(it.corpus) + (it.real_traffic ? ", tráfico real" : ", simulación con controladores reales") + ".</div>";
      }
    }
    var a = { fecha: new Date().toISOString(), dia: hoyISO(), tipo: p.tipo, item: it.id, habilidad: HAB_DE[p.tipo], categoria: p.categoria, estimulo_objetivo: p.estimulo,
      estimulos_aplicados: aplicados(p.cond), nivel: p.nivel, puntaje: puntaje, transcripcion: S.cur.opciones ? "opcion" : T.modo,
      metricas: { comprension: M.comprension, readback: M.readback, estructura: M.estructura, completitud: M.completitud, inteligibilidad: M.inteligibilidad, titubeos: M.titubeos, latencia_ms: M.latencia_ms, say_again: Math.max(0, S.cur.oido - 1) } };
    a.n_plan = S.k + 1;
    a.frase = FRASE_DE[p.tipo] || "otro";
    a.dificultad = it.dif || it.dificultad || null;
    a.voz = p.tipo === "voz_real" ? it.acento : ((p.tipo === "pares" || p.tipo === "pronunciar" || p.tipo === "sombra" || p.tipo === "falsos") ? (S.cur.voz && typeof S.cur.voz === "string" ? S.cur.voz : null) : (p.cond.acento && it.audio && it.audio.acento ? it.audio.acento : "EE. UU."));
    a.metricas.criticos = S.cur.opciones && S.cur.crit ? [{ tipo: S.cur.crit.tipo, estado: opcion === S.cur.ok ? "correcto" : "incorrecto" }] : (M.criticos || []).filter(function (c) { return c.tipo !== "callsign" && c.tipo !== "phrase"; }).map(function (c) { return { tipo: c.tipo, estado: c.estado }; });
    a.audio_crudo = S.cur.crudo || null;
    a.radio = { estatica: [0, 0.06, 0.12, 0.2, 0.28].filter(function (x) { return (p.cond.estatica || 0) >= x - 1e-9; }).length - 1, cortes: p.cond.cortes ? 1 : 0 };
    datos.intentos.push(a); if (datos.intentos.length > 2000) datos.intentos.splice(0, datos.intentos.length - 2000);
    if (datos.dias.indexOf(a.dia) < 0) datos.dias.push(a.dia);
    S.resultados.push(a);
    if (FS && FS.disponible) {
      var itemFs = it.id + (p.tipo === "pares" || p.tipo === "pronunciar" ? "-" + S.cur.lado : "");
      var card = FS.registrar(HAB_DE[p.tipo], itemFs, puntaje, null, { categoria: categoriaDe(p), frase: it.rb || it.en || it.texto || null });
      if (card && FULL) html += '<div class="repaso-prox"><span class="ico ico-repeat" aria-hidden="true"></span>' + esc(FS.textoProxima(card.proxima)) + (p.repaso ? " (era repaso)" : "") + "</div>";
    }
    $("#e-fb").className = "fb " + (puntaje >= 70 ? "bien" : "mal");
    var cambio = adaptar(p.tipo);
    if (cambio) html += '<div class="ref"><b>' + (cambio > 0 ? "Subes" : "Bajas") + " a nivel " + prefs.niveles[p.tipo] + "</b> en " + esc(NOMBRE_TIPO[p.tipo]) + ".</div>";
    guardar();
    $("#e-fb").innerHTML = html; $("#e-fb").hidden = false;
    if (!S.cur.opciones && window.Habla && S.audios && S.audios[S.k + 1] && it.rb) analizarVozApp(S.audios[S.k + 1], it.id, S.cur.voz || {}, texto, M, a);
    $("#e-voz").hidden = true; $("#e-sig").hidden = false; $("#e-sig").textContent = S.k + 1 < S.plan.length ? "Siguiente" : "Ver resumen";
    if (AUTO) setTimeout(function () { $("#e-sig").click(); }, 150);
  }

  /* Voz: velocidad, pausas y pronunciación de la respuesta (mismo módulo que el laboratorio, compartido/habla.js). */
  function analizarVozApp(blob, itemId, g, texto, M, intento) {
    var Hh = window.Habla;
    R.aPCM16k(blob).then(function (pcm) {
      var fl = Hh.fluidez({ texto: texto, latencia_ms: g.inicio_ms != null && S && S.cur && S.cur.t1 != null ? g.inicio_ms - S.cur.t1 : null, pausas: g.pausas || [], inicio_ms: g.inicio_ms, fin_ms: g.fin_ms, voz_ms: g.voz_ms }, pcm, 16000);
      return Hh.pronunciar(pcm, itemId).then(function (pr) {
        var cont = M && M.comprension != null ? (M.readback != null ? Math.round(0.6 * M.comprension + 0.4 * M.readback) : M.comprension) : (M ? M.desempeno : null);
        var c = Hh.combinar(cont, fl, pr && !pr.error ? pr : null);
        intento.metricas.voz = { ppm: fl.ppm, articulacion_ppm: fl.articulacion_ppm, pausas: fl.pausas, pausa_total_ms: fl.pausa_total_ms, titubeos: fl.titubeos, fluidez: fl.fluidez,
          pronunciacion: pr && !pr.error ? pr.pronunciacion : null, peores: pr && !pr.error ? pr.peores : null, ingles: c.ingles };
        var fb = $("#e-fb"); if (!fb || fb.hidden) return;
        var linea = '<div class="ref voz-app">Velocidad: ' + (fl.ppm == null ? "—" : fl.ppm + " palabras por minuto") + " · pausas: " + (fl.pausas || 0) +
          (pr && !pr.error ? " · pronunciación: " + pr.pronunciacion + " de 100" + (pr.peores && pr.peores.length ? "<br>Palabras menos claras: " + pr.peores.map(function (w) { return esc(w.palabra) + " " + w.puntaje; }).join(", ") : "") : "") + "</div>";
        fb.insertAdjacentHTML("beforeend", linea);
      });
    }).catch(function () { });
  }

  /* Dificultad adaptativa: cada 3 intentos de un tipo, promedio >= 85 sube un nivel; < 50 baja uno. */
  function adaptar(tipo) {
    prefs.desde_cambio[tipo] = (prefs.desde_cambio[tipo] || 0) + 1;
    if (prefs.desde_cambio[tipo] < 3) return 0;
    var ult = datos.intentos.filter(function (a) { return a.tipo === tipo; }).slice(-3).map(function (a) { return a.puntaje; }), m = prom(ult), n0 = prefs.niveles[tipo];
    if (m >= 85 && n0 < 5) prefs.niveles[tipo] = n0 + 1; else if (m < 50 && n0 > 1) prefs.niveles[tipo] = n0 - 1; else return 0;
    prefs.desde_cambio[tipo] = 0; return prefs.niveles[tipo] - n0;
  }

  /* Banderas para el laboratorio: con un estímulo aplicado en nivel >= 3, si los últimos 5 intentos promedian >= 80,
     se pide al laboratorio subir ese estímulo. Si promedian < 50, se avisa que sigue siendo área de oportunidad. */
  function banderas() {
    var out = [];
    ["ruido", "alarma", "saturacion", "velocidad", "acento", "presion", "voz_real"].forEach(function (e) {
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
    var porEst = ["ruido", "alarma", "saturacion", "velocidad", "acento", "presion", "voz_real"].map(function (e) { var a = datos.intentos.filter(function (x) { return x.estimulos_aplicados.indexOf(e) >= 0; }); return { estimulo: e, intentos: a.length, promedio: prom(a.map(function (x) { return x.puntaje; })), nivel_max: a.length ? Math.max.apply(null, a.map(function (x) { return x.nivel; })) : null }; });
    var ds = datos.dias.slice().sort();
    var mb = medidasBase();
    return { contrato: CT.PROGRESO, id: "pm-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6), propietario_datos: CT.PROPIETARIO, etiqueta: datos.etiqueta,
      generado_por: "MAYDAY app 0.1", fecha: new Date().toISOString(), piloto: { id: perfil && perfil.piloto ? perfil.piloto.id : null }, perfil_origen: perfil ? perfil.id : null,
      periodo: { desde: ds[0] || null, hasta: ds[ds.length - 1] || null }, dias_practica: ds.length, intentos_total: datos.intentos.length,
      por_tipo: porTipo, por_estimulo: porEst, banderas: bs || [], medidas_base: mb, prioridad_categorias: prioridadCategorias(mb), audio_crudo: { formato: "WAV PCM 16 bits mono, sin cancelación de eco, sin supresión de ruido y sin control de ganancia", respuestas_con_crudo: datos.intentos.filter(function (x) { return x.audio_crudo; }).length },
      fase: FULL ? "completa" : "base", repaso: FS && FS.disponible && FULL ? FS.exportar() : null, areas_ingles: FULL ? areasCompletas() : null, intentos: datos.intentos.slice(-150) };
  }
  /* Las dos medidas base (compartido/areas-ingles.js): números críticos y caída calma → presión con dificultad equivalente. */
  function medidasBase() {
    var AI = window.AreasIngles; if (!AI) return null;
    var recs = datos.intentos.filter(function (a) { return a.puntaje != null; }).map(function (a) {
      return { clave: a.item, cat: a.categoria, frase: a.frase || FRASE_DE[a.tipo] || "otro", dificultad: a.dificultad, estres: (a.estimulos_aplicados || []).length > 0, nivel: (a.estimulos_aplicados || []).length ? a.nivel : 0,
        puntaje: a.metricas && a.metricas.voz && a.metricas.voz.ingles != null ? a.metricas.voz.ingles : a.puntaje, comprension: a.metricas ? a.metricas.comprension : null, criticos: (a.metricas && a.metricas.criticos) || [] };
    });
    return { numeros: AI.numeros(recs), caida_equivalente: AI.caidaEquivalente(recs), n: recs.length, calibrado: false };
  }
  /* Prioridad por categoría: el dato crítico con más error va primero en el plan. */
  function prioridadCategorias(mb) {
    if (!mb || !mb.numeros) return [];
    return mb.numeros.filas.filter(function (f) { return f.n >= 2 && f.tasa_error > 0 && f.tipo !== "otros"; }).sort(function (a, b) { return b.tasa_error - a.tasa_error; }).map(function (f, i) { return { categoria: f.tipo, prioridad: i + 1, tasa_error: f.tasa_error, n: f.n }; });
  }
  function descargar(obj, nombre) {
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" })); a.download = nombre; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function exportar(msgSel) {
    var p = datos.ultimo_progreso || construirProgreso([]);
    descargar(p, "mi_avance_" + hoyISO() + ".json");
    $(msgSel).textContent = "Archivo de avance listo.";
  }

  function terminar() {
    pararCuenta(); R.setCabina(0);
    var bs = banderas(), prog = construirProgreso(bs);
    datos.ultimo_progreso = prog; guardar();
    if (FULL && FS && FS.disponible && prog.areas_ingles) FS.ajustarRetencion(prog.areas_ingles.olvido.retencion_por_categoria); // la curva de olvido medida ajusta la retención por categoría
    var grab = S && S.crudos && Object.keys(S.crudos).length ? S.crudos : (S && S.audios); // se guarda el audio crudo (WAV sin procesar) si existe
    if (window.Cuenta && grab) Cuenta.guardarGrabaciones(S_inicio_id || ("m-" + Date.now().toString(36)), grab, "mayday-app", S.resultados.map(function (x, i) { return { n: x.n_plan, item: x.item }; })).then(function (g) { datos.grabaciones_crudas = (datos.grabaciones_crudas || 0) + (g && g.local || 0); guardar(); }).catch(function () { });
    if (window.Cuenta) Cuenta.subirProgreso(prog).catch(function () { });
    localStorage.setItem(K_PROG, JSON.stringify(prog));
    if (window.Sincronia) Sincronia.publicarProgreso(prog);
    if (window.PWA) PWA.practicoHoy();
    var m = prom(S.resultados.map(function (a) { return a.puntaje; }));
    $("#f-resumen").innerHTML = "<b>" + S.resultados.length + " ejercicios</b> · promedio " + m + " de 100<p class=\"nota\">" + (racha() > 1 ? racha() + " días seguidos practicando." : "Primer día de la racha.") + "</p>";
    $("#f-detalle").innerHTML = TIPOS.map(function (t) { var a = S.resultados.filter(function (x) { return x.tipo === t; }); if (!a.length) return ""; return barra(NOMBRE_TIPO[t], prom(a.map(function (x) { return x.puntaje; })), 100, a.length + (a.length === 1 ? " ejercicio" : " ejercicios") + " · ahora en nivel " + prefs.niveles[t]); }).join("");
    if (bs.length) { $("#f-banderas").hidden = false; $("#f-banderas").innerHTML = "<b>Para tu próxima evaluación</b><ul class=\"nota\">" + bs.map(function (b) { return "<li>" + (b.tipo === "subir_reto" ? "Ya puedes con más " + esc(NOMBRE_EST[b.estimulo]) + ". " : "Sigue costando: " + esc(NOMBRE_EST[b.estimulo]) + ". ") + esc(b.motivo) + "</li>"; }).join("") + "</ul>"; }
    else $("#f-banderas").hidden = true;
    $("#f-msg").textContent = "Tu avance quedó guardado en este teléfono.";
    mostrar("fin");
  }

  // ------------------------------------------------------------ eventos
  $("#h-empezar").addEventListener("click", function () { empezar(); });
  $("#h-voz-real").addEventListener("click", empezarVozReal);
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-ir]"); if (!b) return; var id = b.dataset.ir; if (id === "hoy") pintarInicio(); else if (id === "prog") pintarProgreso(); else if (id === "cuenta") pintarCuenta(); });
  $("#e-play").addEventListener("click", escuchar);
  $("#e-mic").addEventListener("click", microfono);
  $("#e-enviar").addEventListener("click", function () { if ($("#e-texto").value.trim()) revisar(); else $("#e-vivo").textContent = "Habla o escribe tu respuesta primero."; });
  $("#e-opciones").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b && !b.disabled) revisar(b.textContent); });
  $("#e-fb").addEventListener("click", function (e) {
    if (!e.target.closest("#e-oir-par")) return;
    var p = S.cur.p, it = p.item, R2 = window.Radio;
    R2.init();
    var seq = p.tipo === "sombra" ? [it.audio[S.cur.voz] || it.audio.us1] : [it.audio.a[S.cur.voz] || it.audio.a.us1, it.audio.b && (it.audio.b[S.cur.voz] || it.audio.b.us1)].filter(Boolean);
    (function sig(i) { if (i >= seq.length) return; R2.transmit(seq[i], {}).then(function () { setTimeout(function () { sig(i + 1); }, 450); }); })(0);
  });
  $("#e-sig").addEventListener("click", function () { S.k++; if (S.k < S.plan.length) paso(); else terminar(); });
  $("#e-salir").addEventListener("click", function () { pararCuenta(); R.setCabina && R.ctx() && R.setCabina(0); if (S && S.resultados.length) terminar(); else pintarInicio(); });
  $("#f-inicio").addEventListener("click", pintarInicio);
  $("#f-exportar").addEventListener("click", function () { exportar("#f-msg"); });
  $("#h-exportar").addEventListener("click", function () { exportar("#h-msg"); });
  $("#h-trans").addEventListener("change", function () { prefs.transcripcion = this.value; guardar(); });
  $("#h-perfil-local").addEventListener("click", function () { var p = leerJSON(K_PERFIL); if (!p) { $("#h-msg").textContent = "Todavía no hay resultados de tu evaluación en este teléfono. Impórtalos con el archivo."; return; } aplicarPerfil(p); pintarInicio(); $("#h-msg").textContent = "Perfil leído."; });
  $("#h-perfil-arch").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    f.text().then(function (t) { var p = JSON.parse(t), err = validarPerfil(p); if (err) { $("#h-msg").textContent = err; return; } localStorage.setItem(K_PERFIL, t); aplicarPerfil(p); pintarInicio(); $("#h-msg").textContent = "Perfil importado."; })
      .catch(function () { $("#h-msg").textContent = "No pude leer ese archivo."; });
  });

  /* Los clips de voz real solo se publican cuando estén verificados: si no están en el servidor, se oculta esa práctica. */
  var VR_OK = VRB.length > 0;
  if (VR_OK && window.fetch) fetch(VRB[0].audio_real, { method: "HEAD" }).then(function (r) { if (!r.ok) ocultarVR(); }).catch(ocultarVR);
  function ocultarVR() { VR_OK = false; var b = $("#h-voz-real"); if (b) b.hidden = true; if (!$("#hoy").hidden && !S) pintarInicio(); }
  if (!VR_OK) $("#h-voz-real").hidden = true;
  aplicarPerfil(perfil && !validarPerfil(perfil) ? perfil : null);
  pintarInicio();
  if (window.Cuenta) {
    Cuenta.iniciar().then(function () {
      if (window.CuentaUI) CuentaUI.montar("mayday-app");
      var b = $("#h-perfil-cuenta");
      if (b) b.onclick = async function () {
        var m = $("#h-msg");
        if (Cuenta.modo() !== "supabase") { m.textContent = "Sin conexión con tu cuenta. Importa el archivo de tus resultados."; return; }
        if (!Cuenta.usuario()) { m.textContent = "Entra con tu cuenta primero."; return; }
        var chk = $("#h-cons-mayday");
        if (chk && chk.checked) await Cuenta.registrarConsentimiento("compartir_perfil_mayday", true, "mayday-app");
        var r = await Cuenta.maydayLeerPerfil();
        if (!r || r.error === "sin_consentimiento") { m.textContent = "Para traer tu perfil, marca la autorización de arriba."; return; }
        if (r.error === "sin_perfil") { m.textContent = "Tu cuenta todavía no tiene resultados de evaluación."; return; }
        if (r.error) { m.textContent = "No pude leer el perfil: " + r.error; return; }
        r.contrato = r.contrato || CT.PERFIL;
        localStorage.setItem(K_PERFIL, JSON.stringify(r)); aplicarPerfil(r); pintarInicio(); $("#h-msg").textContent = "Tus áreas de oportunidad ya están cargadas.";
      };
    });
  }
  window.MAYDAY_APP = { datos: datos, prefs: prefs, plan: function () { return plan; }, sesion: function () { return S; }, empezar: empezar, construirProgreso: construirProgreso };
  if (AUTO && Q.get("go") === "1") setTimeout(empezar, 300);

  /* lab5: ciclo automático con el laboratorio por la sala (?sala=). Perfil del laboratorio -> práctica; avance -> laboratorio. */
  (function () {
    var SY = window.Sincronia, sala = Q.get("sala");
    if (!SY) return;
    CT.rolSync("app");
    function tomarPerfil(p) {
      if (!p || validarPerfil(p)) return;
      if (perfil && perfil.id === p.id) return;
      localStorage.setItem(K_PERFIL, JSON.stringify(p)); aplicarPerfil(p); try { pintarInicio(); } catch (e) { }
    }
    SY.alRecibir(function (m) { if (m.tipo === "sync_perfil") tomarPerfil(m.datos); if (m.tipo === "sync_hola" && datos.ultimo_progreso) SY.publicarProgreso(datos.ultimo_progreso); });
    window.addEventListener("storage", function (e) { if (e.key === K_PERFIL) { try { tomarPerfil(JSON.parse(e.newValue)); } catch (x) { } } });
    if (sala) SY.conectar(sala, function (st) { if (st === "conectado") { try { var p = JSON.parse(localStorage.getItem(K_PERFIL)); tomarPerfil(p); } catch (e) { } } });
  })();
})();
