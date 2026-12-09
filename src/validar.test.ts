import { describe, expect, it } from "vitest";
import { POLITICA_EJEMPLO, validarPolitica } from "./index.js";

describe("validarPolitica", () => {
  it("aprueba la política de ejemplo", () => {
    const res = validarPolitica(POLITICA_EJEMPLO);
    expect(res.valida).toBe(true);
    expect(res.errores).toEqual([]);
  });

  it("detecta IDs duplicados y umbrales incoherentes", () => {
    const res = validarPolitica({
      version: "bad",
      confianzaMinimaActuar: 0.8,
      confianzaMinimaIrreversible: 0.5,
      riesgoMaximoActuar: 1.5,
      reglas: [
        { id: "r1", cuando: {}, accion: "actuar", razon: "ok" },
        { id: "r1", cuando: {}, accion: "escalar", razon: "dup" },
      ],
    });
    expect(res.valida).toBe(false);
    expect(res.errores.length).toBeGreaterThanOrEqual(3);
  });

  it("valida puntaje y maxPreguntasSeguidas inválidos", () => {
    const res = validarPolitica({
      ...POLITICA_EJEMPLO,
      maxPreguntasSeguidas: 0,
      puntaje: {
        pesoRiesgo: -1,
        umbralPreguntar: 0.8,
        umbralEscalar: 0.5,
      },
    });
    expect(res.valida).toBe(false);
    expect(res.errores.length).toBeGreaterThanOrEqual(2);
    expect(res.advertencias.length).toBeGreaterThanOrEqual(1);
  });
});