p='js/app.js'; s=open(p).read()
def rep(a,b):
    global s
    assert a in s, "NO: " + a[:90]
    s=s.replace(a,b,1)
rep('"pares", "pronunciar", "sombra"];', '"pares", "pronunciar", "sombra", "falsos"];')
rep('sombra: "Shadowing" };', 'sombra: "Shadowing", falsos: "Falsos amigos" };')
rep('sombra: "Repite pegado al audio" };', 'sombra: "Repite pegado al audio", falsos: "Palabras que parecen español y no lo son" };')
rep('sombra: "pronunciacion" };', 'sombra: "pronunciacion", falsos: "vocabulario" };')
rep('''    if (tipo === "pares" || tipo === "pronunciar") return window.MAYDAY_PRON ? window.MAYDAY_PRON.pares : [];''',
'''    if (tipo === "pares" || tipo === "pronunciar") return window.MAYDAY_PRON ? window.MAYDAY_PRON.pares : [];
    if (tipo === "falsos") return window.MAYDAY_PRON && window.MAYDAY_PRON.falsos ? window.MAYDAY_PRON.falsos : [];''')
rep('''    if (window.MAYDAY_PRON) slots.push({ tipo: "pares" }, { tipo: "pronunciar" }, { tipo: "sombra" });''',
'''    if (window.MAYDAY_PRON) { slots.push({ tipo: "pares" }, { tipo: "pronunciar" }, { tipo: "sombra" }); if (window.MAYDAY_PRON.falsos) slots.push({ tipo: "falsos" }); }''')
rep('''    var nRadio = POR_DIA - 3;''', '''    var nRadio = POR_DIA - (window.MAYDAY_PRON && window.MAYDAY_PRON.falsos ? 4 : 3);''')
rep('''    if (tipo === "pares" || tipo === "pronunciar" || tipo === "sombra") { c =''', '''    if (tipo === "pares" || tipo === "pronunciar" || tipo === "sombra" || tipo === "falsos") { c =''')
rep('''    if (p.tipo === "sombra") { var v2''', '''    if (p.tipo === "falsos") { var v3 = (S && S.cur && S.cur.voz) || "us1"; return it.audio[v3] || it.audio.us1; }
    if (p.tipo === "sombra") { var v2''')
rep('''    if (p.tipo === "pares" || p.tipo === "pronunciar" || p.tipo === "sombra") { S.cur.voz = vozHVPT(); }''',
'''    if (p.tipo === "pares" || p.tipo === "pronunciar" || p.tipo === "sombra" || p.tipo === "falsos") { S.cur.voz = vozHVPT(); }
    if (p.tipo === "falsos") {
      $("#e-titulo").textContent = "¿Qué quiere decir «" + it.palabra + "»?";
      $("#e-instr").textContent = "Escucha la frase y elige el significado en este contexto.";
      var otras = mezclar(bancoDe("falsos").filter(function (f) { return f.id !== it.id; })).slice(0, 1).map(function (f) { return f.ok; });
      S.cur.opciones = mezclar([it.ok, it.trampa].concat(otras)); S.cur.ok = it.ok;
    }''')
rep('''      if (p.tipo === "pares") html +=''', '''      if (p.tipo === "falsos") html += '<div class="ref"><b>' + esc(it.frase) + "</b><br>" + esc(it.nota) + "</div>";
      else if (p.tipo === "pares") html +=''')
rep('''if (p.tipo === "sombra") sub = "repite pegado al audio";''', '''if (p.tipo === "sombra") sub = "repite pegado al audio";
      if (p.tipo === "falsos") sub = "«" + p.item.palabra + "»";''')
open(p,'w').write(s); print('ok')
