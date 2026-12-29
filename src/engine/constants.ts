/**
 * Constantes del motor y helpers de conversión de unidades.
 *
 * Unidades internas: metros y ticks (60 por segundo). `TICKS_PER_SECOND` vive en el contrato
 * compartido (`src/engine/types.ts`) y se re-exporta acá para el resto del motor.
 */

import { TICKS_PER_SECOND } from './types';
import type { AttackData, AttackSlot } from './types';

export { TICKS_PER_SECOND };

export const secondsToTicks = (seconds: number): number => Math.round(seconds * TICKS_PER_SECOND);
export const ticksToSeconds = (ticks: number): number => ticks / TICKS_PER_SECOND;

/** Metros de vida sin depender de stats. */
export const BASE_HEALTH = 100;
/** Vida adicional por punto de `stamina` (S9: la stamina afecta la vida máxima). */
export const HEALTH_PER_STAMINA = 5;

/** Escenario X ∈ [-5, 5] (S11). */
export const STAGE_HALF_WIDTH = 5;
/** Media caja de empuje por defecto: los luchadores no se atraviesan. */
export const PUSHBOX_HALF_WIDTH = 0.4;
/** Distancia máxima del agarre, medida entre bordes de caja de empuje. */
export const GRAB_RANGE = 0.6;
/** Metros por tick de caminata hacia adelante (referencia del stat `speed` = 5). */
export const WALK_SPEED = 0.06;
/** Caminata hacia atrás: `BACKWARD_SPEED / WALK_SPEED` es la fracción de velocidad. */
export const BACKWARD_SPEED = 0.045;
/**
 * Impulso vertical inicial en m/tick (referencia: agilidad/`speed` 5). Con `GRAVITY` da una altura
 * máxima de ~1.3 m (antes 0.35 → ~2.9 m, se salía de la pantalla): alcanza para pasar por encima
 * del rival porque en el aire no hay choque de cajas de empuje (ver `separate`).
 */
export const JUMP_SPEED = 0.24;
/** Cuánto cambia el impulso del salto por punto de agilidad (5 = 1x, 10 = 1.1x, 1 = 0.92x). */
export const JUMP_AGILITY_STEP = 0.02;
/** Rango de altura máxima del salto que garantizan los tests (metros). */
export const JUMP_APEX_MIN = 1.1;
export const JUMP_APEX_MAX = 1.6;
/** Velocidad horizontal del salto como múltiplo de la caminata: desde ~1.5 m pasa al rival. */
export const JUMP_FORWARD_FACTOR = 1.8;
/** Salto corto: soltar arriba antes de este tick (4 ticks ≈ 67 ms) lo deja en la mitad de alto. */
export const HOP_TICKS = 4;
/** Impulso vertical que le queda al salto corto en `HOP_TICKS`. */
export const HOP_SPEED = 0.03;
/** Dos toques: ticks como mucho entre el primero y el segundo (un cuarto de segundo). */
export const DASH_TAP_TICKS = 15;
/** Correr: velocidad como múltiplo de la caminata, igual a la del salto hacia adelante. */
export const RUN_FACTOR = 1.8;
/** Ticks mínimos de la corrida, aunque se suelte: mientras duran no se puede bloquear. */
export const RUN_MIN_TICKS = 10;
/** Esquive para atrás: duración, ticks en que no le pegan y velocidad (múltiplo de la caminata). */
export const BACKDASH_TICKS = 20;
export const BACKDASH_SAFE_TICKS = 8;
export const BACKDASH_FACTOR = 1.05;
/** Gravedad en m/tick². */
export const GRAVITY = 0.02;
/** Altura mínima de una hitbox para que un agachado la esquive (golpes `high`). */
export const HIGH_THRESHOLD = 0.9;

/** Round de 99 segundos (S11). */
export const ROUND_SECONDS = 99;
export const ROUND_TICKS = secondsToTicks(ROUND_SECONDS);
/** `roundTicksLimit` de un round sin reloj. Un entero, y no `Infinity`, para que viaje en JSON. */
export const NO_TIME_LIMIT = Number.MAX_SAFE_INTEGER;
/** Ticks de pausa tras el `round_end` antes de resetear el round siguiente. */
export const ROUND_TRANSITION_TICKS = 40;

