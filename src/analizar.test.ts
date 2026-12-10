import { describe, expect, it } from "vitest";
import {
  analizarHistorial,
  decidirAccion,
  evaluarPrecision,
  formatearReporteMejora,
  POLITICA_EJEMPLO,
  type RegistroDecision,
  type Situacion,
} from "./index.js";

const sit = (
  intencion: string,
  vars: Partial<Situacion["variables"]> = {},
  senales?: Situacion["senales"],
): Situacion => ({
  proyecto: "soporte",
  intencion,
  variables: { confianza: 0.9, riesgo: 0.1, reversible: true, impacto: 0.2, ...vars },
  ...(senales ? { senales } : {}),
});

const reg = (s: Situacion): RegistroDecision => ({
  situacion: s,
  decision: decidirAccion(s, POLITICA_EJEMPLO),
});

describe("analizarHistorial, evaluarPrecision y formatearReporteMejora", () => {
  it("detecta huecos sin regla, anti-bucle y reglas sin uso", () => {
    const historial: RegistroDecision[] = [
      reg(sit("cotizar_especial")),
      reg(sit("cotizar_especial")),
      reg(sit("cotizar_especial")),
      reg(sit("cotizar_especial")),
      reg(sit("cotizar_especial")),
      reg(sit("no_entendido", {}, { preguntas_seguidas: 3 })),
      reg(sit("informar")),
    ];

    const res = analizarHistorial(historial, POLITICA_EJEMPLO);
    expect(res.total).toBe(7);
    expect(res.sinReglaPorIntencion["cotizar_especial"]).toBe(5);
    expect(res.frenos.antiBucle).toBe(1);
    expect(res.reglasSinUso).toContain("ejemplo.queja");
    expect(res.sugerencias.some((s) => s.tipo === "hueco_sin_regla" && s.prioridad === "alta")).toBe(true);
    expect(res.sugerencias.some((s) => s.tipo === "bucle_frecuente")).toBe(true);
  });

  it("evalúa precisión frente a etiquetas humanas y formatea el reporte", () => {
    const precision = evaluarPrecision(
      [
        { situacion: sit("informar"), accionEsperada: "actuar" },
        { situacion: sit("ejecutar"), accionEsperada: "escalar" },
        { situacion: sit("queja"), accionEsperada: "escalar" },
      ],
      POLITICA_EJEMPLO,
    );

    expect(precision.total).toBe(3);
    expect(precision.aciertos).toBe(2);
    expect(precision.falsosActuar).toBe(1);
    expect(precision.errores).toHaveLength(1);

    const analisis = analizarHistorial([reg(sit("cotizar"))], POLITICA_EJEMPLO);
    const md = formatearReporteMejora(analisis, precision);
    expect(md).toContain("Reporte de mejora continua");
    expect(md).toContain("Precisión vs humano");
    expect(md).toContain("cotizar");
  });
});