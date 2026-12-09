import { enmascararSituacion, type OpcionesEnmascarado } from "./enmascarar.js";
import type {
  Accion,
  Condicion,
  CondicionSenal,
  ConfigPuntaje,
  Decision,
  Politica,
  RastroDecision,
  Situacion,
} from "./tipos.js";

/**
 * decidirAccion: determinista, sin IA, nunca lanza.
 * - Datos faltantes o fuera de rango -> preguntar (salvo escalamiento sin variables o anti-bucle).
 * - Entre las reglas que aplican gana la más prudente: escalar > preguntar > actuar.
 * - Sin regla aplicable -> accionPorDefecto (por defecto "preguntar").
 * - Nunca actúa con confianza baja, riesgo alto, impacto alto ni puntaje de prudencia alto.
 * - Si se supera `maxPreguntasSeguidas`, escala a humano (anti-bucle).
 */

const PRUDENCIA: Record<Accion, number> = { actuar: 0, preguntar: 1, escalar: 2 };

export function masPrudente(a: Accion, b: Accion): Accion {
  return PRUDENCIA[b] > PRUDENCIA[a] ? b : a;
}

export interface OpcionesDecision {
  /** Incluye `rastro` con reglas evaluadas, puntaje y motivo de ajuste. */
  incluirRastro?: boolean;
  /** Cuántas veces seguidas se ha preguntado en este chat sin resolver. */
  preguntasSeguidas?: number;
}

const enRango = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;

function senalesValidas(senales: unknown): boolean {
  if (senales === undefined) return true;
  if (typeof senales !== "object" || senales === null || Array.isArray(senales)) return false;
  return Object.values(senales).every(
    (v) =>
      typeof v === "boolean" ||
      typeof v === "string" ||
      (typeof v === "number" && Number.isFinite(v)),
  );
}

/** Devuelve qué está mal en la situación, o null si se puede evaluar. */
function problema(s: unknown): string | null {
  if (typeof s !== "object" || s === null) return "situación vacía";
  const x = s as Partial<Situacion>;
  if (typeof x.proyecto !== "string" || !x.proyecto.trim()) return "falta el proyecto";
  if (typeof x.intencion !== "string" || !x.intencion.trim()) return "falta la intención";
  const v = x.variables;
  if (typeof v !== "object" || v === null) return "faltan las variables";
  if (!enRango(v.confianza)) return "confianza fuera de rango";
  if (!enRango(v.riesgo)) return "riesgo fuera de rango";
  if (!enRango(v.impacto)) return "impacto fuera de rango";
  if (typeof v.reversible !== "boolean") return "falta si es reversible";
  if (!senalesValidas(x.senales)) return "señales inválidas";
  return null;
}

const usaVariables = (c: Condicion): boolean =>
  c.confianzaMenorA !== undefined ||
  c.confianzaMayorOIgualA !== undefined ||
  c.riesgoMayorA !== undefined ||
  c.riesgoMenorOIgualA !== undefined ||
  c.impactoMayorA !== undefined ||
  c.impactoMenorOIgualA !== undefined ||
  c.reversible !== undefined;

function cumpleSenal(cond: CondicionSenal, senales: Situacion["senales"]): boolean {
  const valor = senales?.[cond.nombre];
  return cond.igual === undefined ? valor === true : valor === cond.igual;
}

function cumple(c: Condicion, s: Situacion): boolean {
  if (c.proyecto && !c.proyecto.includes(s.proyecto)) return false;
  if (c.intencion && !c.intencion.includes(s.intencion)) return false;
  if (c.senal && !cumpleSenal(c.senal, s.senales)) return false;
  if (c.senales && !c.senales.every((sc) => cumpleSenal(sc, s.senales))) return false;
  if (c.confianzaMenorA !== undefined && !(s.variables.confianza < c.confianzaMenorA)) {
    return false;
  }
  if (
    c.confianzaMayorOIgualA !== undefined &&
    !(s.variables.confianza >= c.confianzaMayorOIgualA)
  ) {
    return false;
  }
  if (c.riesgoMayorA !== undefined && !(s.variables.riesgo > c.riesgoMayorA)) return false;
  if (c.riesgoMenorOIgualA !== undefined && !(s.variables.riesgo <= c.riesgoMenorOIgualA)) {
    return false;
  }
  if (c.impactoMayorA !== undefined && !(s.variables.impacto > c.impactoMayorA)) return false;
  if (c.impactoMenorOIgualA !== undefined && !(s.variables.impacto <= c.impactoMenorOIgualA)) {
    return false;
  }
  if (c.reversible !== undefined && s.variables.reversible !== c.reversible) return false;
  return true;
}

