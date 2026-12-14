from PIL import Image, ImageDraw
import math
def hacer(path, size, bg, fg, maskable=False):
    im = Image.new("RGBA", (size, size), bg if maskable else (0,0,0,0)); d = ImageDraw.Draw(im)
    if not maskable: d.rounded_rectangle([0,0,size-1,size-1], radius=int(size*0.22), fill=bg)
    s = size/32.0; pts=[]
    pad = 0.18 if maskable else 0
    for i in range(101):
        t=i/100; x=8+16*t; y=20-8*math.sin(math.pi*2*t)*(1 if t<0.5 else 1)
        # wave like M8 20c3-8 6-8 8 0s5 8 8 0
        y = 16 - 4.5*math.sin(2*math.pi*t)
        cx = size/2 + (x-16)*s*(1-pad); cy = size/2 + (y-16)*s*(1-pad)
        pts.append((cx,cy))
    d.line(pts, fill=fg, width=max(2,int(2.6*s*(1-pad))), joint="curve")
    r=int(1.3*s*(1-pad))
    for p in (pts[0],pts[-1]): d.ellipse([p[0]-r,p[1]-r,p[0]+r,p[1]+r], fill=fg)
    im.save(path)
import os
for app, bg in (("mayday-app",(31,77,69,255)),("palas-lab",(42,12,12,255))):
    os.makedirs("/workspace/mayday/prototipo/%s/icons/app" % app, exist_ok=True)
    fg=(245,243,238,255)
    for n in (192,512):
        hacer("/workspace/mayday/prototipo/%s/icons/app/icon-%d.png" % (app,n), n, bg, fg)
    hacer("/workspace/mayday/prototipo/%s/icons/app/maskable-512.png" % app, 512, bg, fg, True)
    hacer("/workspace/mayday/prototipo/%s/icons/app/apple-180.png" % app, 180, bg, fg, True)
print("ok")
