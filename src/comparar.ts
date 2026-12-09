import { decidirAccion } from "./decidir.js";
import type { Decision, Politica, Situacion } from "./tipos.js";

export interface RegistroHistorial {
  id?: string;
  situacion: Situacion;
  /** Decisión guardada en su momento. Si falta, se evalúa con `politicaBase`. */
  decision?: Decision;
}

export interface CambioDecision {
  indice: number;
  id?: string;
  situacion: Situacion;
  antes: Decision;
  despues: Decision;
}

export interface ResumenComparacion {
  total: number;
  sinCambios: number;
  totalCambios: number;
  /** Cuántas decisiones pasaron a ser más prudentes (ej. actuar -> preguntar/escalar). */
  masPrudentes: number;
  /** Cuántas decisiones pasaron a ser más arriesgadas (ej. escalar/preguntar -> actuar). */
  menosPrudentes: number;
  /** Conteo por transición, ej. { "actuar->escalar": 2 }. */
  matriz: Record<string, number>;
  cambios: CambioDecision[];
}

const PESO: Record<Decision["accion"], number> = {
  actuar: 0,
  preguntar: 1,
  escalar: 2,
};

/**
 * Vuelve a evaluar un historial de decisiones reales con una política nueva
 * para ver exactamente qué cambiaría antes de activarla en producción.
 */
export function reevaluarHistorial(
  historial: RegistroHistorial[],
  politicaNueva: Politica,
  politicaBase?: Politica,
): ResumenComparacion {
  const cambios: CambioDecision[] = [];
  const matriz: Record<string, number> = {};
  let sinCambios = 0;
  let masPrudentes = 0;
  let menosPrudentes = 0;

  for (let i = 0; i < historial.length; i++) {
    const item = historial[i]!;
    const antes =
      item.decision ??
      (politicaBase
        ? decidirAccion(item.situacion, politicaBase)
        : {
            accion: "preguntar" as const,
            razon: "Sin decisión previa.",
            regla: "moc.sin_base",
            version: "desconocida",
          });
    const despues = decidirAccion(item.situacion, politicaNueva);

    if (antes.accion === despues.accion) {
      sinCambios++;
    } else {
      const clave = `${antes.accion}->${despues.accion}`;
      matriz[clave] = (matriz[clave] ?? 0) + 1;
      if (PESO[despues.accion] > PESO[antes.accion]) masPrudentes++;
      else menosPrudentes++;

      cambios.push({
        indice: i,
        id: item.id,
        situacion: item.situacion,
        antes,
        despues,
      });
    }
  }

  return {
    total: historial.length,
    sinCambios,
    totalCambios: cambios.length,
    masPrudentes,
    menosPrudentes,
    matriz,
    cambios,
  };
}

/** Compara directamente dos políticas sobre una lista de situaciones. */
export function compararPoliticas(
  situaciones: Situacion[],
  politicaActual: Politica,
  politicaNueva: Politica,
): ResumenComparacion {
  const historial: RegistroHistorial[] = situaciones.map((situacion) => ({ situacion }));
  return reevaluarHistorial(historial, politicaNueva, politicaActual);
}