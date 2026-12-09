import { describe, expect, it, vi } from "vitest";
import {
  decidirAccion,
  decidirVarias,
  decidirYRegistrar,
  masPrudente,
  POLITICA_EJEMPLO,
  type Politica,
  type Situacion,
} from "./index.js";

const sit = (
  intencion: string,
  extra: Partial<Situacion> = {},
  vars: Partial<Situacion["variables"]> = {},
): Situacion => ({
  proyecto: "asistente_prueba",
  intencion,
  variables: {
    confianza: 0.95,
    riesgo: 0.1,
    reversible: true,
    impacto: 0.2,
    ...vars,
  },
  ...extra,
});

describe("decidirAccion", () => {
  it("aplica reglas básicas de la política de ejemplo", () => {
    expect(decidirAccion(sit("informar"), POLITICA_EJEMPLO).accion).toBe("actuar");
    expect(decidirAccion(sit("no_entendido"), POLITICA_EJEMPLO).accion).toBe("preguntar");
    expect(decidirAccion(sit("queja"), POLITICA_EJEMPLO).accion).toBe("escalar");
    expect(
      decidirAccion(sit("ejecutar", { senales: { pide_humano: true } }), POLITICA_EJEMPLO).accion,
    ).toBe("escalar");
  });

  it("si varias reglas aplican, gana la más prudente (escalar > preguntar > actuar)", () => {
    const d = decidirAccion(
      sit("ejecutar", { senales: { pide_humano: true } }),
      POLITICA_EJEMPLO,
    );
    expect(d.accion).toBe("escalar");
    expect(d.regla).toBe("ejemplo.pide_humano");
  });

  it("sin regla aplicable devuelve preguntar por defecto", () => {
    const d = decidirAccion(sit("intencion_desconocida"), POLITICA_EJEMPLO);
    expect(d.accion).toBe("preguntar");
    expect(d.regla).toBe("moc.sin_regla");
  });

  it("nunca actúa con confianza baja, ni irreversible sin confianza alta", () => {
    const baja = decidirAccion(sit("ejecutar", {}, { confianza: 0.4 }), POLITICA_EJEMPLO);
    expect(baja.accion).toBe("preguntar");
    expect(baja.regla).toBe("moc.confianza_baja");

    const irreversible = decidirAccion(
      sit("ejecutar", {}, { confianza: 0.75, reversible: false }),
      POLITICA_EJEMPLO,
    );
    expect(irreversible.accion).toBe("preguntar");
    expect(irreversible.regla).toBe("moc.irreversible_confianza_baja");
  });

  it("frena o escala cuando el riesgo o el impacto superan los umbrales", () => {
    const riesgoAlto = decidirAccion(sit("ejecutar", {}, { riesgo: 0.75 }), POLITICA_EJEMPLO);
    expect(riesgoAlto.accion).toBe("preguntar");
    expect(riesgoAlto.regla).toBe("moc.riesgo_alto");

    const riesgoExtremo = decidirAccion(sit("ejecutar", {}, { riesgo: 0.95 }), POLITICA_EJEMPLO);
    expect(riesgoExtremo.accion).toBe("escalar");
    expect(riesgoExtremo.regla).toBe("moc.riesgo_extremo");

    const impactoAlto = decidirAccion(sit("ejecutar", {}, { impacto: 0.85 }), POLITICA_EJEMPLO);
    expect(impactoAlto.accion).toBe("preguntar");
    expect(impactoAlto.regla).toBe("moc.impacto_alto");
  });

  it("soporta múltiples señales en una condición y filtro por proyecto", () => {
    const politica: Politica = {
      ...POLITICA_EJEMPLO,
      reglas: [
        {
          id: "multi",
          cuando: {
            proyecto: ["nova"],
            senales: [{ nombre: "urgente" }, { nombre: "canal", igual: "voz" }],
          },
          accion: "escalar",
          razon: "Urgente por voz en Nova.",
        },
      ],
    };

    expect(
      decidirAccion(
        sit("cualquiera", { proyecto: "nova", senales: { urgente: true, canal: "voz" } }),
        politica,
      ).accion,
    ).toBe("escalar");

    expect(
      decidirAccion(
        sit("cualquiera", { proyecto: "citas", senales: { urgente: true, canal: "voz" } }),
        politica,
      ).accion,
    ).toBe("preguntar");
  });

  it("datos inválidos o fuera de rango devuelven preguntar sin lanzar, salvo escalamiento sin variables", () => {
    const rota = { proyecto: "x", intencion: "ejecutar", variables: { confianza: 2 } } as unknown as Situacion;
    expect(decidirAccion(rota, POLITICA_EJEMPLO).accion).toBe("preguntar");

    const quejaRota = {
      proyecto: "x",
      intencion: "queja",
      variables: { confianza: -1 },
    } as unknown as Situacion;
    expect(decidirAccion(quejaRota, POLITICA_EJEMPLO).accion).toBe("escalar");
  });
});

