/* ingles-reporte.js — dibuja en la pantalla del analista las cinco medidas de inglés bajo estrés
   (compartido/areas-ingles.js) y la curva de olvido que llega de la app de práctica. */
(function (G) {
  "use strict";
  var A = G.AreasIngles;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function v(x, suf) { return x == null ? '<span class="ni-nd">—</span>' : esc(x) + (suf || ""); }
  function barra(x, cls) { var w = x == null ? 0 : Math.max(0, Math.min(100, x)); return '<span class="ni-b"><span class="' + (cls || "") + '" style="width:' + w + '%"></span></span>'; }
  function lectura(t) { var cls = t === "caída clara" || t === "se traba fuera del guion" ? "ni-alerta" : (t === "faltan datos" ? "ni-nd" : ""); return '<span class="ni-lect ' + cls + '">' + esc(t) + "</span>"; }

  function bloqueCaida(c, eq) {
    return '<section class="ni-bloque"><h3>Caída con estímulos</h3><p class="nota">Inglés en calma contra con estímulos, por tipo de frase (0–100).</p><table class="ni-t"><thead><tr><th></th><th>Calma</th><th>Estímulos</th><th>Cambio</th><th></th></tr></thead><tbody>' +
      c.filas.map(function (f) { return "<tr><th>" + esc(f.nombre) + "</th><td>" + v(f.calma) + '<small> n ' + f.n_calma + "</small></td><td>" + v(f.estres) + '<small> n ' + f.n_estres + "</small></td><td class=\"ni-d" + (f.delta != null && f.delta < 0 ? " neg" : "") + "\">" + (f.delta == null ? v(null) : (f.delta > 0 ? "+" : "") + f.delta) + "</td><td>" + lectura(f.lectura) + "</td></tr>"; }).join("") + "</tbody></table>" +
      (eq ? '<p class="ni-pie">Con dificultad equivalente (mismo tipo de frase y misma dificultad): <b>' + (eq.delta == null ? "faltan datos" : (eq.delta > 0 ? "+" : "") + eq.delta + " puntos") + "</b> " + lectura(eq.lectura) + "</p>" : "") + "</section>";
  }
  function bloqueNumeros(n) {
    var niveles = n.por_nivel.map(function (p) { return p.nivel; });
    return '<section class="ni-bloque"><h3>Números y datos críticos</h3><p class="nota">Porcentaje de datos mal o faltantes, por tipo y por nivel de estímulo (0 = sin estímulo).</p><table class="ni-t"><thead><tr><th></th><th>Error</th>' +
      niveles.map(function (k) { return "<th>Nivel " + k + "</th>"; }).join("") + "</tr></thead><tbody>" +
      n.filas.filter(function (f) { return f.n; }).map(function (f) { return "<tr" + (f.tipo === n.falla_mas ? ' class="ni-peor"' : "") + "><th>" + esc(f.nombre) + "</th><td>" + v(f.tasa_error, " %") + "<small> " + f.errores + "/" + f.n + "</small></td>" +
        niveles.map(function (k) { var p = f.por_nivel.filter(function (q) { return q.nivel === k; })[0]; return "<td>" + (p ? p.tasa_error + " %<small> n " + p.n + "</small>" : v(null)) + "</td>"; }).join("") + "</tr>"; }).join("") +
      "</tbody></table>" + (n.falla_mas ? '<p class="ni-pie">El dato que más falla: <b>' + esc(A.NOMBRE_DATO[n.falla_mas]) + "</b>" + (n.sube_con_estres != null ? ". Del nivel más bajo al más alto el error cambia " + (n.sube_con_estres > 0 ? "+" : "") + n.sube_con_estres + " puntos." : ".") + "</p>" : '<p class="ni-pie nota">Sin datos críticos suficientes.</p>') + "</section>";
  }
  function bloqueLlano(l) {
    function col(g) { return "<td>" + v(g.puntaje) + "</td><td>" + (g.latencia_ms == null ? v(null) : (g.latencia_ms / 1000).toFixed(1) + " s") + "</td><td>" + v(g.titubeos) + "</td><td>" + v(g.ppm) + "</td><td>" + g.n + "</td>"; }
    return '<section class="ni-bloque"><h3>Inglés llano contra fraseología</h3><p class="nota">Fraseología: readback y relevos. Inglés llano: responder fuera del guion (fallas, médico, preguntas de ATC).</p><table class="ni-t"><thead><tr><th></th><th>Inglés</th><th>Latencia</th><th>Titubeos</th><th>Palabras/min</th><th>n</th></tr></thead><tbody>' +
      "<tr><th>Fraseología</th>" + col(l.fraseologia) + "</tr><tr><th>Inglés llano</th>" + col(l.llano) + "</tr></tbody></table>" +
      '<p class="ni-pie">' + lectura(l.lectura) + (l.brecha != null ? " Diferencia " + l.brecha + " puntos" + (l.latencia_veces ? ", latencia ×" + l.latencia_veces : "") + "." : "") + "</p></section>";
  }
  function bloqueSenal(s, u) {
    function filas(lista, etq) { return lista.map(function (p) { var bajo = p.comprension != null && p.comprension < u.comprension_senal; return '<div class="ni-fila"><span>' + esc(etq(p.nivel)) + "</span>" + barra(p.comprension, bajo ? "mal" : "") + "<b>" + v(p.comprension) + '</b><small>n ' + p.n + "</small></div>"; }).join(""); }
    return '<section class="ni-bloque"><h3>Comprensión con mala señal</h3><p class="nota">Comprensión de los datos (0–100) según la degradación del radio: estática 0–3 más cortes. La línea de corte es ' + u.comprension_senal + ".</p>" +
      filas(s.por_degradacion, function (k) { return k === 0 ? "Radio limpia" : "Degradación " + k; }) +
      (s.por_voz.length ? '<h4>Por voz</h4>' + filas(s.por_voz, function (k) { return k; }) : "") +
      '<p class="ni-pie">' + (s.umbral_degradacion != null ? "Desde degradación <b>" + s.umbral_degradacion + "</b> deja de entender lo suficiente." : "No se vio un punto de corte con estos datos.") + "</p></section>";
  }
  function bloqueOlvido(o, prog, nombreCat) {
    var ap = prog && prog.curva_olvido, h = '<section class="ni-bloque ni-ancho"><h3>Curva de olvido</h3>';
    h += '<p class="nota">Cuánto se recuerda según los días desde la última práctica. Líneas: curva FSRS ajustada por categoría; puntos: lo observado.</p><div class="ni-curvas">';
    h += '<div><h4>Entre sesiones del laboratorio</h4>' + (o && o.total.n ? A.svgCurva(o, { nombreCat: nombreCat, w: 420, h: 180 }) : '<p class="nota">Aparece cuando el mismo piloto vuelve al laboratorio.</p>') + "</div>";
    h += '<div><h4>Desde la app de práctica</h4>' + (ap && ap.total && ap.total.n ? A.svgCurva(ap, { nombreCat: nombreCat, w: 420, h: 180, dias: 14 }) + (ap.olvida_mas_rapido ? '<p class="ni-pie">Se olvida más rápido: <b>' + esc(nombreCat(ap.olvida_mas_rapido)) + "</b>.</p>" : "") : '<p class="nota">Llega con el avance de la app (repasos en días distintos).</p>') + "</div>";
    return h + "</div></section>";
  }
  function html(ai, prog, nombreCat) {
    nombreCat = nombreCat || function (c) { return c; };
    if (!ai) return '<p class="nota">Las medidas aparecen al terminar la sesión.</p>';
    var hs = A.hallazgos(ai, nombreCat);
    return (hs.length ? '<ul class="ni-hall">' + hs.map(function (x) { return "<li>" + esc(x.texto) + "</li>"; }).join("") + "</ul>" : '<p class="nota">No se ve una caída clara con estos datos.</p>') +
      '<div class="ni-grid">' + bloqueCaida(ai.caida_estres, ai.caida_equivalente) + bloqueNumeros(ai.numeros) + bloqueLlano(ai.llano_vs_fraseologia) + bloqueSenal(ai.senal, ai.umbrales) + bloqueOlvido(ai.olvido, prog, nombreCat) + "</div>";
  }
  G.PalasInglesReporte = { html: html };
})(window);
