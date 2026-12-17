/* Pruebas de FSRS (mayday-app/js/repaso.js) y de las cinco medidas (compartido/areas-ingles.js).
   Datos sintéticos SOLO para probar el código: no son de pilotos. node tools/test_repaso_areas.js */
const fs = require("fs"), path = require("path"), assert = require("assert");
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
globalThis.window = globalThis; globalThis.REPASO_SIN_AZAR = true;
const raiz = path.join(__dirname, "..");
eval(fs.readFileSync(raiz + "/vendor/fsrs/ts-fsrs.umd.js", "utf8"));
if (!globalThis.FSRS && typeof module !== "undefined" && module.exports && module.exports.fsrs) globalThis.FSRS = module.exports;
eval(fs.readFileSync(raiz + "/mayday-app/js/repaso.js", "utf8"));
eval(fs.readFileSync(raiz + "/compartido/areas-ingles.js", "utf8"));
const R = globalThis.Repaso, A = globalThis.AreasIngles;
let ok = 0; function t(n, f) { f(); ok++; console.log("ok  " + n); }

t("FSRS disponible", () => assert.ok(R.disponible));
const d0 = new Date("2026-12-01T10:00:00Z");
t("tarjeta nueva: S, D, estado, reps", () => {
  const r = R.registrar("readback", "rb_01", 85, d0, { categoria: "heading", frase: "Turn left heading 270" });
  assert.ok(r.S > 0 && r.D >= 1 && r.D <= 10, "S y D");
  const e = R.estado("readback", "rb_01", d0); assert.strictEqual(e.reps, 1); assert.strictEqual(e.lapses, 0); assert.strictEqual(e.categoria, "heading");
});
t("Good repetido alarga el intervalo", () => {
  let fecha = new Date(d0), prev = 0;
  for (let i = 0; i < 4; i++) { const e = R.estado("readback", "rb_01", fecha); fecha = new Date(e.due); const r = R.registrar("readback", "rb_01", 85, fecha, { categoria: "heading" }); assert.ok(r.dias >= prev, "intervalo no baja"); prev = r.dias; }
  assert.ok(prev >= 3, "intervalo de días: " + prev);
});
t("Again cuenta un olvido y baja S", () => {
  const e = R.estado("readback", "rb_01"); const f = new Date(new Date(e.due).getTime() + 864e5);
  const r = R.registrar("readback", "rb_01", 20, f, { categoria: "heading" }); const e2 = R.estado("readback", "rb_01", f);
  assert.strictEqual(e2.lapses, 1); assert.ok(r.S < e.S, "S baja");
});
t("R(t) baja con el tiempo", () => {
  const e = R.estado("readback", "rb_01"); const base = new Date(e.due);
  const r1 = R.recuerdo("readback", "rb_01", new Date(base.getTime() - 864e5)), r2 = R.recuerdo("readback", "rb_01", new Date(base.getTime() + 20 * 864e5));
  assert.ok(r1 > r2, r1 + " > " + r2);
});
t("registros de olvido con días y R predicha", () => { const L = R.registros(); assert.ok(L.length >= 4); assert.ok(L.every(x => x.dias > 0 && x.r_pred != null)); assert.ok(L.some(x => !x.recordo)); });
t("sembrar prioridades: vencen ya y salen primero", () => {
  const n = R.sembrar([{ hab: "readback", item: "rb_09", categoria: "frequency", prioridad: 1 }, { hab: "readback", item: "rb_10", categoria: "squawk", prioridad: 2 }], d0, "perfil-x");
  assert.strictEqual(n, 2); const p = R.pendientes("readback", d0); assert.strictEqual(p[0].item, "rb_09"); assert.ok(p[0].nueva);
  assert.strictEqual(R.sembrar([{ hab: "readback", item: "rb_09", prioridad: 1 }], d0, "perfil-x"), 0);
});
t("exportar / importar conserva S, D y repasos", () => {
  const x = JSON.parse(JSON.stringify(R.exportar())); const c = x.tarjetas.find(t => t.clave === "readback:rb_01");
  for (const k in mem) delete mem[k];
  assert.ok(R.importar(x) >= 3); const e = R.estado("readback", "rb_01"); assert.strictEqual(e.reps, c.reps); assert.strictEqual(e.lapses, c.lapses); assert.ok(Math.abs(e.S - c.S) < 1e-9);
  assert.strictEqual(R.registros().length, x.registros.length);
});
t("retención por categoría cambia el intervalo", () => {
  for (const k in mem) delete mem[k];
  R.registrar("readback", "a", 85, d0, { categoria: "c1" }); const e = R.estado("readback", "a"); const f = new Date(e.due);
  const g1 = R.registrar("readback", "a", 85, f, { categoria: "c1" }).dias;
  for (const k in mem) delete mem[k]; R.ajustarRetencion({ c1: 0.95 });
  R.registrar("readback", "a", 85, d0, { categoria: "c1" }); const e2 = R.estado("readback", "a"); const g2 = R.registrar("readback", "a", 85, new Date(e2.due), { categoria: "c1" }).dias;
  assert.ok(g2 <= g1, g2 + " <= " + g1);
});

