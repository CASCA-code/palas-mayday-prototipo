# Captura inicio + ejercicio (390x844) de cada estilo y los pone lado a lado. Uso: python3 tools/capturas_estilos.py [base_url]
import sys
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
P = "/workspace/mayday/prototipo/"
F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
nombres = {"A": "A · Editorial", "B": "B · Bloque de color", "C": "C · Reproductor de audio"}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("requestfailed", lambda r: errs.append("fallo: " + r.url))
    for k in "ABC":
        rutas = []
        for pag, nom in (("index.html", "inicio"), ("ejercicio.html", "ejercicio")):
            pg.goto(BASE + "estilos/%s/%s" % (k, pag)); pg.wait_for_timeout(900)
            pg.evaluate("document.fonts.ready")
            r = "/tmp/estilo_%s_%s.png" % (k, nom); pg.screenshot(path=r); rutas.append(r)
            alto = pg.evaluate("document.querySelector('.tel').scrollHeight"); print(k, nom, "alto", alto)
        a, c = [Image.open(r).convert("RGB") for r in rutas]
        W, H = a.width, a.height
        hoja = Image.new("RGB", (W * 2 + 48, H + 72), (28, 28, 30)); d = ImageDraw.Draw(hoja)
        d.text((16, 18), nombres[k] + "  ·  inicio", font=F, fill=(235, 235, 235))
        d.text((W + 48, 18), nombres[k] + "  ·  ejercicio", font=F, fill=(235, 235, 235))
        hoja.paste(a, (0, 72)); hoja.paste(c, (W + 48, 72))
        hoja.save(P + "capturas/estilo_%s.png" % k)
    print("errores:", errs)
    b.close()
