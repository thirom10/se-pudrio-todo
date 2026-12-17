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
      // Embestida con el hombro: avanza ~1.7 m, empuja mucho y tira; castigable si la bloquean.
      startup: 14,
      active: 8,
      recovery: 26,
      damage: 10,
      pushback: 1.4,
      hitstun: 28,
      blockstun: 14,
      heavy: true,
      knockdown: true,
      advance: 0.08,
      hitbox: { x: 0.3, y: 0.6, w: 0.7, h: 0.9 },
    }),
  },
  especial: {
    nombre: 'Embestida con el hombro',
    descripcion: 'Baja el hombro y se lleva puesto al rival como un ropero en mudanza.',
    ranura: 'special',
    // ↓ → + puño (J o K).
    entrada: { motion: ['down', 'forward'], button: 'punch' },
  },
  xray: {
    nombre: 'Agarre al cuello + barril de cerveza',
    descripcion:
      'Lo toma del cuello, le pega dos cabezazos, lo tira al piso, se toma una cerveza y le rompe el barril en la cabeza.',
    animaciones: ['xray_grab', 'xray_headbutt', 'xray_slam', 'xray_barrel', 'xray_finish'],
    daño: 46,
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