/**
 * Calcula el puntaje combinado de prudencia (0 = seguro actuar, 1 = máxima cautela).
 */
export function calcularPuntajePrudencia(
  variables: Situacion["variables"],
  config: ConfigPuntaje = {},
): number {
  const wInc = config.pesoIncertidumbre ?? 0.4;
  const wRiesgo = config.pesoRiesgo ?? 0.3;
  const wImp = config.pesoImpacto ?? 0.2;
  const wIrr = config.pesoIrreversible ?? 0.1;
  const suma = wInc + wRiesgo + wImp + wIrr;
  if (suma <= 0) return 0;

  const bruto =
    wInc * (1 - variables.confianza) +
    wRiesgo * variables.riesgo +
    wImp * variables.impacto +
    wIrr * (variables.reversible ? 0 : 1);

  return Number((bruto / suma).toFixed(4));
}

function leerPreguntasSeguidas(s: unknown, opciones: OpcionesDecision): number {
  if (typeof opciones.preguntasSeguidas === "number" && Number.isFinite(opciones.preguntasSeguidas)) {
    return opciones.preguntasSeguidas;
  }
  if (typeof s === "object" && s !== null) {
    const senal = (s as Partial<Situacion>).senales?.preguntas_seguidas;
    if (typeof senal === "number" && Number.isFinite(senal)) return senal;
  }
  return 0;
}

function aplicarAntiBucle(
  decision: Decision,
  s: unknown,
  politica: Politica,
  opciones: OpcionesDecision,
  version: string,
): Decision {
  const max = politica?.maxPreguntasSeguidas;
  if (
    decision.accion === "preguntar" &&
    typeof max === "number" &&
    Number.isInteger(max) &&
    max >= 1 &&
    leerPreguntasSeguidas(s, opciones) >= max
  ) {
    return {
      accion: "escalar",
      razon: "Se preguntó varias veces seguidas sin resolver; se escala a una persona.",
      regla: "moc.anti_bucle",
      version,
    };
  }
  return decision;
}

function escalamientoPrudente(
  s: unknown,
  politica: Politica,
  version: string,
): Decision | null {
  if (typeof s !== "object" || s === null) return null;
  const x = s as Partial<Situacion>;
  if (typeof x.intencion !== "string" || !senalesValidas(x.senales)) return null;
  const parcial = {
    proyecto: typeof x.proyecto === "string" ? x.proyecto : "",
    intencion: x.intencion,
    senales: x.senales,
  } as Situacion;
  const regla = (politica?.reglas ?? []).find(
    (r) => r.accion === "escalar" && !usaVariables(r.cuando) && cumple(r.cuando, parcial),
  );
  return regla ? { accion: "escalar", razon: regla.razon, regla: regla.id, version } : null;
}

