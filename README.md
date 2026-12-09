# MOC (Modelo Operacional Cognitivo)

Motor determinista de decisión para asistentes de IA. Antes de que el asistente ejecute una acción, evalúa la situación y responde `actuar`, `preguntar` o `escalar`.

## Qué incluye
- **`decidirAccion(situacion, politica)`**: evalúa reglas y umbrales de confianza, riesgo e impacto. Determinista y seguro (nunca lanza).
- **`decidirVarias(situaciones, politica)`**: combina varias situaciones de un mismo mensaje eligiendo la acción más prudente (`escalar > preguntar > actuar`).
- **`decidirYRegistrar(situaciones, politica, guardar, avisar)`**: decide, enmascara datos personales (Ley 1581) y registra con tiempo límite.
- **`validarPolitica(politica)`**: verifica umbrales, reglas e IDs antes de activar una política.
- **`compararPoliticas` / `reevaluarHistorial`**: prueba una política nueva sobre decisiones pasadas para ver qué cambiaría antes de subirla.
- **`enmascararSituacion(situacion)`**: limpia texto libre para guardar en base de datos sin exponer datos personales.

## Comandos
- `npm.cmd run typecheck` — revisa tipos TypeScript
- `npm.cmd test` — corre pruebas con Vitest
- `npm.cmd run build` — compila a `dist/`
- `npm.cmd run verificar` — corre todo junto