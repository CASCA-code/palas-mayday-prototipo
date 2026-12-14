
globalThis.window = globalThis;
require("../palas-lab/js/puntaje.js");
const fs = require("fs"); eval(fs.readFileSync(__dirname + "/../palas-lab/js/banco.js", "utf8"));
const B = window.PALAS_BANCO.items, by = id => B.find(x => x.id === id);
window.PALAS_LEXICO = Puntaje.buildLexicon(B.map(i => i.rb || "").concat(B.map(i => i.atc_texto || "")));
const cases = [
 ["L01", "descend and maintain flight level two four zero reduce speed two five zero knots aeromexico four five two"],
 ["L01", "descend flight level three four zero, speed 250, Aeromexico 452"],
 ["L08", "Turn left heading 310, descend 5,000 feet, contact approach 124.35, Aeromexico 118."],
 ["L08", "left 310 uh down to five thousand, approach one two four decimal three five Aeromexico one one eight"],
 ["L05", "taxi holding point runway two niner via alpha charlie hold short runway zero two volaris niner zero two"],
 ["L11", "roger"],
 ["A01", "one hour twenty minutes fuel, one hundred forty three souls on board, aeromexico 452"],
 ["A01", "we have 143 people and fuel for one hour and twenty minutes Aeromexico 452"],
 ["D01", "Mayday mayday mayday Monterrey approach Aeromexico 452 engine fire on number two engine flight level 120 request immediate return to Monterrey 156 souls on board two hours of fuel"],
 ["D01", "Monterrey approach, Aeromexico 452, we have a problem with the motor, need priority please"],
 ["D02", "pan pan pan pan pan pan guadalajara approach volaris 318 passenger having a seizure request priority landing and ambulance"],
 ["Y02", "Mexico center Viva 330 lost one engine descending flight level 200"],
 ["L12", "going around, climb five thousand feet, right heading one eight zero, volaris triple seven"],
];
for (const [id, t] of cases) { const it = by(id); const m = Puntaje.scoreItem(it, { texto: t, pausas: [600, 200], voz_ms: 5000 });
  console.log(id, "|", Puntaje.normalize(t).join(" ").slice(0,90)); console.log("  ", JSON.stringify({d:m.desempeno, rb:m.readback, comp:m.comprension, est:m.estructura, compl:m.completitud, int:m.inteligibilidad, dic:m.diccion, tit:m.titubeos, ppm:m.velocidad_ppm, mit:m.lenguaje_mitigado, roger:m.solo_roger, crit:(m.criticos||[]).map(c=>c.tipo+":"+c.estado+(c.oido?"("+c.oido+")":"")).join(","), el:(m.elementos||[]).filter(e=>!e.presente).map(e=>e.nombre).join(",")})); }
