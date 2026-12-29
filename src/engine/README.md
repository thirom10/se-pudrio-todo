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
for (const ev of match.events) reproducirSonido(ev); // hit | block | ... | xray_start | xray_end
if (match.cinematic) mostrarCinematica(match.cinematic); // X-ray: la pelea está congelada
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

`InputFrame` es la única entrada: 10 campos booleanos, más `tag`, `sideIn` y `sideOut` opcionales, (`left`, `right`, `up`, `down`, `block`,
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
- `knockdown` dura `KNOCKDOWN_TICKS` y sigue `getup` (normal, rodando o con ataque); `ko` es terminal.
- El `facing` se actualiza solo (mira al rival) salvo en el aire o a mitad de ataque.
- **Salto** (S2): impulso `JUMP_SPEED` (0.24 m/tick, ±`JUMP_AGILITY_STEP` 2% por punto de agilidad
  respecto de 5) con `GRAVITY` 0.02 → altura máxima ~1.32 m (Thiago ~1.37, Juan/Esmeralda ~1.5;
  los tests exigen `JUMP_APEX_MIN`..`JUMP_APEX_MAX` = 1.1..1.6 m), ~23 ticks en el aire. La
  velocidad horizontal es `walkSpeed * JUMP_FORWARD_FACTOR` (1.8): desde ~1.5 m pasa al rival.
- **Cruce** (S3): en el aire no hay choque de cajas de empuje (`separate` no hace nada si alguno
  tiene `y > 0`), así que se puede saltar por encima del rival. Al caer, si quedaron superpuestos,
  `separate` los separa hacia el lado en que ya está cada uno (contra la pared empuja al otro) y el
  `facing` de los dos se actualiza apenas están en el piso. Adelante/atrás (secuencias, caminar,
  bloquear manteniendo atrás) siempre se leen contra el `facing` actual (S7).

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
- **Combo** (issue #9): golpe 1 = 100%, 2 = 90%, 3 = 80%… con piso 40% (`comboScale`,
  `COMBO_DAMAGE_STEP` 0.1, `COMBO_DAMAGE_FLOOR` 0.4), igual para ligeros y fuertes. El X-ray no escala.
- **Chip damage**: bloquear siempre cuesta `CHIP_RATIO` (25%) del daño del golpe.
- **Guardia**: `max = 100 + stamina * 5`; cada bloqueo desgasta `guardDamage(...)` y cuando el valor
  que queda es `<= breakThreshold` se rompe (`guard_break`, `GUARD_BREAK_STUN_TICKS` de stun donde los
  golpes entran completos y después se regenera sola). A más `stamina`/`defense`, más bloqueos aguanta
  (con la fixture, el octavo jab seguido la rompe). Como en el prototipo (1.8 s), si pasa
  `GUARD_RESET_TICKS` (108) ticks sin bloquear la guardia vuelve a llenarse y la cuenta arranca de cero.
- **Bloqueo** (issue #8): con L, agachado, o **manteniendo atrás** (alejándose del rival) parado,
  caminando o agachado y sin atacar: el golpe que llega se bloquea y el luchador pasa a `block`.
  Agachado + atrás bloquea los bajos.
- **Pesado vs ligero** (issue #5, J/K puño, U/I patada): el fuerte tiene más startup, más daño, más
  empuje y más recovery, y escala más rápido en combo. La ventaja en bloqueo es
  `blockAdvantage(a) = blockstun - recovery`; `isPunishableOnBlock(a)` es `<= -PUNISH_BLOCK_DISADVANTAGE`
  (4 ticks). El fuerte tiene que ser castigable y el liviano no (tests sobre la fixture y las fichas;
  `validarFicha` exige más startup, daño, empuje, blockstun y recovery).
- **Alturas**: `high` pasa por encima del agachado (evento `whiff`), `low` solo se bloquea agachado,
  `mid` se bloquea en ambas posturas.
- **Sin llave**: H no agarra al rival (se sacó porque era molesta de jugar); solo levanta y tira
  objetos. La lógica de `throw`/`throw_tech` queda en `combat.ts` sin uso.
- **Empuje**: `attack.pushback` en metros; `separate()` mantiene las cajas de empuje sin superponer y
  los dos dentro de X ∈ [-5, 5].

## Especial por secuencia (issue #7)

`FighterDefinition.specialInput` (`{ motion: ['down', 'forward'], button: 'punch' }`, en la ficha
`especial.entrada`) dispara la ranura `special` y emite `special`. `motion.ts` guarda por luchador
las direcciones de los últimos `MOTION_HISTORY_TICKS` (20) ticks **relativas al facing**:

- cada paso a lo sumo `MOTION_STEP_TICKS` (10) ticks después del anterior, en orden;
- el botón (flanco de subida) a lo sumo `MOTION_BUTTON_TICKS` (6) ticks después del último paso;
- diagonales tolerantes: `down` acepta ↓ ↘ ↙, `forward` acepta → ↘ ↗ (así ↓ ↘ → y ↓ ↘ valen);
  un paso `down-forward`/`down-back` exige la diagonal exacta;
- `punch` = J o K, `kick` = U o I. El especial gana sobre el golpe normal del mismo botón y
  también sirve para cancelar (cadenas).

Sin `specialInput` queda el atajo viejo L + I.

**Especiales extra** (`FighterDefinition.extraSpecials`, en la ficha `especiales`): cada uno con
`id`, `input` (secuencia), `attack` (frame data) y opcionalmente `projectile`. Corren en la ranura
`special` (`attackSlot: 'special'`, mismo evento `special`) con su propio ataque;
`FighterSnapshot.specialId` dice cuál (`'special'` para el de la ranura, el `id` del extra si no;
`null` fuera de un especial). Si varias secuencias coinciden en el mismo tick gana la más larga; a
igual largo, la que terminó más reciente; a igualdad, el de la ranura y después el orden de la
lista. ↓ → y ↓ ← nunca coinciden (→ no cumple `back`). `AttackData.advance` (m/tick) hace avanzar al
atacante durante startup y activo hasta que conecta (embestida de Thiago, barrida de Juan).

## Objetos tirables (issue #8)

`MatchOptions.props: PropSpawn[]` (la UI usa `propsParaMotor` de `src/stages/fichaEscenario.ts`)
aparecen en el piso al empezar **cada** round. `state.props` siempre es un array (`[]` sin objetos).

- H con un objeto en la mano: lo tira (`prop_throw`). Si no, con un objeto en el piso a menos de
  `PROP_PICKUP_RANGE` (1 m): lo levanta (`prop_pickup`, `heldProp`, objeto `held`). Si no hay
  nada, H no hace nada.
- Vuela desde la mano (`PROP_HAND_HEIGHT`) a `PROP_THROW_SPEED` (0.16 m/tick, como el prototipo)
  en arco (`PROP_THROW_LIFT`, `PROP_GRAVITY`). Si toca la hurtbox del rival: `prop_hit` con
  `PROP_DAMAGE` (8) y `PROP_HITSTUN`, o chip 25% y `quality: 'blocked'` si bloquea mirándolo;
  después queda `gone`. Si no toca a nadie cae al piso (`ground`) y se puede volver a levantar.
- Al que le pegan, agarran o tiran con un objeto en la mano se le cae al piso.
- `PropSnapshot.kind` siempre está: los del escenario usan su `id`, los proyectiles su tipo.

### Botella y mancha de cerveza (S4-S6)

- Un especial extra con `projectile` (Thiago: `botella`, ↓ ← + puño, startup 14, recovery 20)
  suelta en el tick `projectile.releaseTick` (por defecto el primero activo) un objeto nuevo
  (`id` `botella-N`, `kind: 'botella'`, `holder` = el que la tira) ya `flying`, con el mismo
  `launchProp` y la misma física/golpe que un objeto del escenario: `prop_throw`, y si toca al
  rival `prop_hit` (8, 2 bloqueada) y queda `gone`. El especial en sí no tiene hitbox.
- Si toca el piso (o la pared) sin pegarle a nadie y tiene `projectile.hazard`, queda `gone` y deja
  una mancha en `state.hazards` (`{ id: 'cerveza-N', kind: 'cerveza', x, halfWidth: 0.45,
  ticksLeft: 180 }`, `HAZARD_TICKS`/`HAZARD_HALF_WIDTH`) con el evento `hazard_spawn`
  (`prop` = id de la mancha). `ticksLeft` baja 1 por tick y desaparece al llegar a 0: está en
  exactamente 180 estados. `state.hazards` siempre es un array (`[]` sin manchas).
- Un luchador en el piso (`y === 0`) en `idle`/`walk`/`crouch`/`block`/`attack` cuyos pies
  (`FOOT_HALF_WIDTH` 0.2 m a cada lado de `x`) tocan la mancha se resbala: evento `slip`
  (`player` = `target` = el que cae), `knockdown` sin daño, corta su ataque y suelta el objeto que
  tenía. Cualquiera, también el que la tiró. Para que no haya loop, después de resbalarse queda
  inmune a **esa** mancha hasta que sale de ella estando de pie; si vuelve a entrar, se cae de nuevo.
- **Golpe en el piso (OTG)**: solo en una caída por resbalón, mientras sigue en `knockdown`, entran
  los golpes bajos (`level: 'low'` o las ranuras `crouch_punch`/`crouch_kick`) si sus hitboxes
  tocan la hurtbox de tirado. Entra uno solo por resbalón y no reinicia la caída. Una caída por
  golpe sigue siendo invulnerable como siempre (los objetos tampoco le pegan al caído).
- El especial de la ranura también puede tirar algo: `FighterDefinition.specialProjectile` (la llave de
  Mariano). `projectile` acepta además `damage`, `speed` y `lift` propios; sin ellos, los de cualquier
  objeto. Sin `hazard`, el que no pega queda `ground` y se puede levantar; al tirar otro igual, el que
  había quedado de ese jugador pasa a `gone`.
- Al empezar cada round no quedan manchas ni botellas. En práctica funciona igual.

## Levantarse (issue #9)

En los últimos `GETUP_CHOICE_TICKS` (15) ticks de `knockdown` se elige (lo primero que se aprieta):
nada → `normal` (`GETUP_TICKS`); izquierda o derecha → `roll`, rueda `ROLL_DISTANCE` (1.5 m) en
esa dirección en `ROLL_TICKS` (32), invulnerable; un botón de golpe → `attack`, el
`GETUP_ATTACK` (startup 6, 5 de daño, castigable en bloqueo), golpeable desde que termina el
startup. `FighterSnapshot.getupKind` dice cuál (solo en `getup`) y se emite `getup` con
`getup`/`quality` = el tipo.

## Práctica

`MatchOptions.practice: true` → `state.practice = true`, sin reloj (`roundTicksLimit` enorme),
sin KO (la vida no baja de 1 y el KO pasa a caída) y la vida vuelve al máximo después de
`PRACTICE_REFILL_TICKS` (60) ticks sin recibir daño.

## Cadenas de combo (issue #5)

Un ataque que **conectó** (golpe o bloqueo; al aire no) se puede cancelar en otro durante la fase
activa y los primeros `CHAIN_CANCEL_RECOVERY_TICKS` (8) de recovery, en el piso. El botón se guarda
`CHAIN_BUFFER_TICKS` (4) ticks si se aprieta antes de poder cancelar. El ataque que sale por
cancelación se ahorra `CHAIN_STARTUP_SKIP` (2) ticks de startup. Una ranura no se repite dentro de
la misma cadena. El scaling de combo sigue igual.

`DEFAULT_CHAINS` (`constants.ts`):

| Desde          | Cancela a                                  |
| -------------- | ------------------------------------------ |
| `punch_light`  | `kick_light`, `punch_heavy`, `kick_heavy`  |
| `kick_light`   | `punch_light`, `punch_heavy`, `kick_heavy` |
| `crouch_punch` | `punch_heavy`, `kick_heavy`                |
| `punch_heavy`  | `special`                                  |
| `kick_heavy`   | `special`                                  |

Un personaje la cambia con `FighterDefinition.chains` (en la ficha, `cadenas`): cada ranura que
define reemplaza la default. Para que combee, el segundo golpe tiene que tener
`startup <= hitstun` del primero (y alcanzar después del empuje).

## Barra y X-ray (issue #6)

- **Barra** (`meter.ts`, `FighterSnapshot.meter`, 0 a 1): carga con el daño real aplicado, sobre la
  vida máxima del que lo recibe: `METER_RECEIVE_GAIN` (0.75) al que recibe y `METER_DEAL_GAIN` (0.35)
  al que pega. Bloquear carga por el chip (poco). Un round parejo hasta el KO junta ~1 barra.
  **Se conserva entre rounds** (remontada). `MatchOptions.initialMeter` la arranca cargada.
- **Activación**: K + I (`punchHeavy` + `kickHeavy`) dentro de `XRAY_WINDOW_TICKS` (5 ≈ 83 ms), en
  cualquier orden, con la barra llena, en el piso y libre (no en el aire, hitstun, blockstun ni en
  el piso). Con la barra llena, un fuerte solo espera hasta 4 ticks al otro botón y después sale
  normal; con la barra incompleta no hay espera y K + I es un fuerte normal.
- **Según el rival** (issue #30, D1/S7), el tick en que se completa K + I:
  - Lejos (distancia entre las `x` de los dos `> XRAY_MAX_RANGE` = 2.5 m) o rival en el piso
    (`knockdown`, `getup`, `ko`): `xray_denied` ("¡Acercate!"). **No gasta la barra** y no sale
    ningún ataque.
  - Rival en el aire: `xray_whiff` (lo esquivó saltando), gasta la barra y el atacante queda
    `XRAY_WHIFF_RECOVERY` (50) ticks clavado, castigable (`FighterSnapshot.xrayTick` los cuenta).
  - Si no: gasta la barra, `xray_start` y, en el mismo tick, `xray_hit` (compatibilidad) con
    `state.cinematic = { kind: 'xray', attacker, tick: 0, length }`. No hay golpe de apertura que
    pueda fallar y **no se puede bloquear** (S6). El rival pierde el ataque que tenía en curso.
- **Guion** (`FighterDefinition.xray`, D2): `length` en ticks (si falta o es < 1,
  `XRAY_CINEMATIC_TICKS` = 180) y `hits` `{ tick, weight }`. Sin `hits` válidos: un golpe en
  `length - 1`. Se ignoran golpes con `weight <= 0` o `tick` negativo/no finito; un `tick >= length`
  se lleva a `length - 1`. Nunca tira errores.
- **Cinemática**: mientras `cinematic` no es `null`, `step` solo avanza `cinematic.tick`: posiciones,
  `tick`, `roundTicks` y timer quedan congelados y los inputs se ignoran. Cada paso juega el tick
  `c = cinematic.tick`: los golpes con `tick === c` bajan la vida del rival (piso en 0) y emiten
  `xray_strike` (`player` atacante, `target`, `damage`, `health`, `strike` = orden desde 0). En el
  último (`c === length - 1`, después de sus golpes) emite `xray_end` (`damage` total, `health`),
  limpia `cinematic` y deja al rival en `knockdown`, o **K.O. recién ahí** si llegó a 0 (`ko`,
  `round_end`, `match_end`). En práctica la vida no baja de 1 y no hay K.O.
- **Daño**: `XRAY_DAMAGE_RATIO` (30%) de la vida máxima del rival, redondeado, repartido según los
  pesos (hacia abajo; el último golpe absorbe el resto, la suma es exacta). No lo cambian fuerza,
  defensa ni combo. El daño del X-ray no carga barra.

## Rounds y match (S11)

`createMatch({ p1, p2 }, options)`:

| Opción             | Default | Qué hace                                        |
| ------------------ | ------- | ----------------------------------------------- |
| `roundsToWin`      | 2       | mejor de 3 (1 por equipos)                      |
| `roundSeconds`     | 99      | duración del round (segundos); `null`, sin reloj  |
| `stageHalfWidth`   | 5       | paredes del escenario                            |
| `startDistance`    | 2       | separación inicial (negativa pone a P1 a la derecha) |
| `guardPressure`    | 1       | multiplica el desgaste de guardia (0 = inagotable) |
| `initialMeter`     | 0       | barra de X-ray inicial de los dos (0 a 1)        |
| `props`            | `[]`    | objetos tirables (`{ id, x, y? }`), vuelven en cada round |
| `practice`         | false   | sin reloj, sin KO y vida que se recupera sola    |

Fin de round: `ko` (vida 0) o `time` (gana quien tiene más vida); si empatan, `draw` y nadie suma
(con `roundsToWin: 1`, el empate termina la pelea).
Después del `round_end` hay una pausa de `ROUND_TRANSITION_TICKS` y el round siguiente resetea
posición, vida, guardia y timer (la barra de X-ray se conserva). Con `roundsToWin` rondas ganadas llega `match_end` con
`winner` (0 = empate) y `method: 'ko' | 'time' | 'draw'`.

## Equipos y relevo

Con `MatchOptions.bench` cada lado trae compañeros: `{ p1: [def], p2: [] }` es un 2 contra 1. `p1` y `p2`
son siempre los que están peleando, así que lo demás del motor no se entera (`teams.ts`).

- **Relevo**: con `InputFrame.tag`, parado o caminando y pasados `TAG_COOLDOWN_TICKS` del anterior, entra el
  siguiente que siga en pie. Cae desde arriba, protegido un momento. El que sale guarda vida y barra.
- **K.O.**: la fase pasa a `tag` por un rato y entra el siguiente. Sin nadie más, gana el otro equipo.
- `state.teams` tiene a todos con su vida; `active` es el que está peleando.
- Por defecto es a un round, con `TEAM_SECONDS_PER_FIGHTER` por cada peleador menos uno; `roundsToWin` y
  `roundSeconds` lo cambian. Por tiempo gana el equipo con mayor parte de su vida total.
- Entre rounds, `restartTeam` les llena la vida a todos, les deja la barra y pone al primero que siga.
- `retireMember(match, lado, i)` deja afuera a uno que se fue, también en los rounds que siguen. Si no queda
  nadie de un equipo, la pelea termina ahí.
- Cada entrada emite `tag` con `quality`: `tag` si lo pidió, `ko` si cayó el anterior.

Sin `bench` no hay `teams` y la pelea da exactamente lo mismo que antes.

## Pelea 3D

Con `MatchOptions.depth` (`DepthArena`: límites y obstáculos) se pelea por todo el piso. La idea, en `depth.ts`:
cada uno sigue peleando sobre una línea, la que lo une con el rival, y ahí `vx`, `facing`, las cajas y las
secuencias valen lo mismo que siempre. Lo nuevo es que esa línea (`Fighter.line`) apunta para cualquier lado.

- **`x` y `z` son del mundo.** `state.depth.axis` es la derecha de la pantalla: sigue a los dos sin darse vuelta,
  y queda quieta cuando están encimados, así el que salta por arriba cambia de lado.
- **La línea no gira** al pegar, aturdido o en el aire. Por eso un paso al costado deja pegando al aire. Cuánto
  barre cada golpe para los costados es `SIDE_REACH`. El que conecta los deja a los dos mirándose.
- **Pasos**: `sideIn` (al fondo) y `sideOut` (al frente), o un toque de hasta `SIDE_TAP_TICKS` de arriba o abajo.
  Volver a apretar para el mismo lado y mantener camina de costado. Caminando de costado no se bloquea.
- **Objetos** (`slide`, `settle`): se avanza de a `SLIDE_STEP`, resbalando. Un lugar que era válido sigue siendo
  válido, así que nadie queda metido en nada. No se saltan. Lo que se tira pasa por arriba si va más alto.
- **Choque**: si una reacción lo lleva contra algo con nombre a más de `CRASH_SPEED`, evento `crash`:
  `CRASH_DAMAGE` (nunca deja K.O.) y `CRASH_HITSTUN` ticks más de aturdido, una vez por reacción.
- **Objetos que se rompen**: los que tienen `toughness`. Gastan `wear`: un golpe liviano, correr de frente contra
  él o algo que se tira, `WEAR_LIGHT`; un golpe fuerte o un cuerpo a los tumbos, `WEAR_HEAVY`; un especial o un
  cuerpo que cae volando, todo. Cada ataque le pega una vez a cada objeto, y el rival tapa lo que tiene atrás. Los
  golpes se juntan durante el tick y se cobran al final (`wearObjects`), con evento `object_hit` u `object_break`.
  El roto sale de `state.depth.arena.obstacles`, así que deja de existir para todos (choques, CPU, cámara) sin
  otra lista que mantener, viaja en el estado y entra en la huella del online. Vuelve en la pelea siguiente.
- **Contra la pared**: el que va a los tumbos no resbala, se queda contra lo primero que toca (`stagger`). Con algo
  pegado a la espalda queda `cornered`: `separateOnFloor` no lo corre, el que le pega retrocede un poco más
  (`CORNER_RECOIL`) y a los `CORNER_MAX_HITS` golpes seguidos cae. El único que lo saca de ahí es él.
- **CPU**: `withDepth` (`aiDepth.ts`) le muestra a la de siempre la pelea de costado (`flatten`) y le suma
  esquivar, rodear, romper lo que le corta el paso y salir de contra la pared.

Sin `depth`, `line` es `null` y todo da exactamente lo mismo que antes.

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
| `xray_start`   | `player`                                                    |
| `xray_hit`     | `player`, `target`, `health` (empieza la cinemática)        |
| `xray_whiff`   | `player`, `target` (rival en el aire)                       |
| `xray_end`     | `player`, `target`, `damage`, `health`                      |
| `xray_denied`  | `player`, `target` (lejos o rival en el piso; no gasta barra) |
| `xray_strike`  | `player`, `target`, `damage`, `health`, `strike`            |
| `special`      | `player`, `slot: 'special'` (salió el especial por secuencia) |
| `throw`        | `player`, `target`, `damage`, `health`, `slot: 'grab'`      |
| `throw_tech`   | `player` (el que escapó), `target` (el que agarraba)        |
| `prop_pickup`  | `player`, `prop`                                            |
| `prop_throw`   | `player`, `prop`                                            |
| `prop_hit`     | `player` (el que tiró), `target`, `damage`, `health`, `quality` (`hit`/`blocked`), `prop` |
| `crash`        | `player` (el que lo mandó), `target` (el que chocó), `damage`, `health`, `quality` (contra qué) |
| `object_hit`   | `player`, `prop` (id del obstáculo), `quality` (su nombre): lo gastó y sigue en pie |
| `object_break` | igual que `object_hit`: se rompió                          |
| `getup`        | `player`, `getup` y `quality` (`normal`/`roll`/`attack`)    |

La barra carga con `hit`, `block`, `throw` y `prop_hit`.

Para el acumulador de eventos de un test o un replay, `runMatchWithEvents` en `testing/fixtures.ts`.

## Archivos

- `types.ts`: contrato compartido (aditivo) con las fichas de personaje.
- `constants.ts`: números de tuning y conversión segundos↔ticks.
- `boxes.ts`: hurtboxes default, conversión a mundo, overlap.
- `fighter.ts`: máquina de estados, gravedad, frames de ataque, cajas del luchador.
- `combat.ts`: resolución de golpes, daño, guardia, agarres, eventos de combate.
- `input.ts`: `InputFrame`, flancos y tabla de teclado pura.
- `match.ts`: `createMatch`/`step`, rounds, timer, separación de cajas, carga de barra y cinemática.
- `meter.ts`: barra de X-ray (funciones puras y constantes de carga).
- `motion.ts`: lector de secuencias del especial (historial relativo al facing, tolerancias).
- `depth.ts`: la pelea 3D: distancias, giro de la pantalla y choques contra objetos.
- `aiDepth.ts`: la CPU en la pelea 3D.
- `teams.ts`: equipos, relevo y vida de los que esperan.
- `testing/fixtures.ts`: `FighterDefinition` de prueba (8 slots), helpers `runMatch`, `runTrace`, `withAttack`.

Tests: `npx vitest run src/engine`.
