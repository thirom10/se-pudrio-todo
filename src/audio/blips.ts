/**
 * Efectos sintetizados (sin archivos), en capas: un cuerpo grave, el chasquido del impacto y, en
 * los fuertes, un crujido. Cada golpe varía un poco para que no canse.
 */
import { JAZZ } from './jazz';
import { KARTS } from './karts';
import { TANQUES } from './tanques';
import type { AttackSlot, EngineEvent } from '../engine/types';
import { abrirMesa, soplido, tono, volumenes } from './mezcla';
import type { Mesa, Soplido, Tono } from './mezcla';

export type Capa = ({ t: 'tono' } & Tono) | ({ t: 'ruido' } & Soplido);

const T = (o: Tono): Capa => ({ t: 'tono', ...o });
const R = (o: Soplido): Capa => ({ t: 'ruido', ...o });

/** Sin audio (o si el navegador lo niega) el juego sigue igual. */
function mesaSegura(): Mesa | null {
  try {
    return abrirMesa();
  } catch {
    return null;
  }
}

function sonar(capas: readonly Capa[], variar = 0.06): void {
  const m = mesaSegura();
  if (!m) return;
  const k = 1 + (Math.random() - 0.5) * 2 * variar;
  for (const c of capas) {
    const afinada = { ...c, de: c.de * k, ...(c.a ? { a: c.a * k } : {}) };
    if (afinada.t === 'tono') tono(m, m.efectos, afinada);
    else soplido(m, m.efectos, afinada);
  }
}

const PESADOS: readonly (AttackSlot | undefined)[] = [
  'punch_heavy',
  'kick_heavy',
  'crouch_punch',
  'special',
];

const LIVIANO: readonly Capa[] = [
  T({ de: 210, a: 75, dura: 0.1, vol: 0.5 }),
  R({ filtro: 'bandpass', de: 1700, a: 700, q: 0.8, dura: 0.07, vol: 0.55 }),
];
const PESADO: readonly Capa[] = [
  T({ de: 165, a: 38, dura: 0.26, vol: 0.85 }),
  T({ tipo: 'triangle', de: 95, a: 45, dura: 0.18, vol: 0.4 }),
  R({ filtro: 'lowpass', de: 3800, a: 420, dura: 0.15, vol: 0.8 }),
  R({ filtro: 'highpass', de: 2600, dura: 0.035, vol: 0.35 }),
];
const CRUJIDO: readonly Capa[] = [0, 0.022, 0.05].map((en, i) =>
  R({ filtro: 'bandpass', de: 2400 - i * 500, q: 5, dura: 0.03, vol: 0.55, en }),
);
const CAIDA: readonly Capa[] = [
  T({ de: 95, a: 34, dura: 0.24, vol: 0.7 }),
  R({ filtro: 'lowpass', de: 900, a: 180, dura: 0.2, vol: 0.55 }),
];
const VIDRIO: readonly Capa[] = [
  R({ filtro: 'highpass', de: 4200, dura: 0.16, vol: 0.4 }),
  ...[2900, 3700, 4600, 5400].map((de, i) => T({ de, dura: 0.12, vol: 0.07, en: i * 0.028 })),
];
/** Un fierro que pega: agudo, desafinado y que queda sonando. */
const FIERRO: readonly Capa[] = [1480, 2230, 3370].map((de, i) =>
  T({ tipo: 'triangle', de, a: de * 0.985, dura: 0.42 - i * 0.09, vol: 0.15 - i * 0.035 }),
);
/** Pelea 3D: a qué suenan los objetos, según su id en la ficha. Los demás, a madera. */
const DE_FIERRO = /^(moto|bicis|carrito|tacho|parrilla|metegol|servidores|gaseosas)/;
const CON_VIDRIO =
  /^(escritorio|volcad|pupitres|servidores|gaseosas|dispenser|fotocopiadora|carrito)/;
