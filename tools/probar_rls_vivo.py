import asyncio
from playwright.async_api import async_playwright
B = "https://casca-code.github.io/palas-mayday-prototipo/"
PW = open("/tmp/palas_test_pw.txt").read().strip()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True)
        page = await (await b.new_context()).new_page()
        await page.goto(B + "mayday-app/index.html"); await page.wait_for_timeout(2000)
        out = await page.evaluate("""async function(pw){ var sb = PalasCuenta.sb(); var r = await sb.auth.signInWithPassword({email:'otro.prueba@palas-prueba.invalid', password:pw}); if (r.error) return 'login ' + r.error.message;
          var res = {};
          for (const t of ['sesiones_lab','perfiles_oportunidad','progresos_mayday','grabaciones','verificaciones_identidad','consentimientos','perfiles_usuario']) { var q = await sb.from(t).select('*'); res[t] = q.error ? 'ERR ' + q.error.message : q.data.length; }
          var s = await sb.storage.from('palas-audio').list('405bf720-0c7e-4446-b4db-d6be4be51a8c'); res.storage_ajeno = s.error ? 'ERR ' + s.error.message : s.data.length;
          var d = await sb.storage.from('palas-audio').download('405bf720-0c7e-4446-b4db-d6be4be51a8c/x.webm'); res.descarga_ajena = d.error ? 'bloqueada' : 'PERMITIDA';
          var rp = await sb.rpc('mayday_leer_perfil'); res.rpc = JSON.stringify(rp.data || rp.error).slice(0,80);
          var up = await sb.from('perfiles_usuario').update({rol:'admin'}).eq('id', r.data.user.id).select(); res.subirse_a_admin = up.error ? 'bloqueado: ' + up.error.message.slice(0,60) : JSON.stringify(up.data).slice(0,80);
          await sb.auth.signOut(); return JSON.stringify(res); }""", PW)
        print(out)
        await b.close()
asyncio.run(main())