function aplicarUmbrales(
  elegida: Decision,
  situacion: Situacion,
  politica: Politica,
  version: string,
  puntajePrudencia?: number,
): Decision {
  const { confianza, riesgo, reversible, impacto } = situacion.variables;

  if (
    politica.riesgoMaximoEscalar !== undefined &&
    enRango(politica.riesgoMaximoEscalar) &&
    riesgo > politica.riesgoMaximoEscalar &&
    elegida.accion !== "escalar"
  ) {
    return {
      accion: "escalar",
      razon: "El riesgo supera el máximo permitido; se escala al humano.",
      regla: "moc.riesgo_extremo",
      version,
    };
  }

  if (
    puntajePrudencia !== undefined &&
    politica.puntaje?.umbralEscalar !== undefined &&
    enRango(politica.puntaje.umbralEscalar) &&
    puntajePrudencia > politica.puntaje.umbralEscalar &&
    elegida.accion !== "escalar"
  ) {
    return {
      accion: "escalar",
      razon: "El puntaje combinado de cautela es demasiado alto; se escala al humano.",
      regla: "moc.puntaje_escalar",
      version,
    };
  }

  if (elegida.accion !== "actuar") return elegida;

  if (!reversible && !(confianza >= politica.confianzaMinimaIrreversible)) {
    return {
      accion: "preguntar",
      razon: "Es irreversible y la confianza es baja; se confirma antes.",
      regla: "moc.irreversible_confianza_baja",
      version,
    };
  }
  if (!(confianza >= politica.confianzaMinimaActuar)) {
    return {
      accion: "preguntar",
      razon: "La confianza es baja; se confirma antes de actuar.",
      regla: "moc.confianza_baja",
      version,
    };
  }
  if (
    politica.riesgoMaximoActuar !== undefined &&
    enRango(politica.riesgoMaximoActuar) &&
    riesgo > politica.riesgoMaximoActuar
  ) {
    return {
      accion: "preguntar",
      razon: "El riesgo es alto para actuar solo; se confirma antes.",
      regla: "moc.riesgo_alto",
      version,
    };
  }
  if (
    politica.impactoMaximoActuar !== undefined &&
    enRango(politica.impactoMaximoActuar) &&
    impacto > politica.impactoMaximoActuar
  ) {
    return {
      accion: "preguntar",
      razon: "El impacto es alto para actuar solo; se confirma antes.",
      regla: "moc.impacto_alto",
      version,
    };
  }
  if (
    puntajePrudencia !== undefined &&
    politica.puntaje?.umbralPreguntar !== undefined &&
    enRango(politica.puntaje.umbralPreguntar) &&
    puntajePrudencia > politica.puntaje.umbralPreguntar
  ) {
    return {
      accion: "preguntar",
      razon: "El puntaje combinado de cautela supera el límite para actuar solo; se confirma.",
      regla: "moc.puntaje_preguntar",
      version,
    };
  }
  return elegida;
}

function adjuntarRastro(
  decision: Decision,
  reglaInicial: string,
  reglasAplicadas: RastroDecision["reglasAplicadas"],
  puntajePrudencia?: number,
): Decision {
  const rastro: RastroDecision = {
    reglasAplicadas,
    ...(puntajePrudencia !== undefined ? { puntajePrudencia } : {}),
    ...(decision.regla !== reglaInicial ? { motivoAjuste: decision.regla } : {}),
  };
  return { ...decision, rastro };
}

export function decidirAccion(
  situacion: Situacion,
  politica: Politica,
  opciones: OpcionesDecision = {},
): Decision {
  const version = politica?.version ?? "desconocida";
  try {
    const mal = problema(situacion);
    if (mal) {
      const base =
        escalamientoPrudente(situacion, politica, version) ?? {
          accion: "preguntar",
          razon: `Datos incompletos: ${mal}.`,
          regla: "moc.datos_invalidos",
          version,
        };
      const final = aplicarAntiBucle(base, situacion, politica, opciones, version);
      return opciones.incluirRastro
        ? adjuntarRastro(final, base.regla, base.regla.startsWith("moc.") ? [] : [{ id: base.regla, accion: base.accion }])
        : final;
    }

    const reglasAplicadas: RastroDecision["reglasAplicadas"] = [];
    let elegida: Decision | null = null;

    for (const regla of politica?.reglas ?? []) {
      if (!(regla.accion in PRUDENCIA) || !cumple(regla.cuando, situacion)) continue;
      reglasAplicadas.push({ id: regla.id, accion: regla.accion });
      if (!elegida || PRUDENCIA[regla.accion] > PRUDENCIA[elegida.accion]) {
        elegida = { accion: regla.accion, razon: regla.razon, regla: regla.id, version };
      }
    }

    if (!elegida) {
      const defecto =
        politica?.accionPorDefecto && politica.accionPorDefecto in PRUDENCIA
          ? politica.accionPorDefecto
          : "preguntar";
      elegida = {
        accion: defecto,
        razon: "Ninguna regla aplica; se usa la acción por defecto.",
        regla: defecto === "preguntar" ? "moc.sin_regla" : "moc.por_defecto",
        version,
      };
    }

    const puntajePrudencia = politica?.puntaje
      ? calcularPuntajePrudencia(situacion.variables, politica.puntaje)
      : undefined;

    const conUmbrales = aplicarUmbrales(
      elegida,
      situacion,
      politica,
      version,
      puntajePrudencia,
    );
    const final = aplicarAntiBucle(conUmbrales, situacion, politica, opciones, version);

    return opciones.incluirRastro
      ? adjuntarRastro(final, elegida.regla, reglasAplicadas, puntajePrudencia)
      : final;
  } catch {
    return {
      accion: "preguntar",
      razon: "Error al evaluar; se pregunta.",
      regla: "moc.error",
      version,
    };
  }
}

