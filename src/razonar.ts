import {
  calcularPuntajePrudencia,
  decidirAccion,
  type OpcionesDecision,
} from "./decidir.js";
import type { Decision, Politica, Situacion } from "./tipos.js";

export interface AnomaliaSituacion {
  codigo: string;
  mensaje: string;
  severidad: "baja" | "media" | "alta";
}

export interface ExplicacionDecision {
  decision: Decision;
  resumenEjecutivo: string;
  factores: {
    confianza: number;
    riesgo: number;
    impacto: number;
    reversible: boolean;
    puntajePrudencia?: number;
    senalesActivas: string[];
    huboConflictoDeReglas: boolean;
  };
  anomalias: AnomaliaSituacion[];
  siguientePasoSugerido: string;
  urgencia: "normal" | "alta";
}

/**
 * Detecta incoherencias en los datos que reportó la IA antes de decidir
 * (por ejemplo, decir que no entendió pero con confianza 0.95).
 */
export function detectarAnomalias(situacion: Situacion): AnomaliaSituacion[] {
  const anomalias: AnomaliaSituacion[] = [];
  const { intencion, variables, senales } = situacion;

  if (intencion === "no_entendido" && variables.confianza >= 0.8) {
    anomalias.push({
      codigo: "confianza_alta_en_no_entendido",
      mensaje: "La IA reportó 'no_entendido' pero con confianza alta (>= 0.8).",
      severidad: "media",
    });
  }

  if (variables.confianza >= 0.95 && variables.riesgo >= 0.8 && !variables.reversible) {
    anomalias.push({
      codigo: "alta_certeza_en_riesgo_critico",
      mensaje: "Confianza muy alta en una acción irreversible de riesgo crítico.",
      severidad: "alta",
    });
  }

  if (senales?.queja === true && variables.riesgo < 0.4) {
    anomalias.push({
      codigo: "riesgo_subestimado_en_queja",
      mensaje: "Hay señal de queja pero el riesgo reportado es bajo (< 0.4).",
      severidad: "media",
    });
  }

  return anomalias;
}

/**
 * Evalúa la situación con rastro completo y construye un análisis legible
 * del porqué de la decisión, sus factores, anomalías y el siguiente paso.
 */
export function explicarDecision(
  situacion: Situacion,
  politica: Politica,
  opciones: OpcionesDecision = {},
): ExplicacionDecision {
  const decision = decidirAccion(situacion, politica, { ...opciones, incluirRastro: true });
  const rastro = decision.rastro;
  const anomalias = detectarAnomalias(situacion);

  const senalesActivas = Object.entries(situacion.senales ?? {})
    .filter(([, v]) => v === true || (typeof v === "string" && v.length > 0))
    .map(([k, v]) => (v === true ? k : `${k}=${v}`));

  const accionesDistintas = new Set((rastro?.reglasAplicadas ?? []).map((r) => r.accion));
  const huboConflictoDeReglas = accionesDistintas.size > 1;

  const puntajePrudencia =
    rastro?.puntajePrudencia ??
    (politica.puntaje
      ? calcularPuntajePrudencia(situacion.variables, politica.puntaje)
      : undefined);

  const urgencia: "normal" | "alta" =
    decision.accion === "escalar" &&
    (decision.regla === "moc.anti_bucle" ||
      decision.regla === "moc.riesgo_extremo" ||
      decision.regla === "moc.puntaje_escalar" ||
      situacion.intencion === "queja" ||
      situacion.senales?.queja === true ||
      situacion.variables.riesgo >= 0.8)
      ? "alta"
      : "normal";

  let siguientePasoSugerido = "Ejecutar la acción de forma segura.";
  if (decision.accion === "preguntar") {
    siguientePasoSugerido =
      decision.regla === "moc.datos_invalidos"
        ? "Pedir al usuario el dato faltante de forma breve y clara."
        : "Confirmar explícitamente con el usuario antes de realizar cambios.";
  } else if (decision.accion === "escalar") {
    siguientePasoSugerido =
      urgencia === "alta"
        ? "Transferir de inmediato a una persona con el contexto resumido (prioridad alta)."
        : "Pasar el caso al responsable humano para atención o cotización.";
  }

  const partesResumen = [`Decisión: ${decision.accion.toUpperCase()} (${decision.regla}).`, decision.razon];
  if (huboConflictoDeReglas) {
    partesResumen.push("Aplicaron varias reglas con distinta acción; ganó la más prudente.");
  }
  if (rastro?.motivoAjuste) {
    partesResumen.push(`Ajustado por umbral de seguridad (${rastro.motivoAjuste}).`);
  }

  return {
    decision,
    resumenEjecutivo: partesResumen.join(" "),
    factores: {
      confianza: situacion.variables.confianza,
      riesgo: situacion.variables.riesgo,
      impacto: situacion.variables.impacto,
      reversible: situacion.variables.reversible,
      ...(puntajePrudencia !== undefined ? { puntajePrudencia } : {}),
      senalesActivas,
      huboConflictoDeReglas,
    },
    anomalias,
    siguientePasoSugerido,
    urgencia,
  };
}