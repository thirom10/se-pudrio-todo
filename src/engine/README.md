# Motor de pelea (`src/engine/`)

TypeScript puro, determinístico, a paso fijo de 60 Hz. No importa React, Three, R3F ni Zustand:
lo consumen la UI, el audio y los replays por igual.

## Loop de tick

```ts
import { createMatch, step } from './engine/match';
import { inputFromKeyCodes } from './engine/input'; // en la UI

let match = createMatch({ p1: fichaPelea, p2: fichaRival }, { roundSeconds: 99, roundsToWin: 2 });

// En el game loop (requestAnimationFrame acumula tiempo y llama a step() 60 veces por segundo):
match = step(match, inputP1, inputP2);
for (const ev of match.events) reproducirSonido(ev); // hit | block | guard_break | ko | round_end | match_end
```

`step(state, input1, input2)` es **pura**: clona los luchadores, avanza un tick y devuelve una copia
nueva. El estado recibido nunca se muta. `state.tick` cuenta ticks del match (0, 1, 2, ...),
`state.roundTicks` los del round (hasta `state.roundTicksLimit`).

No hay reloj ni azar: sin `Date`, `performance.now()`, `Math.random` ni APIs de tiempo. La misma
secuencia de `InputFrame` siempre produce el mismo estado (lo prueba `determinism.test.ts`).

## Unidades

| Cosa              | Unidad                              | Referencia                                   |
| ----------------- | ----------------------------------- | -------------------------------------------- |
| Distancia         | metros                              | `STAGE_HALF_WIDTH = 5` → X ∈ [-5, 5]         |
| Tiempo            | ticks (60/s)                        | `TICKS_PER_SECOND`, `secondsToTicks()`       |
| Daño / vida       | puntos de vida                      | `BASE_HEALTH = 100` + `stamina * 5`          |
| `attack.pushback` | metros de desplazamiento del rival  | fricción `GROUND_FRICTION`                   |
| Cajas             | metros desde los pies, mirando a la derecha | el motor las espeja con `facing = -1`  |

Las cajas (`Box`) se definen con `x, y` en la esquina inferior trasera y tamaño `w, h`, medidas desde
el origen del luchador (los pies) mirando hacia la derecha. `FrameBox` agrega `from`/`to` en ticks
del ataque contados desde 0 (el primer tick del ataque), con `to` **inclusive**.

## Entradas (S10)

`InputFrame` es la única entrada: 10 campos booleanos (`left`, `right`, `up`, `down`, `block`,
`punchLight`, `punchHeavy`, `kickLight`, `kickHeavy`, `grab`). Las direcciones son **absolutas de
pantalla**; el motor decide adelante/atrás según el `facing`.

- `inputEdges(current, previous)` / `releasedEdges(...)`: flancos de subida y bajada por campo.
- `KEYBOARD_MAP` + `inputFromKeyCodes(codes)`: tabla pura de `e.code` → campos (A/D mover, W saltar,
  S agachar, L bloquear, J/K puño, U/I patada, H agarre). No toca el DOM: recibe una colección de códigos.
- Un ataque necesita un **flanco de subida**: mantener el botón no repite el golpe.

## Máquina de estados (S7)

`idle → walk | crouch | jump | block | attack | hit | knockdown | getup | ko`, movida solo por inputs y timers:

- `walk`/`idle`/`crouch`/`block` salen del input direccional (prioridad: agachar > saltar > bloquear > caminar).
- `attack` dura `startup + active + recovery` ticks y termina sola volviendo a `idle`.
- `hit` dura `attack.hitstun`; si el rival estaba en el aire, cae primero.
- `knockdown` dura `KNOCKDOWN_TICKS` y sigue `getup` con `GETUP_TICKS`; `ko` es terminal.
- El `facing` se actualiza solo (mira al rival) salvo en el aire o a mitad de ataque.

## Cajas y golpes (S8)

- Hurtboxes por estado en `DEFAULT_HURTBOXES_FOR` (`fighter.ts`: parado, agachado, aire, piso),
  sobrescribibles con `FighterDefinition.hurtboxes`; `boxes.ts` hace la geometría.
- Hitboxes por `FrameBox` dentro de la fase activa; `hitSegmentIndex` devuelve el tramo que puede
  tocar ahora y **-1** si el ataque ya tocó (un ataque conecta una sola vez, aunque tenga tramos contiguos).
- `boxesInWorld` / `boxesInWorldFor` / `anyOverlap` hacen el test en coordenadas de mundo con espejo.

## Combate (S9, S13)

