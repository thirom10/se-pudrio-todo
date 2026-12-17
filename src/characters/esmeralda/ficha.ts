/**
 * Ficha de Esmeralda: no jugable, aparece en el final de Juan (docs/PLAN.md).
 *
 * Igual tiene que pasar `validarFicha`, así que lleva frame data completo (un perfil liviano y
 * rápido, parecido al de Juan) por si algún día se vuelve jugable. Colores y modelo de bloques
 * del prototipo: pelo largo, buzo con capucha y aros.
 */
import { ataque, definirFicha } from '../ficha';
import type { Ficha } from '../ficha';

const ficha: Ficha = {
  id: 'esmeralda',
  nombre: 'Esmeralda',
  rol: 'Aparece en el final de Juan',
  stats: {
    velocidad: 8,
    fuerza: 5,
    aguante: 6,
  },
  ataques: {
    punch_light: ataque({
      startup: 4,
      active: 3,
      recovery: 8,
      damage: 4,
      pushback: 0.3,
      hitstun: 11,
      blockstun: 7,
      hitbox: { x: 0.33, y: 1.3, w: 0.7, h: 0.3 },
    }),
    punch_heavy: ataque({
      startup: 9,
      active: 4,
      recovery: 15,
      damage: 9,
      pushback: 1.2,
      hitstun: 17,
      blockstun: 12,
      heavy: true,
      hitbox: { x: 0.33, y: 1.35, w: 0.8, h: 0.35 },
    }),
    kick_light: ataque({
      startup: 6,
      active: 3,
      recovery: 10,
      damage: 6,
      pushback: 0.6,
      hitstun: 13,
      blockstun: 8,
      hitbox: { x: 0.38, y: 0.95, w: 0.8, h: 0.32 },
    }),
    kick_heavy: ataque({
      startup: 12,
      active: 5,
      recovery: 19,
      damage: 11,
      pushback: 1.9,
      hitstun: 20,
      blockstun: 14,
      heavy: true,
      hitbox: { x: 0.38, y: 1.45, w: 0.9, h: 0.4 },
    }),
    crouch_punch: ataque({
      startup: 7,
      active: 3,
      recovery: 15,
      damage: 7,
      pushback: 0.2,
      hitstun: 22,
      blockstun: 10,
      hitbox: { x: 0.26, y: 1.0, w: 0.6, h: 0.7 },
    }),
    crouch_kick: ataque({
      startup: 8,
      active: 4,
      recovery: 17,
      damage: 6,
      pushback: 0.4,
      hitstun: 20,
      blockstun: 9,
      level: 'low',
      knockdown: true,
      hitbox: { x: 0.33, y: 0.05, w: 0.85, h: 0.35 },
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
      startup: 14,
      active: 5,
      recovery: 22,
      damage: 12,
      pushback: 2.4,
      hitstun: 22,
      blockstun: 16,
      heavy: true,
      hitbox: { x: 0.35, y: 1.0, w: 0.9, h: 0.5 },
    }),
  },
  especial: {
    nombre: 'Saludo de lejos',
    descripcion: 'Saluda con la mano desde la puerta; nadie se anima a seguir peleando.',
    ranura: 'special',
  },
  xray: {
    nombre: 'Abrazo',
    descripcion: 'Abraza a Juan y se lo lleva caminando lejos de la oficina.',
    animaciones: ['xray_wave', 'xray_hug'],
    daño: 30,
  },
  frases: {
    intro: ['¿Otra vez peleando por un deploy?'],
    victoria: ['Vamos, Juan, que se enfría la comida.'],
    derrota: ['Ustedes dos no tienen arreglo.'],
    golpe: ['¡Ey!'],
  },
  final: {
    texto: 'Esmeralda pasa a buscar a Juan y se lo lleva de la oficina.',
  },
  colores: {
    primario: '#1d2436',
    secundario: '#34425e',
    piel: '#d9a47f',
    pelo: '#0e0b0a',
    acento: '#e879f9',
  },
  jugable: false,
};

export default definirFicha(ficha);
