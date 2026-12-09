import type { Accion, ConfigPuntaje, Politica, ReglaPolitica } from "./tipos.js";

export interface ResultadoValidacion {
  valida: boolean;
  errores: string[];
  advertencias: string[];
}

const ACCIONES_VALIDAS = new Set<Accion>(["actuar", "preguntar", "escalar"]);

const enRango = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;

const noNegativo = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0;

function validarUmbralOpcional(
  valor: unknown,
  nombre: string,
  errores: string[],
): void {
  if (valor !== undefined && !enRango(valor)) {
    errores.push(`${nombre} debe ser un número entre 0 y 1.`);
  }
}

function validarPuntaje(
  puntaje: unknown,
  errores: string[],
  advertencias: string[],
): void {
  if (puntaje === undefined) return;
  if (typeof puntaje !== "object" || puntaje === null) {
    errores.push("puntaje debe ser un objeto.");
    return;
  }
  const c = puntaje as ConfigPuntaje;
  const pesos = [
    ["pesoIncertidumbre", c.pesoIncertidumbre],
    ["pesoRiesgo", c.pesoRiesgo],
    ["pesoImpacto", c.pesoImpacto],
    ["pesoIrreversible", c.pesoIrreversible],
  ] as const;

  for (const [nombre, valor] of pesos) {
    if (valor !== undefined && !noNegativo(valor)) {
      errores.push(`puntaje.${nombre} debe ser un número mayor o igual a 0.`);
    }
  }

  validarUmbralOpcional(c.umbralPreguntar, "puntaje.umbralPreguntar", errores);
  validarUmbralOpcional(c.umbralEscalar, "puntaje.umbralEscalar", errores);

  if (
    enRango(c.umbralPreguntar) &&
    enRango(c.umbralEscalar) &&
    c.umbralEscalar < c.umbralPreguntar
  ) {
    advertencias.push(
      "puntaje.umbralEscalar es menor que puntaje.umbralPreguntar; umbralPreguntar nunca aplicará.",
    );
  }
}

/**
 * Revisa que una política esté bien formada antes de activarla en un asistente.
 * Detecta umbrales fuera de rango, IDs duplicados, acciones inválidas o incoherencias.
 */
export function validarPolitica(politica: unknown): ResultadoValidacion {
  const errores: string[] = [];
  const advertencias: string[] = [];

  if (typeof politica !== "object" || politica === null) {
    return { valida: false, errores: ["La política debe ser un objeto."], advertencias };
  }

  const p = politica as Partial<Politica>;

  if (typeof p.version !== "string" || !p.version.trim()) {
    errores.push("Falta la versión de la política.");
  }

  if (!enRango(p.confianzaMinimaActuar)) {
    errores.push("confianzaMinimaActuar debe ser un número entre 0 y 1.");
  }
  if (!enRango(p.confianzaMinimaIrreversible)) {
    errores.push("confianzaMinimaIrreversible debe ser un número entre 0 y 1.");
  }
  if (
    enRango(p.confianzaMinimaActuar) &&
    enRango(p.confianzaMinimaIrreversible) &&
    p.confianzaMinimaIrreversible < p.confianzaMinimaActuar
  ) {
    errores.push(
      "confianzaMinimaIrreversible no puede ser menor que confianzaMinimaActuar.",
    );
  }

  validarUmbralOpcional(p.riesgoMaximoActuar, "riesgoMaximoActuar", errores);
  validarUmbralOpcional(p.riesgoMaximoEscalar, "riesgoMaximoEscalar", errores);
  validarUmbralOpcional(p.impactoMaximoActuar, "impactoMaximoActuar", errores);

  if (
    p.maxPreguntasSeguidas !== undefined &&
    (!Number.isInteger(p.maxPreguntasSeguidas) || p.maxPreguntasSeguidas < 1)
  ) {
    errores.push("maxPreguntasSeguidas debe ser un entero mayor o igual a 1.");
  }

  validarPuntaje(p.puntaje, errores, advertencias);

  if (
    enRango(p.riesgoMaximoActuar) &&
    enRango(p.riesgoMaximoEscalar) &&
    p.riesgoMaximoEscalar < p.riesgoMaximoActuar
  ) {
    advertencias.push(
      "riesgoMaximoEscalar es menor que riesgoMaximoActuar; riesgoMaximoActuar nunca aplicará.",
    );
  }

  if (p.accionPorDefecto !== undefined) {
    if (!ACCIONES_VALIDAS.has(p.accionPorDefecto)) {
      errores.push("accionPorDefecto debe ser 'actuar', 'preguntar' o 'escalar'.");
    } else if (p.accionPorDefecto === "actuar") {
      advertencias.push(
        "accionPorDefecto es 'actuar'; lo recomendado por prudencia es 'preguntar'.",
      );
    }
  }

  if (!Array.isArray(p.reglas)) {
    errores.push("reglas debe ser una lista.");
  } else {
    if (p.reglas.length === 0) {
      advertencias.push("La política no tiene reglas; todo caerá en la acción por defecto.");
    }
    const ids = new Set<string>();
    p.reglas.forEach((r: Partial<ReglaPolitica>, idx: number) => {
      const prefijo = `Regla [${idx}]`;
      if (typeof r !== "object" || r === null) {
        errores.push(`${prefijo} no es un objeto válido.`);
        return;
      }
      if (typeof r.id !== "string" || !r.id.trim()) {
        errores.push(`${prefijo} no tiene id.`);
      } else if (ids.has(r.id)) {
        errores.push(`El id de regla '${r.id}' está duplicado.`);
      } else {
        ids.add(r.id);
      }
      if (!r.accion || !ACCIONES_VALIDAS.has(r.accion)) {
        errores.push(`${prefijo} (${r.id ?? "sin id"}) tiene acción inválida.`);
      }
      if (typeof r.razon !== "string" || !r.razon.trim()) {
        errores.push(`${prefijo} (${r.id ?? "sin id"}) debe tener una razón.`);
      }
      if (typeof r.cuando !== "object" || r.cuando === null) {
        errores.push(`${prefijo} (${r.id ?? "sin id"}) debe definir 'cuando'.`);
      }
    });
  }

  return { valida: errores.length === 0, errores, advertencias };
}