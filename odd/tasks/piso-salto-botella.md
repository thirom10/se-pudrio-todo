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
- T1 [contrato] inline. Commit: 11aa342
- T2 [S2, S3, S4-S7, D1-D3] writer motor — worktree `.worktrees/motor`, rama `feat/salto-botella-motor`. Commit: a89bba9
- T3 [S1, S4-S6 visual] writer escena — worktree `.worktrees/escena`, rama `feat/piso-botella-escena`. Commit: ae70d3e
- T4 integración, checks, revisión y publicación (con permiso del usuario). Sin prueba en navegador: la hace el usuario. Commit: ver log de `feat/salto-botella-motor`

## Log
- L1 (usuario): "ahora hace estas cosas: mejora el piso que pisan los personajes, a veces los pies van abajo del piso y cuando se agachan mas aun, tambien hace que el salto que hac el personaje  se reduzca porque sale de la pantalla al saltar, debe de ser lo suficiente el salto como para saltar al jugador.
actualmente no se puede saltar al jugardor e ir hacia el otro lado, hace que se pueda.
para el jugador thiago hacele un nuevo combo, hacia abajo y hacia atras que saque una botella de cerveza y se la lance, esto tiene que tener el mismo impacto que los objetos, es decir que la colision y la caida sean igual, si cae en el piso y no le pega a nadie que al tocar el piso quede una mancha de cerveza por 3 segundos, si alguien la toca se cae al piso asi que el rival le puede pegar en el piso.
recorda que ahora como vamos a poder estar de un lado a otro el abajo adelante y abajo atras tiene que invertirse"
- L2: Salto: altura máxima ~1,3-1,55 m. El cruce funciona sin choque de cajas mientras alguno está en el aire (con 1,6 m de salto no alcanza la altura para pasar por encima de la caja de 1,6 m); al aterrizar se separan y los dos se vuelven a mirar. Efecto: uno en el piso también puede pasar por debajo de uno en el aire.
- L3: Pies hundidos: la pierna medía 0,9825 m con la cadera a 0,97 m y las poses bajaban la cadera sin compensar; ahora se apoya el punto más bajo del cuerpo en el piso cada frame.
- L4: Golpe en el piso (OTG) solo en la caída por mancha, solo con golpes bajos y una vez por caída. Integración: la lista de movimientos toma `ficha.especiales` por defecto. 396 tests, lint, formato, tipos y build OK.