/** Ventana en ticks en la que el defensor escapa del agarre pulsando su botón de agarre. */
export const GRAB_ESCAPE_WINDOW = 12;
/** Ticks en los que un tramo de hitbox consumado sigue perteneciendo al mismo golpe. */
export const HIT_CONFIRM_WINDOW = 6;

/** Chip damage: quien bloquea siempre pierde ~25% del daño del golpe (S13). */
export const CHIP_RATIO = 0.25;
/** Puntos de guardia por punto de `stamina`. */
export const GUARD_PER_STAMINA = 5;
/** Desgaste de guardia base, para un golpe de daño 8. */
export const GUARD_CHIP = 22;
/** Bloqueos seguidos que rompen la guardia (`threshold = max / GUARD_BREAK_MAX_HITS`). */
export const GUARD_BREAK_MAX_HITS = 5;
/** Ticks de guardia rota: recibe golpes llenos y al terminar se regenera sola. */
export const GUARD_BREAK_STUN = 72;

/** Piso del scaling de daño en combos largos (S9). */
export const COMBO_DAMAGE_FLOOR = 0.4;
/** Lo que baja cada golpe adicional del combo (S7: 100%, 90%, 80%…). */
export const COMBO_DAMAGE_STEP = 0.1;
/** Multiplicador de daño del contraataque (el rival estaba en frames de inicio). */
export const COUNTER_MULT = 1.25;

/** Daño de un throw cuando el slot `grab` no define daño propio. */
export const THROW_DAMAGE = 12;
/** Empuje de un throw exitoso, en metros. */
export const THROW_PUSHBACK = 1.2;
/** Fricción horizontal por tick en el suelo. */
export const GROUND_FRICTION = 0.8;
/**
 * Fracción de `attack.pushback` que se inyecta como velocidad: con `GROUND_FRICTION`
 * el desplazamiento total suma ~1x el pushback en metros.
 */
export const PUSHBACK_IMPULSE = 1 - GROUND_FRICTION;

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

/** Redondeo determinístico de daño: un golpe que hace daño nunca es 0. */
export const roundDamage = (raw: number): number => (raw <= 0 ? 0 : Math.max(1, Math.round(raw)));

/* ---------- Golpes fuertes y cadenas (issue #5) ---------- */

/**
 * Un golpe es castigable en bloqueo si deja al atacante con esta desventaja o más
 * (`blockstun - recovery <= -PUNISH_BLOCK_DISADVANTAGE`): alcanza para el liviano más rápido (~4 ticks).
 */
export const PUNISH_BLOCK_DISADVANTAGE = 4;

/**
 * Cadenas default: a qué ranuras se puede cancelar cada ataque si conectó (golpe o bloqueo).
 * Liviano → liviano del otro miembro → fuerte; liviano → fuerte; gancho agachado → fuerte;
 * el fuerte solo cancela al especial. Una ranura no se repite dentro de la misma cadena.
 */
export const DEFAULT_CHAINS: Readonly<Partial<Record<AttackSlot, readonly AttackSlot[]>>> =
  Object.freeze({
    punch_light: ['kick_light', 'punch_heavy', 'kick_heavy'],
    kick_light: ['punch_light', 'punch_heavy', 'kick_heavy'],
    crouch_punch: ['punch_heavy', 'kick_heavy'],
    punch_heavy: ['special'],
    kick_heavy: ['special'],
  });
/**
 * Paso adelante (m/tick, lo frena la fricción: ~1 m) del golpe que sale encadenado cuando el
 * anterior entró. Compensa el empuje: sin esto el tercer golpe quedaba siempre corto.
 */
export const CHAIN_STEP = 0.2;

/**
 * Combo fácil: repetir el mismo liviano cuando pega sigue solo por esta ruta. Cada paso tiene que
 * estar en las cadenas del personaje, así que nunca hace algo que a mano no se pueda.
 */
export const EASY_COMBO: Readonly<Partial<Record<AttackSlot, readonly AttackSlot[]>>> =
  Object.freeze({
    punch_light: ['punch_light', 'kick_light', 'punch_heavy', 'special'],
    kick_light: ['kick_light', 'kick_heavy'],
  });