Reglas, todas con test en `combat.test.ts` y `hitboxes.test.ts`:

- **Daño** = `attack.damage * escala(strength) * escalaCombo * escala(defense rival)`; `strength`/`defense`
  van en escala 1-10 (5 = 1x, 10 = 1.5x de daño, 1 = 0.6x).
- **Contraataque**: si el rival estaba en `startup`, el golpe hace `COUNTER_MULT` (1.25x) y se marca
  `quality: 'counter'`.
- **Combo**: cada golpe adicional del mismo combo escala el daño a la baja (`comboScale`, piso 0.3).
- **Chip damage**: bloquear siempre cuesta `CHIP_RATIO` (25%) del daño del golpe.
- **Guardia**: `max = 100 + stamina * 5`; cada bloqueo desgasta `guardDamage(...)` y cuando el valor
  que queda es `<= breakThreshold` se rompe (`guard_break`, `GUARD_BREAK_STUN_TICKS` de stun donde los
  golpes entran completos y después se regenera sola). A más `stamina`/`defense`, más bloqueos aguanta.
- **Pesado vs ligero** (`attack.heavy`): el fuerte es más lento, hace más daño, empuja más, escala
  más rápido en combo y deja al atacante con más recovery → más castigable en bloqueo.
- **Alturas**: `high` pasa por encima del agachado (evento `whiff`), `low` solo se bloquea agachado,
  `mid` se bloquea en ambas posturas.
- **Agarre** (`slot: 'grab'`): alcance `GRAB_RANGE`, daño `attack.damage`, tira al piso (`knockdown`)
  y se escapa apretando el propio botón de agarre dentro de `GRAB_ESCAPE_WINDOW`.
- **Empuje**: `attack.pushback` en metros; `separate()` mantiene las cajas de empuje sin superponer y
  los dos dentro de X ∈ [-5, 5].

## Rounds y match (S11)

`createMatch({ p1, p2 }, options)`:

| Opción             | Default | Qué hace                                        |
| ------------------ | ------- | ----------------------------------------------- |
| `roundsToWin`      | 2       | mejor de 3                                      |
| `roundSeconds`     | 99      | duración del round (segundos)                    |
| `stageHalfWidth`   | 5       | paredes del escenario                            |
| `startDistance`    | 2       | separación inicial (negativa pone a P1 a la derecha) |
| `guardPressure`    | 1       | multiplica el desgaste de guardia (0 = inagotable) |

Fin de round: `ko` (vida 0) o `time` (gana quien tiene más vida); si empatan, `draw` y nadie suma.
Después del `round_end` hay una pausa de `ROUND_TRANSITION_TICKS` y el round siguiente resetea
posición, vida, guardia y timer. Con `roundsToWin` rondas ganadas llega `match_end` con
`winner` (0 = empate) y `method: 'ko' | 'time' | 'draw'`.

## Eventos

`state.events` son los eventos **del último tick** (el array se reemplaza en cada `step`), con
`index` creciente dentro del tick y `tick`/`round` absolutos:

| `type`         | campos útiles                                              |
| -------------- | ---------------------------------------------------------- |
| `hit`          | `player` (atacante), `target`, `slot`, `damage`, `rawDamage`, `quality` (`hit`/`combo`/`counter`/`throw`/`whiff`), `health` |
| `block`        | `player`, `target`, `damage` (chip), `slot`, `health`       |
| `guard_break`  | `player`, `target`, `slot`                                  |
| `ko`           | `player` (el noqueado), `target` (el ganador), `health`      |
| `round_end`    | `winner` (0 = empate), `reason` (`ko`/`time`/`draw`), `rounds` |
| `match_end`    | `winner`, `method`, `rounds`                                |

Para el acumulador de eventos de un test o un replay, `runMatchWithEvents` en `testing/fixtures.ts`.

## Archivos

- `types.ts`: contrato compartido (aditivo) con las fichas de personaje.
- `constants.ts`: números de tuning y conversión segundos↔ticks.
- `boxes.ts`: hurtboxes default, conversión a mundo, overlap.
- `fighter.ts`: máquina de estados, gravedad, frames de ataque, cajas del luchador.
- `combat.ts`: resolución de golpes, daño, guardia, agarres, eventos de combate.
- `input.ts`: `InputFrame`, flancos y tabla de teclado pura.
- `match.ts`: `createMatch`/`step`, rounds, timer, separación de cajas.
- `testing/fixtures.ts`: `FighterDefinition` de prueba (8 slots), helpers `runMatch`, `runTrace`, `withAttack`.

Tests: `npx vitest run src/engine`.
