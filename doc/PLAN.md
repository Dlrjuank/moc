# PLAN — MOC (modelo operacional cognitivo)

> Estado: **aprobado por el usuario el 2026-11-29.**

## 1. Objetivo

Una capa que decide **antes** de que una IA actúe. Recibe una situación descrita con variables y devuelve qué hacer: **actuar**, **preguntar** o **escalar** a una persona, con la razón. Es la base común de tus proyectos: primero el asistente de citas, después Nova y lo que venga.

## 2. Orden acordado (2026-11-29)

1. El asistente de citas sale primero con una función `decidirAccion(situacion)` hecha de `if` sencillos y una tabla `decisiones` que guarda cada caso.
2. Este repositorio prepara ese **enchufe** (contrato fijo, motor de reglas v0, registro) para que el asistente lo use desde el día uno.
3. El MOC "de verdad" (puntajes, reglas finas) se diseña después con los casos reales guardados, no con teoría.
4. Cuando Nova lo use sin cambiar el código del MOC, ya es base: se publica en GitHub.

## 3. Alcance

**Entra:** contrato de entrada y salida, motor de reglas configurable por proyecto, registro de decisiones con adaptadores, herramienta para volver a evaluar decisiones guardadas con una política nueva (repetición), y después el puntaje por variables.
**Queda fuera:** llamar a modelos de IA desde el MOC, interfaz gráfica, cualquier conocimiento de uñas, citas o estudiantes (eso va en la política de cada proyecto).

## 4. Stack

TypeScript estricto, **sin dependencias en tiempo de ejecución**, Vitest para pruebas, `tsup` para compilar a ESM + tipos, ESLint + Prettier. Se consume desde los otros proyectos como dependencia git (o carpeta local) hasta publicarlo.

## 5. Contrato (borrador)

```ts
type Accion = "actuar" | "preguntar" | "escalar";

interface Situacion {
  proyecto: string;                 // "citas", "nova", ...
  intencion: string;                // lo que se quiere hacer: "reprogramar_cita"
  variables: {
    confianza: number;              // 0..1 — ¿entendí lo que pide?
    riesgo: number;                 // 0..1 — ¿qué tan delicado es?
    reversible: boolean;            // ¿se puede deshacer?
    impacto: number;                // 0..1 — ¿cuánto se pierde si sale mal?
  };
  senales?: Record<string, boolean | number | string>; // propias de cada proyecto: "queja", "foto"
}

interface Decision {
  accion: Accion;
  razon: string;                    // en español, legible por una persona
  regla: string;                    // id de la regla que decidió
  version: string;                  // versión de la política usada
}

function decidirAccion(situacion: Situacion, politica: Politica): Decision;
```

La `Politica` es la configuración de cada proyecto: reglas en orden (condición → acción → razón) y umbrales. El asistente de citas tendrá la suya ("si hay foto → escalar", "si hay queja → escalar").

## 6. Reglas de negocio

- **RN-01** El MOC no sabe nada del dominio: todo lo específico va en la política o en `senales`.
- **RN-02** Es determinista: la misma situación con la misma política da siempre la misma decisión.
- **RN-03** Si varias reglas aplican, gana la más prudente: `escalar` > `preguntar` > `actuar`.
- **RN-04** Si faltan variables o vienen fuera de rango, la decisión es `preguntar` con la razón del dato faltante (nunca lanza error al proyecto que lo usa).
- **RN-05** Acción irreversible con confianza por debajo del umbral de la política nunca es `actuar`.
- **RN-06** Si ninguna regla aplica, se usa la acción por defecto de la política (por defecto, `preguntar`).
- **RN-07** Cada decisión se registra con situación, decisión, regla, versión de política y fecha. El registro nunca bloquea la decisión: si falla, se avisa y se sigue.
- **RN-08** El registro no guarda datos personales en claro: la política indica qué campos de `senales` se omiten o enmascaran (Ley 1581).

## 7. Registro de decisiones

Interfaz `RegistroDecisiones { guardar(entrada): Promise<void> }` con adaptadores incluidos: memoria (pruebas) y archivo JSONL (local). El adaptador de Supabase (tabla `decisiones`) vive en cada proyecto que lo use, para que el MOC no dependa de Supabase.

## 8. Decisiones abiertas (para ti)

1. ¿Tres acciones (`actuar`, `preguntar`, `escalar`) o agregar `detener` (no hacer nada y no avisar)? Propuesta: tres por ahora.
2. Nombre del paquete al publicar: propuesta `moc` dentro de tu cuenta de GitHub (`@<tu-usuario>/moc`).
