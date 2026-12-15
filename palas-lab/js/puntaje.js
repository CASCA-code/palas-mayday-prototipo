/* puntaje.js — normaliza radiotelefonía y calcula métricas por reactivo.
   Port en JS de /workspace/mayday/readback/phraseology.py, ampliado. Las definiciones están en ../metricas.md.
   Este archivo existe en palas-lab/js y una copia en mayday-app/js. */
(function (G) {
  "use strict";
  var DIG = { zero: 0, oh: 0, one: 1, two: 2, three: 3, tree: 3, four: 4, five: 5, fife: 5, six: 6, seven: 7, eight: 8, nine: 9, niner: 9 };
  var TEENS = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  var TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  var FILLERS = ["uh", "um", "umm", "uhm", "er", "erm", "eh", "ehh", "ah", "ahh", "hmm", "mm", "mmm", "este", "eeh", "ehm"];
  var SPANISH = ["este", "pista", "rumbo", "nivel", "si", "bueno", "perdon", "perdón", "repita", "pues", "entonces", "motor", "humo", "fuego", "pasajero", "combustible", "ahorita", "okey", "oiga", "aeropuerto", "emergencia", "vamos", "tenemos", "favor", "gracias"];
  var SELFCORR = /\b(correction|i mean|sorry|no wait|disregard|negative i say again)\b/g;
  var STOP = ["the", "a", "an", "of", "to", "and", "on", "at", "for", "is", "are", "we", "you", "your", "with", "in", "via", "them", "they", "it", "that", "says", "please", "be"];
  var MITIGATED = /\b(need priority|we have (a |an )?(problem|issue|situation)|little problem|some problem|we are running out of fuel|low on fuel|if possible|when able)\b/;

  function pre(text) {
    var t = (" " + (text || "") + " ").toLowerCase();
    t = t.replace(/(\d),(\d{3})/g, "$1$2").replace(/(\d)\s*-\s*(?=\d)/g, "$1 ");
    t = t.replace(/[’']/g, " ").replace(/-/g, " ");
    t = t.replace(/(\d)\.(\d)/g, "$1DOT$2").replace(/[^\w\s]/g, " ").replace(/DOT/g, ".");
    t = t.replace(/\bfl(\d+)/g, "fl $1").replace(/\b(\d+)(l|r|c)\b/g, "$1 $2");
    t = t.replace(/\bmay\s+day\b/g, "mayday").replace(/\bmaydays\b/g, "mayday").replace(/\bpanpan\b/g, "pan pan").replace(/\bpan\s*pan\b/g, "pan pan");
    t = t.replace(/\bq\s+n\s+h\b/g, "qnh").replace(/\bflight\s+levels?\b/g, "fl").replace(/\bflightlevel\b/g, "fl");
    t = t.replace(/\baero\s+mexico\b/g, "aeromexico").replace(/\baeroméxico\b/g, "aeromexico").replace(/\bviva\s+aerobus\b/g, "viva");
    t = t.replace(/\balpha\b/g, "alfa").replace(/\bjuliet\b/g, "juliett");
    t = t.replace(/\bi\s+l\s+s\b/g, "ils").replace(/\bg\s+p\s+s\b/g, "gps");
    var toks = t.split(/\s+/).filter(Boolean), out = [];
    for (var i = 0; i < toks.length; i++) {
      var w = toks[i];
      if ((w === "point" || w === "dot") && i > 0 && i + 1 < toks.length && numVal(toks[i - 1]) && numVal(toks[i + 1])) { out.push("decimal"); continue; }
      if ((w === "double" || w === "triple") && i + 1 < toks.length && numVal(toks[i + 1]) && numVal(toks[i + 1]).k === "d") {
        var n = w === "double" ? 2 : 3; for (var k = 0; k < n; k++) out.push(toks[i + 1]); i++; continue;
      }
      out.push(w);
    }
    return out;
  }

  function numVal(tok) {
    if (tok in DIG) return { v: String(DIG[tok]), k: "d" };
    if (/^\d$/.test(tok)) return { v: tok, k: "d" };
    if (tok in TEENS) return { v: String(TEENS[tok]), k: "n" };
    if (tok in TENS) return { v: String(TENS[tok]), k: "t" };
    if (/^\d+(\.\d+)?$/.test(tok)) return { v: tok, k: "n" };
    return null;
  }

  /* Convierte palabras de números en números y une secuencias (four five two -> 452; one two four decimal three five -> 124.35). */
  function normalize(text) {
    var raw = pre(text), out = [], i = 0;
    while (i < raw.length) {
      var nv = numVal(raw[i]);
      if (!nv) { out.push(raw[i]); i++; continue; }
      var s = "", dotted = false;
      if (nv.k === "d" && raw[i + 1] === "hundred") {
        var hv = parseInt(nv.v, 10) * 100; i += 2;
        if (raw[i] === "and") i++;
        var a1 = i < raw.length ? numVal(raw[i]) : null;
        if (a1 && a1.k === "t") { hv += parseInt(a1.v, 10); i++; var a2 = i < raw.length ? numVal(raw[i]) : null; if (a2 && a2.k === "d") { hv += parseInt(a2.v, 10); i++; } }
        else if (a1 && (a1.k === "n" && a1.v.length <= 2)) { hv += parseInt(a1.v, 10); i++; }
        else if (a1 && a1.k === "d" && raw[i + 1] !== "hundred") { hv += parseInt(a1.v, 10); i++; }
        out.push(String(hv)); continue;
      }
      if (nv.k === "t") {
        var v = parseInt(nv.v, 10); i++;
        var nx = i < raw.length ? numVal(raw[i]) : null;
        if (nx && nx.k === "d" && nx.v !== "0") { v += parseInt(nx.v, 10); i++; }
        s = String(v);
      } else if (nv.k === "n") { s = nv.v; i++; if (s.indexOf(".") >= 0) dotted = true; }
      else {
        while (i < raw.length) {
          var q = numVal(raw[i]);
          if (q && q.k === "d") { s += q.v; i++; continue; }
          if (raw[i] === "decimal" && !dotted && s && i + 1 < raw.length && numVal(raw[i + 1])) { s += "."; dotted = true; i++; continue; }
          break;
        }
      }
      if (i < raw.length && raw[i] === "decimal" && !dotted && i + 1 < raw.length && numVal(raw[i + 1])) {
        i++; var dec = "";
        while (i < raw.length) { var q2 = numVal(raw[i]); if (q2 && (q2.k === "d" || (q2.k === "n" && !dec))) { dec += q2.v; i++; } else break; }
        s += "." + dec; dotted = true;
      }
      if (!dotted && i < raw.length && raw[i] === "thousand") {
        var n = parseInt(s, 10) * 1000; i++;
        var h = i + 1 < raw.length ? numVal(raw[i]) : null;
        if (h && h.k === "d" && raw[i + 1] === "hundred") { n += parseInt(h.v, 10) * 100; i += 2; }
        s = String(n);
      } else if (!dotted && i < raw.length && raw[i] === "hundred") { s = String(parseInt(s, 10) * 100); i++; }
      out.push(s);
    }
    return out;
  }

  function isNum(t) { return /^\d+(\.\d+)?$/.test(t); }
  function sameNum(a, b) {
    if (a === b) return true;
    if (isNum(a) && isNum(b) && a.indexOf(".") < 0 && b.indexOf(".") < 0) return parseInt(a, 10) === parseInt(b, 10);
    return false;
  }

  var KEYS = {
    altitude: ["fl", "maintain", "climb", "descend", "descending", "climbing", "feet", "level", "altitude", "passing"],
    heading: ["heading"], frequency: ["contact", "approach", "tower", "center", "frequency", "departure", "ground", "on"],
    squawk: ["squawk"], qnh: ["qnh"], runway: ["runway"], hold: ["short", "runway"], speed: ["speed", "knots"]
  };

  function valueTokens(c) {
    var v = String(c.valor).toLowerCase();
    if (c.tipo === "altitude" && /^fl/.test(v)) return ["fl", v.slice(2)];
    if (c.tipo === "runway" || c.tipo === "hold") { var m = v.match(/^(\d+)([lrc])?$/); if (m) return m[2] ? [m[1], { l: "left", r: "right", c: "center" }[m[2]]] : [m[1]]; }
    return normalize(v);
  }

  function findSeq(h, seq, from) {
    for (var i = from || 0; i <= h.length - seq.length; i++) {
      var ok = true;
      for (var j = 0; j < seq.length; j++) {
        var a = h[i + j], b = seq[j];
        if (!(a === b || sameNum(a, b) || (b === "left" && a === "l") || (b === "right" && a === "r"))) { ok = false; break; }
      }
      if (ok) return i;
    }
    return -1;
  }

  /* Revisa cada dato crítico: correcto / incorrecto (dijo otro valor en ese lugar) / faltante. */
  function checkCritical(heard, crit) {
    return crit.map(function (c) {
      var seq = valueTokens(c), st = "faltante", oido = null, pos = -1;
      if (c.tipo === "phrase" || c.tipo === "fix") {
        pos = findSeq(heard, normalize(c.valor));
        if (pos < 0 && c.valor === "go around") pos = findSeq(heard, ["going", "around"]);
        st = pos >= 0 ? "correcto" : "faltante";
      } else if (c.tipo === "callsign") {
        pos = findSeq(heard, seq);
        if (pos >= 0) st = "correcto";
        else { var p2 = findSeq(heard, [seq[seq.length - 1]]); var p3 = findSeq(heard, [seq[0]]); if (p3 >= 0 || p2 >= 0) { st = "incorrecto"; pos = Math.max(p2, p3); oido = p3 >= 0 ? (heard.slice(p3, p3 + 2).join(" ")) : null; } }
      } else {
        var target = c.tipo === "altitude" && seq[0] === "fl" ? seq.slice(1) : seq;
        pos = findSeq(heard, target);
        if (pos < 0 && c.tipo === "altitude" && seq[0] !== "fl") pos = findSeq(heard, seq);
        if (pos >= 0) st = "correcto";
        else {
          var ks = KEYS[c.tipo] || [];
          for (var i = 0; i < heard.length; i++) {
            if (ks.indexOf(heard[i]) >= 0) {
              for (var j = i + 1; j <= i + 3 && j < heard.length; j++) if (isNum(heard[j])) { st = "incorrecto"; oido = heard[j]; pos = j; break; }
              if (st === "incorrecto") break;
            }
          }
        }
      }
      return { tipo: c.tipo, valor: c.valor, estado: st, oido: oido, pos: pos };
    });
  }

  function lcsAlign(ref, hyp) {
    var n = ref.length, m = hyp.length, dp = [], i, j;
    for (i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--)
      dp[i][j] = (ref[i] === hyp[j] || sameNum(ref[i], hyp[j])) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    var matched = new Array(n).fill(false); i = 0; j = 0;
    while (i < n && j < m) {
      if (ref[i] === hyp[j] || sameNum(ref[i], hyp[j])) { matched[i] = true; i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
    }
    return matched;
  }

  /* Precisión de readback ponderada: palabras de datos críticos pesan 3, las demás 1. */
  function weightedReadback(refText, heard, crit) {
    var ref = normalize(refText).filter(function (t) { return FILLERS.indexOf(t) < 0; });
    var critToks = [];
    (crit || []).forEach(function (c) { valueTokens(c).forEach(function (t) { critToks.push(t); }); });
    var matched = lcsAlign(ref, heard), tot = 0, got = 0;
    ref.forEach(function (t, k) {
      var w = critToks.some(function (c) { return c === t || sameNum(c, t); }) ? 3 : 1;
      tot += w; if (matched[k]) got += w;
    });
    return tot ? Math.round(100 * got / tot) : 0;
  }

  function contentRecall(refText, heard) {
    var ref = normalize(refText).filter(function (t) { return STOP.indexOf(t) < 0 && FILLERS.indexOf(t) < 0; });
    if (!ref.length) return 0;
    var bag = heard.slice(), got = 0;
    ref.forEach(function (t) { var k = bag.findIndex(function (h) { return h === t || sameNum(h, t); }); if (k >= 0) { got++; bag.splice(k, 1); } });
    return Math.round(100 * got / ref.length);
  }

  function inOrderFraction(positions) {
    var p = positions.filter(function (x) { return x >= 0; });
    if (p.length < 2) return p.length ? 1 : 0;
    var ok = 0, tot = 0;
    for (var i = 0; i < p.length; i++) for (var j = i + 1; j < p.length; j++) { tot++; if (p[i] < p[j]) ok++; }
    return ok / tot;
  }

  function findElements(heardStr, els) {
    return els.map(function (e) {
      var re = new RegExp("\\b(" + e.re + ")", "i"), m = heardStr.match(re);
      var pos = m ? heardStr.slice(0, m.index).split(" ").filter(Boolean).length : -1;
      return { nombre: e.nombre, presente: !!m, pos: pos };
    });
  }

  function countTok(h, list) { return h.filter(function (t) { return list.indexOf(t) >= 0; }).length; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  /* Calcula todas las métricas de un reactivo.
     item: reactivo del banco. r: { texto, confianza, latencia_ms, voz_ms, inicio_ms, fin_ms, pausas:[ms], say_again, opcion, tarea_doble:{aciertos,fallas,rt_ms} } */
  function scoreItem(item, r) {
    var M = { say_again: r.say_again || 0, latencia_ms: r.latencia_ms != null ? Math.round(r.latencia_ms) : null };
    if (r.tarea_doble && (r.tarea_doble.aciertos + r.tarea_doble.fallas) > 0) {
      M.tarea_doble = Math.round(100 * r.tarea_doble.aciertos / (r.tarea_doble.aciertos + r.tarea_doble.fallas));
      M.tarea_doble_rt_ms = r.tarea_doble.rt_ms || null;
    }
    if (item.tipo === "C") {
      M.comprension = r.opcion === item.ok ? 100 : 0;
      M.desempeno = M.comprension;
      return M;
    }
    var texto = r.texto || "", heard = normalize(texto), heardStr = heard.join(" ");
    var words = heard.filter(function (t) { return FILLERS.indexOf(t) < 0; });
    M.palabras = words.length;
    M.titubeos = countTok(heard, FILLERS) + (r.pausas ? r.pausas.filter(function (p) { return p >= 500; }).length : 0);
    M.pausas_largas = r.pausas ? r.pausas.filter(function (p) { return p >= 500; }).length : null;
    M.autocorrecciones = (texto.toLowerCase().match(SELFCORR) || []).length;
    M.cambio_idioma = countTok(heard, SPANISH);
    M.solo_roger = words.length > 0 && words.length <= 3 && words.every(function (w) { return ["roger", "copy", "wilco", "copied", "ok", "okay", "affirm"].indexOf(w) >= 0 || /^\d+$/.test(w); }) ? 1 : 0;
    var span = r.voz_ms || (r.fin_ms && r.inicio_ms ? r.fin_ms - r.inicio_ms : null);
    M.velocidad_ppm = span && span > 400 ? Math.round(words.length / (span / 60000)) : null;
    M.inteligibilidad = contentRecall(item.rb, heard);
    var conf = (r.confianza != null && r.confianza > 0) ? r.confianza : null;
    var lex = (G.PALAS_LEXICO || G.MAYDAY_LEXICO || null);
    var garble = 0;
    if (lex && words.length) garble = words.filter(function (w) { return !isNum(w) && !lex.has(w); }).length / words.length;
    M.diccion = words.length ? Math.round(conf != null ? (60 * conf + 40 * (1 - garble)) : 100 * (1 - garble) * (M.inteligibilidad >= 30 ? 1 : 0.6)) : 0;
    M.confianza_asr = conf != null ? Math.round(conf * 100) : null;

    var refLen = normalize(item.rb).length, concision = words.length ? clamp(1 - Math.max(0, words.length / refLen - 1.8) / 1.2, 0, 1) : 0;
    if (item.tipo === "R" || item.modo === "readback" || item.modo === "repetir") {
      var crit = checkCritical(heard, item.crit || []);
      M.criticos = crit;
      var nC = crit.length || 1;
      M.comprension = Math.round(100 * crit.filter(function (c) { return c.estado === "correcto"; }).length / nC);
      M.completitud = Math.round(100 * crit.filter(function (c) { return c.estado !== "faltante"; }).length / nC);
      M.errores_numero = crit.filter(function (c) { return c.estado === "incorrecto" && c.tipo !== "callsign"; }).length;
      M.readback = weightedReadback(item.rb, heard, item.crit);
      var cs = crit.filter(function (c) { return c.tipo === "callsign"; })[0];
      var csScore = !cs || cs.estado === "faltante" ? 0 : (cs.pos >= Math.max(0, words.length - 4) ? 1 : 0.7);
      if (item.modo === "repetir") csScore = cs && cs.estado !== "faltante" ? 1 : 0;
      var order = inOrderFraction(crit.filter(function (c) { return c.tipo !== "callsign"; }).map(function (c) { return c.pos; }));
      M.estructura = Math.round(100 * (M.solo_roger ? 0 : (0.4 * csScore + 0.4 * order + 0.2 * concision)));
      M.desempeno = Math.round(0.4 * M.readback + 0.25 * M.comprension + 0.15 * M.estructura + 0.2 * M.inteligibilidad);
      return M;
    }
    var els = findElements(heardStr, item.el || []);
    M.elementos = els;
    var n = els.length || 1, present = els.filter(function (e) { return e.presente; }).length;
    M.completitud = Math.round(100 * present / n);
    var orderE = inOrderFraction(els.map(function (e) { return e.pos; }));
    if (item.tipo === "D" || item.tipo_e) {
      var nm = countTok(heard, ["mayday"]), np = countTok(heard, ["pan"]);
      var want = /mayday/i.test(item.rb) ? "mayday" : "pan";
      var cnt = want === "mayday" ? nm : np, full = want === "mayday" ? 3 : 6;
      var first = heard.slice(0, 4).indexOf(want) >= 0;
      var opening = cnt >= full && first ? 1 : (cnt > 0 ? 0.5 : 0);
      M.senal_emergencia = Math.round(100 * opening);
      M.lenguaje_mitigado = (cnt === 0 && MITIGATED.test(heardStr)) ? 1 : 0;
      M.estructura = Math.round(100 * (0.3 * opening + 0.4 * orderE + 0.3 * concision) * (M.lenguaje_mitigado ? 0.5 : 1));
      var nat = els.filter(function (e) { return e.nombre === "naturaleza" || e.nombre === "intencion"; });
      M.comprension = nat.length ? Math.round(100 * nat.filter(function (e) { return e.presente; }).length / nat.length) : M.completitud;
      M.desempeno = Math.round(0.4 * M.completitud + 0.3 * M.estructura + 0.1 * M.comprension + 0.2 * M.inteligibilidad);
      return M;
    }
    var hasCs = els.some(function (e) { return e.nombre === "callsign" && e.presente; }) || els.every(function (e) { return e.nombre !== "callsign"; });
    M.estructura = Math.round(100 * (M.solo_roger ? 0 : (0.3 * (hasCs ? 1 : 0) + 0.4 * orderE + 0.3 * concision)));
    var data = els.filter(function (e) { return e.nombre !== "callsign"; });
    M.comprension = data.length ? Math.round(100 * data.filter(function (e) { return e.presente; }).length / data.length) : M.completitud;
    M.desempeno = Math.round(0.4 * M.completitud + 0.2 * M.comprension + 0.2 * M.estructura + 0.2 * M.inteligibilidad);
    return M;
  }

  function buildLexicon(texts) {
    var s = new Set(["roger", "wilco", "affirm", "negative", "unable", "standby", "say", "again", "correction", "copy", "request", "requesting",
      "alfa", "alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet", "kilo", "lima", "mike", "november", "oscar",
      "papa", "quebec", "romeo", "sierra", "tango", "uniform", "victor", "whiskey", "xray", "yankee", "zulu", "left", "right", "feet", "knots", "degrees",
      "hours", "hour", "minutes", "minute", "souls", "board", "fuel", "emergency", "declaring", "passenger", "passengers", "engine", "fire", "smoke", "we",
      "have", "has", "had", "are", "is", "a", "an", "the", "to", "of", "and", "on", "at", "for", "with", "in", "out", "our", "your", "you", "they", "their",
      "need", "needs", "would", "like", "will", "can", "could", "please", "thank", "thanks", "yes", "no", "not", "now", "immediate", "immediately", "back",
      "return", "returning", "land", "landing", "divert", "diverting", "nearest", "airport", "field", "descent", "descending", "climbing", "turning", "going",
      "around", "hold", "holding", "short", "line", "up", "wait", "cleared", "clear", "direct", "maintain", "climb", "descend", "turn", "heading", "runway",
      "taxi", "via", "contact", "approach", "tower", "center", "ground", "departure", "squawk", "qnh", "fl", "level", "speed", "reduce", "expedite", "through",
      "mayday", "pan", "medical", "ambulance", "chest", "pain", "conscious", "unconscious", "breathing", "doctor", "seizure", "hydraulic", "failure", "gear",
      "nose", "decompression", "rapid", "bird", "strike", "vibration", "brake", "brakes", "minimum", "reserve", "final", "below", "priority", "vectors",
      "relay", "reports", "says", "lost", "one", "number", "aeromexico", "volaris", "viva", "interjet", "latam", "avianca", "monterrey", "mexico", "guadalajara",
      "cancun", "laredo", "houston", "torreon", "that", "this", "it", "be", "been", "about", "end", "vacate", "it's", "i", "me", "my", "am", "was", "were"]);
    (texts || []).forEach(function (t) { normalize(t).forEach(function (w) { if (!isNum(w)) s.add(w); }); });
    return s;
  }

  G.Puntaje = { normalize: normalize, checkCritical: checkCritical, weightedReadback: weightedReadback, contentRecall: contentRecall, scoreItem: scoreItem, buildLexicon: buildLexicon, FILLERS: FILLERS };
})(typeof window !== "undefined" ? window : globalThis);
