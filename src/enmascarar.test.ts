import { describe, expect, it } from "vitest";
import { enmascararSituacion } from "./index.js";

describe("enmascararSituacion", () => {
  it("oculta texto libre y deja solo identificadores cortos y booleanos/números", () => {
    const s = enmascararSituacion({
      proyecto: "nic_citas",
      intencion: "agendar",
      variables: { confianza: 0.9, riesgo: 0.1, reversible: true, impacto: 0.2 },
      senales: {
        servicio: "semipermanente",
        nombre_clienta: "Ana Gómez 3001234567",
        es_vip: true,
        intentos: 2,
      },
    });
    expect(s.proyecto).toBe("nic_citas");
    expect(s.senales).toEqual({
      servicio: "semipermanente",
      nombre_clienta: "[texto]",
      es_vip: true,
      intentos: 2,
    });
  });

  it("maneja entradas nulas o corruptas sin lanzar", () => {
    const s = enmascararSituacion(null);
    expect(s.proyecto).toBe("[invalida]");
    expect(s.senales).toEqual({ invalida: true });
  });
});