const AIRE = (vol: number, dura: number): Capa =>
  R({ filtro: 'bandpass', de: 500, a: 1900, q: 1.2, dura, vol });

/** Silbido del golpe al aire; lo dispara la escena cuando arranca un ataque. */
export function sonarAire(slot: AttackSlot): void {
  sonar([PESADOS.includes(slot) ? AIRE(0.26, 0.2) : AIRE(0.14, 0.11)], 0.14);
}

export function sonarEvento(ev: EngineEvent): void {
  switch (ev.type) {
    case 'hit':
      if (ev.quality === 'whiff') break;
      if (!PESADOS.includes(ev.slot)) sonar(LIVIANO, 0.12);
      else sonar(ev.quality === 'counter' ? [...PESADO, ...CRUJIDO] : PESADO, 0.08);
      break;
    case 'block':
      sonar([
        T({ tipo: 'triangle', de: 330, a: 190, dura: 0.07, vol: 0.3 }),
        R({ filtro: 'bandpass', de: 900, q: 1.4, dura: 0.06, vol: 0.4 }),
      ]);
      break;
    case 'guard_break':
      sonar([...PESADO, ...VIDRIO]);
      break;
    case 'ko':
      sonar([
        ...PESADO,
        ...CRUJIDO,
        T({ de: 70, a: 26, dura: 1.1, vol: 0.8 }),
        ...CAIDA.map((c) => ({ ...c, en: 0.95 })),
      ]);
      break;
    case 'special':
      sonar([AIRE(0.32, 0.3), T({ tipo: 'sawtooth', de: 110, a: 260, dura: 0.22, vol: 0.12 })]);
      break;
    case 'throw':
      sonar([...PESADO, ...CRUJIDO]);
      break;
    case 'prop_hit':
      // La llave de Mariano además suena a fierro.
      sonar([...PESADO, ...CRUJIDO, ...(ev.prop?.startsWith('llave') ? FIERRO : [])]);
      break;
    // Pelea 3D: se la dio contra un mueble.
    case 'crash':
      sonar([...PESADO, ...CAIDA]);
      break;
    case 'object_hit':
      sonar(
        DE_FIERRO.test(ev.prop ?? '') ? [...LIVIANO, ...FIERRO] : [...LIVIANO, ...CRUJIDO],
        0.1,
      );
      break;
    case 'object_break':
      sonar([
        ...PESADO,
        ...CRUJIDO,
        ...CAIDA.map((c) => ({ ...c, en: (c.en ?? 0) + 0.14 })),
        ...(DE_FIERRO.test(ev.prop ?? '') ? FIERRO : []),
        ...(CON_VIDRIO.test(ev.prop ?? '') ? VIDRIO : []),
      ]);
      break;
    case 'throw_tech':
      sonar([T({ tipo: 'triangle', de: 600, a: 1200, dura: 0.12, vol: 0.2 })]);
      break;
    case 'prop_pickup':
      sonar([T({ tipo: 'triangle', de: 260, a: 420, dura: 0.07, vol: 0.18 })]);
      break;
    case 'prop_throw':
      sonar([AIRE(0.3, 0.24)]);
      break;
    case 'xray_start':
      sonar([
        T({ de: 60, a: 440, dura: 0.6, vol: 0.4 }),
        R({ filtro: 'bandpass', de: 300, a: 5200, q: 2, dura: 0.6, vol: 0.32 }),
        T({ de: 130, a: 30, dura: 0.5, vol: 0.8, en: 0.58 }),
      ]);
      break;
    case 'xray_denied':
      sonar([T({ tipo: 'square', de: 200, a: 130, dura: 0.14, vol: 0.12 })]);
      break;
    case 'xray_whiff':
      sonar([AIRE(0.35, 0.34)]);
      break;
    // Relevo: uno sale silbando para arriba y el otro cae.
    case 'tag':
      sonar([
        AIRE(0.3, 0.3),
        T({ tipo: 'triangle', de: 320, a: 900, dura: 0.16, vol: 0.2 }),
        T({ tipo: 'triangle', de: 900, a: 420, dura: 0.14, vol: 0.16, en: 0.14 }),
      ]);
      break;
    // Botella que se rompe contra el piso: vidrio y un chapoteo.
    case 'hazard_spawn':
      sonar([...VIDRIO, R({ filtro: 'lowpass', de: 1500, a: 300, dura: 0.24, vol: 0.4 })]);
      break;
    // Resbalón en la cerveza: un silbido que sube y el golpe seco al caer.
    case 'slip':
      sonar([
        T({ de: 260, a: 1100, dura: 0.24, vol: 0.25 }),
        ...CAIDA.map((c) => ({ ...c, en: 0.3 })),
      ]);
      break;
    default:
      break;
  }
}

