import re
p='js/app.js'; s=open(p).read()
def rep(a,b,cnt=1):
    global s
    assert a in s, "NO: " + a[:80]
    s=s.replace(a,b,cnt)

PR = "window.MAYDAY_PRON"
rep('''  var TIPOS = ["escucha", "readback", "responder", "declarar", "vocab"];
  var NOMBRE_TIPO = { escucha: "Escucha números", readback: "Readback", responder: "Responder a ATC", declarar: "Declarar emergencia", vocab: "Vocabulario" };''',
'''  var TIPOS = ["escucha", "readback", "responder", "declarar", "vocab", "pares", "pronunciar", "sombra"];
  var NOMBRE_TIPO = { escucha: "Escucha números", readback: "Readback", responder: "Responder a ATC", declarar: "Declarar emergencia", vocab: "Vocabulario", pares: "Pares mínimos", pronunciar: "Pronunciar", sombra: "Shadowing" };
  var DESC_TIPO = { escucha: "Oye la transmisión y elige el dato", readback: "Colaciona de memoria", responder: "Contesta con los datos de la tarjeta", declarar: "Declara sin suavizar el mensaje", vocab: "Frases de radio y su significado", pares: "Distingue sonidos parecidos con varias voces", pronunciar: "Di la palabra para que se entienda", sombra: "Repite pegado al audio" };
  var CONTRASTE_L1 = { num_teen_ty: "números -teen/-ty", th: "sonido th", vb: "v y b", vocal: "vocal larga y corta", final: "consonantes finales", ritmo: "acento de la palabra" };
  var FS = window.Repaso;''')
rep('''  var HAB_DE = { escucha: "numeros", readback: "readback", responder: "plain_english", declarar: "emergencia", vocab: "plain_english" };''',
'''  var HAB_DE = { escucha: "numeros", readback: "readback", responder: "plain_english", declarar: "emergencia", vocab: "plain_english", pares: "percepcion", pronunciar: "pronunciacion", sombra: "pronunciacion" };''')

# banco
rep('''    if (tipo === "declarar") return B.declarar;
    return B.vocab;''', '''    if (tipo === "declarar") return B.declarar;
    if (tipo === "sombra") return window.MAYDAY_PRON ? window.MAYDAY_PRON.sombra : [];
    if (tipo === "pares" || tipo === "pronunciar") return window.MAYDAY_PRON ? window.MAYDAY_PRON.pares : [];
    return B.vocab;''')

# elegirItem: FSRS primero
rep('''  function elegirItem(tipo, cat, usados) {
    var ahora = Date.now(), hist = {};''', '''  function elegirItem(tipo, cat, usados, prioridad) {
    var hab = HAB_DE[tipo];
    if (FS && FS.disponible && prioridad !== false) {
      var pend = FS.pendientes(hab).filter(function (x) { return !usados[tipo + x.item]; });
      for (var i = 0; i < pend.length; i++) { var f = bancoDe(tipo).filter(function (it) { return it.id === pend[i].item; })[0]; if (f) { usados[tipo + f.id] = 1; return { it: f, repaso: true }; } }
    }
    var ahora = Date.now(), hist = {};''')
rep('''    usados[tipo + mejor.id] = 1;
    return mejor;
  }''', '''    usados[tipo + mejor.id] = 1;
    return { it: mejor, repaso: false };
  }''')

# armarPlan nuevo
i = s.index("  function armarPlan() {")
j = s.index("  /* Degradación del audio por nivel")
s = s[:i] + r'''  /* Plan del día (POR_DIA ejercicios):
     1. El resultado del laboratorio manda: sus ejercicios recomendados (por área de oportunidad) llenan la mayor parte.
     2. Pronunciación y percepción para hispanohablantes: pares mínimos (escuchar y decir) y shadowing.
     3. Cada espacio toma primero un reactivo vencido según FSRS de esa habilidad; si no hay, uno nuevo o flojo.
     4. Se intercalan los tipos (Brunmair & Richter 2019: intercalar ayuda a distinguir cosas parecidas). */
  function armarPlan() {
    var rec = perfil && perfil.recomendacion_mayday ? perfil.recomendacion_mayday.ejercicios.filter(function (e) { return TIPOS.indexOf(e.tipo) >= 0; }) : [];
    var base = rec.length ? rec : TIPOS.slice(0, 5).map(function (t) { return { tipo: t }; });
    var debiles = estimulosDebiles(), slots = [], k = 0;
    var nRadio = POR_DIA - 3;
    while (slots.length < nRadio && k < 60) { var e = base[k % base.length]; slots.push({ tipo: e.tipo, categoria: e.categoria || null, estimulo: e.estimulo || debiles[k % (debiles.length || 1)] || null }); k++; }
    slots.push({ tipo: "pares" }, { tipo: "pronunciar" }, { tipo: "sombra" });
    var usados = {}, plan = [];
    slots.forEach(function (sl) {
      if (!prefs.niveles[sl.tipo]) prefs.niveles[sl.tipo] = 2;
      var el = elegirItem(sl.tipo, sl.categoria, usados);
      if (!el || !el.it) return;
      var p = { tipo: sl.tipo, categoria: sl.categoria || null, estimulo: sl.estimulo || null, item: el.it, repaso: el.repaso, nivel: prefs.niveles[sl.tipo] || 2 };
      p.cond = condiciones(p.tipo, p.nivel, p.estimulo);
      plan.push(p);
    });
    // intercalar: round-robin por tipo
    var grupos = {}; plan.forEach(function (p) { (grupos[p.tipo] = grupos[p.tipo] || []).push(p); });
    var out = [];
    while (out.length < plan.length) TIPOS.forEach(function (t) { if (grupos[t] && grupos[t].length) out.push(grupos[t].shift()); });
    return out;
  }

''' + s[j:]

