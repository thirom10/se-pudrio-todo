import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALCANZA, COLORES, cuantoHay } from '../juegos/color/colores';
import { MAX_FOTO, leerDeCelular } from '../conexion/mensajes';
import { Buscar } from './Buscar';
import { apagarCamara, prenderCamara, prepararCamara, useCamara } from './camara';
import { Gesto } from './Gesto';
import { SinGravedad, Sacudones, Tiro, inclinacion, volante } from './gestos';
import type { Medida } from './gestos';
import {
  alMoverse,
  apagarMovimiento,
  pedirMovimiento,
  prenderMovimiento,
  useMovimiento,
} from './movimiento';
import { Permiso } from './Permiso';
import { Elegir, Secreto } from './Secreto';

const G = 9.81;
const rad = (g: number) => (g * Math.PI) / 180;
/** Plano y girado `der` grados a la derecha y `cerca` grados hacia uno, como lo informa Android. */
const puesto = (der: number, cerca = 0): Medida => ({
  x: -G * Math.sin(rad(der)),
  y: G * Math.sin(rad(cerca)),
  z: G * Math.cos(rad(der)) * Math.cos(rad(cerca)),
});
const alReves = ({ x, y, z }: Medida): Medida => ({ x: -x, y: -y, z: -z });

describe('lo que se hace con el celular', () => {
  it('inclinar: a la derecha, a la izquierda y para adelante, igual en Android que en iPhone', () => {
    for (const como of [(m: Medida) => m, alReves]) {
      expect(inclinacion(como(puesto(0))).x).toBeCloseTo(0);
      expect(inclinacion(como(puesto(15))).x).toBeGreaterThan(0.4);
      expect(inclinacion(como(puesto(-15))).x).toBeLessThan(-0.4);
      expect(inclinacion(como(puesto(0, 15))).y).toBeGreaterThan(0.4);
      expect(inclinacion(como(puesto(0, -15))).y).toBeLessThan(-0.4);
      const mucho = inclinacion(como(puesto(50, 30)));
      expect(Math.hypot(mucho.x, mucho.y)).toBeLessThanOrEqual(1.0001);
    }
  });

  it('inclinar con el celular acostado: la derecha es la del que mira', () => {
    // Girado para la izquierda (90): su parte de abajo queda a la derecha.
    const abajo = puesto(0, 15);
    expect(inclinacion(abajo, 90).x).toBeGreaterThan(0.4);
    expect(inclinacion(abajo, 90).y).toBeCloseTo(0);
    expect(inclinacion(abajo, 270).x).toBeLessThan(-0.4);
  });

  it('el volante: bajando un lado dobla para ahí, con el celular parado o acostado', () => {
    // Parado y de costado (90): arriba queda su lado derecho. Girarlo como un volante baja su parte de abajo.
    const parado = (g: number): Medida => ({
      x: G * Math.cos(rad(g)) * 0.98,
      y: G * Math.sin(rad(g)) * 0.98,
      z: G * 0.2,
    });
    for (const [como, iphone] of [
      [(m: Medida) => m, false],
      [alReves, true],
    ] as const) {
      expect(volante(como(parado(0)), 90, iphone)).toBeCloseTo(0);
      expect(volante(como(parado(20)), 90, iphone)).toBeGreaterThan(0.5);
      expect(volante(como(parado(-20)), 90, iphone)).toBeLessThan(-0.5);
      expect(volante(como(puesto(20)), 0, iphone)).toBeGreaterThan(0.5);
      expect(volante(como(puesto(-20)), 0, iphone)).toBeLessThan(-0.5);
      // Casi derecho es derecho.
      expect(volante(como(puesto(2)), 0, iphone)).toBeCloseTo(0);
    }
  });

  /** Pasa una sacudida de `fuerza` m/s² y `veces` por segundo durante un segundo, a 60 medidas. */
  const agitar = (fuerza: number, veces: number, oir: (f: number, ahora: number) => void) => {
    const quieto = new SinGravedad();
    for (let k = 0; k < 90; k++) {
      const [ahora, t] = [k * 16.7, Math.max(0, k - 30) / 60];
      const m = puesto(20);
      oir(quieto.leer({ ...m, y: m.y + fuerza * Math.sin(t * veces * Math.PI * 2) }, ahora), ahora);
    }
  };

  it('agitar: cuenta los sacudones, y caminar o mover la mano no suma', () => {
    const cuantos = (fuerza: number, veces: number) => {
      const s = new Sacudones();
      let n = 0;
      agitar(fuerza, veces, (f, ahora) => (n += s.pasar(f, ahora) ? 1 : 0));
      return n;
    };
    // Ida y vuelta son dos.
    expect(cuantos(20, 3)).toBeGreaterThanOrEqual(5);
    expect(cuantos(20, 3)).toBeLessThanOrEqual(7);
    expect(cuantos(4, 2)).toBe(0);
  });

  it('tirar: un gesto da un tiro, más fuerte cuanto más rápido, y con poco ya llega al tope', () => {
    const tirar = (pico: number) => {
      const [quieto, tiro] = [new SinGravedad(), new Tiro()];
      const salio: number[] = [];
      for (let k = 0; k < 80; k++) {
        const v = k > 30 && k < 42 ? pico * Math.sin(((k - 30) / 12) * Math.PI) : 0;
        const f = tiro.pasar(quieto.leer({ ...puesto(0), y: v }, k * 16.7), k * 16.7);
        if (f !== null) salio.push(f);
      }
      return salio;
    };
    expect(tirar(6)).toEqual([]);
    expect(tirar(16)).toHaveLength(1);
    expect(tirar(30)).toEqual([1]);
    expect(tirar(16)[0]).toBeLessThan(0.7);
  });
});

