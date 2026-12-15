p='palas-lab/js/analista.js'; s=open(p).read()
def rep(a,b):
    global s
    assert a in s, a[:70]
    s=s.replace(a,b,1)
# fusion continua: escalones mantienen el último valor del reactivo hasta el siguiente; continuo interpola
rep('''  function enT(serie, t, escalon) {
    if (!serie || !serie.length) return null;
    if (escalon) { for (var i = 0; i < serie.length; i++) if (t >= serie[i].t0 && t <= serie[i].t1) return serie[i].v; return null; }''',
'''  function enT(serie, t, escalon) {
    if (!serie || !serie.length) return null;
    if (escalon) {
      var ult = null;
      for (var i = 0; i < serie.length; i++) { if (t >= serie[i].t0) ult = serie[i]; else break; }
      if (!ult || t > ult.t1 + 15000) return null;
      return ult.v;
    }''')
rep('''    var T = durTotal(), paso = 1000, out = [];
    for (var t = 0; t <= T; t += paso) {''', '''    var T = A.terminada ? durTotal() : Math.max(A.tAhora, 1000), paso = 1000, out = [];
    if (!A.terminada && !A.sesion) T = durTotal();
    for (var t = 0; t <= T; t += paso) {''')
rep('''  function durTotal() {
    if (A.sesionObj && A.terminada && A.sesionObj.duracion_real_ms) return A.sesionObj.duracion_real_ms;''', '''  function durTotal() {
    if (A.sesionObj && A.terminada && A.sesionObj.duracion_real_ms) return A.sesionObj.duracion_real_ms;
    if (A.sesion && !A.terminada) return Math.max(A.config && A.config.duracion_min ? A.config.duracion_min * 60000 : 0, A.tAhora, 60000);''')
# bandas: carriles por tipo con etiqueta a la izquierda, dentro de la franja superior
rep('''  function bandas(L, R, y, h, etiquetas) {
    var o = [];
    ESTIMULOS.forEach(function (c) {''', '''  var CARRIL = 9;
  function bandas(L, R, y, h, etiquetas) {
    var o = [];
    if (etiquetas) ESTIMULOS.forEach(function (c, k) { o.push('<text x="' + (L - 6) + '" y="' + (y + k * CARRIL + 8) + '" class="ax" text-anchor="end">' + esc(ABREV[c]) + "</text>"); });
    ESTIMULOS.forEach(function (c, k) {''')
rep('''        o.push('<rect x="' + x0.toFixed(1) + '" y="' + y + '" width="' + Math.max(2, x1 - x0).toFixed(1) + '" height="' + h + '" fill="' + COLOR_EST[c] + '" opacity="0.13"/>');
        if (etiquetas && x1 - x0 > 34) o.push('<text x="' + (x0 + 4).toFixed(1) + '" y="' + (y + 13) + '" class="banda-txt" fill="' + COLOR_EST[c] + '">' + esc(NOMBRE_EST[c]) + "</text>");''',
'''        if (etiquetas) o.push('<rect x="' + x0.toFixed(1) + '" y="' + (y + k * CARRIL + 1) + '" width="' + Math.max(2, x1 - x0).toFixed(1) + '" height="' + (CARRIL - 2) + '" rx="2" fill="' + COLOR_EST[c] + '" opacity="0.85"><title>' + esc(NOMBRE_EST[c]) + "</title></rect>");
        o.push('<rect x="' + x0.toFixed(1) + '" y="' + (etiquetas ? y + ESTIMULOS.length * CARRIL + 6 : y) + '" width="' + Math.max(2, x1 - x0).toFixed(1) + '" height="' + (etiquetas ? h - ESTIMULOS.length * CARRIL - 6 : h) + '" fill="' + COLOR_EST[c] + '" opacity="0.09"/>');''')
rep('''  var COLOR_EST = {''', '''  var ABREV = { ruido: "Ruido", alarma: "Alarmas", saturacion: "Frec. saturada", velocidad: "Habla rápida", acento: "Acentos", doble_tarea: "Tarea doble", presion: "Presión" };
  var COLOR_EST = {''')
# zonas sin eventos de puntero; clic en el svg
rep('''o.push('<rect class="zona" data-paso="' + p.n + '"''', '''o.push('<rect class="zona" pointer-events="none" data-paso="' + p.n + '"''')
# fusion linea mas visible: suavizado ligero de 3 s para lectura (se informa)
open(p,'w').write(s)
print('ok')