rep('''    if (tipo === "vocab") { c.rapido = false; c.cortes = false; c.saturacion = false; c.acento = false; }''',
'''    if (tipo === "vocab") { c.rapido = false; c.cortes = false; c.saturacion = false; c.acento = false; }
    if (tipo === "pares" || tipo === "pronunciar" || tipo === "sombra") { c = { estatica: 0, acento: false, rapido: false, cortes: false, cabina: 0, alarma: false, saturacion: false, presion: false, narrow: false }; }''')

# pintarInicio
i = s.index("  function pintarInicio() {")
j = s.index("  // ------------------------------------------------------------ ejercicio")
s = s[:i] + r'''  function puntos(n) { var o = ""; for (var i = 1; i <= 5; i++) o += '<i class="' + (i <= n ? "on" : "") + '"></i>'; return '<div class="puntos" aria-label="Nivel ' + n + ' de 5">' + o + "</div>"; }
  function pintarInicio() {
    var r = racha();
    $("#h-racha").innerHTML = r ? '<span class="ico ico-flame" aria-hidden="true"></span>' + r + (r === 1 ? " día" : " días") : "";
    if (perfil) {
      var areas = (perfil.areas_de_oportunidad || []).slice(0, 3);
      var deb = estimulosDebiles();
      $("#h-perfil").innerHTML = '<div class="etq">Tus áreas de oportunidad · ' + esc(new Date(perfil.fecha).toLocaleDateString("es-MX", { day: "numeric", month: "short" })) + (perfil.demo ? " · ejemplo" : "") + "</div>" +
        "<h1>Esto es lo que toca entrenar</h1>" +
        (areas.length ? '<ol class="areas">' + areas.map(function (a, k) { return '<li><span class="n">' + (k + 1) + '</span><span>' + esc(a.texto) + "</span></li>"; }).join("") + "</ol>" : "") +
        (deb.length ? '<p class="pie-hero">Lo que más te baja: ' + esc(deb.slice(0, 2).map(function (x) { return NOMBRE_EST[x]; }).join(" y ")) + ". Entra poco a poco en la práctica.</p>" : "");
    } else $("#h-perfil").innerHTML = '<div class="etq">Sin resultados todavía</div><h1>Practica una mezcla general</h1><p class="pie-hero">Cuando tengas los resultados de tu sesión de evaluación, entra con tu cuenta y la práctica se enfocará en tus áreas de oportunidad.</p>';
    plan = armarPlan();
    var nRep = plan.filter(function (p) { return p.repaso; }).length;
    $("#h-meta").textContent = plan.length + " ejercicios" + (nRep ? " · " + nRep + " de repaso" : "");
    $("#h-plan").innerHTML = plan.map(function (p) {
      var sub = (p.tipo === "pares" || p.tipo === "pronunciar") ? CONTRASTE_L1[p.item.contraste] : textoCond(p.cond).replace(/\.$/, "");
      return '<li><div><span class="t">' + esc(NOMBRE_TIPO[p.tipo]) + '</span><small>' + esc(sub) + " · nivel " + p.nivel + "</small></div>" + (p.repaso ? '<span class="tag rep">repaso</span>' : "") + "</li>";
    }).join("");
    $("#h-min").textContent = Math.round(plan.length * 1);
    $("#h-niveles").innerHTML = TIPOS.map(function (t) {
      var ult = datos.intentos.filter(function (a) { return a.tipo === t; }).slice(-5).map(function (a) { return a.puntaje; });
      var n = prefs.niveles[t] || 2;
      return '<div class="hab"><span class="nombre">' + esc(NOMBRE_TIPO[t]) + '</span><span class="val">Nivel ' + n + "/5</span>" + puntos(n) + "<small>" + (ult.length ? "Promedio reciente: " + prom(ult) + " de 100" : esc(DESC_TIPO[t])) + "</small></div>";
    }).join("");
    if (FS && FS.disponible) { var rs = FS.resumen(); $("#h-repaso").innerHTML = "<div><b>" + rs.pendientes + "</b>para repasar hoy</div><div><b>" + rs.proximas_24h + "</b>en las próximas 24 h</div><div><b>" + rs.tarjetas + "</b>reactivos vistos</div>"; }
    else $("#h-repaso").textContent = "El repaso programado no cargó.";
    $("#h-trans").value = prefs.transcripcion || "auto";
    mostrar("hoy");
  }

''' + s[j:]