/** Ticks de arranque que se ahorra cada paso del combo fácil: perdona apretar más lento. */
export const EASY_STARTUP_SKIP = 4;
/** Daño de los golpes que salen por el combo fácil: encadenar a mano conviene más. */
export const EASY_COMBO_DAMAGE = 0.8;
/** Ticks de recovery (después de la fase activa) en los que todavía se puede cancelar. */
export const CHAIN_CANCEL_RECOVERY_TICKS = 8;
/** Ticks que se guarda un botón apretado durante un ataque, esperando a poder cancelar. */
export const CHAIN_BUFFER_TICKS = 4;
/**
 * Ticks que se guarda un golpe apretado cuando todavía no se puede pegar (recuperación, aturdido,
 * bloqueando o levantándose): sale apenas el luchador queda libre (issue #36).
 */
export const INPUT_BUFFER_TICKS = 8;
/** Ticks de startup que se ahorra un ataque que sale por cancelación (ya viene armado). */
export const CHAIN_STARTUP_SKIP = 2;

/* ---------- X-ray (issue #6) ---------- */

/** Ventana para apretar K + I "juntos": 5 ticks ≈ 83 ms, en cualquier orden. */
export const XRAY_WINDOW_TICKS = 5;
/** Duración de la cinemática del X-ray (3 s); la pelea queda congelada mientras dura. */
export const XRAY_CINEMATIC_TICKS = 180;
/** Daño del X-ray: fracción de la vida máxima del que lo recibe, igual para todos. */
export const XRAY_DAMAGE_RATIO = 0.3;
/** Si el X-ray falla (el rival saltó), el atacante queda clavado estos ticks, castigable. */
export const XRAY_WHIFF_RECOVERY = 50;
/**
 * Distancia máxima (metros, entre las `x` de los dos luchadores) para que el X-ray se active;
 * más lejos sale `xray_denied` y no se gasta la barra (S7).
 */
export const XRAY_MAX_RANGE = 2.5;

/* ---------- Especiales, llaves, objetos, levantarse y práctica (issues #7-#10) ---------- */

/** Empuje de cada uno cuando el agarrado escapa de la llave (`throw_tech`), en metros. */
export const THROW_TECH_PUSHBACK = 1;
/** Ticks neutros (sin poder actuar) de los dos tras el escape. */
export const THROW_TECH_STUN = 10;
/** Distancia (en X, entre centros) para levantar un objeto del piso con H. */
export const PROP_PICKUP_RANGE = 1;
/** Daño de un objeto tirado (como el teclado/taza del prototipo, ~8). */
export const PROP_DAMAGE = 8;
/** Hitstun y blockstun de un objeto tirado. */
export const PROP_HITSTUN = 18;
export const PROP_BLOCKSTUN = 12;
/** Velocidad del objeto tirado (prototipo: 9.5 m/s ≈ 0.16 m/tick) y su arco. */
export const PROP_THROW_SPEED = 0.16;
export const PROP_THROW_LIFT = 0.04;
export const PROP_GRAVITY = 0.004;
/** Altura de la mano: de ahí sale el objeto. */
export const PROP_HAND_HEIGHT = 1.2;
/** Radio del objeto para tocar la hurtbox del rival. */
export const PROP_RADIUS = 0.15;
/** Mancha de cerveza que deja la botella al caer sin pegarle a nadie: 3 s y su semiancho. */
export const HAZARD_TICKS = 180;
export const HAZARD_HALF_WIDTH = 0.45;
/** Semiancho de los pies: se resbala si los pies tocan la mancha. */
export const FOOT_HALF_WIDTH = 0.2;
/** Ticks sin bloquear tras los que la guardia vuelve a llenarse (prototipo: 1.8 s). */
export const GUARD_RESET_TICKS = 108;
/** Últimos ticks de la caída en los que se elige cómo levantarse. */
export const GETUP_CHOICE_TICKS = 15;
/** Rodar al levantarse: distancia y duración (más largo que el normal, invulnerable). */
export const ROLL_DISTANCE = 1.5;
export const ROLL_TICKS = 32;
/** Ataque al levantarse: rápido, poco daño y castigable si lo bloquean. */
export const GETUP_ATTACK: AttackData = Object.freeze({
  frames: { startup: 6, active: 4, recovery: 22 },
  damage: 5,
  pushback: 0.8,
  hitstun: 14,
  blockstun: 8,
  level: 'mid',
  heavy: false,
  hitboxes: [{ from: 6, to: 9, box: { x: 0.2, y: 0.3, w: 1.0, h: 0.8 } }],
}) as AttackData;
/** Práctica: ticks sin recibir daño para que la vida se llene sola (1 s). */
export const PRACTICE_REFILL_TICKS = 60;

