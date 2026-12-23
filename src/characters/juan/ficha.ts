/**
 * Ficha de Juan (docs/PLAN.md: flaco y rápido; su final involucra a Esmeralda).
 *
 * Unidades del motor (`src/engine/types.ts`): 1 tick = 1/60 s, distancias en metros medidos
 * desde los pies mirando hacia la derecha, daño sobre 100 puntos de vida.
 */
import { ataque, definirFicha } from '../ficha';
import type { Ficha } from '../ficha';
import { XRAY } from './xray';

const ficha: Ficha = {
  id: 'juan',
  nombre: 'Juan',
  rol: 'Backend y deploy, trabaja con Thiago',
  stats: {
    velocidad: 9,
    fuerza: 6,
    aguante: 6,
  },
  ataques: {
    punch_light: ataque({
      // Jabo de conexión: rápido, poco castigo si lo bloquean.
      startup: 5,
      active: 3,
      recovery: 8,
      damage: 5,
      pushback: 0.3,
      hitstun: 11,
      blockstun: 7,
      hitbox: { x: 0.35, y: 1.35, w: 0.75, h: 0.3 },
    }),
    punch_heavy: ataque({
      startup: 8,
      active: 4,
      recovery: 14,
      damage: 10,
      pushback: 1.2,
      hitstun: 17,
      blockstun: 10,
      heavy: true,
      hitbox: { x: 0.35, y: 1.4, w: 0.85, h: 0.35 },
    }),
    kick_light: ataque({
      startup: 7,
      active: 3,
      recovery: 10,
      damage: 7,
      pushback: 0.6,
      hitstun: 13,
      blockstun: 8,
      hitbox: { x: 0.4, y: 1.0, w: 0.85, h: 0.32 },
    }),
    kick_heavy: ataque({
      // Doble patada: dos ventanas dentro de la fase activa (ticks 12 a 19).
      startup: 12,
      active: 8,
      recovery: 19,
      damage: 12,
      pushback: 2.0,
      hitstun: 20,
      blockstun: 15,
      heavy: true,
      hitboxes: [
        { from: 12, to: 14, box: { x: 0.4, y: 1.55, w: 0.95, h: 0.4 } },
        { from: 16, to: 19, box: { x: 0.4, y: 1.2, w: 1.0, h: 0.4 } },
      ],
    }),
    crouch_punch: ataque({
      startup: 7,
      active: 3,
      recovery: 15,
      damage: 9,
      pushback: 0.2,
      hitstun: 24,
      blockstun: 10,
      hitbox: { x: 0.28, y: 1.05, w: 0.65, h: 0.7 },
    }),
    crouch_kick: ataque({
      startup: 8,
      active: 4,
      recovery: 17,
      damage: 8,
      pushback: 0.4,
      hitstun: 20,
      blockstun: 9,
      level: 'low',
      knockdown: true,
      hitbox: { x: 0.35, y: 0.05, w: 0.9, h: 0.35 },
    }),
    grab: ataque({
      startup: 4,
      active: 3,
      recovery: 18,
      damage: 8,
      pushback: 0.1,
      hitstun: 0,
      blockstun: 0,
      knockdown: true,
      hitbox: { x: 0.2, y: 1.1, w: 0.5, h: 0.7 },
    }),
    special: ataque({
      // Barrida rápida: baja (se bloquea agachado), sale rápido, se desliza y tira.
      startup: 7,
      active: 5,
      recovery: 20,
      damage: 7,
      pushback: 0.8,
      hitstun: 22,
      blockstun: 9,
      level: 'low',
      knockdown: true,
      advance: 0.07,
      hitbox: { x: 0.3, y: 0.05, w: 1.1, h: 0.4 },
    }),
  },
  especial: {
    nombre: 'Barrida rápida',
    descripcion: 'Se tira al piso y le barre los tobillos antes de que termine el deploy.',
    ranura: 'special',
    pose: 'barrida',
    // ↓ → + patada (U o I).
    entrada: { motion: ['down', 'forward'], button: 'kick' },
  },
  xray: {
    nombre: 'Lluvia de piñas + bolsa de papas',
    descripcion:
      'Le mete más de setenta piñas en cuatro segundos y no le hace ni cosquillas; entonces pela de la espalda una bolsa de papas, la levanta bien alto y se la revienta en la cabeza.',
    animaciones: ['xray_grab', 'xray_flurry', 'xray_chips', 'xray_finish'],
    // Cinemática (issue #30, S9): está en `xray.ts`.
    guion: XRAY,
  },
  frases: {
    // Orden de la cinemática de la oficina (prototipo): se intercalan con las de Thiago.
    intro: [
      'A mí no me mires. Fue tu commit de anoche.',
      '¡Por lo menos mi código compila!',
      '¡Vení, que te hago un refactor de cara!',
    ],
    victoria: ['¡Tomá, gato de leche! Nadie se mete con mi Linux ni con mi boliviana.'],
    derrota: ['Me cortaron el wifi, esto no cuenta.'],
    golpe: ['¡Deploy!', 'Rápido, como mi pipeline.'],
    especial: ['¡Dos a uno!'],
  },
  final: {
    texto:
      'Juan señala al rival tirado en el piso; entra Esmeralda caminando, lo saluda, se abrazan ' +
      'y se van los dos caminando juntos.',
    personajes: ['esmeralda'],
    // Escena actuada (issue #31). Ticks de 60/s; +x es hacia el rival.
    guion: {
      duracion: 700,
      invitados: ['esmeralda'],
      pasos: [
        {
          desde: 0,
          duracion: 200,
          pose: 'point',
          mirar: 'adelante',
          camara: { encuadre: 'plano', de: 'yo' },
          linea: { texto: '¡Tomá, gato de leche! Nadie se mete con mi Linux ni con mi boliviana.' },
        },
        { desde: 0, actor: 'esmeralda', mover: { a: { x: -4.6 } } },
        {
          desde: 210,
          duracion: 144,
          actor: 'esmeralda',
          visible: true,
          pose: 'stand',
          mover: { a: { x: -0.58 }, caminando: true },
        },
        {
          desde: 210,
          pose: 'stand',
          mirar: 'atras',
          camara: { encuadre: 'dos', de: 'yo', con: 'esmeralda', rapidez: 2.5 },
        },
        { desde: 354, duracion: 48, actor: 'esmeralda', pose: 'wave', sonido: 'campanita' },
        { desde: 402, duracion: 108, pose: 'hug' },
        { desde: 402, duracion: 108, actor: 'esmeralda', pose: 'hug' },
        {
          desde: 510,
          duracion: 170,
          pose: 'stand',
          mirar: 'atras',
          mover: { a: { x: -6 }, caminando: true },
          camara: { encuadre: 'seguir', de: 'yo', rapidez: 1.6 },
        },
        {
          desde: 510,
          duracion: 170,
          actor: 'esmeralda',
          pose: 'stand',
          mirar: 'atras',
          mover: { a: { x: -6, z: -0.42 }, caminando: true },
        },
      ],
    },
  },
  colores: {
    primario: '#6b4428',
    secundario: '#2c2f36',
    piel: '#c99a74',
    pelo: '#15100d',
    acento: '#4cc9f0',
  },
  jugable: true,
};

export default definirFicha(ficha);
