import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { crearJefe } from '../../online/enVivo/corrida';
import { MenuDeJuegos } from '../../ui/MenuDeJuegos';
import { CPU } from '../bits';
import { armarPartida, armarPuestos, colorDe, useTanques } from '../estado';
import { TICKS_CUENTA } from '../motor/constantes';
import { avanzarPartida } from '../motor/partida';
import { PODERES } from '../motor/poderes';
import type { Partida, Suceso, TipoDePoder } from '../motor/tipos';
import { TANQUES } from '../online/corrida';
import { useSala } from '../online/useSala';
import { DUELO, aQuienMirar } from '../useLoop';
import { Ayuda } from './Ayuda';
import { Entrada } from './Entrada';
import {
  AvisosDePartida,
  DespuesDeJugar,
  MenuEnPartida,
  PuertaOnline,
  SalaDeTanques,
} from './Online';
import { Final, PausaDeTanques } from './PausaYFinal';
import { Tablero } from './Tablero';
import { bajadaDe, cartelDe, cronicaDe, tablaDe } from './avisos';
import { dibujarRadar } from './radar';

// Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
useTanques.subscribe((s) => Object.assign(useTanques.getInitialState(), s));
useSala.subscribe((s) => Object.assign(useSala.getInitialState(), s));

const texto = (que: ReactElement) =>
  renderToStaticMarkup(que)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
const e = useTanques.getState;
const jugar = (s: Partida, ticks: number) => {
  for (let i = 0; i < ticks; i++)
    avanzarPartida(
      s,
      s.tanques.map(() => CPU),
    );
};
afterEach(() => e().volver());

describe('las pantallas de los tanques', () => {
  it('está en la primera pregunta', () => {
    expect(texto(<MenuDeJuegos />)).toContain('Tanques');
  });

  it('la entrada muestra el online primero, y con quién, contra cuántos y a cuántas rondas', () => {
    e().elegir({ personaje: 'thiago', cuantos: 4, meta: 5, dificultad: 'dificil' });
    const t = texto(<Entrada />);
    for (const x of ['Online', 'Thiago', '3 rivales', 'gana 5 rondas', 'Difícil', 'Cómo se juega'])
      expect(t).toContain(x);
    expect(t.indexOf('Online')).toBeLessThan(t.indexOf('Quién'));
    e().elegir({ meta: 3, dificultad: 'normal' });
  });

  it('la ayuda explica los controles, el radar y los cinco poderes', () => {
    const t = texto(<Ayuda />);
    for (const { nombre, ayuda } of Object.values(PODERES)) {
      expect(t).toContain(nombre);
      expect(t).toContain(ayuda);
    }
    for (const x of ['Espacio', 'Mouse', 'Clic', 'torreta', 'radar', 'flecha roja'])
      expect(t).toContain(x);
    expect(texto(<Ayuda corta />)).not.toContain('radar');
  });

  it('jugando se ven las rondas de todos, mis balas, el poder y dónde estoy', () => {
    e().elegir({ personaje: 'thiago', cuantos: 6 });
    e().jugarSolo(3);
    const s = e().partida!;
    jugar(s, TICKS_CUENTA + 5);
    const t = renderToStaticMarkup(<Tablero />);
    for (const nombre of e().nombres) expect(t).toContain(nombre);
    for (const x of ['A 3 rondas', 'quedan 6', 'Zona de', 'aria-label="Balas"'])
      expect(t).toContain(x);
    for (let i = 0; i < 6; i++) expect(t).toContain(colorDe(i));
    const mio = s.tanques[e().yo]!;
    Object.assign(mio, { poder: 'rafaga', usos: 2, queda: 600 });
    expect(texto(<Tablero />)).toContain(`${PODERES.rafaga.nombre} × 2`);
    Object.assign(mio, { poder: null, granada: 7 });
    expect(texto(<Tablero />)).toContain('Granada en el aire');
    Object.assign(mio, { granada: null, vive: false });
    expect(texto(<Tablero />)).toContain('Te bajaron');
    e().mirar({ mirando: (e().yo + 1) % 6 });
    const mirando = texto(<Tablero />);
    expect(mirando).toContain(`Mirando a ${e().nombres[(e().yo + 1) % 6]}`);
    expect(mirando).toContain('apurar la ronda');
  });

  it('pide un clic para usar el mouse, hasta que el navegador lo da', () => {
    e().jugarSolo(3);
    expect(texto(<Tablero />)).toContain('para apuntar con el mouse');
    e().mirar({ capturado: true });
    expect(texto(<Tablero />)).not.toContain('para apuntar con el mouse');
    e().mirar({ capturado: false });
  });

  it('la pausa y la tabla del final', () => {
    e().jugarSolo(3);
    expect(texto(<PausaDeTanques />)).toContain('Seguir');
    expect(texto(<PausaDeTanques />)).toMatch(/Mouse.*Normal/);
    const s = e().partida!;
    Object.assign(s.tanques[e().yo]!, { ganadas: 3, bajas: 4 });
    Object.assign(s, { fase: 'fin', ganador: e().yo });
    e().terminar();
    const t = texto(<Final />);
    for (const x of ['¡Ganaste!', 'LGTM', 'Revancha', 'Rondas']) expect(t).toContain(x);
  });
});

