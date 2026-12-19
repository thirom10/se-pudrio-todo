/**
 * Ficha de Thiago (docs/PLAN.md: grandote y pesado, pega fuerte).
 *
 * Unidades del motor (`src/engine/types.ts`): 1 tick = 1/60 s, distancias en metros medidos
 * desde los pies mirando hacia la derecha, daño sobre 100 puntos de vida.
 */
import { ataque, definirFicha } from '../ficha';
import type { Ficha } from '../ficha';

const ficha: Ficha = {
  id: 'thiago',
  nombre: 'Thiago',
  rol: 'Líder de programación full stack',
  stats: {
    velocidad: 6,
    fuerza: 9,
    aguante: 8,
  },
  ataques: {
    punch_light: ataque({
      startup: 6,
      active: 4,
      recovery: 11,
      damage: 6,
      pushback: 0.5,
      hitstun: 13,
      blockstun: 9,
      hitbox: { x: 0.4, y: 1.3, w: 0.8, h: 0.34 },
    }),
    punch_heavy: ataque({
      // Más lento, más daño, más empuje y más castigable si lo bloquean.
      startup: 12,
      active: 5,
      recovery: 20,
      damage: 14,
      pushback: 1.9,
      hitstun: 22,
      blockstun: 16,
      heavy: true,
      hitbox: { x: 0.4, y: 1.35, w: 0.95, h: 0.4 },
    }),
    kick_light: ataque({
      startup: 9,
      active: 4,
      recovery: 13,
      damage: 8,
      pushback: 0.9,
      hitstun: 15,
      blockstun: 10,
      hitbox: { x: 0.45, y: 0.95, w: 0.95, h: 0.36 },
    }),
    kick_heavy: ataque({
      startup: 16,
      active: 6,
      recovery: 25,
      damage: 17,
      pushback: 2.6,
      hitstun: 24,
      blockstun: 18,
      heavy: true,
      hitbox: { x: 0.45, y: 1.5, w: 1.05, h: 0.45 },
    }),
    crouch_punch: ataque({
      // El gancho lo levanta: mucho hitstun, poco empuje.
      startup: 10,
      active: 4,
      recovery: 19,
      damage: 12,
      pushback: 0.3,
      hitstun: 26,
      blockstun: 12,
      hitbox: { x: 0.3, y: 1.0, w: 0.7, h: 0.75 },
    }),
    crouch_kick: ataque({
      startup: 11,
      active: 5,
      recovery: 20,
      damage: 9,
      pushback: 0.6,
      hitstun: 22,
      blockstun: 11,
      level: 'low',
      knockdown: true,
      hitbox: { x: 0.4, y: 0.05, w: 1.0, h: 0.4 },
    }),
    grab: ataque({
      // Agarre al cuello: no se bloquea, tira al piso.
      startup: 5,
      active: 3,
      recovery: 22,
      damage: 13,
      pushback: 0.2,
      hitstun: 0,
      blockstun: 0,
      knockdown: true,
      hitbox: { x: 0.25, y: 1.15, w: 0.6, h: 0.75 },
    }),
    special: ataque({
      // Embestida con el hombro: avanza ~1.3 m, empuja y tira (el rival cae a ~1 m); castigable
      // si la bloquean.
      startup: 14,
      active: 8,
      recovery: 26,
      damage: 9,
      pushback: 1.0,
      hitstun: 28,
      blockstun: 14,
      heavy: true,
      knockdown: true,
      advance: 0.06,
      hitbox: { x: 0.3, y: 0.6, w: 0.7, h: 0.9 },
    }),
  },
  especial: {
    nombre: 'Embestida con el hombro',
    descripcion: 'Baja el hombro y se lleva puesto al rival como un ropero en mudanza.',
    ranura: 'special',
    pose: 'embestida',
    // ↓ → + puño (J o K).
    entrada: { motion: ['down', 'forward'], button: 'punch' },
  },
  especiales: [
    {
      id: 'botella',
      nombre: 'Botellazo',
      descripcion:
        'Saca una botella de cerveza y se la revolea. Si no le pega, deja el piso mojado.',
      // ↓ ← + puño (J o K), relativo a hacia dónde mira.
      entrada: { motion: ['down', 'back'], button: 'punch' },
      pose: 'lanzar',
      // Pega la botella (como un objeto: 8, 2 bloqueada), no el cuerpo: sin hitbox.
      // Sale de la mano en el tick 14 (primero activo).
      datos: ataque({
        startup: 14,
        active: 2,
        recovery: 20,
        damage: 8,
        pushback: 0,
        hitstun: 0,
        blockstun: 0,
      }),
      proyectil: { tipo: 'botella', mancha: 'cerveza' },
    },
  ],
  xray: {
    nombre: 'Agarre al cuello + barril de cerveza',
    descripcion:
      'Lo agarra del cuello y lo levanta, le pega dos piñas en la cara, lo tira al piso, se toma un barril de cerveza y se lo parte en la cabeza.',
    animaciones: ['xray_grab', 'xray_punch', 'xray_slam', 'xray_barrel', 'xray_finish'],
    // Cinemática (issue #30, S8). Ticks de 60/s; +x hacia el rival. Los `golpe.peso` reparten
    // el 30% de la vida (8 + 8 + 14). Después de cada golpe la pose queda quieta: cámara lenta.
    guion: {
      duracion: 330,
      pasos: [
        {
          desde: 0,
          duracion: 12,
          pose: 'agarrar',
          mover: { a: { x: -0.62, desde: 'rival' } },
          camara: { encuadre: 'dos', rapidez: 4 },
          sonido: 'agarre',
        },
        { desde: 8, actor: 'rival', pose: 'colgado', mirar: { a: 'yo' } },
        { desde: 40, pose: 'agarrar_carga' },
        {
          desde: 48,
          duracion: 24,
          pose: 'agarrar_pina',
          golpe: { peso: 8, hueso: 'craneo' },
          efectos: ['flash', 'camara_lenta', 'temblor'],
          sonido: 'hueso',
          camara: { encuadre: 'primer_plano', de: 'rival', rapidez: 5 },
        },
        { desde: 76, pose: 'agarrar', camara: { encuadre: 'dos', rapidez: 4 } },
        { desde: 84, pose: 'agarrar_carga' },
        {
          desde: 92,
          duracion: 24,
          pose: 'agarrar_pina',
          golpe: { peso: 8, hueso: 'craneo' },
          efectos: ['flash', 'camara_lenta', 'temblor'],
          sonido: 'hueso',
          camara: { encuadre: 'primer_plano', de: 'rival', rapidez: 5 },
        },
        // Lo tira al piso.
        {
          desde: 122,
          duracion: 16,
          pose: 'tirar',
          efectos: ['temblor'],
          sonido: 'golpe',
          camara: { encuadre: 'dos', rapidez: 3 },
        },
        { desde: 124, actor: 'rival', pose: 'ko' },
        // Aparece el barril y se lo toma.
        {
          desde: 150,
          pose: 'sostener',
          utileria: {
            id: 'barril',
            tipo: 'barril',
            accion: 'aparecer',
            en: { x: 0.42, y: 1.2, desde: 'yo' },
          },
          sonido: 'puf',
          camara: { encuadre: 'plano', de: 'yo', rapidez: 3 },
        },
        {
          desde: 172,
          duracion: 10,
          pose: 'tomar_barril',
          utileria: { id: 'barril', accion: 'mover', en: { x: 0.12, y: 2.05, desde: 'yo' } },
          sonido: 'glu',
        },
        {
          desde: 180,
          utileria: {
            id: 'gotas',
            tipo: 'gotas_cerveza',
            accion: 'aparecer',
            en: { x: 0.2, y: 1.85, desde: 'yo' },
          },
        },
        { desde: 222, utileria: { id: 'gotas', accion: 'desaparecer' } },
        // Camina hasta la cabeza con el barril en alto.
        {
          desde: 222,
          duracion: 34,
          pose: 'sostener_camina',
          mover: { a: { x: 0.95, desde: 'rival' } },
          camara: { encuadre: 'seguir', de: 'yo', rapidez: 3 },
        },
        {
          desde: 222,
          duracion: 34,
          utileria: { id: 'barril', accion: 'mover', en: { x: 1.0, y: 2.5, desde: 'rival' } },
        },
        { desde: 256, pose: 'sostener' },
        {
          desde: 262,
          duracion: 6,
          pose: 'aplastar',
          utileria: { id: 'barril', accion: 'mover', en: { x: 1.5, y: 0.35, desde: 'rival' } },
        },
        {
          desde: 268,
          duracion: 24,
          actor: 'rival',
          utileria: { id: 'barril', accion: 'romper' },
          golpe: { peso: 14, hueso: 'craneo' },
          efectos: ['flash', 'camara_lenta', 'temblor'],
          sonido: 'madera',
          camara: { encuadre: 'plano', de: 'yo', rapidez: 4 },
        },
      ],
    },
  },
  frases: {
    // Orden de la cinemática de la oficina (prototipo): se intercalan con las de Juan.
    intro: [
      '¿Qué pasó? ¡Se cayó producción!',
      '¿¡Mi commit!? ¡Vos pusheaste directo a main sin revisar nada!',
      '¡Se terminó la daily!',
    ],
    victoria: ['¡Tomá, para que dejes de joder, asmático!', '¡Ahhh! Ahora voy por unas trans.'],
    derrota: ['Fue el deploy de anoche, no yo.'],
    golpe: ['¡Tomá!', 'Andá a trabajar.'],
    especial: ['¡Barrilazo!'],
  },
  final: {
    texto:
      'Thiago señala al rival tirado en el piso, se toma una cerveza de un trago y se va caminando ' +
      'a buscar unas trans.',
    // Escena actuada (issue #31). Ticks de 60/s; +x es hacia el rival.
    guion: {
      duracion: 640,
      pasos: [
        {
          desde: 0,
          duracion: 150,
          pose: 'point',
          mirar: 'adelante',
          camara: { encuadre: 'plano', de: 'yo' },
          linea: { texto: '¡Tomá, para que dejes de joder, asmático!' },
        },
        {
          desde: 160,
          pose: 'stand',
          utileria: { id: 'lata', tipo: 'cerveza', accion: 'aparecer', de: 'yo' },
          sonido: 'puf',
          camara: { encuadre: 'primer_plano', de: 'yo', rapidez: 3 },
        },
        { desde: 196, duracion: 114, pose: 'drink', sonido: 'glu' },
        {
          desde: 310,
          duracion: 150,
          pose: 'cheers',
          linea: { texto: '¡Ahhh! Ahora voy por unas trans.' },
        },
        {
          desde: 470,
          duracion: 160,
          pose: 'stand',
          mirar: 'atras',
          mover: { a: { x: -6 }, caminando: true },
          camara: { encuadre: 'seguir', de: 'yo', rapidez: 2 },
        },
      ],
    },
  },
  colores: {
    primario: '#16161a',
    secundario: '#2a3550',
    piel: '#bd8665',
    pelo: '#1a120e',
    acento: '#ff7b39',
  },
  jugable: true,
};

export default definirFicha(ficha);
