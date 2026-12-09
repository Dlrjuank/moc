import type { Politica } from "./tipos.js";

/**
 * Política de ejemplo genérica para asistentes.
 * Sirve como plantilla inicial para configurar cada proyecto.
 */
export const POLITICA_EJEMPLO: Politica = {
  version: "ejemplo-v1",
  confianzaMinimaActuar: 0.6,
  confianzaMinimaIrreversible: 0.85,
  riesgoMaximoActuar: 0.7,
  riesgoMaximoEscalar: 0.9,
  impactoMaximoActuar: 0.8,
  maxPreguntasSeguidas: 3,
  puntaje: {
    pesoIncertidumbre: 0.4,
    pesoRiesgo: 0.3,
    pesoImpacto: 0.2,
    pesoIrreversible: 0.1,
    umbralPreguntar: 0.45,
    umbralEscalar: 0.75,
  },
  accionPorDefecto: "preguntar",
  reglas: [
    {
      id: "ejemplo.queja",
      cuando: { intencion: ["queja"] },
      accion: "escalar",
      razon: "Hay una queja; la atiende una persona.",
    },
    {
      id: "ejemplo.pide_humano",
      cuando: { senal: { nombre: "pide_humano" } },
      accion: "escalar",
      razon: "El usuario pidió hablar con una persona.",
    },
    {
      id: "ejemplo.no_entendido",
      cuando: { intencion: ["no_entendido"] },
      accion: "preguntar",
      razon: "No quedó claro lo que pide; se confirma antes.",
    },
    {
      id: "ejemplo.informar",
      cuando: { intencion: ["informar"] },
      accion: "actuar",
      razon: "Consulta informativa sin efectos irreversibles.",
    },
    {
      id: "ejemplo.ejecutar",
      cuando: { intencion: ["ejecutar"] },
      accion: "actuar",
      razon: "Acción entendida dentro de los umbrales permitidos.",
    },
  ],
};