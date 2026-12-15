import shutil, os
p = 'palas-lab/js/lab.js'
s = open('/tmp/lab2_labjs_antes.js').read()
def rep(a, b):
    global s
    assert s.count(a) >= 1, a[:80]
    s = s.replace(a, b, 1)
rep('''  var Q = new URLSearchParams(location.search);''', '''  var Q = new URLSearchParams(location.search);
  var ROL = window.PALAS_ROL || "lab";
  var PART = ROL === "participante";
  function emitir(tipo, datos) { if (window.PalasEnlaceParticipante) { try { window.PalasEnlaceParticipante(tipo, datos); } catch (e) { console.error(e); } } }''')
rep('''PalasEDA.evento(e, e.t0 != null ? e.t0 : e.t); return e; }''',
    '''PalasEDA.evento(e, e.t0 != null ? e.t0 : e.t); emitir("evento", { sesion: S.id, e: e }); return e; }''')
rep('''    step.t_inicio = Math.round(tStep - S.t0);
    R.setCabina(conds.ruido || 0);''', '''    step.t_inicio = Math.round(tStep - S.t0);
    emitir("paso_inicio", { sesion: S.id, n: step.n, item: step.item, tipo: it.tipo, fase: step.fase, conds: conds, carga: step.carga, t: step.t_inicio, cs: it.cs });
    R.setCabina(conds.ruido || 0);''')
rep('''    else step.m = P.scoreItem(it, res);
    S.items.push(step);
  }''', '''    else step.m = P.scoreItem(it, res);
    S.items.push(step);
    emitir("paso_fin", { sesion: S.id, paso: pasoPublico(step) });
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
  function pasoPublico(step) {
    var o = JSON.parse(JSON.stringify({ n: step.n, fase: step.fase, item: step.item, conds: step.conds, carga: step.carga, t_inicio: step.t_inicio, t_fin: step.t_fin, m: step.m || null,
      r: step.r ? { texto: step.r.texto || "", say_again: step.r.say_again || 0, latencia_ms: step.r.latencia_ms, pausas: step.r.pausas || [], opcion: step.r.opcion, tarea_doble: step.r.tarea_doble || null, confianza: step.r.confianza } : null }));
    o.audio = !!(S && S.audios && S.audios[step.n]);
    return o;
  }''')
rep('''    if (Q.get("auto") === "1" && modo === "escribir") setTimeout(''', '''    if ((Q.get("auto") === "1" || S.demoVivo) && modo === "escribir") setTimeout(''')
rep('''      if (Q.get("auto") === "1") setTimeout(function () { done(''', '''      if (Q.get("auto") === "1" || S.demoVivo) setTimeout(function () { done(''')
rep('''    S = nuevaSesion(cfg, false); S.audios = {};
    var pick = Picker(cfg), total = cfg.duracion_min * 60000, n = 0;''', '''    S = nuevaSesion(cfg, !!(cfg.demoVivo)); S.audios = {}; S.demoVivo = !!cfg.demoVivo; S.origen = PART ? "participante" : "lab";
    emitir("sesion_inicio", { sesion: S.id, inicio_unix_ms: S.inicio_unix_ms, config: cfg, demo: S.demo, alias: datos.piloto.alias || "", transcripcion: T.modo });
    var tickEstado = PART ? setInterval(function () { if (!S || S.estado !== "corriendo") return; emitir("reloj", { sesion: S.id, t: Math.round(performance.now() - S.t0), estado: $("#s-estado").textContent, fase: $("#s-fase").textContent, num: $("#s-num").textContent }); }, 1000) : null;
    var pick = Picker(cfg), total = cfg.duracion_min * 60000, n = 0;''')
rep('''    clearInterval(reloj);
    S.duracion_real_ms''', '''    clearInterval(reloj); if (tickEstado) clearInterval(tickEstado);
    S.duracion_real_ms''')
rep('''  function terminar() {
    S.estado = "terminada";''', '''  function terminar() {
    S.estado = "terminada";
    if (PART) { terminarParticipante(); return; }''')
rep('''  // ------------------------------------------------------------------ análisis''', r'''  /* Pantalla del participante: no muestra resultados de estrés. Guarda la sesión igual que el laboratorio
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

  // ------------------------------------------------------------------ análisis''')
rep('''  window.PALAS_LAB = { analizar: analizar, get S() { return S; } };''', '''  window.PALAS_LAB = { analizar: analizar, construirPerfil: construirPerfil, pintarReporte: pintarReporte, sesionDemo: function (cfg) { sesionDemo(cfg || leerConfigSeguro()); }, leerConfig: function () { return leerConfigSeguro(); }, byId: byId,
    nombres: { est: NOMBRE_EST, hab: NOMBRE_HAB, cat: NOMBRE_CAT, tipo: TIPO_NOMBRE }, correrSesion: correrSesion, get S() { return S; }, datos: function () { return datos; }, terminada: function () { return S && S.estado !== "corriendo"; } };
  function leerConfigSeguro() { try { return leerConfig(); } catch (e) { return { duracion_min: 3, exposicion: JSON.parse(JSON.stringify(datos.exposicion)), seg_por_item_aprox: 30, sensor: "ninguno" }; } }''')
# marcas del analista y parar desde fuera
rep('''  $("#s-parar").addEventListener("click", function () { if (S) { S.estado = "detenida"; R.detener(); soltarListo(); } });''', '''  $("#s-parar").addEventListener("click", function () { if (S) { S.estado = "detenida"; R.detener(); soltarListo(); } });
  window.PALAS_LAB_CONTROL = {
    parar: function () { if (S && S.estado === "corriendo") { S.estado = "detenida"; R.detener(); soltarListo(); return true; } return false; },
    marcar: function (nota) { if (!S || S.estado !== "corriendo") return null; S.marcas = S.marcas || []; var m = ev("marca", { nota: nota || "" }); S.marcas.push(m); return m; }
  };''')
open(p, 'w').write(s)
print('ok')
