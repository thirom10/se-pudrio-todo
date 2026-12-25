/**
 * Entrada de Mariano (issue #59): llega muerto de calor, se pone serio y hace una kata entera, a lo
 * película de karate: saludo, bloqueos en círculo, ráfaga de piñas, patada alta, la grulla y el salto.
 * Después se le pasa y convida un mate. Ticks de 60/s; el origen es el medio del escenario, +x hacia el
 * rival y +z hacia el frente.
 */
import { ENTRADA_X } from '../ficha';
import type { Guion, PasoGuion } from '../ficha';

const LLEGA = 54;
const SALUDO = LLEGA + 74;
const BLOQUEOS = SALUDO + 50;
const OTRO = BLOQUEOS + 26;
const RAFAGA = OTRO + 26;
/** Piñas de la ráfaga y ticks entre una y otra. */
const [PINAS, CADA] = [14, 4];
const PATADA = RAFAGA + PINAS * CADA + 4;
const GRULLA = PATADA + 28;
const SALTO = GRULLA + 48;
const CAE = SALTO + 28;
const MATE = CAE + 34;
const FIN = MATE + 96;
/** Un poco atrás de su lugar, para que el salto lo deje justo. */
const TATAMI = ENTRADA_X - 0.55;

const pinas = Array.from({ length: PINAS }, (_, i): PasoGuion => ({
  desde: RAFAGA + i * CADA,
  pose: i % 2 ? 'kata_puno_izq' : 'kata_puno_der',
  sonido: 'pinita_rapida',
}));

export const ENTRADA: Guion = {
  duracion: FIN,
  pasos: [
    { desde: 0, mover: { a: { x: ENTRADA_X - 2.0, z: -0.2 } } },
    {
      desde: 1,
      duracion: LLEGA - 1,
      mover: { a: { x: TATAMI }, caminando: true },
      sonido: 'pasos',
    },
    {
      desde: 0,
      duracion: LLEGA,
      camara: {
        corte: true,
        pos: [-0.75, 0.6, 1.9],
        mira: [-3.6, 1.25, -0.2],
        hasta: { pos: [-0.9, 0.9, 2.0], mira: [-2.5, 1.35, 0] },
        fov: 48,
      },
    },

    // Se abanica y se seca la frente.
    {
      desde: LLEGA,
      duracion: SALUDO - LLEGA,
      ritmo: 'suave',
      pose: 'calor',
      mirar: 'camara',
      linea: { texto: '¡Qué calooor, uraa!' },
      sonido: 'exhalar',
      camara: {
        corte: true,
        pos: [-1.85, 1.4, 2.5],
        mira: [-2.5, 1.42, 0],
        hasta: { pos: [-2.1, 1.5, 2.1], mira: [-2.52, 1.56, 0] },
        fov: 46,
      },
    },

    // Y de golpe se concentra: el saludo.
    {
      desde: SALUDO,
      pose: 'kata_firme',
      sonido: 'gong',
      duracion: BLOQUEOS - SALUDO,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-2.55, 0.7, 3.9],
        mira: [-2.55, 1.06, 0],
        hasta: { pos: [-2.55, 0.8, 3.4], mira: [-2.55, 1.1, 0] },
        fov: 46,
      },
    },
    { desde: SALUDO + 10, pose: 'kata_saludo' },
    { desde: SALUDO + 34, pose: 'kata_firme' },

    // Un círculo con cada mano.
    {
      desde: BLOQUEOS,
      pose: 'kata_circulo_der',
      mirar: 'adelante',
      sonido: 'silbido',
      duracion: RAFAGA - BLOQUEOS,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.55, 1.4, 1.75],
        mira: [-2.4, 1.24, 0],
        hasta: { pos: [-0.45, 1.4, 1.1], mira: [-2.4, 1.28, 0] },
        fov: 46,
      },
    },
    { desde: OTRO, pose: 'kata_circulo_izq', sonido: 'silbido' },

    // La ráfaga.
    ...pinas,
    {
      desde: RAFAGA,
      duracion: PATADA - RAFAGA,
      linea: { texto: '¡WATATATATA!' },
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-1.5, 1.2, 2.6],
        mira: [-2.15, 1.18, 0],
        hasta: { pos: [-1.15, 1.25, 2.3], mira: [-2.15, 1.22, 0] },
        fov: 46,
      },
    },
    {
      desde: RAFAGA + 6,
      utileria: {
        id: 'punos',
        tipo: 'punos',
        accion: 'aparecer',
        en: { desde: 'yo', x: 0.08, y: 1.36 },
      },
    },
    { desde: PATADA - 4, utileria: { id: 'punos', accion: 'desaparecer' } },

    // Patada alta, y se queda en la grulla.
    {
      desde: PATADA,
      pose: 'kata_patada',
      sonido: 'gancho',
      camara: { corte: true, pos: [-0.9, 0.55, 2.35], mira: [-2.05, 1.35, 0], fov: 50 },
    },
    {
      desde: PATADA + 5,
      impacto: { en: { desde: 'yo', x: 1.0, y: 1.72 }, fuerza: 0.7 },
    },
    {
      desde: GRULLA,
      pose: 'grulla',
      mirar: 'camara',
      sonido: 'viento',
      duracion: SALTO - GRULLA,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-2.55, 0.42, 3.0],
        mira: [-2.55, 1.3, 0],
        hasta: { pos: [-2.55, 0.42, 2.45], mira: [-2.55, 1.34, 0] },
        fov: 50,
      },
    },

    // El salto, en cámara lenta.
    {
      desde: SALTO,
      pose: 'grulla_salto',
      mirar: 'adelante',
      sonido: 'silbido',
      duracion: 12,
      ritmo: 'frena',
      mover: { a: { x: TATAMI + 0.28, y: 0.72 } },
    },
    {
      desde: SALTO,
      duracion: CAE - SALTO + 6,
      ritmo: 'suave',
      efectos: ['camara_lenta'],
      camara: {
        corte: true,
        pos: [-0.7, 0.5, 3.1],
        mira: [-2.0, 1.62, 0],
        hasta: { pos: [-0.8, 0.65, 2.9], mira: [-1.95, 1.2, 0] },
        fov: 50,
      },
    },
    { desde: SALTO + 8, sonido: 'gancho' },
    {
      desde: SALTO + 18,
      duracion: CAE - SALTO - 18,
      ritmo: 'acelera',
      mover: { a: { x: ENTRADA_X, y: 0 } },
    },
    {
      desde: CAE,
      pose: 'kata_guardia',
      sonido: 'caida',
      efectos: ['temblor'],
      duracion: 14,
      impacto: { en: { x: ENTRADA_X, y: 0.05 }, tipo: 'polvo', fuerza: 0.9, onda: 0.35 },
    },

    // Se le pasa enseguida.
    {
      desde: MATE,
      duracion: FIN - MATE - 12,
      ritmo: 'suave',
      pose: 'ofrecer_mate',
      linea: { texto: '¿Querés un mate?' },
      sonido: 'campanita',
      utileria: { id: 'mate', tipo: 'mate', accion: 'aparecer', cuelga: true },
      camara: {
        corte: true,
        pos: [-0.05, 1.5, 1.65],
        mira: [-1.82, 1.5, 0],
        hasta: { pos: [-0.2, 1.55, 1.45], mira: [-1.84, 1.54, 0] },
        fov: 44,
      },
    },
    { desde: FIN - 14, utileria: { id: 'mate', accion: 'desaparecer' } },
    { desde: FIN - 14, pose: 'stand' },
  ],
};
