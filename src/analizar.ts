import { decidirAccion } from "./decidir.js";
import type { RegistroDecision } from "./decidir.js";
import type { Accion, Decision, Politica, Situacion } from "./tipos.js";

export interface ResumenIntencion {
  intencion: string;
  total: number;
  actuar: number;
  preguntar: number;
  escalar: number;
  confianzaPromedio: number;
  riesgoPromedio: number;
}

export interface SugerenciaMejora {
  tipo: "hueco_sin_regla" | "regla_sin_uso" | "bucle_frecuente" | "confianza_baja" | "datos_invalidos";
  prioridad: "alta" | "media" | "baja";
  titulo: string;
  detalle: string;
  accionSugerida: string;
}

export interface ResultadoAnalisis {
  total: number;
  distribucion: Record<Accion, number>;
  /** Porcentaje (0..1) de situaciones resueltas con `actuar`. */
  tasaAutonomia: number;
  usoReglas: Record<string, number>;
  reglasSinUso: string[];
  sinReglaPorIntencion: Record<string, number>;
  frenos: {
    datosInvalidos: number;
    antiBucle: number;
    confianzaBaja: number;
    irreversibleConfianzaBaja: number;
    riesgoAlto: number;
    riesgoExtremo: number;
    impactoAlto: number;
    puntajePreguntar: number;
    puntajeEscalar: number;
  };
  porIntencion: ResumenIntencion[];
  sugerencias: SugerenciaMejora[];
}

export interface CasoEtiquetado {
  id?: string;
  situacion: Situacion;
  accionEsperada: Accion;
  decision?: Decision;
}

export interface ErrorPrecision {
  indice: number;
  id?: string;
  situacion: Situacion;
  obtenida: Decision;
  esperada: Accion;
}

export interface ResultadoPrecision {
  total: number;
  aciertos: number;
  precision: number;
  /** Actuó solo cuando debía preguntar o escalar (riesgo alto). */
  falsosActuar: number;
  /** Escaló cuando podía actuar solo (fricción innecesaria). */
  sobreEscalamiento: number;
  matrizConfusion: Record<string, number>;
  errores: ErrorPrecision[];
}

const red = (n: number) => Number(n.toFixed(4));

/**
 * Analiza un historial de decisiones reales frente a una política para detectar
 * huecos, reglas muertas, cuellos de botella y oportunidades de mejora continua.
 */
