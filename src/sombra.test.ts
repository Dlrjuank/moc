import { describe, expect, it, vi } from "vitest";
import {
  decidirEnSombra,
  decidirVariasEnSombra,
  decidirYRegistrarConSombra,
  POLITICA_EJEMPLO,
  type Politica,
  type Situacion,
} from "./index.js";

const sit = (intencion: string, confianza = 0.8): Situacion => ({
  proyecto: "citas",
  intencion,
  variables: { confianza, riesgo: 0.1, reversible: true, impacto: 0.2 },
});

describe("modo sombra", () => {
  const estricta: Politica = {
    ...POLITICA_EJEMPLO,
    version: "sombra-v2",
    confianzaMinimaActuar: 0.9,
  };

  it("decidirEnSombra devuelve ambas decisiones sin mezclarlas", () => {
    const res = decidirEnSombra(sit("ejecutar", 0.8), POLITICA_EJEMPLO, estricta);
    expect(res.activa.accion).toBe("actuar");
    expect(res.sombra.accion).toBe("preguntar");
    expect(res.coinciden).toBe(false);
  });

  it("decidirVariasEnSombra reporta diferencias por índice", () => {
    const res = decidirVariasEnSombra(
      [sit("informar", 0.95), sit("ejecutar", 0.8)],
      POLITICA_EJEMPLO,
      estricta,
    );
    expect(res.coinciden).toBe(false);
    expect(res.diferencias).toHaveLength(1);
    expect(res.diferencias[0]?.indice).toBe(1);
  });

  it("decidirYRegistrarConSombra siempre entrega la activa aunque falle registrarSombra", async () => {
    const guardar = vi.fn(async () => {});
    const avisar = vi.fn();
    const res = await decidirYRegistrarConSombra(
      [sit("ejecutar", 0.8)],
      POLITICA_EJEMPLO,
      estricta,
      guardar,
      avisar,
      {
        registrarSombra: async () => {
          throw new Error("fallo sombra");
        },
      },
    );
    expect(res.decision.accion).toBe("actuar");
    expect(guardar).toHaveBeenCalledOnce();
    expect(avisar).toHaveBeenCalledOnce();
  });
});