# urlAudio
rep('''  function urlAudio(p) {
    var it = p.item;''', '''  function vozHVPT(p) { var vs = ["us1", "us2", "in", "gb"]; return vs[Math.floor(Math.random() * vs.length)]; }
  function urlAudio(p) {
    var it = p.item;
    if (p.tipo === "pares" || p.tipo === "pronunciar") { var lado = S && S.cur && S.cur.lado ? S.cur.lado : "a"; var m = it.audio[lado]; var v = (S && S.cur && S.cur.voz) || "us1"; return m[v] || m.us1 || m[Object.keys(m)[0]]; }
    if (p.tipo === "sombra") { var v2 = (S && S.cur && S.cur.voz) || "us1"; return it.audio[v2] || it.audio.us1; }''')

# paso: reset play label and new types
rep('''    $("#e-play").hidden = p.tipo === "declarar";
    $("#e-play").disabled = false;''', '''    $("#e-play").hidden = p.tipo === "declarar";
    $("#e-play").disabled = false; $("#e-play").querySelector("span:last-child").textContent = "Escuchar";
    $("#e-fb").className = "fb";
    $("#e-opciones").classList.remove("pares");
    if (p.tipo === "pares" || p.tipo === "pronunciar" || p.tipo === "sombra") { S.cur.voz = vozHVPT(p); }
    if (p.tipo === "pares") {
      S.cur.lado = Math.random() < 0.5 ? "a" : "b";
      if (S.cur.lado === "b" && !it.audio.b[S.cur.voz] && !it.audio.b.us1) S.cur.lado = "a";
      if (!it.audio.b || !Object.keys(it.audio.b).length) S.cur.lado = "a";
      S.cur.ok = it[S.cur.lado];
      $("#e-titulo").textContent = "¿Qué palabra oíste?";
      $("#e-instr").textContent = "Escucha y elige. Cada vez cambia la voz.";
      S.cur.opciones = mezclar([it.a, it.b]);
      $("#e-opciones").classList.add("pares");
    } else if (p.tipo === "pronunciar") {
      S.cur.lado = Math.random() < 0.5 || !it.audio.b || !Object.keys(it.audio.b).length ? "a" : "b";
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
    if (p.tipo === "escucha") {''')
# the original "if (p.tipo === "escucha") {" got duplicated; fix
rep('''    if (p.tipo === "escucha") {
      var cr = it.crit''', '''      var cr = it.crit''')

rep('''      $("#e-opciones").innerHTML = S.cur.opciones.map(function (o, i) { return '<button data-i="' + i + '">' + esc(o) + "</button>"; }).join("");''',
'''      $("#e-opciones").innerHTML = S.cur.opciones.map(function (o, i) { return '<button type="button" data-i="' + i + '">' + esc(o) + "</button>"; }).join("");''')

# escuchar label
rep('''$("#e-play span").textContent = "Escuchando");''', '''$("#e-play").querySelector("span:last-child").textContent = "Escuchando");''')
rep('''$("#e-play span").textContent = S.cur.oido ? "Say again (escuchar otra vez)" : "Escuchar";''', '''$("#e-play").querySelector("span:last-child").textContent = (p.tipo === "pronunciar") ? "Escuchar modelo" : (S.cur.oido ? "Escuchar otra vez" : "Escuchar");''')

# auto responder
rep('''    if (S.cur.opciones) { var b''', '''    if (p.tipo === "pronunciar") { $("#e-texto").value = bueno ? S.cur.objetivo : it[S.cur.lado === "a" ? "b" : "a"]; revisar(); return; }
    if (p.tipo === "sombra") { $("#e-texto").value = bueno ? it.texto : it.texto.split(" ").slice(1).join(" "); revisar(); return; }
    if (S.cur.opciones) { var b''')
open(p,'w').write(s)
print("part1 ok")
