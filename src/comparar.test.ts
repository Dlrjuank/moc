import { describe, expect, it } from "vitest";
import { compararPoliticas, POLITICA_EJEMPLO, reevaluarHistorial, type Politica, type Situacion } from "./index.js";

const sit = (intencion: string, confianza = 0.9): Situacion => ({
  proyecto: "citas",
  intencion,
  variables: { confianza, riesgo: 0.1, reversible: true, impacto: 0.2 },
});

describe("compararPoliticas y reevaluarHistorial", () => {
  it("resume cambios entre dos políticas sobre situaciones reales", () => {
    const masEstricta: Politica = {
      ...POLITICA_EJEMPLO,
      version: "ejemplo-v2",
      confianzaMinimaActuar: 0.95,
    };

    const res = compararPoliticas(
      [sit("ejecutar", 0.8), sit("informar", 0.98), sit("queja", 0.9)],
      POLITICA_EJEMPLO,
      masEstricta,
    );

    expect(res.total).toBe(3);
    expect(res.totalCambios).toBe(1);
    expect(res.masPrudentes).toBe(1);
    expect(res.menosPrudentes).toBe(0);
    expect(res.matriz).toEqual({ "actuar->preguntar": 1 });
  });

  it("reevaluarHistorial usa la decisión guardada cuando existe", () => {
    const res = reevaluarHistorial(
      [
        {
          id: "d1",
          situacion: sit("ejecutar", 0.9),
          decision: { accion: "preguntar", razon: "antes", regla: "old", version: "v0" },
        },
      ],
      POLITICA_EJEMPLO,
    );
    expect(res.totalCambios).toBe(1);
    expect(res.menosPrudentes).toBe(1);
    expect(res.cambios[0]?.id).toBe("d1");
  });
});