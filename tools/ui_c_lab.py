p='palas-lab/lab.css'; s=open(p).read()
i=s.index('/* v3: mismo sistema visual')
s=s[:i]+'''/* estilo C (2026-12-15): misma paleta y tipografía que la app del teléfono. Oscuro casi monocromo, Hanken Grotesk, botón principal blanco en píldora. */
@font-face { font-family: "Hanken Grotesk"; src: url("../fonts/hanken.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }
:root { --bg: #0e0e10; --bg2: #1a1a1e; --card: #1a1a1e; --line: #2c2c32; --crema: #f4f4f2; --crema2: #9a9aa2; --bien: #6fcf97; --medio: #e3c27a; --mal: #f08a7a; --acento: #f4f4f2; --r: 16px; color-scheme: dark; }
body { font-family: "Hanken Grotesk", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-variant-numeric: tabular-nums; background: var(--bg); }
.marca { background: var(--bg); border-bottom: 1px solid var(--line); }
.logo { font-family: "Hanken Grotesk", system-ui, sans-serif; font-weight: 700; font-size: 20px; letter-spacing: .02em; }
h1, h2, .estado { font-family: "Hanken Grotesk", system-ui, sans-serif; font-weight: 600; letter-spacing: -.02em; }
h1 { font-size: 32px; } h2 { font-size: 19px; }
.estado { font-size: 30px; font-weight: 600; }
.estado.turno, .estado.grabando { color: var(--crema); }
input, select, textarea { background: var(--bg2); border-radius: 12px; border-color: var(--line); }
input:focus, select:focus, textarea:focus, button:focus-visible, a:focus-visible { outline-color: var(--crema); }
button, .sec, .pri { border-radius: 14px; }
.pri { background: var(--crema); color: #0e0e10; font-weight: 700; border-color: var(--crema); border-radius: 28px; box-shadow: none; }
.pri:hover { background: #fff; }
.sec { background: #242429; border-color: var(--line); border-radius: 24px; }
.fase, .chip, #i-exp span { border-radius: 999px; font-size: 13px; letter-spacing: 0; }
.s-card { background: var(--card); border: 0; border-radius: 24px; }
.s-barra { background: #2e2e34; } .s-barra span { background: var(--crema); }
.tarjeta { background: #efe9d8; color: #1d1c18; border: 0; border-left: 0; border-radius: 14px; }
.aviso { background: #1a1a1e; border-color: #2c2c32; color: var(--crema); border-radius: 14px; }
.doble { background: var(--bg2); border-color: var(--line); border-radius: var(--r); }
.dt-g { background: #242429; border-color: #3a3a42; }
.dt-zona { background: #55555e; }
.kpi { background: var(--card); border: 0; border-radius: 14px; }
.panel { background: var(--card); border: 0; border-radius: var(--r); }
.timeline .lane { fill: #1a1a1e; } .timeline .lane-l, .timeline .ax { fill: #9a9aa2; }
.timeline .grid { stroke: #2c2c32; } .timeline .instr { stroke: #f4f4f2; stroke-opacity: .18; }
.timeline .carga { fill: #f4f4f2; fill-opacity: .08; stroke: #f4f4f2; stroke-opacity: .3; }
.timeline .indice { stroke: #f08a7a; } .timeline .pt { fill: #f08a7a; }
.lg-carga { background: rgba(244,244,242,.2); } .lg-instr { background: rgba(244,244,242,.35); }
.fila { border-bottom-color: var(--line); }
.fila-b { background: #2e2e34; }
.op { background: #242429; border-color: transparent; border-radius: 16px; }
.items details { background: transparent; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; margin: 0; }
.items summary { padding: 10px 2px; }
.it-body { padding: 0 2px 12px; }
pre { background: var(--bg2); }
.cuenta-caja { background: var(--bg2); border-radius: 14px; padding: 12px 14px; margin: 8px 0; }
.velo { background: rgba(0,0,0,.65); }
.hoja { background: var(--bg2); color: var(--crema); border-radius: 24px; }
.hoja .pri { border-radius: 26px; }
'''
open(p,'w').write(s)
print('ok')