// ---- cinco medidas
const rec = (o) => Object.assign({ estres: false, nivel: 0, puntaje: 80, comprension: 80, latencia_ms: 2000, titubeos: 0, criticos: [], estatica: 0, cortes: 0, voz: "EE. UU." }, o);
const recs = [
  rec({ frase: "readback", puntaje: 90, criticos: [{ tipo: "altitude", estado: "correcto" }, { tipo: "heading", estado: "correcto" }] }),
  rec({ frase: "readback", puntaje: 88, criticos: [{ tipo: "frequency", estado: "correcto" }] }),
  rec({ frase: "readback", estres: true, nivel: 2, puntaje: 60, estatica: 2, comprension: 60, criticos: [{ tipo: "frequency", estado: "incorrecto" }, { tipo: "altitude", estado: "correcto" }], voz: "India" }),
  rec({ frase: "readback", estres: true, nivel: 3, puntaje: 55, estatica: 3, cortes: 1, comprension: 40, criticos: [{ tipo: "frequency", estado: "faltante" }, { tipo: "squawk", estado: "incorrecto" }], voz: "India" }),
  rec({ frase: "llano", puntaje: 60, latencia_ms: 5000, titubeos: 3 }), rec({ frase: "llano", puntaje: 55, latencia_ms: 4800, titubeos: 2 }),
  rec({ frase: "llano", estres: true, nivel: 2, puntaje: 40, latencia_ms: 7000 }), rec({ frase: "llano", estres: true, nivel: 2, puntaje: 45 }),
];
t("(a) caída por tipo de frase", () => { const c = A.caidaEstres(recs); const rb = c.filas.find(f => f.tipo === "readback"); assert.strictEqual(rb.calma, 89); assert.ok(rb.delta <= -30); assert.strictEqual(rb.lectura, "caída clara"); assert.ok(c.mayor_caida); });
t("(b) números: frecuencia falla más y el error sube con el nivel", () => { const n = A.numeros(recs); assert.strictEqual(n.falla_mas, "frequency"); const f = n.filas.find(x => x.tipo === "frequency"); assert.strictEqual(f.tasa_error, 67); assert.ok(n.sube_con_estres > 0); });
t("(c) llano contra fraseología revela la traba", () => { const l = A.llanoVsFraseologia(recs); assert.ok(l.brecha >= 15); assert.strictEqual(l.lectura, "se traba fuera del guion"); });
t("(d) señal: umbral y voz más difícil", () => { const s = A.senal(recs); assert.strictEqual(s.umbral_degradacion, null); const s2 = A.senal(recs.concat([rec({ frase: "readback", estatica: 2, comprension: 50, voz: "India" })])); assert.strictEqual(s2.umbral_estatica, 2); assert.strictEqual(s2.voz_mas_dificil, "India"); });
t("(e) curva de olvido: categoría que se olvida más rápido", () => {
  const regs = []; for (let i = 0; i < 8; i++) { regs.push({ clave: "n" + i, cat: "numeros", dias: 1 + i % 3, recordo: i % 2 === 0, r_pred: 0.9 }); regs.push({ clave: "r" + i, cat: "rodaje", dias: 1 + i % 3, recordo: true, r_pred: 0.9 }); }
  const o = A.olvido(regs); assert.strictEqual(o.olvida_mas_rapido, "numeros"); const n = o.por_categoria.find(c => c.categoria === "numeros");
  assert.ok(n.estabilidad_dias < o.por_categoria.find(c => c.categoria === "rodaje").estabilidad_dias); assert.ok(o.retencion_por_categoria.numeros > 0.9 && o.retencion_por_categoria.numeros <= 0.95);
  assert.ok(A.svgCurva(o).indexOf("<polyline") > 0);
});
t("(e) entre sesiones del laboratorio", () => {
  const prev = [{ sesion: "s1", fecha: "2026-12-01T10:00:00Z", piloto: "p", items: [{ clave: "L01", cat: "numeros", puntaje: 90 }, { clave: "L05", cat: "rodaje", puntaje: 80 }] }];
  const r = A.registrosEntreSesiones(prev, { sesion: "s2", fecha: "2026-12-04T10:00:00Z", piloto: "p", items: [{ clave: "L01", cat: "numeros", puntaje: 50 }, { clave: "L05", cat: "rodaje", puntaje: 85 }] });
  assert.strictEqual(r.length, 2); assert.strictEqual(r[0].dias, 3); assert.strictEqual(r[0].recordo, false);
});
t("umbrales editables desde CALIBRACION_INGLES", () => { localStorage.setItem("CALIBRACION_INGLES", JSON.stringify({ umbrales: { brecha_llano: 50, latencia_llano: 9 } })); assert.strictEqual(A.llanoVsFraseologia(recs).lectura, "sin brecha clara"); localStorage.removeItem("CALIBRACION_INGLES"); });
t("hallazgos sin «diagnóstico»", () => { const h = A.hallazgos(A.todo(recs, [])); assert.ok(h.length >= 2); assert.ok(!/diagn/i.test(JSON.stringify(h))); });
console.log("\n" + ok + " pruebas bien");

// ---- caída con dificultad equivalente
t("(a') caída equivalente compara solo misma dificultad", () => {
  const rs = [
    { frase: "readback", dificultad: "easy", estres: false, puntaje: 90 }, { frase: "readback", dificultad: "easy", estres: false, puntaje: 86 },
    { frase: "readback", dificultad: "easy", estres: true, puntaje: 70 }, { frase: "readback", dificultad: "hard", estres: true, puntaje: 40 },
    { frase: "readback", dificultad: "hard", estres: true, puntaje: 42 }, { frase: "llano", dificultad: "medium", estres: false, puntaje: 60 }, { frase: "llano", dificultad: "medium", estres: true, puntaje: 50 }];
  const c = A.caidaEquivalente(rs);
  // easy: 70 - 88 = -18 (peso 1); medium llano: -10 (peso 1); hard no tiene calma -> no cuenta
  assert.strictEqual(c.delta, -14); assert.strictEqual(c.pares_usados, 2); assert.strictEqual(c.lectura, "caída clara");
  const ingenua = A.caidaEstres(rs.map(r => Object.assign({}, r))).filas.find(f => f.tipo === "readback").delta; assert.ok(ingenua < c.delta, "la comparación ingenua exagera: " + ingenua);
});
console.log("pruebas de caída equivalente bien");