describe('online', () => {
  it('la puerta: crear o entrar, y por qué se cayó la anterior', () => {
    useSala.setState({ aviso: 'Se fue el que armó la sala.' });
    const t = texto(<PuertaOnline volver={() => {}} />);
    for (const x of ['Se fue el que armó', 'Cómo te dicen', 'Crear una sala', 'Entrar', 'hasta 8'])
      expect(t).toContain(x);
    useSala.setState({ aviso: null });
  });

  const gente = [
    { lugar: 1, nombre: 'Tito', personaje: 'thiago' },
    { lugar: 2, nombre: '', personaje: 'juan' },
    { lugar: 3, nombre: '', personaje: 'juan' },
  ];
  const adentro = (yo: number, hasta = 0) =>
    useSala.setState({
      ...{ estado: 'adentro', codigo: 'BCDFG', yo, meta: 5, hasta, jugando: false },
      ...{ pings: { 1: 34, 2: 34, 3: 34 }, gente },
    });
  afterEach(() => useSala.setState({ estado: 'libre', gente: [], solo: false, pings: {} }));

  it('el que la armó elige rondas y relleno y arranca; los demás, solo su personaje', () => {
    adentro(1, 6);
    const jefe = texto(<SalaDeTanques />);
    for (const x of [
      ...['BCDFG', 'Copiar el link', 'gana 5 rondas', 'CPU hasta ser 6', 'Juegan 6, 3 de la CPU'],
      ...['¡Que se pudra!', 'Tito', 'Juan 2', '34 ms'],
    ])
      expect(jefe).toContain(x);
    adentro(2);
    const otro = texto(<SalaDeTanques />);
    expect(otro).not.toContain('¡Que se pudra!');
    expect(otro).toContain('Tito elige y arranca: a 5 rondas');
    useSala.setState({ jugando: true });
    expect(texto(<SalaDeTanques />)).toContain('entrás en la próxima');
  });

  it('jugando: esperar la carga, quién se cortó, el menú que no frena y la revancha', () => {
    adentro(1);
    const puestos = armarPuestos(gente, 0, 1);
    const [vista, firme] = [1, 2].map(() => armarPartida(puestos, 1, 3));
    const personas = gente.map((g) => puestos.findIndex((p) => p.lugar === g.lugar));
    const corrida = crearJefe(
      TANQUES,
      { vista: vista!, firme: firme!, personas, numero: 1 },
      () => {},
    );
    e().arrancarOnline({ puestos, partida: vista!, yo: personas[0]!, corrida });
    expect(texto(<AvisosDePartida />)).toContain('carguen todos');
    // La cuenta no arranca hasta que estén todos.
    expect(renderToStaticMarkup(<Tablero />)).not.toContain('tanques-cartel');
    corrida.arrancar();
    corrida.darDeBaja(1);
    for (let i = 0; i < 20; i++)
      e().publicar(
        1,
        corrida.cuadro(1 / 60, () => 0),
      );
    expect(texto(<AvisosDePartida />)).toMatch(/Sin señal de Juan( 2)?: maneja la CPU/);
    e().alternarPausa();
    expect(e()).toMatchObject({ menu: true, pausado: false });
    expect(texto(<MenuEnPartida />)).toContain('volver todos a la sala');
    e().terminar();
    const t = texto(<Final />);
    for (const x of ['Siguen 3', 'Revancha', 'Volver a la sala', 'Tito']) expect(t).toContain(x);
    useSala.setState({ yo: 2 });
    expect(texto(<DespuesDeJugar />)).toContain('La revancha la larga Tito');
    useSala.setState({ estado: 'libre', solo: true });
    expect(texto(<DespuesDeJugar />)).toContain('contra la CPU');
  });
});

