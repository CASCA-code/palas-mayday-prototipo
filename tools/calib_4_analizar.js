// calib_4_analizar.js — calibración del puntaje contra transcripciones humanas de ATCO2 (test 1 h).
// Uso: node tools/calib_4_analizar.js  → escribe datos_calibracion/calibracion_resultados.json e imprime el resumen.
const fs = require("fs"), path = require("path");
global.window = {}; eval(fs.readFileSync(path.join(__dirname, "../mayday-app/js/puntaje.js"), "utf8"));
const P = window.Puntaje, D = "/workspace/mayday/datos_calibracion";
const meta = JSON.parse(fs.readFileSync(D + "/atco2_meta.json"));
const modelos = { "whisper tiny.en (el del teléfono)": "asr_tiny.en.json", "whisper small": "asr_small.json", "tiny.en afinado ATCO2 (opción ATC)": "asr_atc_tiny.json" };
const asr = {}; for (const [k, f] of Object.entries(modelos)) if (fs.existsSync(D + "/" + f)) asr[k] = JSON.parse(fs.readFileSync(D + "/" + f));
const isNum = t => /^\d+(\.\d+)?$/.test(t);
function crit(tokens) {
  const c = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i], n = tokens[i + 1], n2 = tokens[i + 2];
    if (t === "heading" && isNum(n)) c.push({ tipo: "heading", valor: n });
    else if ((t === "fl" || (t === "level" && tokens[i - 1] === "flight")) && isNum(n)) c.push({ tipo: "altitude", valor: "FL" + n });
    else if (["climb", "descend", "maintain", "climbing", "descending", "altitude"].includes(t) && isNum(n)) c.push({ tipo: "altitude", valor: n });
    else if (["climb", "descend", "maintain", "climbing", "descending"].includes(t) && n === "to" && isNum(n2)) c.push({ tipo: "altitude", valor: n2 });
    else if (t === "qnh" && isNum(n)) c.push({ tipo: "qnh", valor: n });
    else if (t === "squawk" && isNum(n)) c.push({ tipo: "squawk", valor: n });
    else if (t === "runway" && isNum(n)) c.push({ tipo: "runway", valor: n + ((n2 === "left" || n2 === "right") ? n2[0] : "") });
    else if (isNum(t) && t.includes(".") && parseFloat(t) >= 108 && parseFloat(t) <= 137) c.push({ tipo: "frequency", valor: t });
  }
  const vistos = new Set(); return c.filter(x => { const k = x.tipo + x.valor; if (vistos.has(k)) return false; vistos.add(k); return true; });
}
function wer(ref, hyp) {
  const n = ref.length, m = hyp.length; if (!n) return null;
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) { const cur = [i]; for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ref[i - 1] === hyp[j - 1] ? 0 : 1)); prev = cur; }
  return prev[m] / n;
}
function kappa(pares) { // [[a,b]] booleanos
  const n = pares.length; if (!n) return null;
  const po = pares.filter(([a, b]) => a === b).length / n;
  const pa = pares.filter(([a]) => a).length / n, pb = pares.filter(([, b]) => b).length / n;
  const pe = pa * pb + (1 - pa) * (1 - pb); return pe === 1 ? 1 : (po - pe) / (1 - pe);
}
function pearson(x, y) { const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); }
const r3 = x => x == null ? null : Math.round(x * 1000) / 1000;
// pares instrucción (A, controlador) → colación (G, piloto) consecutivos en la misma grabación
const info = meta.map(x => { const m = x.id.match(/^(.*)-([A-Z])__(\d+)-(\d+)$/); return { ...x, base: m ? m[1] : x.id, hab: m ? m[2] : "?", ini: m ? +m[3] : 0, fin: m ? +m[4] : 0 }; });
const porBase = {}; info.forEach(x => (porBase[x.base] = porBase[x.base] || []).push(x));
const pares = [];
Object.values(porBase).forEach(l => { l.sort((a, b) => a.ini - b.ini); for (let k = 0; k + 1 < l.length; k++) if (l[k].hab === "A" && l[k + 1].hab !== "A") { const c = crit(P.normalize(l[k].texto)); if (c.length) pares.push({ a: l[k], g: l[k + 1], crit: c }); } });
const res = { fecha: new Date().toISOString(), n_frases: meta.length, n_pares_con_datos_criticos: pares.length, hablantes: [...new Set(info.map(x => x.hab))], modelos: {} };
for (const [nom, A] of Object.entries(asr)) {
  const w = [], numTot = { ok: 0, n: 0 };
  meta.forEach(x => { const ref = P.normalize(x.texto), hyp = P.normalize(A[x.i] || ""); const e = wer(ref, hyp); if (e != null) w.push(e);
    const c = crit(ref); if (c.length) { P.checkCritical(hyp, c).forEach(v => { numTot.n++; if (v.estado === "correcto") numTot.ok++; }); } });
  // veredicto por dato crítico de la colación: transcripción humana vs. ASR
  const veredictos = [], sh = [], sa = [];
  pares.forEach(p => {
    const vh = P.checkCritical(P.normalize(p.g.texto), p.crit), va = P.checkCritical(P.normalize(A[p.g.i] || ""), p.crit);
    vh.forEach((v, k) => veredictos.push([v.estado === "correcto", va[k].estado === "correcto"]));
    sh.push(P.weightedReadback(p.a.texto, P.normalize(p.g.texto), p.crit)); sa.push(P.weightedReadback(p.a.texto, P.normalize(A[p.g.i] || ""), p.crit));
  });
  const acuerdo = veredictos.filter(([a, b]) => a === b).length / veredictos.length;
  const fn = veredictos.filter(([a, b]) => a && !b).length, fp = veredictos.filter(([a, b]) => !a && b).length;
  res.modelos[nom] = {
    wer_medio: r3(w.reduce((a, b) => a + b, 0) / w.length), wer_mediana: r3(w.slice().sort((a, b) => a - b)[Math.floor(w.length / 2)]),
    datos_criticos_reconocidos: { aciertos: numTot.ok, total: numTot.n, pct: r3(numTot.ok / numTot.n) },
    colacion: { datos_criticos_juzgados: veredictos.length, acuerdo_pct: r3(acuerdo), kappa_cohen: r3(kappa(veredictos)),
      humano_bien_asr_mal: fn, humano_mal_asr_bien: fp, humano_pct_correctos: r3(veredictos.filter(([a]) => a).length / veredictos.length),
      puntaje_readback: { n: sh.length, media_humano: r3(sh.reduce((a, b) => a + b, 0) / sh.length), media_asr: r3(sa.reduce((a, b) => a + b, 0) / sa.length), error_abs_medio: r3(sh.reduce((s, v, i) => s + Math.abs(v - sa[i]), 0) / sh.length), pearson_r: r3(pearson(sh, sa)) } }
  };
}
fs.writeFileSync(D + "/calibracion_resultados.json", JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
