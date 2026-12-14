p='tools/probar_rediseno.py'; s=open(p).read()
a='''        print("hoja:", await cerrar_hojas(page))'''
b='''        if await page.query_selector(".hoja [data-aviso]"):
            await page.screenshot(path=OUT + "despues_app_consentimiento.png")
            print("hoja texto:", " ".join((await page.text_content(".hoja")).split())[:900])
            await page.check(".hoja [data-aviso]"); await page.check(".hoja [data-audio]")
        print("hoja:", await cerrar_hojas(page))'''
assert a in s; s=s.replace(a,b); open(p,'w').write(s)