export interface Resultado {
  /** La acción final del mensaje: la más prudente de todas. */
  decision: Decision;
  /** Una decisión por situación, en el mismo orden. */
  decisiones: Decision[];
}

/** Un mensaje puede traer varias situaciones (ej. reprogramar = actuar + queja = escalar). */
export function decidirVarias(
  situaciones: Situacion[],
  politica: Politica,
  opciones: OpcionesDecision = {},
): Resultado {
  const decisiones = Array.isArray(situaciones)
    ? situaciones.map((s) => decidirAccion(s, politica, opciones))
    : [];
  if (decisiones.length === 0) {
    const vacia: Decision = {
      accion: "preguntar",
      razon: "No hay nada que decidir; se pregunta.",
      regla: "moc.sin_situaciones",
      version: politica?.version ?? "desconocida",
    };
    return { decision: vacia, decisiones: [] };
  }
  const decision = decisiones.reduce((a, b) =>
    PRUDENCIA[b.accion] > PRUDENCIA[a.accion] ? b : a,
  );
  return { decision, decisiones };
}

export interface RegistroDecision {
  situacion: Situacion;
  decision: Decision;
}

export interface OpcionesRegistro extends OpcionesDecision {
  esperaMaximaMs?: number;
  enmascarado?: OpcionesEnmascarado;
}

/** Si guardar no responde en este tiempo, se sigue sin esperar más. */
export const ESPERA_MAXIMA_GUARDAR_MS = 3000;

/**
 * Decide, enmascara y guarda cada situación. Si guardar falla o tarda, avisa y sigue:
 * la decisión nunca depende de que el registro funcione.
 */
export async function decidirYRegistrar(
  situaciones: Situacion[],
  politica: Politica,
  guardar: (registros: RegistroDecision[]) => Promise<void>,
  avisar: (error: unknown) => void,
  opciones: OpcionesRegistro = {},
): Promise<Resultado> {
  const resultado = decidirVarias(situaciones, politica, opciones);
  const esperaMs = opciones.esperaMaximaMs ?? ESPERA_MAXIMA_GUARDAR_MS;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    const lista = Array.isArray(situaciones) ? situaciones : [];
    const registros = lista.map((s, i) => ({
      situacion: enmascararSituacion(s, opciones.enmascarado),
      decision: resultado.decisiones[i]!,
    }));
    if (registros.length > 0) {
      const limite = new Promise<never>((_, rechazar) => {
        temporizador = setTimeout(
          () => rechazar(new Error("Guardar la decisión tardó demasiado")),
          esperaMs,
        );
      });
      await Promise.race([guardar(registros), limite]);
    }
  } catch (error) {
    try {
      avisar(error);
    } catch {
      // avisar tampoco puede tumbar la decisión
    }
  } finally {
    clearTimeout(temporizador);
  }
  return resultado;
}