export function analizarHistorial(
  historial: Array<Pick<RegistroDecision, "situacion" | "decision">>,
  politica: Politica,
): ResultadoAnalisis {
  const distribucion: Record<Accion, number> = { actuar: 0, preguntar: 0, escalar: 0 };
  const usoReglas: Record<string, number> = {};
  const sinReglaPorIntencion: Record<string, number> = {};
  const frenos = {
    datosInvalidos: 0,
    antiBucle: 0,
    confianzaBaja: 0,
    irreversibleConfianzaBaja: 0,
    riesgoAlto: 0,
    riesgoExtremo: 0,
    impactoAlto: 0,
    puntajePreguntar: 0,
    puntajeEscalar: 0,
  };

  const intencionesMap = new Map<
    string,
    { total: number; actuar: number; preguntar: number; escalar: number; sumConf: number; sumRiesgo: number }
  >();

  for (const item of historial) {
    const d = item.decision;
    const s = item.situacion;
    distribucion[d.accion] = (distribucion[d.accion] ?? 0) + 1;
    usoReglas[d.regla] = (usoReglas[d.regla] ?? 0) + 1;

    if (d.regla === "moc.sin_regla" || d.regla === "moc.por_defecto") {
      sinReglaPorIntencion[s.intencion] = (sinReglaPorIntencion[s.intencion] ?? 0) + 1;
    } else if (d.regla === "moc.datos_invalidos") frenos.datosInvalidos++;
    else if (d.regla === "moc.anti_bucle") frenos.antiBucle++;
    else if (d.regla === "moc.confianza_baja") frenos.confianzaBaja++;
    else if (d.regla === "moc.irreversible_confianza_baja") frenos.irreversibleConfianzaBaja++;
    else if (d.regla === "moc.riesgo_alto") frenos.riesgoAlto++;
    else if (d.regla === "moc.riesgo_extremo") frenos.riesgoExtremo++;
    else if (d.regla === "moc.impacto_alto") frenos.impactoAlto++;
    else if (d.regla === "moc.puntaje_preguntar") frenos.puntajePreguntar++;
    else if (d.regla === "moc.puntaje_escalar") frenos.puntajeEscalar++;

    const actual = intencionesMap.get(s.intencion) ?? {
      total: 0,
      actuar: 0,
      preguntar: 0,
      escalar: 0,
      sumConf: 0,
      sumRiesgo: 0,
    };
    actual.total++;
    actual[d.accion]++;
    actual.sumConf += typeof s.variables?.confianza === "number" && s.variables.confianza >= 0 ? s.variables.confianza : 0;
    actual.sumRiesgo += typeof s.variables?.riesgo === "number" && s.variables.riesgo >= 0 ? s.variables.riesgo : 0;
    intencionesMap.set(s.intencion, actual);
  }

  const reglasSinUso = (politica.reglas ?? [])
    .map((r) => r.id)
    .filter((id) => (usoReglas[id] ?? 0) === 0);

  const porIntencion: ResumenIntencion[] = [...intencionesMap.entries()]
    .map(([intencion, st]) => ({
      intencion,
      total: st.total,
      actuar: st.actuar,
      preguntar: st.preguntar,
      escalar: st.escalar,
      confianzaPromedio: red(st.sumConf / st.total),
      riesgoPromedio: red(st.sumRiesgo / st.total),
    }))
    .sort((a, b) => b.total - a.total);

  const sugerencias: SugerenciaMejora[] = [];

  for (const [intencion, cantidad] of Object.entries(sinReglaPorIntencion).sort((a, b) => b[1] - a[1])) {
    sugerencias.push({
      tipo: "hueco_sin_regla",
      prioridad: cantidad >= 5 ? "alta" : "media",
      titulo: `Intención '${intencion}' sin regla explícita (${cantidad} veces)`,
      detalle: `Cayó ${cantidad} veces en fallback porque ninguna regla la cubre.`,
      accionSugerida: `Agregar una regla para '${intencion}' en la política.`,
    });
  }

  if (frenos.antiBucle > 0) {
    sugerencias.push({
      tipo: "bucle_frecuente",
      prioridad: frenos.antiBucle >= 3 ? "alta" : "media",
      titulo: `El anti-bucle se activó ${frenos.antiBucle} veces`,
      detalle: "Los usuarios llegaron al límite de preguntas seguidas sin resolver.",
      accionSugerida: "Revisar los prompts de aclaración o bajar maxPreguntasSeguidas para escalar antes.",
    });
  }

  if (frenos.datosInvalidos > 0) {
    sugerencias.push({
      tipo: "datos_invalidos",
      prioridad: "alta",
      titulo: `${frenos.datosInvalidos} situaciones con datos inválidos`,
      detalle: "La IA o el conector enviaron variables fuera de rango o incompletas.",
      accionSugerida: "Revisar el esquema de salida del modelo antes de llamar a decidirAccion.",
    });
  }

  for (const r of porIntencion) {
    if (r.total >= 3 && r.confianzaPromedio < politica.confianzaMinimaActuar) {
      sugerencias.push({
        tipo: "confianza_baja",
        prioridad: "media",
        titulo: `Confianza promedio baja en '${r.intencion}' (${r.confianzaPromedio})`,
        detalle: `En ${r.total} casos la confianza promedio estuvo por debajo de ${politica.confianzaMinimaActuar}.`,
        accionSugerida: "Mejorar las instrucciones o ejemplos de esa intención en el asistente.",
      });
    }
  }

  if (historial.length >= 20 && reglasSinUso.length > 0) {
    sugerencias.push({
      tipo: "regla_sin_uso",
      prioridad: "baja",
      titulo: `${reglasSinUso.length} regla(s) sin uso en ${historial.length} casos`,
      detalle: `Reglas sin disparos: ${reglasSinUso.join(", ")}.`,
      accionSugerida: "Verificar si siguen vigentes o si otra regla previa las está tapando.",
    });
  }

  const total = historial.length;
  return {
    total,
    distribucion,
    tasaAutonomia: total > 0 ? red(distribucion.actuar / total) : 0,
    usoReglas,
    reglasSinUso,
    sinReglaPorIntencion,
    frenos,
    porIntencion,
    sugerencias,
  };
}

