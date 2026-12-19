# Piso, salto por encima del rival y botella de Thiago

Pies apoyados en el piso, salto más bajo que permite pasar por encima del rival y cambiar de lado, y un especial nuevo de Thiago que lanza una botella de cerveza que deja una mancha resbaladiza.
Fuente: pedido del usuario (L1). Juego en `src/engine` (motor puro a 60 Hz) y `src/scenes` / `src/ui` (React + R3F).

## Specs
- S1: "mejora el piso que pisan los personajes, a veces los pies van abajo del piso y cuando se agachan mas aun"
- S2: "tambien hace que el salto que hac el personaje se reduzca porque sale de la pantalla al saltar, debe de ser lo suficiente el salto como para saltar al jugador."
- S3: "actualmente no se puede saltar al jugardor e ir hacia el otro lado, hace que se pueda."
- S4: "para el jugador thiago hacele un nuevo combo, hacia abajo y hacia atras que saque una botella de cerveza y se la lance"
- S5: "esto tiene que tener el mismo impacto que los objetos, es decir que la colision y la caida sean igual"
- S6: "si cae en el piso y no le pega a nadie que al tocar el piso quede una mancha de cerveza por 3 segundos, si alguien la toca se cae al piso asi que el rival le puede pegar en el piso."
- S7: "recorda que ahora como vamos a poder estar de un lado a otro el abajo adelante y abajo atras tiene que invertirse"

## Decisiones
- D1: El botón del especial nuevo no se especificó; se usa ↓ ← + puño (↓ atrás + J o K), igual que la embestida (↓ → + puño). "Atrás" es relativo a hacia dónde mira el luchador.
- D2: "Alguien" (S6) incluye a Thiago: cualquiera que pise la mancha se cae. Caer = knockdown normal, con las formas de levantarse que ya existen; el rival puede pegarle en el piso como a cualquier caído (si hoy el motor no deja pegarle al caído, la mancha lo deja vulnerable: ver T2).
- D3: La botella pega como los objetos (8 de daño, 2 si se bloquea) y vuela con la misma física. Si toca el piso sin pegarle a nadie, deja la mancha (3 s = 180 ticks).

## Contrato compartido (rama `feat/contrato-botella`)
`src/engine/types.ts`: eventos `hazard_spawn` y `slip`; `PropSnapshot.kind?`; `HazardSnapshot { id, kind: 'cerveza', x, halfWidth, ticksLeft }` y `MatchState.hazards?`; `FighterSnapshot.specialId?`.

## Tasks
- T1 [contrato] inline. Commit: pending
- T2 [S2, S3, S4-S7, D1-D3] writer motor — worktree `.worktrees/motor`, rama `feat/salto-botella-motor`. Commit: pending
- T3 [S1, S4-S6 visual] writer escena — worktree `.worktrees/escena`, rama `feat/piso-botella-escena`. Commit: pending
- T4 integración, checks, revisión y publicación (con permiso del usuario). Sin prueba en navegador: la hace el usuario. Commit: pending

## Log
- L1 (usuario): "ahora hace estas cosas: mejora el piso que pisan los personajes, a veces los pies van abajo del piso y cuando se agachan mas aun, tambien hace que el salto que hac el personaje  se reduzca porque sale de la pantalla al saltar, debe de ser lo suficiente el salto como para saltar al jugador.
actualmente no se puede saltar al jugardor e ir hacia el otro lado, hace que se pueda.
para el jugador thiago hacele un nuevo combo, hacia abajo y hacia atras que saque una botella de cerveza y se la lance, esto tiene que tener el mismo impacto que los objetos, es decir que la colision y la caida sean igual, si cae en el piso y no le pega a nadie que al tocar el piso quede una mancha de cerveza por 3 segundos, si alguien la toca se cae al piso asi que el rival le puede pegar en el piso.
recorda que ahora como vamos a poder estar de un lado a otro el abajo adelante y abajo atras tiene que invertirse"
