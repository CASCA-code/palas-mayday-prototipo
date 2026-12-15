/* lab5-datos.js — estímulos nuevos: enmienda de último momento y emergencia declarada por voz; tarea doble hablada. */
(function (G) {
  "use strict";
  var A = "audio/lab5/";
  G.PALAS_LAB5 = {
    enmiendas: {
      L01: { audio: A + "L01_enm.mp3", atc: "Aeromexico 452, correction, maintain flight level 220, reduce speed 250 knots.", rb: "Maintain flight level 220, reduce speed 250 knots, Aeromexico 452.", crit: [{ tipo: "callsign", valor: "Aeromexico 452" }, { tipo: "altitude", valor: "FL220" }, { tipo: "speed", valor: "250" }] },
      L02: { audio: A + "L02_enm.mp3", atc: "Volaris 318, correction, turn right heading 110, climb and maintain 9000 feet.", rb: "Turn right heading 110, climb and maintain 9000 feet, Volaris 318.", crit: [{ tipo: "callsign", valor: "Volaris 318" }, { tipo: "heading", valor: "110" }, { tipo: "altitude", valor: "9000" }] },
      L03: { audio: A + "L03_enm.mp3", atc: "Viva 815, correction, contact Monterrey approach 124.3.", rb: "Contact Monterrey approach 124.3, Viva 815.", crit: [{ tipo: "callsign", valor: "Viva 815" }, { tipo: "frequency", valor: "124.3" }] },
      L04: { audio: A + "L04_enm.mp3", atc: "Aeromexico 207, correction, squawk 4531, QNH 1013.", rb: "Squawk 4531, QNH 1013, Aeromexico 207.", crit: [{ tipo: "callsign", valor: "Aeromexico 207" }, { tipo: "squawk", valor: "4531" }, { tipo: "qnh", valor: "1013" }] },
      L06: { audio: A + "L06_enm.mp3", atc: "Aeromexico 614, correction, runway 29, hold short, do not line up.", rb: "Runway 29, holding short, Aeromexico 614.", crit: [{ tipo: "callsign", valor: "Aeromexico 614" }, { tipo: "runway", valor: "29" }, { tipo: "phrase", valor: "hold short" }] },
      L08: { audio: A + "L08_enm.mp3", atc: "Aeromexico 118, correction, turn left heading 330, descend 5000 feet.", rb: "Turn left heading 330, descend 5000 feet, Aeromexico 118.", crit: [{ tipo: "callsign", valor: "Aeromexico 118" }, { tipo: "heading", valor: "330" }, { tipo: "altitude", valor: "5000" }] },
      L10: { audio: A + "L10_enm.mp3", atc: "Viva 602, correction, go around, climb 5000 feet.", rb: "Going around, climb 5000 feet, Viva 602.", crit: [{ tipo: "callsign", valor: "Viva 602" }, { tipo: "phrase", valor: "go around" }, { tipo: "altitude", valor: "5000" }] },
      L11: { audio: A + "L11_enm.mp3", atc: "Aeromexico 451, correction, hold short runway 11, give way to traffic on short final.", rb: "Hold short runway 11, giving way, Aeromexico 451.", crit: [{ tipo: "callsign", valor: "Aeromexico 451" }, { tipo: "runway", valor: "11" }] },
      L12: { audio: A + "L12_enm.mp3", atc: "Volaris 777, correction, go around, climb 5000 feet, turn right heading 150.", rb: "Going around, climb 5000 feet, turn right heading 150, Volaris 777.", crit: [{ tipo: "callsign", valor: "Volaris 777" }, { tipo: "altitude", valor: "5000" }, { tipo: "heading", valor: "150" }] }
    },
    situaciones: { D01: A + "D01_sit.mp3", D02: A + "D02_sit.mp3", D03: A + "D03_sit.mp3", D04: A + "D04_sit.mp3", D05: A + "D05_sit.mp3", D06: A + "D06_sit.mp3" },
    doble: {
      mem: [
        { audio: A + "dt_mem_0.mp3", dicho: "four two seven one", valor: "4271" },
        { audio: A + "dt_mem_1.mp3", dicho: "six six three five", valor: "6635" },
        { audio: A + "dt_mem_2.mp3", dicho: "two one four zero", valor: "2140" },
        { audio: A + "dt_mem_3.mp3", dicho: "five seven zero two", valor: "5702" },
        { audio: A + "dt_mem_4.mp3", dicho: "three zero six six", valor: "3066" },
        { audio: A + "dt_mem_5.mp3", dicho: "seven one five three", valor: "7153" }
      ],
      arit: [
        { audio: A + "dt_arit_0.mp3", dicho: "thirteen", valor: "13" },
        { audio: A + "dt_arit_1.mp3", dicho: "seventeen", valor: "17" },
        { audio: A + "dt_arit_2.mp3", dicho: "eight", valor: "8" },
        { audio: A + "dt_arit_3.mp3", dicho: "fifteen", valor: "15" },
        { audio: A + "dt_arit_4.mp3", dicho: "eight", valor: "8" },
        { audio: A + "dt_arit_5.mp3", dicho: "thirteen", valor: "13" }
      ],
      pregunta: { mem: A + "dt_preg_mem.mp3", arit: A + "dt_preg_arit.mp3" }
    }
  };
})(window);