/**
 * Mide la precisión real de una política frente a casos revisados por un humano
 * (`accionEsperada`), detectando falsos actuar y sobre-escalamientos.
 */
export function evaluarPrecision(
  casos: CasoEtiquetado[],
  politica?: Politica,
): ResultadoPrecision {
  const errores: ErrorPrecision[] = [];
  const matrizConfusion: Record<string, number> = {};
  let aciertos = 0;
  let falsosActuar = 0;
  let sobreEscalamiento = 0;

  for (let i = 0; i < casos.length; i++) {
    const caso = casos[i]!;
    const obtenida = politica
      ? decidirAccion(caso.situacion, politica)
      : (caso.decision ?? {
          accion: "preguntar" as const,
          razon: "Sin decisión.",
          regla: "moc.sin_base",
          version: "desconocida",
        });

    const clave = `${obtenida.accion}->${caso.accionEsperada}`;
    matrizConfusion[clave] = (matrizConfusion[clave] ?? 0) + 1;

    if (obtenida.accion === caso.accionEsperada) {
      aciertos++;
    } else {
      if (obtenida.accion === "actuar" && caso.accionEsperada !== "actuar") falsosActuar++;
      if (obtenida.accion === "escalar" && caso.accionEsperada === "actuar") sobreEscalamiento++;
      errores.push({
        indice: i,
        id: caso.id,
        situacion: caso.situacion,
        obtenida,
        esperada: caso.accionEsperada,
      });
    }
  }

  const total = casos.length;
  return {
    total,
    aciertos,
    precision: total > 0 ? red(aciertos / total) : 0,
    falsosActuar,
    sobreEscalamiento,
    matrizConfusion,
    errores,
  };
}

/**
 * Genera un reporte corto en Markdown listo para revisar semanalmente.
 */
export function formatearReporteMejora(
  analisis: ResultadoAnalisis,
  precision?: ResultadoPrecision,
): string {
  const lineas: string[] = [
    "# Reporte de mejora continua — MOC",
    "",
    `- **Total evaluado:** ${analisis.total}`,
    `- **Distribución:** actuar ${analisis.distribucion.actuar} · preguntar ${analisis.distribucion.preguntar} · escalar ${analisis.distribucion.escalar}`,
    `- **Autonomía:** ${Math.round(analisis.tasaAutonomia * 100)}%`,
  ];

  if (precision) {
    lineas.push(
      `- **Precisión vs humano:** ${Math.round(precision.precision * 100)}% (${precision.aciertos}/${precision.total}) · falsos actuar: ${precision.falsosActuar} · sobre-escalamiento: ${precision.sobreEscalamiento}`,
    );
  }

  if (analisis.sugerencias.length > 0) {
    lineas.push("", "## Sugerencias prioritarias");
    for (const s of analisis.sugerencias) {
      lineas.push(`- **[${s.prioridad.toUpperCase()}] ${s.titulo}:** ${s.accionSugerida}`);
    }
  } else {
    lineas.push("", "Sin hallazgos pendientes; la política está cubriendo bien los casos.");
  }

  return lineas.join("\n");
}