/**
 * Efectos con nombre para los guiones de cinemática (`PasoGuion.sonido`). Los nombres que no
 * están acá no suenan: así una ficha puede pedir un sonido antes de que exista.
 */
const EFECTOS: Readonly<Record<string, readonly Capa[]>> = {
  puf: [R({ filtro: 'bandpass', de: 700, a: 2400, q: 0.8, dura: 0.2, vol: 0.35 })],
  // Tres tragos.
  glu: [0, 0.33, 0.66].map((en) => T({ de: 170, a: 330, dura: 0.15, vol: 0.4, en })),
  campanita: [
    T({ de: 1320, dura: 0.4, vol: 0.16 }),
    T({ de: 1760, dura: 0.55, vol: 0.14, en: 0.12 }),
  ],
  golpe: PESADO,
  agarre: [
    T({ tipo: 'triangle', de: 200, a: 110, dura: 0.12, vol: 0.35 }),
    R({ filtro: 'bandpass', de: 800, q: 1, dura: 0.08, vol: 0.35 }),
  ],
  pinita: LIVIANO,
  // Crujido del rayos X.
  hueso: [...PESADO, ...CRUJIDO, T({ de: 60, a: 28, dura: 0.6, vol: 0.6 })],
  madera: [
    ...PESADO,
    ...[0.03, 0.07, 0.12, 0.18].map((en, i) =>
      R({ filtro: 'bandpass', de: 1300 - i * 180, q: 3, dura: 0.06, vol: 0.6, en }),
    ),
  ],
  crunch: [
    ...LIVIANO,
    ...[0, 0.03, 0.055, 0.09, 0.13, 0.17].map((en, i) =>
      R({ filtro: 'highpass', de: 3000 + (i % 3) * 900, dura: 0.035, vol: 0.4, en }),
    ),
  ],
  // Una de las setenta de la ráfaga: seca y livianita, para que muchas juntas no aturdan.
  pinita_rapida: [
    T({ de: 260, a: 120, dura: 0.045, vol: 0.24 }),
    R({ filtro: 'bandpass', de: 2300, a: 1200, q: 0.9, dura: 0.035, vol: 0.3 }),
  ],
  // El estruendo que hace temblar la oficina.
  estruendo: [
    T({ de: 58, a: 21, dura: 1.3, vol: 0.95 }),
    T({ tipo: 'triangle', de: 36, a: 26, dura: 1.1, vol: 0.5, en: 0.04 }),
    R({ filtro: 'lowpass', de: 520, a: 60, dura: 1.2, vol: 0.7 }),
    R({ filtro: 'bandpass', de: 1400, a: 300, q: 0.6, dura: 0.55, vol: 0.28, en: 0.12 }),
  ],
  // Bisagra que chilla y el picaporte.
  puerta: [
    R({ filtro: 'bandpass', de: 900, q: 3, dura: 0.06, vol: 0.9 }),
    T({ tipo: 'sawtooth', de: 240, a: 410, dura: 0.42, vol: 0.12, en: 0.08 }),
    T({ tipo: 'sawtooth', de: 330, a: 250, dura: 0.3, vol: 0.09, en: 0.44 }),
    R({ filtro: 'lowpass', de: 500, a: 200, dura: 0.6, vol: 0.4, en: 0.08 }),
  ],
  portazo: [...CAIDA, R({ filtro: 'bandpass', de: 1100, q: 2, dura: 0.05, vol: 0.4, en: 0.03 })],
  beso: [
    R({ filtro: 'bandpass', de: 1500, a: 3400, q: 3, dura: 0.09, vol: 1.1 }),
    T({ de: 620, a: 1500, dura: 0.09, vol: 0.55 }),
    T({ de: 1300, a: 700, dura: 0.06, vol: 0.3, en: 0.095 }),
  ],
  enamorado: [
    T({ de: 784, dura: 0.5, vol: 0.12 }),
    T({ de: 988, dura: 0.5, vol: 0.11, en: 0.09 }),
    T({ de: 1175, dura: 0.55, vol: 0.1, en: 0.18 }),
    T({ de: 1568, dura: 0.8, vol: 0.09, en: 0.27 }),
  ],
  chapita: [
    R({ filtro: 'highpass', de: 3200, dura: 0.03, vol: 0.5 }),
    T({ de: 1900, a: 900, dura: 0.05, vol: 0.2 }),
    R({ filtro: 'highpass', de: 5200, dura: 0.55, vol: 0.16, en: 0.03 }),
  ],
  // Botella contra el piso: el golpe seco, el vidrio y los pedacitos que siguen picando.
  botellazo: [
    ...LIVIANO,
    ...VIDRIO,
    R({ filtro: 'highpass', de: 3000, dura: 0.3, vol: 0.55 }),
    R({ filtro: 'lowpass', de: 1700, a: 260, dura: 0.4, vol: 0.4, en: 0.02 }),
    ...[0.16, 0.24, 0.31, 0.43, 0.52, 0.68].map((en, i) =>
      T({ de: 3300 + ((i * 731) % 1900), dura: 0.07, vol: 0.06, en }),
    ),
  ],
  // Donde más duele: un "dong" finito arriba del golpe seco.
  huevos: [
    ...PESADO,
    ...CRUJIDO,
    T({ de: 1180, a: 1150, dura: 0.9, vol: 0.2, en: 0.04 }),
    T({ de: 2960, dura: 0.45, vol: 0.09, en: 0.04 }),
    T({ de: 620, a: 180, dura: 0.7, vol: 0.12, en: 0.3 }),
  ],
  // Acorde de coro, que entra de a poco.
  coro: [262, 330, 392, 523, 659].flatMap((de, i) => [
    T({ tipo: 'triangle', de, dura: 1.9, vol: 0.13, en: i * 0.05 }),
    T({ de: de * 1.006, dura: 1.9, vol: 0.09, en: 0.05 + i * 0.05 }),
  ]),
  campanada: [
    ...PESADO,
    ...[
      [196, 2.4, 0.4],
      [392, 1.7, 0.22],
      [466, 1.4, 0.16],
      [588, 1.1, 0.12],
      [1046, 0.7, 0.08],
    ].map(([de, dura, vol]) => T({ de: de!, dura: dura!, vol: vol! })),
  ],
  chasquido: [
    R({ filtro: 'highpass', de: 2400, dura: 0.025, vol: 0.9 }),
    T({ de: 1900, a: 700, dura: 0.04, vol: 0.35 }),
  ],
  bostezo: [
    T({ tipo: 'triangle', de: 210, a: 330, dura: 0.45, vol: 0.16 }),
    T({ tipo: 'triangle', de: 330, a: 120, dura: 0.85, vol: 0.18, en: 0.4 }),
    R({ filtro: 'bandpass', de: 700, a: 300, q: 1.5, dura: 1.1, vol: 0.16, en: 0.1 }),
  ],
  resorte: [0, 0.13, 0.24].map((en, i) =>
    T({ de: 150 + i * 30, a: 420 - i * 60, dura: 0.16, vol: 0.3 - i * 0.08, en }),
  ),
  ronquido: [
    R({ filtro: 'bandpass', de: 220, a: 420, q: 2, dura: 0.75, vol: 0.4 }),
    T({ tipo: 'sawtooth', de: 62, a: 78, dura: 0.7, vol: 0.1 }),
    R({ filtro: 'bandpass', de: 900, a: 500, q: 2, dura: 0.6, vol: 0.12, en: 0.95 }),
  ],
  ...JAZZ,
  ...KARTS,
  ...TANQUES,
  silbido: [AIRE(0.42, 0.3), AIRE(0.24, 0.42)],
  caida: [...CAIDA, R({ filtro: 'lowpass', de: 420, a: 120, dura: 0.3, vol: 0.5, en: 0.05 })],
  // Sopapo de gancho: el golpe, el crujido y la cola grave.
  gancho: [
    AIRE(0.3, 0.12),
    ...PESADO,
    ...CRUJIDO,
    T({ de: 74, a: 24, dura: 0.75, vol: 0.75 }),
    R({ filtro: 'lowpass', de: 700, a: 90, dura: 0.5, vol: 0.35 }),
  ],
  // La bolsa llena: seco y pesado, y la arpillera que se raja.
  bolsazo: [
    ...PESADO,
    T({ de: 88, a: 30, dura: 0.5, vol: 0.85 }),
    R({ filtro: 'bandpass', de: 3200, a: 900, q: 0.7, dura: 0.34, vol: 0.5, en: 0.02 }),
    ...CRUJIDO,
  ],
  // Papas que pican en el piso.
  papas: [0, 0.07, 0.11, 0.19, 0.24, 0.33, 0.39, 0.5, 0.58, 0.71, 0.86].map((en, i) =>
    T({ de: 150 + ((i * 53) % 90), a: 60, dura: 0.075, vol: 0.42 - i * 0.022, en }),
  ),
  // El barril que revienta: duelas, aros y toda la cerveza.
  barrilazo: [
    ...PESADO,
    T({ de: 62, a: 24, dura: 0.9, vol: 0.85 }),
    ...[0.02, 0.05, 0.09, 0.14, 0.2, 0.29, 0.4].map((en, i) =>
      R({ filtro: 'bandpass', de: 1500 - (i % 4) * 260, q: 3, dura: 0.07, vol: 0.62, en }),
    ),
    ...[1830, 2470].map((de, i) => T({ de, dura: 0.5, vol: 0.06, en: 0.06 + i * 0.09 })),
    R({ filtro: 'lowpass', de: 2600, a: 260, dura: 0.7, vol: 0.55, en: 0.04 }),
  ],
  eructo: [
    T({ tipo: 'sawtooth', de: 128, a: 84, dura: 0.34, vol: 0.2 }),
    T({ tipo: 'square', de: 64, a: 46, dura: 0.36, vol: 0.12 }),
    R({ filtro: 'bandpass', de: 420, a: 260, q: 2, dura: 0.32, vol: 0.22 }),
  ],
  // --- Entradas ---
  // Moto grande que llega acelerando: explosiones cada vez más seguidas y el aire de la toma.
  moto_llega: [
    ...Array.from({ length: 44 }, (_, i) => {
      const k = i / 43;
      const en = 1.35 * (1 - (1 - k) ** 1.45);
      return T({
        tipo: 'sawtooth',
        de: 58 + k * 74,
        a: 46 + k * 60,
        dura: 0.075,
        vol: 0.1 + k * 0.17,
        en,
      });
    }),
    R({ filtro: 'bandpass', de: 240, a: 1250, q: 1.1, dura: 1.4, vol: 0.32 }),
    T({ tipo: 'square', de: 44, a: 92, dura: 1.4, vol: 0.12 }),
  ],
  // Regulando en el lugar.
  moto_regula: [
    ...Array.from({ length: 15 }, (_, i) =>
      T({ tipo: 'sawtooth', de: 62, a: 44, dura: 0.07, vol: 0.13, en: i * 0.085 }),
    ),
    ...Array.from({ length: 15 }, (_, i) =>
      R({ filtro: 'lowpass', de: 260, dura: 0.05, vol: 0.2, en: i * 0.085 }),
    ),
  ],
  derrape: [
    R({ filtro: 'bandpass', de: 1500, a: 820, q: 7, dura: 0.75, vol: 0.62 }),
    T({ tipo: 'sawtooth', de: 1180, a: 760, dura: 0.62, vol: 0.06 }),
    R({ filtro: 'highpass', de: 2800, dura: 0.5, vol: 0.13 }),
  ],
  // El eructo: arranca de adentro, tiembla y termina en burbujas.
  eructo_fuerte: [
    ...Array.from({ length: 30 }, (_, i) => {
      const k = i / 29;
      const base = 118 - k * 42 + Math.sin(i * 1.9) * 9;
      return T({
        tipo: 'sawtooth',
        de: base,
        a: base * 0.8,
        dura: 0.07,
        vol: 0.34 * (1 - k * 0.45),
        en: i * 0.046,
      });
    }),
    T({ tipo: 'square', de: 62, a: 34, dura: 1.45, vol: 0.2 }),
    R({ filtro: 'bandpass', de: 520, a: 210, q: 2.2, dura: 1.4, vol: 0.62 }),
    R({ filtro: 'bandpass', de: 1050, a: 480, q: 3, dura: 1.1, vol: 0.24 }),
    ...[1.36, 1.44, 1.55].map((en) => T({ de: 150, a: 240, dura: 0.06, vol: 0.18, en })),
  ],
  avion: [
    ...[84, 88.5].map((de) => T({ tipo: 'sawtooth', de, a: de * 0.86, dura: 1.9, vol: 0.12 })),
    R({ filtro: 'lowpass', de: 420, a: 300, dura: 1.9, vol: 0.42 }),
  ],
  viento: [
    R({ filtro: 'bandpass', de: 420, a: 1150, q: 0.9, dura: 1.8, vol: 0.4 }),
    R({ filtro: 'highpass', de: 2400, dura: 1.7, vol: 0.1 }),
  ],
  tarascon: [
    R({ filtro: 'bandpass', de: 1900, q: 3, dura: 0.05, vol: 0.8 }),
    T({ de: 190, a: 70, dura: 0.12, vol: 0.5 }),
  ],
  zambullida: [
    ...PESADO,
    R({ filtro: 'lowpass', de: 1500, a: 160, dura: 0.9, vol: 0.75 }),
    ...[0.1, 0.18, 0.29, 0.42].map((en, i) =>
      R({ filtro: 'bandpass', de: 900 - i * 140, q: 2, dura: 0.09, vol: 0.4, en }),
    ),
  ],
  pasos: [0, 0.36, 0.72, 1.08].map((en) =>
    R({ filtro: 'lowpass', de: 700, a: 200, dura: 0.07, vol: 0.45, en }),
  ),
  // --- Mariano ---
  gong: [
    ...LIVIANO,
    ...[
      [98, 2.6, 0.34],
      [147, 2.2, 0.2],
      [233, 1.7, 0.13],
      [311, 1.3, 0.09],
      [466, 0.9, 0.06],
    ].map(([de, dura, vol]) => T({ de: de!, a: de! * 0.97, dura: dura!, vol: vol! })),
    R({ filtro: 'bandpass', de: 900, a: 300, q: 0.8, dura: 0.9, vol: 0.12 }),
  ],
  // Dos patadas que no agarran y a la tercera arranca.
  moto_arranca: [
    ...[0, 0.24].flatMap((en) => [
      R({ filtro: 'lowpass', de: 700, a: 220, dura: 0.12, vol: 0.45, en }),
      T({ tipo: 'sawtooth', de: 70, a: 40, dura: 0.1, vol: 0.13, en: en + 0.04 }),
    ]),
    R({ filtro: 'lowpass', de: 700, a: 220, dura: 0.12, vol: 0.5, en: 0.46 }),
    ...Array.from({ length: 18 }, (_, i) => {
      const k = Math.sin((i / 17) * Math.PI);
      return T({
        tipo: 'sawtooth',
        de: 64 + k * 66,
        a: 46 + k * 50,
        dura: 0.07,
        vol: 0.12 + k * 0.12,
        en: 0.52 + i * 0.045,
      });
    }),
  ],
  // La goma que le pasa por arriba: un "crac" y el rebote.
  aplastada: [
    ...PESADO,
    ...CRUJIDO,
    T({ de: 66, a: 26, dura: 0.6, vol: 0.8 }),
    R({ filtro: 'lowpass', de: 600, a: 140, dura: 0.3, vol: 0.6 }),
    T({ de: 190, a: 420, dura: 0.12, vol: 0.2, en: 0.12 }),
  ],
  sacudirse: [0, 0.2, 0.4, 0.6].flatMap((en) => [
    R({ filtro: 'bandpass', de: 1700, a: 1100, q: 1.2, dura: 0.05, vol: 0.55, en }),
  ]),
  // Un compás y medio de cumbia para el festejo: güiro, bajo y campana.
  cumbia: [
    ...Array.from({ length: 12 }, (_, i) =>
      R({
        filtro: 'highpass',
        de: i % 3 ? 4600 : 3400,
        dura: i % 3 ? 0.035 : 0.09,
        vol: i % 3 ? 0.11 : 0.2,
        en: i * 0.105,
      }),
    ),
    ...[
      [0, 98],
      [0.315, 147],
      [0.63, 98],
      [0.945, 131],
    ].map(([en, de]) => T({ tipo: 'triangle', de: de!, dura: 0.2, vol: 0.3, en: en! })),
    ...[
      [0, 587],
      [0.21, 698],
      [0.42, 880],
      [0.63, 784],
      [0.84, 698],
      [1.05, 587],
    ].map(([en, de]) => T({ tipo: 'square', de: de!, dura: 0.12, vol: 0.05, en: en! })),
  ],
  // El final del mate, haciendo ruido.
  sorbo: [
    R({ filtro: 'bandpass', de: 900, a: 1900, q: 3, dura: 0.5, vol: 0.28 }),
    ...[0.42, 0.5, 0.57, 0.66, 0.73, 0.84].map((en, i) =>
      R({ filtro: 'bandpass', de: 1500 + (i % 3) * 420, q: 5, dura: 0.055, vol: 0.4, en }),
    ),
  ],
  // --- Workill ---
  lata: [
    R({ filtro: 'highpass', de: 3600, dura: 0.035, vol: 0.7 }),
    R({ filtro: 'highpass', de: 5200, dura: 0.5, vol: 0.16, en: 0.03 }),
  ],
  lata_cae: [0, 0.17, 0.28].map((en, i) =>
    T({ tipo: 'triangle', de: 1500 - i * 130, a: 900, dura: 0.07, vol: 0.2 - i * 0.05, en }),
  ),
  chorro: [
    R({ filtro: 'bandpass', de: 1100, a: 700, q: 1.2, dura: 1.35, vol: 0.4 }),
    ...Array.from({ length: 12 }, (_, i) =>
      T({ de: 420 + ((i * 197) % 380), a: 760, dura: 0.05, vol: 0.09, en: i * 0.11 }),
    ),
  ],
  encendedor: [
    R({ filtro: 'highpass', de: 3200, dura: 0.05, vol: 0.55 }),
    R({ filtro: 'highpass', de: 2600, dura: 0.06, vol: 0.6, en: 0.2 }),
    R({ filtro: 'bandpass', de: 700, a: 380, q: 1, dura: 0.4, vol: 0.2, en: 0.25 }),
  ],
  pitada: [R({ filtro: 'bandpass', de: 2600, a: 3400, q: 1.6, dura: 0.65, vol: 0.14 })],
  exhalar: [R({ filtro: 'bandpass', de: 1200, a: 520, q: 0.9, dura: 1.0, vol: 0.2 })],
  fuego: [
    R({ filtro: 'bandpass', de: 220, a: 1500, q: 0.8, dura: 0.42, vol: 0.95 }),
    T({ de: 120, a: 44, dura: 0.6, vol: 0.6 }),
    R({ filtro: 'lowpass', de: 900, a: 380, dura: 1.8, vol: 0.5, en: 0.25 }),
    ...Array.from({ length: 16 }, (_, i) =>
      R({ filtro: 'highpass', de: 2600, dura: 0.02, vol: 0.4, en: 0.3 + i * 0.1 + (i % 3) * 0.03 }),
    ),
  ],
  grito: Array.from({ length: 9 }, (_, i) =>
    T({
      tipo: 'triangle',
      de: i % 2 ? 640 : 760,
      a: i % 2 ? 760 : 640,
      dura: 0.12,
      vol: 0.17,
      en: i * 0.11,
    }),
  ),
  toser: [0, 0.24].flatMap((en) => [
    R({ filtro: 'bandpass', de: 780, a: 420, q: 1.4, dura: 0.13, vol: 0.6, en }),
    T({ tipo: 'sawtooth', de: 190, a: 110, dura: 0.1, vol: 0.12, en }),
  ]),
  // Ja, ja, ja, ja, ja: grave y desde la panza.
  risa: [0, 1, 2, 3, 4].flatMap((i) => [
    T({
      tipo: 'sawtooth',
      de: 214 - i * 13,
      a: 142 - i * 9,
      dura: 0.17,
      vol: 0.25 - i * 0.02,
      en: i * 0.27,
    }),
    R({ filtro: 'bandpass', de: 920, a: 640, q: 3, dura: 0.15, vol: 0.4, en: i * 0.27 }),
    R({ filtro: 'highpass', de: 2400, dura: 0.05, vol: 0.12, en: i * 0.27 - (i ? 0.02 : 0) }),
  ]),
  // Menús: pasar de opción, elegir y tocar algo bloqueado.
  menu_mover: [T({ tipo: 'square', de: 520, a: 640, dura: 0.045, vol: 0.07 })],
  menu_elegir: [
    T({ tipo: 'square', de: 440, a: 880, dura: 0.12, vol: 0.09 }),
    T({ de: 130, a: 55, dura: 0.3, vol: 0.6 }),
    R({ filtro: 'highpass', de: 2600, dura: 0.05, vol: 0.2 }),
  ],
  menu_negado: [
    T({ tipo: 'square', de: 150, dura: 0.09, vol: 0.1 }),
    T({ tipo: 'square', de: 110, dura: 0.15, vol: 0.1, en: 0.1 }),
  ],
  anuncio: [
    T({ tipo: 'sawtooth', de: 165, dura: 0.2, vol: 0.12 }),
    T({ tipo: 'sawtooth', de: 247, dura: 0.5, vol: 0.12, en: 0.18 }),
    T({ de: 82, a: 55, dura: 0.5, vol: 0.5, en: 0.18 }),
  ],
};

export function sonarEfecto(id: string): void {
  const capas = EFECTOS[id];
  if (capas) sonar(capas);
}

/** El locutor: una fanfarria corta y, si el navegador tiene voz sintetizada, lo dice. */
export function anunciar(texto: string): void {
  sonarEfecto('anuncio');
  try {
    const voz = globalThis.speechSynthesis;
    if (!voz || typeof SpeechSynthesisUtterance === 'undefined') return;
    const frase = new SpeechSynthesisUtterance(texto);
    frase.lang = 'es-AR';
    frase.rate = 0.95;
    frase.pitch = 0.7;
    frase.volume = volumenes().efectos;
    voz.cancel();
    voz.speak(frase);
  } catch {
    // Sin voz sintetizada: queda la fanfarria.
  }
}
