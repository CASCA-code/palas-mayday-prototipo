/* app-puente.js — la app de práctica usa estos nombres neutros para los módulos compartidos
   (cuenta, voz, sincronía) y para el contrato de datos con el laboratorio. Se carga justo antes de js/app.js. */
(function (G) {
  "use strict";
  G.Cuenta = G.PalasCuenta || null;
  G.CuentaUI = G.PalasCuentaUI || null;
  G.Habla = G.PalasHabla || null;
  G.Sincronia = G.PalasSincronia || null;
  G.CONTRATO = {
    K_PERFIL: "PALAS_CONTRATO_perfil", K_PROG: "PALAS_CONTRATO_progreso", K_DATOS: "PALAS_DATOS__practica_mayday",
    PERFIL: "palas.perfil.v1", PROGRESO: "palas.progreso_mayday.v1", PROPIETARIO: "PALAS",
    ETIQUETA: "DATOS PROPIEDAD DE PALAS. Práctica registrada por la app MAYDAY; el laboratorio PALAS es dueño de estos datos.",
    rolSync: function (r) { G.PALAS_SYNC_ROL = r; }
  };
})(window);
