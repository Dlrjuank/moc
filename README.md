# MOC (Modelo Operacional Cognitivo)

Motor determinista de decisión, razonamiento y mejora continua para asistentes de IA. Antes de que el asistente ejecute una acción, evalúa la situación y responde `actuar`, `preguntar` o `escalar`.

## Qué incluye
- **`decidirAccion(situacion, politica)`**: evalúa reglas, umbrales de confianza/riesgo/impacto, puntaje combinado y anti-bucle. Determinista y seguro (nunca lanza).
- **`decidirVarias` / `decidirYRegistrar`**: combina situaciones, enmascara datos personales (Ley 1581) y registra con tiempo límite.
- **`explicarDecision` / `detectarAnomalias`** (`razonar.ts`): genera explicación ejecutiva, factores de decisión, urgencia, siguiente paso sugerido y detecta incoherencias de la IA.
- **`analizarHistorial` / `evaluarPrecision` / `formatearReporteMejora`** (`analizar.ts`): diagnostica huecos sin regla, reglas muertas, bucles, mide precisión contra correcciones humanas y entrega sugerencias semanales.
- **`decidirEnSombra` / `compararPoliticas`** (`sombra.ts`, `comparar.ts`): prueba políticas nuevas sobre historial o en vivo sin afectar al usuario.
- **`validarPolitica(politica)`**: verifica umbrales, reglas e IDs antes de activar una política.

## Comandos
- `npm.cmd run typecheck` — revisa tipos TypeScript
- `npm.cmd test` — corre pruebas con Vitest
- `npm.cmd run build` — compila a `dist/`
- `npm.cmd run verificar` — corre todo junto