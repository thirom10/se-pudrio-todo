/**
 * X-ray de Mariano (issue #59): se aleja con dos piruetas, vuelve con una voltereta y le mete una patada
 * en la cara; el otro queda tirado y él le pasa por arriba de la cabeza con la moto. Ticks de 60/s; +x
 * hacia el rival; `lat` es a la derecha (+) o izquierda (-) de Mariano; los pesos suman 30.
 */
import type { Guion, PasoGuion } from '../ficha';

const PIRUETA = 16;
const OTRA = PIRUETA + 34;
const GUARDIA = OTRA + 36;
const CORRE = GUARDIA + 42;
const VUELA = CORRE + 18;
const PATADA = VUELA + 32;
const PISO = PATADA + 34;
const NOCAUT = PISO + 26;
const MOTO = NOCAUT + 50;
const SALE = MOTO + 74;
const PISA = SALE + 34;
const RUEDA = PISA + 16;
const BAJA = RUEDA + 10;
const FRENA = BAJA + 26;
const HUELLA = FRENA + 22;
const FIN = HUELLA + 76;

/** Queda atravesado: los pies a la izquierda y la cabeza justo donde pasa la moto. */
const CABEZA = 1.75;
const PIES = { x: CABEZA, lat: -1.62 } as const;
const LARGADA = -2.5;
/** Dónde está él cuando cada goma le pasa por arriba. */
const [DELANTERA, TRASERA] = [CABEZA - 0.82, CABEZA + 0.76];

/** Los tramos de la moto: avanza, sube y se inclina a la vez. */
const andar = (
  tramos: readonly { t: number; hasta: number; x: number; y: number; volcar: number }[],
): PasoGuion[] =>
  tramos.map(({ t, hasta, x, y, volcar }) => ({
    desde: t,
    duracion: hasta - t,
    volcar,
    mover: { a: { x, y } },
  }));