describe("masPrudente, decidirVarias y decidirYRegistrar", () => {
  it("masPrudente respeta escalar > preguntar > actuar", () => {
    expect(masPrudente("actuar", "preguntar")).toBe("preguntar");
    expect(masPrudente("preguntar", "escalar")).toBe("escalar");
    expect(masPrudente("escalar", "actuar")).toBe("escalar");
  });

  it("decidirVarias elige la decisión más prudente del mensaje", () => {
    const res = decidirVarias([sit("ejecutar"), sit("queja")], POLITICA_EJEMPLO);
    expect(res.decision.accion).toBe("escalar");
    expect(res.decisiones).toHaveLength(2);
  });

  it("decidirYRegistrar enmascara y no falla aunque guardar falle o tarde", async () => {
    const avisar = vi.fn();
    const res = await decidirYRegistrar(
      [sit("ejecutar", { senales: { cliente: "Maria Perez", servicio: "unas" } })],
      POLITICA_EJEMPLO,
      async () => {
        throw new Error("DB caída");
      },
      avisar,
    );
    expect(res.decision.accion).toBe("actuar");
    expect(avisar).toHaveBeenCalledOnce();
  });

  it("decidirYRegistrar corta si guardar tarda más que el límite", async () => {
    const avisar = vi.fn();
    const res = await decidirYRegistrar(
      [sit("informar")],
      POLITICA_EJEMPLO,
      () => new Promise(() => {}),
      avisar,
      { esperaMaximaMs: 20 },
    );
    expect(res.decision.accion).toBe("actuar");
    expect(avisar).toHaveBeenCalledOnce();
  });
});
describe("anti-bucle, puntaje combinado y rastro", () => {
  it("escala a humano cuando se superan maxPreguntasSeguidas", () => {
    const porSenal = decidirAccion(
      sit("no_entendido", { senales: { preguntas_seguidas: 3 } }),
      POLITICA_EJEMPLO,
    );
    expect(porSenal.accion).toBe("escalar");
    expect(porSenal.regla).toBe("moc.anti_bucle");

    const porOpcion = decidirAccion(sit("no_entendido"), POLITICA_EJEMPLO, {
      preguntasSeguidas: 3,
    });
    expect(porOpcion.accion).toBe("escalar");
    expect(porOpcion.regla).toBe("moc.anti_bucle");
  });

  it("aplica puntaje combinado para preguntar o escalar en casos grises", () => {
    // confianza=0.65 (inc=0.35), riesgo=0.6, impacto=0.7, reversible=false -> puntaje = 0.4*0.35 + 0.3*0.6 + 0.2*0.7 + 0.1*1 = 0.56
    const pol: Politica = {
      ...POLITICA_EJEMPLO,
      confianzaMinimaIrreversible: 0.6,
    };
    const d = decidirAccion(
      sit("ejecutar", {}, { confianza: 0.65, riesgo: 0.6, impacto: 0.7, reversible: false }),
      pol,
      { incluirRastro: true },
    );
    expect(d.accion).toBe("preguntar");
    expect(d.regla).toBe("moc.puntaje_preguntar");
    expect(d.rastro?.puntajePrudencia).toBeGreaterThan(0.45);
    expect(d.rastro?.motivoAjuste).toBe("moc.puntaje_preguntar");
    expect(d.rastro?.reglasAplicadas).toEqual([{ id: "ejemplo.ejecutar", accion: "actuar" }]);
  });

  it("escala directo cuando el puntaje supera umbralEscalar", () => {
    const d = decidirAccion(
      sit("ejecutar", {}, { confianza: 0.2, riesgo: 0.85, impacto: 0.9, reversible: false }),
      POLITICA_EJEMPLO,
    );
    expect(d.accion).toBe("escalar");
    expect(d.regla).toBe("moc.puntaje_escalar");
  });
});