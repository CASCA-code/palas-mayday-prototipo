p='js/app.js'; s=open(p).read()
def rep(a,b):
    global s
    assert a in s, "NO: " + a[:90]
    s=s.replace(a,b)

# audio label via last span
s=s.replace('$("#e-play span").textContent = "Escuchando";', '$("#e-play").querySelector("span:last-child").textContent = "Escuchando";')
s=s.replace('$("#e-play span").textContent = S.cur.oido ? "Say again (escuchar otra vez)" : "Escuchar";', '$("#e-play").querySelector("span:last-child").textContent = (S.cur.p.tipo === "pronunciar") ? "Escuchar modelo" : (S.cur.oido ? "Escuchar otra vez" : "Escuchar");')
assert 'e-play span' not in s

# scoring new types
rep('''      html += '<div class="ref">' + esc(p.tipo === "vocab" ? it.en + " = " + it.es : it.atc_texto) + "</div>";''',
'''      if (p.tipo === "pares") html += '<div class="ref">Contraste: ' + esc(CONTRASTE_L1[it.contraste] || it.contraste) + '. <button type="button" class="enlace" id="e-oir-par">Oír las dos palabras</button></div>';
      else html += '<div class="ref">' + esc(p.tipo === "vocab" ? it.en + " = " + it.es : it.atc_texto) + "</div>";''')
rep('''      if (p.tipo === "vocab") {
        var heard = P.normalize(texto);''', '''      if (p.tipo === "pronunciar") {
        var oido = P.normalize(texto), obj = P.normalize(S.cur.objetivo), otro = P.normalize(it[S.cur.lado === "a" ? "b" : "a"]);
        var bien = (" " + oido + " ").indexOf(" " + obj + " ") >= 0 && (" " + oido + " ").indexOf(" " + otro + " ") < 0;
        puntaje = bien ? 100 : ((" " + oido + " ").indexOf(" " + otro + " ") >= 0 ? 0 : Math.round(P.contentRecall(S.cur.objetivo, oido) * 0.5));
        M = { inteligibilidad: puntaje };
        html = bien ? "<div class=\\"p si\\">Se entendió <b>" + esc(S.cur.objetivo) + "</b></div>" : "<div class=\\"p falta\\">No se entendió como <b>" + esc(S.cur.objetivo) + "</b></div>";
        html += '<div class="ref">Lo que entendí: ' + esc(texto || "(nada)") + (it.tip ? "<br>" + esc(it.tip) : "") + '<br><button type="button" class="enlace" id="e-oir-par">Oír el modelo y su par</button></div>';
      } else if (p.tipo === "sombra") {
        var hs = P.normalize(texto); puntaje = Math.round(P.contentRecall(it.texto, hs)); M = { inteligibilidad: puntaje };
        html = '<div class="p">' + puntaje + ' <small>de 100</small></div><div class="ref">La frase: <b>' + esc(it.texto) + "</b>" + (texto ? "<br>Lo que entendí: " + esc(texto) : "") + '<br><button type="button" class="enlace" id="e-oir-par">Escuchar otra vez y repetir</button></div>';
      } else if (p.tipo === "vocab") {
        var heard = P.normalize(texto);''')

# FSRS register + feedback state + next review
rep('''    S.resultados.push(a);
    var cambio = adaptar(p.tipo);''', '''    S.resultados.push(a);
    if (FS && FS.disponible) {
      var itemFs = it.id + (p.tipo === "pares" || p.tipo === "pronunciar" ? "-" + S.cur.lado : "");
      var card = FS.registrar(HAB_DE[p.tipo], itemFs, puntaje);
      if (card) html += '<div class="repaso-prox"><span class="ico ico-history" aria-hidden="true"></span>Vuelve ' + esc(FS.textoProxima(card)) + (p.repaso ? " (era repaso)" : "") + "</div>";
    }
    $("#e-fb").className = "fb " + (puntaje >= 70 ? "bien" : "mal");
    var cambio = adaptar(p.tipo);''')

# UI strings
rep('''  function validarPerfil(p) { return p && p.contrato === "palas.perfil.v1" ? null : "Ese archivo no es un perfil de PALAS (contrato palas.perfil.v1)."; }''',
'''  function validarPerfil(p) { return p && p.contrato === "palas.perfil.v1" ? null : "Ese archivo no es un resultado de tu evaluación (contrato palas.perfil.v1)."; }''')
rep('''"Archivo listo. Ábrelo en el laboratorio PALAS con «Importar avance de MAYDAY»."''', '''"Archivo de avance listo."''')
rep('''"<b>Avisos para el laboratorio PALAS</b>''', '''"<b>Para tu próxima evaluación</b>''')
rep('''"Listo para más " + esc(NOMBRE_EST[b.estimulo]) + " en el laboratorio. "''', '''"Ya puedes con más " + esc(NOMBRE_EST[b.estimulo]) + ". "''')
rep('''"Tu avance quedó guardado en este teléfono para PALAS."''', '''"Tu avance quedó guardado en este teléfono."''')
rep('''"No hay perfil de PALAS en este teléfono. Haz una sesión en el laboratorio o importa el archivo."''', '''"Todavía no hay resultados de tu evaluación en este teléfono. Impórtalos con el archivo."''')
rep('''"Sin conexión con la cuenta PALAS. Usa «Leer perfil del laboratorio» o importa el archivo."''', '''"Sin conexión con tu cuenta. Importa el archivo de tus resultados."''')
rep('''"Entra con tu cuenta PALAS primero."''', '''"Entra con tu cuenta primero."''')
rep('''"Tu cuenta PALAS todavía no tiene un perfil. Haz una sesión en el laboratorio."''', '''"Tu cuenta todavía no tiene resultados de evaluación."''')
rep('''"Perfil traído de tu cuenta PALAS."''', '''"Tus áreas de oportunidad ya están cargadas."''')

# oir-par handler (delegated)
rep('''  $("#e-sig").addEventListener("click"''', '''  $("#e-fb").addEventListener("click", function (e) {
    if (!e.target.closest("#e-oir-par")) return;
    var p = S.cur.p, it = p.item, R2 = window.Radio;
    R2.init();
    var seq = p.tipo === "sombra" ? [it.audio[S.cur.voz] || it.audio.us1] : [it.audio.a[S.cur.voz] || it.audio.a.us1, it.audio.b && (it.audio.b[S.cur.voz] || it.audio.b.us1)].filter(Boolean);
    (function sig(i) { if (i >= seq.length) return; R2.reproducir(seq[i], {}, function () { setTimeout(function () { sig(i + 1); }, 500); }); })(0);
  });
  $("#e-sig").addEventListener("click"''')
open(p,'w').write(s); print("ok2")
