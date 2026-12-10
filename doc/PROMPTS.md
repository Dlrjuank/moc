# PROMPTS — Etapas del MOC

Cada etapa se hace con la skill **nueva-etapa**. P00–P04 se pueden hacer ya (son el enchufe del asistente de citas). P05 en adelante esperan a que el asistente esté funcionando con casos reales.

## Ahora — el enchufe

### P00 · Base del paquete
- **Objetivo:** paquete TypeScript estricto sin dependencias de ejecución, Vitest, tsup, ESLint, Prettier.
- **Archivos:** `package.json`, `tsconfig.json`, `tsup.config.ts`, `vitest.config.ts`, `src/index.ts`, `README.md`.
- **Aceptación:** `npm.cmd test`, `run lint`, `run typecheck` y `run build` pasan; `dist/` trae `.js` y `.d.ts`.

### P01 · Contrato y validación
- **Objetivo:** tipos `Situacion`, `Decision`, `Politica` y validación de entrada (RN-04).
- **Archivos:** `src/contrato.ts`, `src/validar.ts`.
- **Pruebas:** variables faltantes, fuera de rango, tipos incorrectos → `preguntar` con razón.

### P02 · Motor de reglas v0
- **Objetivo:** `decidirAccion` evalúa las reglas de la política en orden, aplica prudencia (RN-03), irreversibilidad (RN-05) y acción por defecto (RN-06).
- **Archivos:** `src/motor.ts`, `src/reglas.ts`.
- **Pruebas:** tabla de casos; determinismo (RN-02).

### P03 · Registro de decisiones
- **Objetivo:** interfaz `RegistroDecisiones`, adaptadores memoria y JSONL, enmascarado (RN-07, RN-08).
- **Archivos:** `src/registro/*`.
- **Pruebas:** un registro que falla no rompe la decisión; campos sensibles enmascarados.

### P04 · Política de ejemplo: asistente de citas
- **Objetivo:** `ejemplos/citas.ts` con las reglas del asistente (foto → escalar, queja → escalar, no entendió → preguntar, reprogramar con confianza alta → actuar) y el caso "muéveme lo del sábado y la otra vez me quedó mal una uña".
- **Aceptación:** el asistente puede importar el paquete y usar esta política sin tocar el MOC.

## Después — con casos reales del asistente

### P05 · Integración en el asistente de citas
- **Objetivo:** el asistente llama a `decidirAccion` y guarda en su tabla `decisiones` (adaptador de Supabase en ese repo).

### P06 · Repetición de decisiones
- **Objetivo:** herramienta que vuelve a evaluar el registro con una política nueva y muestra en qué casos cambiaría la decisión.
- **Aceptación:** se puede probar un cambio de reglas contra una semana real antes de activarlo.

### P07 · Puntaje por variables (v1)
- **Objetivo:** además de reglas, un puntaje ponderado de confianza, riesgo, reversibilidad e impacto con umbrales por política. Se diseña con lo aprendido en P06.

### P08 · Nova y publicación
- **Objetivo:** política para Nova; si funciona sin cambiar el MOC, README completo y publicación en GitHub.
