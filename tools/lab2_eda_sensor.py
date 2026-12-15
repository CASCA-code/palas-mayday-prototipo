p='palas-lab/js/sensores-analista.js'; s=open(p).read()
i=s.index('  // ------------------------------------------------------------ EDA'); j=s.index('  G.PalasSensores')
s=s[:i]+'''  // ------------------------------------------------------------ EDA (adaptadores existentes de eda.js, con lectura en vivo)
  var edaAd = null;
  S.eda.muestras = [];
  async function conectarEDA(nombre, reloj) {
    if (edaAd) { try { edaAd.detener(); } catch (e) { } edaAd = null; }
    S.eda.muestras = [];
    if (nombre === "ninguno") { S.eda.estado = "apagado"; S.eda.fuente = null; avisar("eda"); return; }
    try {
      S.eda.estado = "conectando"; avisar("eda");
      edaAd = PalasEDA.adaptadores[nombre]({});
      await edaAd.iniciar(function (m) { var x = { t: Math.round(m.t), us: Math.round(m.us * 1000) / 1000, unix: Date.now() }; S.eda.muestras.push(x); avisar("eda", x); }, reloj);
      S.eda.estado = nombre === "simulado" ? "simulado" : "conectado"; S.eda.fuente = nombre; avisar("eda");
    } catch (e) { S.eda.estado = "error"; edaAd = null; avisar("eda", { error: String(e.message || e) }); }
  }
  function eventoEDA(e, t) { if (edaAd && edaAd.evento) edaAd.evento(e, t); }
  function detenerEDA() { if (edaAd) { try { edaAd.detener(); } catch (e) { } edaAd = null; } S.eda.estado = "apagado"; avisar("eda"); return { fuente: S.eda.fuente, muestras: S.eda.muestras.slice() }; }

'''+s[j:]
s=s.replace('detenerEDA: detenerEDA, alCambiar','detenerEDA: detenerEDA, eventoEDA: eventoEDA, alCambiar')
open(p,'w').write(s)
print('ok')
