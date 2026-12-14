# Iconos de la app v3: pantalla de radio COM (negro) con «COM» ámbar sobre placa gris carbón.
from PIL import Image, ImageDraw, ImageFont
import os
F = "/usr/share/fonts/truetype/sand-box/google/IBM Plex Mono/IBMPlexMono-SemiBold.ttf"
def hacer(path, size, maskable=False, texto="COM"):
    im = Image.new("RGBA", (size, size), (27, 31, 35, 255)); d = ImageDraw.Draw(im)
    if not maskable:
        m = Image.new("L", (size, size), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.18), fill=255)
        im.putalpha(m); d = ImageDraw.Draw(im)
    k = 0.78 if maskable else 1.0
    w, h = size * 0.72 * k, size * 0.40 * k
    x0, y0 = (size - w) / 2, (size - h) / 2
    d.rounded_rectangle([x0, y0, x0 + w, y0 + h], radius=int(size * 0.03), fill=(11, 12, 13, 255), outline=(58, 66, 74, 255), width=max(1, size // 96))
    f = ImageFont.truetype(F, int(h * 0.62))
    bb = d.textbbox((0, 0), texto, font=f)
    d.text(((size - (bb[2] - bb[0])) / 2 - bb[0], (size - (bb[3] - bb[1])) / 2 - bb[1]), texto, font=f, fill=(242, 169, 59, 255))
    im.save(path)
base = "/workspace/mayday/prototipo/"
for app, texto in (("mayday-app", "COM"), ("palas-lab", "LAB")):
    p = base + app + "/icons/app/"
    os.makedirs(p, exist_ok=True)
    for n in (192, 512): hacer(p + "icon-%d.png" % n, n, texto=texto)
    hacer(p + "maskable-512.png", 512, True, texto)
    hacer(p + "apple-180.png", 180, True, texto)
print("ok")
