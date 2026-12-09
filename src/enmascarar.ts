import type { Situacion } from "./tipos.js";

const IDENTIFICADOR_BASE = /^[a-z0-9_-]{1,40}$/;

export interface OpcionesEnmascarado {
  /** Claves de `senales` que pueden conservar texto libre (por defecto ninguna). */
  clavesPermitidasTextoLibre?: string[];
  /** Longitud máxima para considerar un texto como identificador corto (por defecto 40). */
  longitudMaximaId?: number;
}

const esIdentificador = (v: unknown, maxLen: number): v is string => {
  if (typeof v !== "string" || v.length === 0 || v.length > maxLen) return false;
  return maxLen === 40 ? IDENTIFICADOR_BASE.test(v) : /^[a-z0-9_-]+$/.test(v);
};

const identificador = (v: unknown, maxLen: number): string =>
  esIdentificador(v, maxLen) ? v : "[oculto]";

/**
 * Prepara una situación para guardarla en registro sin datos personales (Ley 1581).
 * Usa lista blanca estricta: cualquier texto libre queda como "[texto]" o "[oculto]".
 * Nunca lanza: una situación rota se marca como inválida.
 */
export function enmascararSituacion(
  situacion: unknown,
  opciones: OpcionesEnmascarado = {},
): Situacion {
  if (typeof situacion !== "object" || situacion === null) {
    return {
      proyecto: "[invalida]",
      intencion: "[invalida]",
      variables: { confianza: 0, riesgo: 0, reversible: false, impacto: 0 },
      senales: { invalida: true },
    };
  }

  const maxLen = opciones.longitudMaximaId ?? 40;
  const permitidas = new Set(opciones.clavesPermitidasTextoLibre ?? []);
  const s = situacion as Partial<Situacion>;
  const v = (
    typeof s.variables === "object" && s.variables !== null ? s.variables : {}
  ) as Partial<Situacion["variables"]>;
  const numero = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : -1);

  const enmascarada: Situacion = {
    proyecto: identificador(s.proyecto, maxLen),
    intencion: identificador(s.intencion, maxLen),
    variables: {
      confianza: numero(v.confianza),
      riesgo: numero(v.riesgo),
      reversible: v.reversible === true,
      impacto: numero(v.impacto),
    },
  };

  if (typeof s.senales === "object" && s.senales !== null && !Array.isArray(s.senales)) {
    const senales: Record<string, boolean | number | string> = {};
    for (const [clave, valor] of Object.entries(s.senales)) {
      if (!esIdentificador(clave, maxLen)) continue;
      if (typeof valor === "boolean") senales[clave] = valor;
      else if (typeof valor === "number" && Number.isFinite(valor)) senales[clave] = valor;
      else if (typeof valor === "string") {
        senales[clave] =
          permitidas.has(clave) || esIdentificador(valor, maxLen) ? valor : "[texto]";
      }
    }
    enmascarada.senales = senales;
  }

  return enmascarada;
}