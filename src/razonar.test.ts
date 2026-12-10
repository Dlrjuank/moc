import { describe, expect, it } from "vitest";
import { detectarAnomalias, explicarDecision, POLITICA_EJEMPLO, type Situacion } from "./index.js";

const sit = (
  intencion: string,
  extra: Partial<Situacion> = {},
  vars: Partial<Situacion["variables"]> = {},
): Situacion => ({
  proyecto: "soporte",
  intencion,
  variables: {
    confianza: 0.9,
    riesgo: 0.2,
    reversible: true,
    impacto: 0.2,
    ...vars,
  },
  ...extra,
});

describe("detectarAnomalias y explicarDecision", () => {
  it("detecta incoherencias cuando la IA reporta no_entendido con confianza alta", () => {
    const anomalias = detectarAnomalias(sit("no_entendido", {}, { confianza: 0.92 }));
    expect(anomalias).toHaveLength(1);
    expect(anomalias[0]?.codigo).toBe("confianza_alta_en_no_entendido");
  });

  it("detecta riesgo subestimado cuando hay señal de queja", () => {
    const anomalias = detectarAnomalias(
      sit("informar", { senales: { queja: true } }, { riesgo: 0.1 }),
    );
    expect(anomalias[0]?.codigo).toBe("riesgo_subestimado_en_queja");
  });

  it("explicarDecision entrega resumen, conflicto de reglas, puntaje y urgencia", () => {
    const exp = explicarDecision(
      sit("ejecutar", { senales: { pide_humano: true } }),
      POLITICA_EJEMPLO,
    );
    expect(exp.decision.accion).toBe("escalar");
    expect(exp.factores.huboConflictoDeReglas).toBe(true);
    expect(exp.factores.senalesActivas).toContain("pide_humano");
    expect(exp.resumenEjecutivo).toContain("ESCALAR");
    expect(exp.siguientePasoSugerido).toContain("responsable humano");
  });

  it("marca urgencia alta cuando escala por anti-bucle o queja", () => {
    const exp = explicarDecision(sit("queja", {}, { riesgo: 0.85 }), POLITICA_EJEMPLO);
    expect(exp.urgencia).toBe("alta");
    expect(exp.siguientePasoSugerido).toContain("prioridad alta");
  });
});