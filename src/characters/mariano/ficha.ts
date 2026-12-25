/**
 * Ficha de Mariano (issue #59): alto, flaquito y tramposo. Mecánico de autos y motos e instalador de
 * aire acondicionado: pelea de lejos, revoleando la llave fija y el casco. Entra con una kata, en el
 * X-ray te pasa la moto por arriba de la cabeza y al ganar festeja con las manos.
 *
 * Unidades del motor (`src/engine/types.ts`): 1 tick = 1/60 s, distancias en metros medidos
 * desde los pies mirando hacia la derecha, daño sobre 100 puntos de vida.
 */
import { ataque, definirFicha } from '../ficha';
import type { Ficha } from '../ficha';
import { ENTRADA } from './entrada';
import { FINAL } from './final';
import { XRAY } from './xray';

const ficha: Ficha = {
  id: 'mariano',
  nombre: 'Mariano',
  rol: 'Mecánico de autos y motos, instalador de aire acondicionado',
  stats: {
    velocidad: 8,
    fuerza: 6,
    aguante: 6,
  },
  // Brazos y piernas largos: pega de más lejos que nadie de su peso, pero de cerca no asusta.
  ataques: {
    punch_light: ataque({
      startup: 5,
      active: 3,
      recovery: 9,
      damage: 5,
      pushback: 0.6,
      hitstun: 12,
      blockstun: 8,
      hitbox: { x: 0.36, y: 1.38, w: 0.84, h: 0.32 },
    }),
    punch_heavy: ataque({
      startup: 9,
      active: 4,
      recovery: 16,
      damage: 10,
      pushback: 1.8,
      hitstun: 19,
      blockstun: 12,
      heavy: true,
      hitbox: { x: 0.36, y: 1.4, w: 0.95, h: 0.36 },
    }),
    kick_light: ataque({
      startup: 7,
      active: 4,
      recovery: 11,
      damage: 7,
      pushback: 1.0,
      hitstun: 14,
      blockstun: 9,
      // Baja hasta la cabeza del agachado: es el golpe rápido para sacarlo de ahí.
      hitbox: { x: 0.4, y: 0.7, w: 0.98, h: 0.62 },
    }),
    kick_heavy: ataque({
      // La patada de karate: alta, larga y lo manda lejos, que es donde le conviene pelear.
      startup: 13,
      active: 5,
      recovery: 21,
      damage: 12,
      pushback: 3.0,
      hitstun: 22,
      blockstun: 16,
      heavy: true,
      hitbox: { x: 0.4, y: 1.5, w: 1.1, h: 0.44 },
    }),
    crouch_punch: ataque({
      startup: 8,
      active: 3,
      recovery: 17,
      damage: 8,
      pushback: 0.4,
      hitstun: 24,
      blockstun: 10,
      // Sale desde abajo: levanta al agachado y también baja al que viene saltando.
      hitbox: { x: 0.3, y: 0.55, w: 0.68, h: 1.25 },
    }),
    crouch_kick: ataque({
      startup: 9,
      active: 4,
      recovery: 19,
      damage: 7,
      pushback: 0.6,
      hitstun: 20,
      blockstun: 10,
      level: 'low',
      knockdown: true,
      hitbox: { x: 0.38, y: 0.05, w: 1.0, h: 0.36 },
    }),
    grab: ataque({
      startup: 5,
      active: 3,
      recovery: 21,
      damage: 9,
      pushback: 0.2,
      hitstun: 0,
      blockstun: 0,
      knockdown: true,
      hitbox: { x: 0.22, y: 1.1, w: 0.56, h: 0.75 },
    }),
    special: ataque({
      // La llave: pega el objeto, no el cuerpo. Sale de la mano en el primer tick activo.
      startup: 13,
      active: 2,
      recovery: 21,
      damage: 9,
      pushback: 0,
      hitstun: 0,
      blockstun: 0,
    }),
  },
  especial: {
    nombre: 'Llave fija',
    descripcion:
      'Te revolea una llave fija, rápida y derecha. Si no pega queda en el piso, y la levanta cualquiera.',
    ranura: 'special',
    pose: 'lanzar',
    // ↓ → + puño (J o K).
    entrada: { motion: ['down', 'forward'], button: 'punch' },
    proyectil: { tipo: 'llave', velocidad: 0.19, arco: 0.028 },
  },
  especiales: [
    {
      id: 'casco',
      nombre: 'Cascazo',
      descripcion:
        'Te tira el casco de la moto, en arco: es más lento, pega más y le cae al que está saltando.',
      // ↓ ← + puño (J o K), relativo a hacia dónde mira.
      entrada: { motion: ['down', 'back'], button: 'punch' },
      pose: 'revolear',
      datos: ataque({
        startup: 17,
        active: 2,
        recovery: 24,
        damage: 11,
        pushback: 0,
        hitstun: 0,
        blockstun: 0,
      }),
      proyectil: { tipo: 'casco', velocidad: 0.115, arco: 0.066 },
    },
  ],
  xray: {
    nombre: 'Service completo',
    descripcion:
      'Unas piruetas, una patada voladora en la cara que lo deja en el piso y, para terminar, le pasa la moto por arriba de la cabeza.',
    animaciones: ['xray_flip', 'xray_kick', 'xray_fall', 'xray_bike', 'xray_finish'],
    // Cinemática: está en `xray.ts`.
    guion: XRAY,
  },
  frases: {
    intro: ['¡Qué calooor, uraa!', '¿Querés un mate?', '¡Watatatata!'],
    victoria: ['Te faltó polenta, querido.'],
    derrota: ['Esto con una llave del 13 se arregla.'],
    golpe: ['¡Watatatata!', '¡Chamullero!'],
    especial: ['¡Tomá, atajá esta!'],
  },
  // Una kata, a lo película de karate: está en `entrada.ts`.
  entrada: ENTRADA,
  final: {
    texto:
      'Mariano festeja moviendo las manos, le dice al del piso que le faltó polenta y se ceba un mate.',
    // Escena actuada: está en `final.ts`.
    guion: FINAL,
  },
  colores: {
    primario: '#8a2a30',
    secundario: '#1a1b1f',
    piel: '#d4a68a',
    pelo: '#3f2919',
    acento: '#a78bfa',
  },
  jugable: true,
};

export default definirFicha(ficha);