export const XRAY: Guion = {
  duracion: FIN,
  pasos: [
    // Dos medialunas para atrás, para tomar distancia.
    { desde: 0, actor: 'rival', pose: 'mareado', mirar: { a: 'yo' } },
    { desde: 0, pose: 'kata_guardia', mirar: 'adelante' },
    {
      desde: 0,
      duracion: GUARDIA,
      ritmo: 'suave',
      camara: {
        corte: true,
        lateral: true,
        pos: [0.55, 1.15, 3.6],
        mira: [0.3, 1.15, 0],
        hasta: { pos: [-0.75, 1.05, 3.9], mira: [-0.75, 1.15, 0] },
        fov: 50,
      },
    },
    ...[
      [PIRUETA, -0.95],
      [OTRA, -1.9],
    ].flatMap(([t, x], i) => [
      { desde: t! - 6, pose: 'salto_carga' },
      {
        desde: t!,
        duracion: 30,
        pose: 'medialuna',
        volcar: -360 * (i + 1),
        sonido: 'silbido',
      },
      {
        desde: t!,
        duracion: 15,
        ritmo: 'frena' as const,
        mover: { a: { x: x! + 0.48, y: 0.42 } },
      },
      { desde: t! + 15, duracion: 15, ritmo: 'acelera' as const, mover: { a: { x: x! } } },
      {
        desde: t! + 30,
        pose: 'aterrizar',
        impacto: { en: { x: x!, y: 0.04 }, tipo: 'polvo' as const, fuerza: 0.5 },
        sonido: 'pasos',
      },
    ]),

    // Unos manotazos al aire para meter miedo.
    {
      desde: GUARDIA,
      duracion: CORRE - GUARDIA,
      pose: 'watata',
      linea: { texto: '¡WATATATATA!' },
      sonido: 'silbido',
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'yo',
        lateral: true,
        pos: [1.85, 1.3, 1.6],
        mira: [0, 1.4, 0],
        hasta: { pos: [1.5, 1.4, 1.3], mira: [0, 1.48, 0] },
        fov: 46,
      },
    },
    { desde: GUARDIA + 14, sonido: 'silbido' },
    { desde: GUARDIA + 28, sonido: 'silbido' },

    // Carrera, voltereta y patada en la cara.
    {
      desde: CORRE,
      duracion: VUELA - CORRE,
      mover: { a: { desde: 'rival', x: -1.85 }, caminando: true },
      mirar: 'adelante',
      sonido: 'pasos',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [-0.35, 0.75, 3.1],
        mira: [-0.95, 1.2, 0],
        fov: 52,
      },
    },
    {
      desde: VUELA,
      duracion: PATADA - VUELA - 8,
      pose: 'bolita',
      volcar: -360,
      sonido: 'silbido',
    },
    {
      desde: VUELA,
      duracion: 20,
      ritmo: 'frena',
      mover: { a: { desde: 'rival', x: -1.4, y: 0.9 } },
    },
    { desde: PATADA - 12, pose: 'voladora' },
    {
      desde: PATADA - 12,
      duracion: 12,
      ritmo: 'acelera',
      mover: { a: { desde: 'rival', x: -1.1, y: 0.62 } },
    },
    {
      desde: VUELA,
      duracion: PATADA - VUELA,
      ritmo: 'suave',
      camara: {
        de: 'rival',
        lateral: true,
        corte: true,
        pos: [-0.35, 0.75, 3.1],
        mira: [-0.95, 1.2, 0],
        hasta: { pos: [-0.4, 1.15, 3.0], mira: [-0.5, 1.68, 0] },
        fov: 52,
      },
    },
    {
      desde: PATADA,
      duracion: 24,
      golpe: { peso: 12, hueso: 'craneo', rayos: 26 },
      efectos: ['flash', 'temblor', 'camara_lenta'],
      impacto: { en: { desde: 'rival', x: -0.16, y: 1.7 }, fuerza: 1.9, onda: 0.8 },
      sonido: 'hueso',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [-0.45, 1.5, 2.9],
        mira: [-0.4, 1.66, 0],
        hasta: { pos: [-0.2, 1.4, 3.1], mira: [-0.15, 1.5, 0] },
        fov: 46,
      },
    },

    // El otro sale girando y cae atravesado.
    { desde: PATADA, actor: 'rival', pose: 'pateado' },
    {
      desde: PATADA + 8,
      actor: 'rival',
      duracion: 10,
      ritmo: 'frena',
      mover: { a: { x: CABEZA * 0.9, lat: -0.7, y: 0.42 } },
    },
    {
      desde: PATADA + 18,
      actor: 'rival',
      duracion: PISO - PATADA - 18,
      ritmo: 'acelera',
      mover: { a: PIES },
    },
    { desde: PATADA + 8, actor: 'rival', duracion: PISO - PATADA - 8, girar: -90 },
    { desde: PATADA + 18, actor: 'rival', pose: 'ko_seco' },
    { desde: PATADA + 8, duracion: 16, ritmo: 'acelera', mover: { a: { x: 0.2 } } },
    { desde: PATADA + 24, pose: 'aterrizar', sonido: 'pasos' },
    {
      desde: PATADA + 24,
      duracion: NOCAUT - PATADA - 24,
      ritmo: 'suave',
      camara: {
        corte: true,
        lateral: true,
        pos: [3.1, 1.15, 2.7],
        mira: [1.3, 0.75, -0.7],
        hasta: { pos: [2.9, 0.95, 2.4], mira: [1.4, 0.5, -0.6] },
        fov: 50,
      },
    },
    {
      desde: PISO,
      duracion: 20,
      golpe: { peso: 4, hueso: 'costillas', rayos: 20 },
      efectos: ['temblor'],
      impacto: { en: { x: CABEZA, y: 0.08, lat: -0.8 }, tipo: 'polvo', fuerza: 1.6, onda: 0.8 },
      sonido: 'caida',
    },

    // Tirado en el piso, escucha algo...
    { desde: NOCAUT, actor: 'rival', pose: 'que_se_escucha', sonido: 'moto_arranca' },
    { desde: NOCAUT, visible: false, volcar: 0, mover: { a: { x: LARGADA } } },
    {
      desde: NOCAUT,
      duracion: MOTO - NOCAUT,
      ritmo: 'suave',
      camara: {
        corte: true,
        lateral: true,
        pos: [CABEZA + 0.75, 1.35, -0.75],
        mira: [CABEZA, 0.22, -0.06],
        hasta: { pos: [CABEZA + 0.5, 1.2, -0.7], mira: [CABEZA, 0.25, 0.0] },
        fov: 44,
      },
    },

    // Con casco, eso sí.
    {
      desde: MOTO,
      visible: true,
      pose: 'moto_quieta',
      mirar: 'adelante',
      sonido: 'moto_regula',
      linea: { texto: '¿Querés un mate?' },
      duracion: SALE - MOTO - 6,
    },
    {
      desde: MOTO,
      utileria: { id: 'moto', tipo: 'moto_mariano', accion: 'aparecer', agarre: 'montura' },
    },
    {
      desde: MOTO,
      utileria: { id: 'casco', tipo: 'casco_puesto', accion: 'aparecer', agarre: 'cabeza' },
    },
    {
      desde: MOTO,
      duracion: SALE - MOTO,
      ritmo: 'suave',
      camara: {
        corte: true,
        lateral: true,
        pos: [LARGADA + 2.35, 0.95, 1.7],
        mira: [LARGADA + 0.15, 1.1, 0],
        hasta: { pos: [LARGADA + 1.9, 1.35, 1.1], mira: [LARGADA + 0.08, 1.46, 0] },
        fov: 46,
      },
    },

    // Sale en una rueda y le pasa por arriba. El vuelco es alrededor de la cintura: la altura
    // compensa para que la otra goma siga apoyada.
    { desde: SALE, pose: 'moto_a_fondo', sonido: 'moto_llega' },
    ...andar([
      { t: SALE, hasta: SALE + 10, x: LARGADA + 0.3, y: 0.2, volcar: -23 },
      { t: SALE + 10, hasta: SALE + 18, x: LARGADA + 0.95, y: 0.2, volcar: -23 },
      { t: SALE + 18, hasta: PISA - 6, x: DELANTERA - 0.62, y: 0, volcar: 0 },
      { t: PISA - 6, hasta: PISA, x: DELANTERA, y: 0.15, volcar: -13 },
      { t: PISA, hasta: PISA + 8, x: CABEZA - 0.05, y: 0.04, volcar: 0 },
      { t: PISA + 8, hasta: RUEDA, x: TRASERA, y: 0.15, volcar: 13 },
      { t: RUEDA, hasta: BAJA, x: TRASERA + 0.6, y: 0, volcar: 0 },
    ]),
    {
      desde: SALE,
      utileria: {
        id: 'humo',
        tipo: 'humo_goma',
        accion: 'aparecer',
        en: { x: LARGADA - 0.75, y: 0.08 },
      },
    },
    {
      desde: SALE,
      duracion: PISA - SALE,
      ritmo: 'suave',
      camara: {
        corte: true,
        lateral: true,
        pos: [CABEZA + 1.5, 0.34, 0.62],
        mira: [CABEZA - 1.6, 0.85, 0],
        hasta: { pos: [CABEZA + 1.35, 0.3, 0.85], mira: [CABEZA - 0.7, 0.65, 0] },
        fov: 52,
      },
    },
    {
      desde: PISA,
      duracion: 26,
      golpe: { peso: 9, hueso: 'craneo', rayos: 44 },
      efectos: ['flash', 'temblor', 'camara_lenta'],
      impacto: { en: { x: CABEZA, y: 0.3 }, fuerza: 1.7, onda: 0.9 },
      sonido: 'aplastada',
      camara: {
        corte: true,
        lateral: true,
        pos: [CABEZA + 0.35, 0.62, 2.05],
        mira: [CABEZA - 0.1, 0.55, 0],
        hasta: { pos: [CABEZA + 0.5, 0.58, 1.8], mira: [CABEZA + 0.1, 0.5, 0] },
        fov: 48,
      },
    },
    { desde: PISA, actor: 'rival', pose: 'aplastado' },
    {
      desde: RUEDA,
      duracion: 18,
      golpe: { peso: 5, hueso: 'craneo', rayos: 28 },
      efectos: ['temblor'],
      impacto: { en: { x: CABEZA, y: 0.3 }, fuerza: 1.3, onda: 0.6 },
      sonido: 'aplastada',
    },

    // Frena cruzado unos metros más allá.
    { desde: BAJA, pose: 'moto_derrape', sonido: 'derrape' },
    {
      desde: BAJA,
      duracion: FRENA - BAJA,
      ritmo: 'frena',
      mover: { a: { x: CABEZA + 1.95 } },
    },
    { desde: BAJA, duracion: FRENA - BAJA, ritmo: 'frena', girar: -184 },
    {
      desde: BAJA + 2,
      utileria: {
        id: 'humo',
        tipo: 'humo_goma',
        accion: 'aparecer',
        en: { x: CABEZA + 1.3, y: 0.08 },
      },
    },
    {
      desde: BAJA,
      duracion: HUELLA - BAJA,
      ritmo: 'suave',
      camara: {
        corte: true,
        lateral: true,
        pos: [CABEZA - 1.15, 0.6, 1.35],
        mira: [CABEZA + 1.2, 0.85, 0],
        hasta: { pos: [CABEZA - 0.95, 0.68, 1.5], mira: [CABEZA + 1.1, 0.8, 0] },
        fov: 50,
      },
    },

    // Y le quedó el dibujo de la goma en la cara.
    {
      desde: PISA + 8,
      utileria: { id: 'huella', tipo: 'huella', accion: 'aparecer', de: 'rival', agarre: 'cabeza' },
    },
    { desde: HUELLA, actor: 'rival', pose: 'ko', sonido: 'moto_regula' },
    { desde: HUELLA, pose: 'moto_pulgar' },
    {
      desde: HUELLA,
      duracion: FIN - HUELLA,
      ritmo: 'suave',
      camara: {
        corte: true,
        lateral: true,
        pos: [CABEZA - 1.55, 1.3, -0.75],
        mira: [CABEZA + 1.0, 0.86, 0.02],
        hasta: { pos: [CABEZA - 1.35, 1.25, -0.6], mira: [CABEZA + 1.0, 0.86, 0.04] },
        fov: 60,
      },
    },
    { desde: FIN - 18, duracion: 18, efectos: ['fundido'] },
  ],
};
