p = 'js/app.js'; s = open(p).read()
def rep(a, b):
    global s
    assert a in s, a[:70]
    s = s.replace(a, b, 1)
rep('''    $("#h-racha").innerHTML = r ? '<span class="ico ico-flame" aria-hidden="true"></span>' + r + (r === 1 ? " día" : " días") : "";''',
    '''    $("#h-racha").innerHTML = r ? "· " + r + (r === 1 ? " día seguido" : " días seguidos") : "";''')
a0 = s.index('    if (perfil) {\n      var areas = (perfil.areas_de_oportunidad || []).slice(0, 3);')
a1 = s.index('    plan = armarPlan();')
s = s[:a0] + r'''    if (perfil) {
      var areas = (perfil.areas_de_oportunidad || []).slice(0, 3);
      var deb = estimulosDebiles();
      var fecha = new Date(perfil.fecha).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
      $("#h-perfil").innerHTML = '<div class="bloque-cab"><h2>Tus áreas de oportunidad</h2><span class="meta">' + esc(fecha) + (perfil.demo ? " · ejemplo" : "") + "</span></div>" +
        (areas.length ? '<div class="medidores">' + areas.map(function (a) {
          var txt = String(a.texto || ""), corte = txt.lastIndexOf(": ");
          var nombre = corte > 0 ? txt.slice(0, corte) : txt;
          var valor = a.valor != null ? a.valor : (corte > 0 ? (txt.slice(corte + 2).match(/\d+/) || [""])[0] : "");
          var base = a.sin_estres != null ? '<small>sin estímulos: ' + esc(String(a.sin_estres)) + "</small>" : "";
          return '<div class="medidor"><b>' + esc(String(valor)) + '</b><span>' + esc(nombre) + "</span>" + base + "</div>";
        }).join("") + "</div>" : "") +
        (deb.length ? '<p class="pie-hero">Lo que más te baja: ' + esc(deb.slice(0, 2).map(function (x) { return NOMBRE_EST[x]; }).join(" y ")) + ". Entra poco a poco en la práctica.</p>" : "");
    } else $("#h-perfil").innerHTML = '<div class="bloque-cab"><h2>Tus áreas de oportunidad</h2></div><p class="pie-hero">Todavía no hay resultados. Cuando hagas tu sesión de evaluación, entra con tu cuenta y la práctica se enfocará en tus áreas de oportunidad. Mientras, practicas una mezcla general.</p>';
''' + s[a1:]
rep('''    $("#h-meta").textContent = plan.length + " ejercicios" + (nRep ? " · " + nRep + " de repaso" : "");''',
    '''    $("#h-meta").textContent = plan.length + " ejercicios";
    $("#h-rep-mini").textContent = nRep ? nRep + " de repaso" : "";
    $("#h-plan-nota").textContent = perfil ? "Enfocada en tus áreas de oportunidad" : "Mezcla general";''')
rep('''      return '<li><div><span class="t">' + esc(NOMBRE_TIPO[p.tipo]) + '</span><small>' + esc(sub) + " · nivel " + p.nivel + "</small></div>" + (p.repaso ? '<span class="tag rep">repaso</span>' : "") + "</li>";''',
    '''      return '<li><span class="mini" aria-hidden="true">' + miniOnda(p.tipo) + '</span><div><span class="t">' + esc(NOMBRE_TIPO[p.tipo]) + '</span><small>' + esc(sub) + " · nivel " + p.nivel + "</small></div>" + (p.repaso ? '<span class="tag rep">repaso</span>' : "") + "</li>";''')
rep('''  var plan = null;''', r'''  var plan = null;
  /* Mini forma de onda decorativa por tipo (siempre la misma para cada tipo). */
  function miniOnda(tipo) { var semilla = 0; String(tipo).split("").forEach(function (c) { semilla = (semilla * 31 + c.charCodeAt(0)) % 9973; }); var o = ""; for (var i = 0; i < 5; i++) { semilla = (semilla * 9301 + 49297) % 233280; o += '<i style="height:' + Math.round(6 + 14 * semilla / 233280) + 'px"></i>'; } return o; }
  /* Forma de onda decorativa del reproductor. No representa el audio: solo indica si ya sonó. */
  function pintarOnda(el, sono) { if (el.childNodes.length !== 48) { var o = "", semilla = 17; for (var i = 0; i < 48; i++) { semilla = (semilla * 9301 + 49297) % 233280; var env = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.55)); o += '<i style="height:' + Math.round(6 + 70 * (semilla / 233280) * env) + 'px"></i>'; } el.innerHTML = o; } Array.prototype.forEach.call(el.children, function (b) { b.className = sono ? "on" : ""; }); }''')
rep('''    $("#e-play").hidden = p.tipo === "declarar";''',
    '''    $("#e-play").hidden = p.tipo === "declarar";
    $("#e-pista").hidden = p.tipo === "declarar";
    $("#e-pista-sub").textContent = p.tipo === "pronunciar" ? "Modelo" : (p.tipo === "pares" || p.tipo === "falsos" || p.tipo === "sombra" || p.tipo === "vocab" ? "Audio" : "Transmisión del controlador");
    pintarOnda($("#e-onda"), false);''')
rep('''      S.cur.t1 = r.t1;''', '''      S.cur.t1 = r.t1;
      pintarOnda($("#e-onda"), true);''')
rep('''  $("#h-empezar").addEventListener("click", empezar);''', '''  $("#h-empezar").addEventListener("click", empezar);
  $("#h-ajustes").addEventListener("click", function () { var d = $("#h-ajustes-caja"); d.open = !d.open; if (d.open) d.scrollIntoView({ behavior: "smooth", block: "start" }); });''')
open(p, 'w').write(s)
print("ok")
