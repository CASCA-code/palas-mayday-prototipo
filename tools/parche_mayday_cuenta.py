p='mayday-app/index.html'; s=open(p).read()
a='''    <h2>Conexión con PALAS</h2>
    <p class="nota">MAYDAY no guarda datos propios: tu desempeño es de PALAS. El laboratorio manda tu perfil y aquí regresa tu avance.</p>'''
assert a in s
s=s.replace(a, a+'''
    <div id="cuenta-slot"></div>
    <label class="chk"><input type="checkbox" id="h-cons-mayday"> Autorizo que MAYDAY lea mi perfil de áreas de oportunidad de mi cuenta PALAS.</label>
    <button class="sec" id="h-perfil-cuenta">Traer mi perfil de mi cuenta PALAS</button>''',1)
s=s.replace('<script src="js/banco.js"><\/script>','<script src="../compartido/palas-config.js"><\/script>\n<script src="../vendor/supabase/supabase.min.js"><\/script>\n<script src="../compartido/cuenta.js"><\/script>\n<script src="../compartido/cuenta-ui.js"><\/script>\n<script src="js/banco.js"><\/script>',1)
open(p,'w').write(s)

p='mayday-app/js/app.js'; s=open(p).read()
a='''    S.cur.voz = g;
    if (wsOn)'''
assert a in s
s=s.replace(a,'''    S.cur.voz = g;
    if (g.blob) { S.audios = S.audios || {}; S.audios[S.k + 1] = g.blob; }
    if (wsOn)''',1)
a='''  async function empezar() {
    R.init();'''
assert a in s
s=s.replace(a,'''  async function empezar() {
    if (window.PalasCuentaUI && !AUTO) await PalasCuentaUI.pedirConsentimiento("mayday-app");
    S_inicio_id = "m-" + Date.now().toString(36);
    R.init();''',1)
s=s.replace('''  var S = null;''','''  var S = null, S_inicio_id = null;''',1)
a='''    var bs = banderas(), prog = construirProgreso(bs);
    datos.ultimo_progreso = prog; guardar();'''
assert a in s
s=s.replace(a,'''    var bs = banderas(), prog = construirProgreso(bs);
    datos.ultimo_progreso = prog; guardar();
    if (window.PalasCuenta && S && S.audios) PalasCuenta.guardarGrabaciones(S_inicio_id || ("m-" + Date.now().toString(36)), S.audios, "mayday-app").catch(function () { });
    if (window.PalasCuenta) PalasCuenta.subirProgreso(prog).catch(function () { });''',1)
a='''  aplicarPerfil(perfil && !validarPerfil(perfil) ? perfil : null);
  pintarInicio();'''
assert a in s
s=s.replace(a,'''  aplicarPerfil(perfil && !validarPerfil(perfil) ? perfil : null);
  pintarInicio();
  if (window.PalasCuenta) {
    PalasCuenta.iniciar().then(function () {
      if (window.PalasCuentaUI) PalasCuentaUI.montar("mayday-app");
      var b = $("#h-perfil-cuenta");
      if (b) b.onclick = async function () {
        var m = $("#h-msg");
        if (PalasCuenta.modo() !== "supabase") { m.textContent = "Sin conexión con la cuenta PALAS. Usa «Leer perfil del laboratorio» o importa el archivo."; return; }
        if (!PalasCuenta.usuario()) { m.textContent = "Entra con tu cuenta PALAS primero."; return; }
        var chk = $("#h-cons-mayday");
        if (chk && chk.checked) await PalasCuenta.registrarConsentimiento("compartir_perfil_mayday", true, "mayday-app");
        var r = await PalasCuenta.maydayLeerPerfil();
        if (!r || r.error === "sin_consentimiento") { m.textContent = "Para traer tu perfil, marca la autorización de arriba."; return; }
        if (r.error === "sin_perfil") { m.textContent = "Tu cuenta PALAS todavía no tiene un perfil. Haz una sesión en el laboratorio."; return; }
        if (r.error) { m.textContent = "No pude leer el perfil: " + r.error; return; }
        r.contrato = r.contrato || "palas.perfil.v1";
        localStorage.setItem(K_PERFIL, JSON.stringify(r)); aplicarPerfil(r); pintarInicio(); $("#h-msg").textContent = "Perfil traído de tu cuenta PALAS.";
      };
    });
  }''',1)
open(p,'w').write(s)
print("done")