describe('el permiso del movimiento', () => {
  afterEach(() => {
    apagarMovimiento();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const estado = () => useMovimiento.getState().estado;
  /** Un celular: `contesta` es lo que dice el iPhone al preguntar; sin eso, es un Android. */
  const celular = (contesta?: 'granted' | 'denied', seguro = true) => {
    vi.useFakeTimers();
    const oidos = new Set<(e: unknown) => void>();
    vi.stubGlobal('window', {
      addEventListener: (_: string, f: (e: unknown) => void) => oidos.add(f),
      removeEventListener: (_: string, f: (e: unknown) => void) => oidos.delete(f),
    });
    vi.stubGlobal('isSecureContext', seguro);
    vi.stubGlobal(
      'DeviceMotionEvent',
      contesta ? { requestPermission: () => Promise.resolve(contesta) } : {},
    );
    return {
      mover: (m: Medida | null) =>
        oidos.forEach((f) =>
          f({ accelerationIncludingGravity: m ?? { x: null, y: null, z: null } }),
        ),
      oidos,
    };
  };

  it('en Android arranca solo, y se apaga al terminar', () => {
    const c = celular();
    prenderMovimiento();
    expect(estado()).toBe('esperando');
    const medidas: Medida[] = [];
    const dejar = alMoverse((m) => medidas.push(m));
    c.mover(puesto(10));
    expect(estado()).toBe('anda');
    expect(medidas).toHaveLength(1);
    dejar();
    apagarMovimiento();
    expect(c.oidos.size).toBe(0);
  });

  it('en el iPhone espera el toque; si dice que no, o no mide nada, se juega con los botones', async () => {
    celular('denied');
    prenderMovimiento();
    expect(estado()).toBe('pide');
    await pedirMovimiento();
    expect(estado()).toBe('no');
    apagarMovimiento();
    const c = celular('granted');
    prenderMovimiento();
    await pedirMovimiento();
    c.mover(null);
    expect(estado()).toBe('esperando');
    vi.advanceTimersByTime(2000);
    expect(estado()).toBe('no');
    // Sin https no hay.
    apagarMovimiento();
    celular(undefined, false);
    prenderMovimiento();
    expect(estado()).toBe('no');
  });

  it('sin movimiento queda el joystick de siempre, y con movimiento se avisa que no lo suelten', () => {
    const lanzar = { palanca: false, a: 'Mantené y soltá', gesto: 'lanzar' as const };
    Object.assign(useMovimiento.getInitialState(), { estado: 'no' });
    expect(renderToStaticMarkup(<Gesto mando={lanzar} />)).toContain('Mantené y soltá');
    expect(renderToStaticMarkup(<Permiso sensor="movimiento" />)).toContain('con los botones');
    Object.assign(useMovimiento.getInitialState(), { estado: 'pide' });
    expect(renderToStaticMarkup(<Permiso sensor="movimiento" />)).toContain('Usar el movimiento');
    Object.assign(useMovimiento.getInitialState(), { estado: 'anda' });
    expect(renderToStaticMarkup(<Gesto mando={lanzar} />)).toContain('No sueltes el celular');
    Object.assign(useMovimiento.getInitialState(), { estado: 'apagado' });
  });
});

describe('la cámara', () => {
  afterEach(() => {
    apagarCamara();
    vi.unstubAllGlobals();
  });
  const estado = () => useCamara.getState().estado;
  const pista = () => ({ stop: vi.fn(), addEventListener: vi.fn() });
  const conCamara = (dar: () => Promise<unknown>, permiso = 'prompt') =>
    vi.stubGlobal('navigator', {
      mediaDevices: { getUserMedia: dar },
      permissions: { query: () => Promise.resolve({ state: permiso }) },
    });

  it('no se prende sin un toque, y al terminar el mini juego se apaga', async () => {
    const p = pista();
    const dar = vi.fn(() => Promise.resolve({ getTracks: () => [p], getVideoTracks: () => [p] }));
    conCamara(dar);
    await prepararCamara();
    expect(estado()).toBe('pide');
    expect(dar).not.toHaveBeenCalled();
    await prenderCamara();
    expect(estado()).toBe('anda');
    apagarCamara();
    expect(p.stop).toHaveBeenCalled();
    expect(useCamara.getState()).toEqual({ estado: 'apagada', imagen: null });
  });

  it('si termina mientras se prendía, la que llega tarde se apaga; y si dice que no, se avisa', async () => {
    const p = pista();
    let llega: (que: unknown) => void = () => {};
    conCamara(() => new Promise((listo) => (llega = listo)));
    const prendiendo = prenderCamara();
    apagarCamara();
    llega({ getTracks: () => [p], getVideoTracks: () => [p] });
    await prendiendo;
    expect(p.stop).toHaveBeenCalled();
    expect(estado()).toBe('apagada');
    conCamara(() => Promise.reject(new Error('NotAllowedError')));
    await prenderCamara();
    expect(estado()).toBe('no');
    expect(
      renderToStaticMarkup(
        <Buscar extra={{ tipo: 'color', ronda: 0, color: 0, pasa: 3, van: 1 }} />,
      ),
    ).toContain('buscar-tira');
  });
});

describe('reconocer un color', () => {
  const pinta = (...c: number[]) => Array.from({ length: 100 }, () => [...c, 255]).flat();
  const cual = (...c: number[]) =>
    COLORES.filter((x) => cuantoHay(x, pinta(...c)) >= ALCANZA).map((x) => x.nombre);

  it('las cosas de todos los días caen en su color, y una sola vez', () => {
    expect(cual(190, 30, 35)).toEqual(['rojo']); // un tomate
    expect(cual(235, 120, 20)).toEqual(['naranja']); // una naranja
    expect(cual(240, 200, 40)).toEqual(['amarillo']); // una banana
    expect(cual(60, 110, 50)).toEqual(['verde']); // una planta
    expect(cual(40, 70, 130)).toEqual(['azul']); // un jean
    expect(cual(110, 60, 160)).toEqual(['violeta']);
    expect(cual(235, 110, 170)).toEqual(['rosa']);
    // Sus propias muestras también.
    for (const c of COLORES) {
      const n = parseInt(c.muestra.slice(1), 16);
      expect(cual(n >> 16, (n >> 8) & 255, n & 255)).toEqual([c.nombre]);
    }
  });

  it('la piel, una pared, la madera y la oscuridad no son de ningún color', () => {
    for (const c of [
      [224, 172, 140],
      [198, 134, 100],
      [120, 75, 55],
      [235, 232, 225],
      [128, 128, 128],
      [170, 125, 85],
      [12, 10, 14],
    ])
      expect(cual(...c)).toEqual([]);
  });

  it('una foto que no es una foto no pasa, pero el hallazgo vale igual', () => {
    const leer = (foto: unknown) =>
      leerDeCelular(JSON.stringify({ t: 'hallazgo', ronda: 1, foto }));
    const buena = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    expect(leer(buena)).toEqual({ t: 'hallazgo', ronda: 1, foto: buena });
    for (const mala of [
      'https://otro.lado/foto.jpg',
      'data:image/svg+xml;base64,PHN2Zz4=',
      `${buena}" onerror="x`,
      `data:image/jpeg;base64,${'A'.repeat(MAX_FOTO)}`,
      null,
    ])
      expect(leer(mala)).toEqual({ t: 'hallazgo', ronda: 1, foto: '' });
    expect(leerDeCelular('{"t":"hallazgo","ronda":"x"}')).toBeNull();
  });
});

describe('el secreto del impostor', () => {
  it('está tapado hasta que se aprieta, y el voto elegido se nota', () => {
    const tapado = renderToStaticMarkup(
      <Secreto extra={{ tipo: 'secreto', palabra: 'carpincho', categoria: 'Animales' }} />,
    );
    expect(tapado).not.toContain('carpincho');
    expect(tapado).toContain('Mantené apretado');
    const votos = renderToStaticMarkup(
      <Elegir
        alElegir={() => {}}
        extra={{
          tipo: 'elegir',
          turno: 1,
          opciones: [
            { id: 'voto:0', texto: 'Ana' },
            { id: 'voto:2', texto: 'Caro' },
          ],
          elegida: 'voto:2',
        }}
      />,
    );
    expect(votos).toMatch(/aria-checked="true"[^>]*>Caro/);
  });
});
