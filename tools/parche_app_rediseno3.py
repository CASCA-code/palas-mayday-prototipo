p='js/app.js'; s=open(p).read()
a='''        var oido = P.normalize(texto), obj = P.normalize(S.cur.objetivo), otro = P.normalize(it[S.cur.lado === "a" ? "b" : "a"]);'''
b='''        var oido = P.normalize(texto).join(" "), obj = P.normalize(S.cur.objetivo).join(" "), otro = P.normalize(it[S.cur.lado === "a" ? "b" : "a"]).join(" ");'''
assert a in s; s=s.replace(a,b)
s=s.replace("""puntaje = bien ? 100 : ((" " + oido + " ").indexOf(" " + otro + " ") >= 0 ? 0 : Math.round(P.contentRecall(S.cur.objetivo, oido) * 0.5));""",
"""puntaje = bien ? 100 : ((" " + oido + " ").indexOf(" " + otro + " ") >= 0 ? 0 : Math.round(P.contentRecall(S.cur.objetivo, P.normalize(texto)) * 0.5));""")
s=s.replace("""esc(texto || "(nada)") + (it.pista""", """esc(oido || "(nada)") + (it.pista""")
s=s.replace("""(texto ? "<br>Lo que entendí: " + esc(texto) : "") + '<br><button type="button" class="enlace" id="e-oir-par">Escuchar otra vez""", """(texto ? "<br>Lo que entendí: " + esc(hs.join(" ")) : "") + '<br><button type="button" class="enlace" id="e-oir-par">Escuchar otra vez""")
s=s.replace("""'Vuelve ' + esc(FS.textoProxima(card.proxima))""", """esc(FS.textoProxima(card.proxima))""")
s=s.replace('ico ico-history" aria-hidden="true"></span>\' + esc(FS', 'ico ico-repeat" aria-hidden="true"></span>\' + esc(FS')
s=s.replace('"Radio clara."', '"Audio limpio, sin ruido."')
open(p,'w').write(s)
c='app.css'; t=open(c).read()
if '.ico-repeat' not in t: t=t.replace('.ico-flame {', '.ico-repeat { --m: url("icons/repeat.svg"); }\n.repaso-prox .ico { width: 16px; height: 16px; }\n.ico-flame {',1)
open(c,'w').write(t)
print("ok")
