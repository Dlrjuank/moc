# MOC — modelo operacional cognitivo

Paquete TypeScript sin dependencias que decide antes de que una IA actúe: recibe una situación con variables y devuelve `actuar`, `preguntar` o `escalar` con su razón. Base común del asistente de citas, Nova y proyectos futuros.

## Documentos rectores
1. `doc/PLAN.md` — objetivo, contrato, reglas RN-xx, orden acordado (prevalece).
2. `doc/PROMPTS.md` — etapas P00…P08.
3. `doc/ESTADO_EJECUCION.md` — avance y bitácora.

## Estado actual
- Etapas P00 a P07 hechas y publicadas en `github:Dlrjuank/moc` (ya conectado en vivo en Nic Venegas Beauty).
- Siguiente paso: P08 (conectar `moc` en Nova Assistant).

## Comandos
- `npm.cmd test` · `npm.cmd run typecheck` · `npm.cmd run build` · `npm.cmd run verificar`
- En esta máquina PowerShell bloquea `npm.ps1`: usar siempre `npm.cmd`.

## Reglas
- El MOC no sabe nada de uñas, citas ni estudiantes: lo específico va en la política de cada proyecto.
- Sin dependencias de ejecución y sin llamadas a modelos de IA dentro del MOC.
- Determinista y sin errores hacia afuera: ante datos malos, decide `preguntar`.
- No cambiar el contrato público sin avisar: lo usan otros proyectos.
- Comentarios y razones en español, con tuteo.
- No hacer commit sin que el usuario lo pida. Nunca mostrar ni subir secretos (`.env*` en `.gitignore`).