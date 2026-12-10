export type {
  Accion,
  Condicion,
  CondicionSenal,
  ConfigPuntaje,
  Decision,
  Politica,
  RastroDecision,
  ReglaPolitica,
  Situacion,
} from "./tipos.js";

export {
  calcularPuntajePrudencia,
  decidirAccion,
  decidirVarias,
  decidirYRegistrar,
  ESPERA_MAXIMA_GUARDAR_MS,
  masPrudente,
  type OpcionesDecision,
  type OpcionesRegistro,
  type RegistroDecision,
  type Resultado,
} from "./decidir.js";

export { enmascararSituacion, type OpcionesEnmascarado } from "./enmascarar.js";

export { validarPolitica, type ResultadoValidacion } from "./validar.js";

export {
  compararPoliticas,
  reevaluarHistorial,
  type CambioDecision,
  type RegistroHistorial,
  type ResumenComparacion,
} from "./comparar.js";

export {
  decidirEnSombra,
  decidirVariasEnSombra,
  decidirYRegistrarConSombra,
  type DiferenciaSombra,
  type OpcionesRegistroSombra,
  type ResultadoSombra,
  type ResultadoVariasEnSombra,
} from "./sombra.js";

export {
  detectarAnomalias,
  explicarDecision,
  type AnomaliaSituacion,
  type ExplicacionDecision,
} from "./razonar.js";

export {
  analizarHistorial,
  evaluarPrecision,
  formatearReporteMejora,
  type CasoEtiquetado,
  type ErrorPrecision,
  type ResultadoAnalisis,
  type ResultadoPrecision,
  type ResumenIntencion,
  type SugerenciaMejora,
} from "./analizar.js";

export { POLITICA_EJEMPLO } from "./ejemplo.js";