/* ---------- Relevos (peleas por equipos) ---------- */

/** Ticks entre un relevo y el siguiente del mismo equipo. */
export const TAG_COOLDOWN_TICKS = 120;
/** Un relevo pedido mientras no se puede (pegando, aturdido, en el aire) espera estos ticks. */
export const TAG_BUFFER_TICKS = 12;
/** Desde qué altura cae el que entra, en metros. */
export const TAG_ENTRY_HEIGHT = 2.4;
/** Ticks sin que le puedan pegar al que entra; se pierden si ataca. */
export const TAG_SAFE_TICKS = 24;
/** Ticks con el caído en el piso antes de que entre el compañero. */
export const TAG_KO_TICKS = 70;
/** A qué distancia del rival entra el que reemplaza a un caído, en metros. */
export const TAG_KO_DISTANCE = 2.2;
/** Segundos de pelea por cada luchador que puede caer antes del final. */
export const TEAM_SECONDS_PER_FIGHTER = 60;

/* ---------- Pelea 3D ---------- */

/** Paso al costado: cuánto dura y cuánto avanza (m); con uno se esquiva un puño que ya salió. */
export const SIDESTEP_TICKS = 15;
export const SIDESTEP_DISTANCE = 0.85;
/** Ticks del paso en los que todavía no se puede bloquear. */
export const SIDESTEP_COMMIT_TICKS = 9;
/** Caminar de costado, como múltiplo de la caminata. */
export const SIDE_WALK_FACTOR = 0.62;
/** Un toque de arriba o abajo de hasta estos ticks (0,1 s) es un paso al costado; más, saltar o agacharse. */
export const SIDE_TAP_TICKS = 6;
/** Tras un paso, volver a apretar el mismo lado dentro de estos ticks y mantener: sigue caminando. */
export const SIDE_HOLD_TICKS = 24;
/** Radio del cuerpo para chocar con los objetos: un poco menos que entre ellos, para poder arrimarse. */
export const BODY_RADIUS = 0.35;
/** Lo más que se avanza de una vez entre dos revisiones de choque: nadie saltea un poste. */
export const SLIDE_STEP = 0.1;
/** Más cerca que esto, la pantalla no gira: el que salta por arriba cambia de lado, como siempre. */
export const AXIS_MIN_DISTANCE = 0.6;
/** Choque por un golpe: a qué velocidad (m/tick) duele, cuánto saca y cuánto aturde de más. */
export const CRASH_SPEED = 0.06;
export const CRASH_DAMAGE = 4;
export const CRASH_HITSTUN = 10;
/** Qué tan de frente (0 a 1) hay que correr contra un objeto para llevárselo puesto. */
export const RAM_ANGLE = 0.6;
/** Lo que le saca a un objeto cada golpe, contra su `toughness`. Los especiales y las caídas lo rompen. */
export const WEAR_LIGHT = 1;
export const WEAR_HEAVY = 2;
/** En la práctica, los objetos vuelven a su lugar tras estos ticks sin que nadie los toque. */
export const PRACTICE_REBUILD_TICKS = 480;
/** Un cuerpo que rompe algo sigue de largo con esta parte de la velocidad que traía. */
export const BREAK_THROUGH = 0.6;
/** Cuánto más ancho que contra una persona entra un golpe contra un objeto: no hay que apuntarle. */
export const OBJECT_REACH = 0.15;
/** Del retroceso que no puede hacer el acorralado, cuánto lo hace el que le pega. */
export const CORNER_RECOIL = 0.4;
/** Golpes seguidos que se come un acorralado antes de caer al piso: ahí se corta y puede salir. */
export const CORNER_MAX_HITS = 7;
/**
 * Cuánto puede estar corrido de costado el rival para que el golpe le entre igual (m, entre centros).
 * Los puños van derecho y se esquivan; las patadas barren y agarran al que camina de costado.
 */
export const SIDE_REACH: Readonly<Record<AttackSlot, number>> = Object.freeze({
  punch_light: 0.42,
  punch_heavy: 0.45,
  kick_light: 0.7,
  kick_heavy: 1,
  crouch_punch: 0.42,
  crouch_kick: 0.85,
  grab: 0.5,
  special: 0.5,
});
