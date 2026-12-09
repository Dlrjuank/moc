/**
 * MOC (Modelo Operacional Cognitivo): contrato fijo compartido entre asistentes.
 * No cambiar Accion, Situacion ni Decision (campos base) sin avisar a los proyectos consumidores.
 */

export type Accion = "actuar" | "preguntar" | "escalar";

export interface Situacion {
  proyecto: string;
  intencion: string;
  /** confianza, riesgo e impacto van de 0 a 1. */
  variables: {
    confianza: number;
    riesgo: number;
    reversible: boolean;
    impacto: number;
  };
  senales?: Record<string, boolean | number | string>;
}

export interface RastroDecision {
  /** Todas las reglas de la política que se cumplieron en esta situación. */
  reglasAplicadas: Array<{ id: string; accion: Accion }>;
  /** Puntaje combinado de prudencia (0 a 1) si la política configura `puntaje`. */
  puntajePrudencia?: number;
  /** Regla de seguridad interna que modificó la decisión (si hubo ajuste). */
  motivoAjuste?: string;
}

export interface Decision {
  accion: Accion;
  razon: string;
  regla: string;
  version: string;
  /** Auditoría opcional cuando se solicita `incluirRastro: true`. */
  rastro?: RastroDecision;
}

export interface CondicionSenal {
  nombre: string;
  /** Si se omite, exige que la señal sea exactamente `true`. */
  igual?: boolean | number | string;
}

/** Condiciones de una regla. Todas las definidas deben cumplirse. */
export interface Condicion {
  intencion?: string[];
  proyecto?: string[];
  /** Una señal única (atajo retrocompatible). */
  senal?: CondicionSenal;
  /** Varias señales; todas deben cumplirse. */
  senales?: CondicionSenal[];
  confianzaMenorA?: number;
  confianzaMayorOIgualA?: number;
  riesgoMayorA?: number;
  riesgoMenorOIgualA?: number;
  impactoMayorA?: number;
  impactoMenorOIgualA?: number;
  reversible?: boolean;
}

export interface ReglaPolitica {
  id: string;
  cuando: Condicion;
  accion: Accion;
  razon: string;
}

export interface ConfigPuntaje {
  /** Peso de (1 - confianza). Por defecto 0.4. */
  pesoIncertidumbre?: number;
  /** Peso de riesgo. Por defecto 0.3. */
  pesoRiesgo?: number;
  /** Peso de impacto. Por defecto 0.2. */
  pesoImpacto?: number;
  /** Penalización extra si irreversible === false. Por defecto 0.1. */
  pesoIrreversible?: number;
  /** Si el puntaje supera este umbral (0..1), pasa de actuar a preguntar. */
  umbralPreguntar?: number;
  /** Si el puntaje supera este umbral (0..1), escala directo al humano. */
  umbralEscalar?: number;
}

export interface Politica {
  version: string;
  /** Por debajo de esta confianza nunca se actúa. */
  confianzaMinimaActuar: number;
  /** Para acciones irreversibles se exige mayor confianza. */
  confianzaMinimaIrreversible: number;
  /** Si el riesgo supera este umbral, pasa de actuar a preguntar. */
  riesgoMaximoActuar?: number;
  /** Si el riesgo supera este umbral, escala directo al humano. */
  riesgoMaximoEscalar?: number;
  /** Si el impacto supera este umbral, pasa de actuar a preguntar. */
  impactoMaximoActuar?: number;
  /** Si se pregunta tantas veces seguidas sin resolver, escala a humano (anti-bucle). */
  maxPreguntasSeguidas?: number;
  /** Puntaje combinado de variables (opcional). */
  puntaje?: ConfigPuntaje;
  /** Acción si ninguna regla aplica. Por defecto "preguntar". */
  accionPorDefecto?: Accion;
  reglas: ReglaPolitica[];
}