/* datos.js — almacén de datos PALAS (localStorage) y contrato JSON con MAYDAY.
   Todos los datos de desempeño de pilotos son propiedad de PALAS. Ver ../contrato/CONTRATO.md */
(function (G) {
  "use strict";
  var KEY = "PALAS_DATOS";
  var K_PERFIL = "PALAS_CONTRATO_perfil";      // lo publica el laboratorio, lo lee MAYDAY
  var K_PROGRESO = "PALAS_CONTRATO_progreso";  // lo publica MAYDAY, lo lee el laboratorio
  var ESTIMULOS = ["ruido", "alarma", "saturacion", "velocidad", "acento", "doble_tarea", "presion", "enmienda", "emergencia", "voz_real"];

  function base() {
    var ex = {}; ESTIMULOS.forEach(function (e) { ex[e] = { nivel: 1, peso: 1 }; });
    return { etiqueta: "DATOS PROPIEDAD DE PALAS. Desempeño de pilotos medido en el laboratorio PALAS y en la práctica MAYDAY.",
      version: 1, piloto: { id: "piloto-" + Math.random().toString(36).slice(2, 8), alias: "" },
      config: { duracion_min: 30, transcripcion: "auto" }, exposicion: ex, sesiones: [], perfiles: [], progresos_mayday: [], ajustes: [] };
  }
  function leer() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.version) { var b = base(); for (var k in b) if (!(k in d)) d[k] = b[k]; ESTIMULOS.forEach(function (e) { if (!d.exposicion[e]) d.exposicion[e] = { nivel: 1, peso: 1 }; }); return d; } } catch (e) { }
    var n = base(); guardar(n); return n;
  }
  function guardar(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; }
    catch (e) { // si se llena, se quitan los detalles de las sesiones más viejas
      if (d.sesiones.length > 3) { d.sesiones.slice(0, d.sesiones.length - 3).forEach(function (s) { delete s.items; s.recortada = true; }); try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch (e2) { } }
      return false;
    }
  }
  function publicarPerfil(p) { localStorage.setItem(K_PERFIL, JSON.stringify(p)); }
  function leerProgresoLocal() { try { return JSON.parse(localStorage.getItem(K_PROGRESO)); } catch (e) { return null; } }

  function validarProgreso(p) {
    if (!p || p.contrato !== "palas.progreso_mayday.v1") return "No es un archivo de avance de MAYDAY (contrato palas.progreso_mayday.v1).";
    if (!Array.isArray(p.banderas)) return "Al archivo le falta la lista de banderas.";
    return null;
  }

  /* Aplica las banderas de MAYDAY: si una habilidad ya mejoró con cierto estímulo, el laboratorio sube ese estímulo. */
  function aplicarProgreso(d, p) {
    var err = validarProgreso(p); if (err) return { error: err };
    var ya = {}; d.progresos_mayday.forEach(function (x) { ya[x.id] = 1; });
    if (p.id && ya[p.id]) return { cambios: [], repetido: true };
    var cambios = [];
    p.banderas.forEach(function (b) {
      if (b.tipo !== "subir_reto" || ESTIMULOS.indexOf(b.estimulo) < 0) return;
      var ex = d.exposicion[b.estimulo], antes = ex.nivel;
      ex.nivel = Math.min(3, ex.nivel + 1); ex.peso = Math.min(3, ex.peso + 1);
      cambios.push({ estimulo: b.estimulo, habilidad: b.habilidad, de: antes, a: ex.nivel, motivo: b.motivo || "" });
    });
    d.progresos_mayday.push(p);
    if (cambios.length) d.ajustes.push({ fecha: new Date().toISOString(), origen: "mayday", progreso: p.id || null, cambios: cambios });
    guardar(d);
    return { cambios: cambios };
  }

  /* Interfaz para datos de simulador real (contrato palas.simulador.v1, ver ../contrato/SIMULADOR.md).
     Agrega la métrica "ejecucion" a cada reactivo que el simulador reporte. */
  function integrarSimulador(sesion, sim) {
    if (!sim || sim.contrato !== "palas.simulador.v1") return { error: "Contrato de simulador no reconocido." };
    var n = 0;
    (sim.eventos || []).forEach(function (ev) {
      // se busca el reactivo por número de paso (n), por id de reactivo o por tiempo de sesión (t_ms)
      var it = (sesion.items || []).filter(function (x) { return (ev.n != null && x.n === ev.n) || (ev.id_item && x.item === ev.id_item && (ev.t_ms == null || (ev.t_ms >= x.t_inicio && ev.t_ms <= x.t_fin + 5000))); })[0]
        || (ev.t_ms != null ? (sesion.items || []).filter(function (x) { return ev.t_ms >= x.t_inicio && ev.t_ms <= x.t_fin + 5000; })[0] : null);
      if (!it || !it.m || !ev.ejecucion) return;
      it.m.ejecucion = ev.ejecucion.correcto ? 100 : 0;
      it.m.ejecucion_ms = ev.ejecucion.tiempo_ms || null;
      it.m.desempeno = Math.round(0.7 * it.m.desempeno + 0.3 * it.m.ejecucion);
      n++;
    });
    sesion.simulador = { fuente: sim.fuente || null, eventos: (sim.eventos || []).length, integrados: n };
    return { integrados: n };
  }

  function descargar(nombre, obj) {
    var b = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function leerArchivo(file) { return file.text().then(function (t) { return JSON.parse(t); }); }

  G.PalasDatos = { leer: leer, guardar: guardar, publicarPerfil: publicarPerfil, leerProgresoLocal: leerProgresoLocal, aplicarProgreso: aplicarProgreso,
    validarProgreso: validarProgreso, integrarSimulador: integrarSimulador, descargar: descargar, leerArchivo: leerArchivo, ESTIMULOS: ESTIMULOS, KEY: KEY };
})(window);