describe('los carteles', () => {
  const nombres = ['Tito', 'Juan', 'Mateo'];
  const nueva = () =>
    armarPartida(armarPuestos([{ lugar: 1, nombre: '', personaje: 'juan' }], 3, 1), 1, 3);

  it('la cuenta, el arranque y quién ganó', () => {
    const s = nueva();
    expect(cartelDe(s, 0, nombres)).toBe('Ronda 1');
    jugar(s, TICKS_CUENTA - 1);
    expect(cartelDe(s, 0, nombres)).toBe('1');
    jugar(s, 5);
    expect(cartelDe(s, 0, nombres)).toBe('¡Que se pudra!');
    s.tanques.forEach((t, i) => (t.vive = i === 1));
    Object.assign(s, { fase: 'definida', faseTicks: 30 });
    expect(cartelDe(s, 1, nombres)).toBe('¡Ganaste la ronda!');
    expect(bajadaDe(s, 1)).toContain('Aguantá');
    expect(cartelDe(s, 0, nombres)).toBe('Ronda para Juan');
    s.tanques[1]!.vive = false;
    expect(cartelDe(s, 0, nombres)).toBe('No quedó nadie');
    Object.assign(s, { fase: 'fin', ganador: 1 });
    expect(cartelDe(s, 1, nombres)).toBe('¡Ganaste la partida!');
    expect(cartelDe(s, 0, nombres)).toBe('Ganó Juan');
  });

  it('avisa cuando se acaba el escondite', () => {
    const s = nueva();
    Object.assign(s, { fase: 'ronda', faseTicks: 3600 });
    expect(bajadaDe(s, 0)).toContain('muestra a todos');
    s.faseTicks = 3599;
    expect(bajadaDe(s, 0)).toBeNull();
  });

  it('la crónica nombra a los dos, y al que se la dio solo una vez', () => {
    const armas = ['bala', 'laser', 'misil', 'rafaga', 'granada', 'esquirla', 'mina'] as const;
    for (const con of armas)
      for (let t = 0; t < 5; t++) {
        const baja: Suceso = { tipo: 'baja', de: 0, a: 1, con, x: 0, z: 0 };
        expect(cronicaDe(baja, nombres, t)).toMatch(/Tito.*Juan|Juan.*Tito/);
        const sola = cronicaDe({ ...baja, de: 1 }, nombres, t)!;
        expect(sola.match(/Juan/g)).toHaveLength(1);
      }
    expect(cronicaDe({ tipo: 'fin', de: 0 }, nombres, 1)).toBeNull();
  });

  it('la tabla va por rondas y después por bajas; empatados, el mismo puesto', () => {
    const s = nueva();
    [
      [1, 2],
      [3, 0],
      [1, 2],
    ].forEach(([ganadas, bajas], i) => Object.assign(s.tanques[i]!, { ganadas, bajas }));
    expect(tablaDe(s).map((f) => [f.i, f.puesto])).toEqual([
      [1, 1],
      [0, 2],
      [2, 2],
    ]);
  });

  it('sin tanque se mira al que te bajó y, si no está o pedís otro, al que sigue', () => {
    const s = nueva();
    s.tick = 1000;
    expect(aQuienMirar(s, 0, 0, true)).toBe(0);
    Object.assign(s.tanques[0]!, { vive: false, cayo: 1000 - DUELO + 1, verdugo: 2 });
    expect(aQuienMirar(s, 0, 0, false)).toBe(0);
    s.tick += 1;
    expect(aQuienMirar(s, 0, 0, false)).toBe(2);
    expect(aQuienMirar(s, 0, 2, false)).toBe(2);
    expect(aQuienMirar(s, 0, 2, true)).toBe(1);
    s.tanques[2]!.vive = false;
    expect(aQuienMirar(s, 0, 2, false)).toBe(1);
  });
});

describe('el radar', () => {
  /** Anota de qué color se pintó cada cosa. */
  const lienzo = () => {
    const pintado: string[] = [];
    const g = new Proxy({} as Record<string, unknown>, {
      get: (t, k: string) =>
        k in t
          ? t[k]
          : () => {
              if (k === 'fill' || k === 'fillRect') pintado.push(String(t.fillStyle));
            },
    });
    return { g: g as unknown as CanvasRenderingContext2D, pintado };
  };
  const ver = (s: Partida, entero = false) => {
    const { g, pintado } = lienzo();
    const { x, z, rumbo } = s.tanques[0]!;
    dibujarRadar(g, s, { quien: 0, x, z, rumbo, casco: rumbo, torreta: rumbo, entero }, 200);
    return pintado;
  };

  it('no delata al que no se ve ni se escucha, y al minuto muestra a todos', () => {
    e().elegir({ cuantos: 4 });
    e().jugarSolo(8);
    const s = e().partida!;
    jugar(s, TICKS_CUENTA + 1);
    for (const t of s.tanques) t.delatado = 0;
    // A la otra punta, con todo el laberinto en el medio.
    Object.assign(s.tanques[0]!, { x: 3, z: 3 });
    Object.assign(s.tanques[1]!, { x: s.lab.ancho - 3, z: s.lab.largo - 3 });
    for (const entero of [false, true]) {
      expect(ver(s, entero)).toContain(colorDe(0));
      expect(ver(s, entero)).not.toContain(colorDe(1));
    }
    s.tanques[1]!.delatado = 5;
    expect(ver(s, true)).toContain(colorDe(1));
    s.tanques[1]!.delatado = 0;
    s.faseTicks = 3600;
    expect(ver(s, true)).toContain(colorDe(1));
    s.cajas = [{ id: 1, tipo: 'laser' satisfies TipoDePoder, x: 9, z: 9 }];
    expect(ver(s)).toContain(PODERES.laser.color);
  });
});
