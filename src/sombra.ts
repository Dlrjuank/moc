import {
  decidirAccion,
  decidirVarias,
  decidirYRegistrar,
  ESPERA_MAXIMA_GUARDAR_MS,
  type OpcionesDecision,
  type OpcionesRegistro,
  type RegistroDecision,
  type Resultado,
} from "./decidir.js";
import type { Decision, Politica, Situacion } from "./tipos.js";

export interface ResultadoSombra {
  /** Decisión real que ejecuta el asistente. */
  activa: Decision;
  /** Decisión simulada en segundo plano (no se ejecuta). */
  sombra: Decision;
  coinciden: boolean;
}

export interface DiferenciaSombra {
  indice: number;
  activa: Decision;
  sombra: Decision;
}

export interface ResultadoVariasEnSombra {
  activa: Resultado;
  sombra: Resultado;
  coinciden: boolean;
  diferencias: DiferenciaSombra[];
}

/**
 * Evalúa la política activa y una política nueva en modo sombra.
 * El asistente siempre usa `activa`; `sombra` sirve solo para observar diferencias.
 */
export function decidirEnSombra(
  situacion: Situacion,
  politicaActiva: Politica,
  politicaSombra: Politica,
  opciones: OpcionesDecision = {},
): ResultadoSombra {
  const activa = decidirAccion(situacion, politicaActiva, opciones);
  const sombra = decidirAccion(situacion, politicaSombra, opciones);
  return { activa, sombra, coinciden: activa.accion === sombra.accion };
}

/**
 * Evalúa varias situaciones comparando la política activa contra la política en sombra.
 */
export function decidirVariasEnSombra(
  situaciones: Situacion[],
  politicaActiva: Politica,
  politicaSombra: Politica,
  opciones: OpcionesDecision = {},
): ResultadoVariasEnSombra {
  const activa = decidirVarias(situaciones, politicaActiva, opciones);
  const sombra = decidirVarias(situaciones, politicaSombra, opciones);
  const diferencias: DiferenciaSombra[] = [];

  for (let i = 0; i < activa.decisiones.length; i++) {
    const dActiva = activa.decisiones[i]!;
    const dSombra = sombra.decisiones[i]!;
    if (dActiva.accion !== dSombra.accion) {
      diferencias.push({ indice: i, activa: dActiva, sombra: dSombra });
    }
  }

  return {
    activa,
    sombra,
    coinciden: activa.decision.accion === sombra.decision.accion && diferencias.length === 0,
    diferencias,
  };
}

export interface OpcionesRegistroSombra extends OpcionesRegistro {
  /** Callback opcional para guardar o loguear la comparación en sombra sin bloquear. */
  registrarSombra?: (resultado: ResultadoVariasEnSombra) => Promise<void> | void;
}

/**
 * Decide y registra con la política activa, y además evalúa la política sombra
 * sin afectar nunca la respuesta ni la latencia si falla.
 */
export async function decidirYRegistrarConSombra(
  situaciones: Situacion[],
  politicaActiva: Politica,
  politicaSombra: Politica,
  guardar: (registros: RegistroDecision[]) => Promise<void>,
  avisar: (error: unknown) => void,
  opciones: OpcionesRegistroSombra = {},
): Promise<Resultado> {
  const resultado = await decidirYRegistrar(
    situaciones,
    politicaActiva,
    guardar,
    avisar,
    opciones,
  );

  if (opciones.registrarSombra) {
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    try {
      const sombra = decidirVarias(situaciones, politicaSombra, opciones);
      const diferencias: DiferenciaSombra[] = [];
      for (let i = 0; i < resultado.decisiones.length; i++) {
        const dActiva = resultado.decisiones[i]!;
        const dSombra = sombra.decisiones[i]!;
        if (dActiva.accion !== dSombra.accion) {
          diferencias.push({ indice: i, activa: dActiva, sombra: dSombra });
        }
      }
      const info: ResultadoVariasEnSombra = {
        activa: resultado,
        sombra,
        coinciden:
          resultado.decision.accion === sombra.decision.accion && diferencias.length === 0,
        diferencias,
      };

      const esperaMs = opciones.esperaMaximaMs ?? ESPERA_MAXIMA_GUARDAR_MS;
      const limite = new Promise<never>((_, rechazar) => {
        temporizador = setTimeout(
          () => rechazar(new Error("Registrar sombra tardó demasiado")),
          esperaMs,
        );
      });
      await Promise.race([Promise.resolve(opciones.registrarSombra(info)), limite]);
    } catch (error) {
      try {
        avisar(error);
      } catch {
        // avisar tampoco puede tumbar la decisión
      }
    } finally {
      clearTimeout(temporizador);
    }
  }

  return resultado;
}