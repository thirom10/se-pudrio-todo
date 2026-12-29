import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { MenuDeJuegos } from '../../ui/MenuDeJuegos';
import { CPU } from '../bits';
import { armarPelea, armarPuestos, useBardo } from '../estado';
import { TICKS_CUENTA } from '../motor/constantes';
import { avanzarPelea } from '../motor/pelea';
import { DE_ARRIBA } from '../motor/peligros';
import type { Pelea } from '../motor/tipos';
import { PELEA } from '../online/corrida';
import { useSala } from '../online/useSala';
import { crearJefe } from '../../online/enVivo/corrida';
import { Entrada } from './Entrada';
import { AvisosDePelea, DespuesDePelear, MenuEnPelea, PuertaOnline, SalaDeBardo } from './Online';
import { Final, PausaDeBardo } from './PausaYFinal';
import { Tablero } from './Tablero';
import { alertaDe, cartelDe, cronicaDe, relojDe, tablaDe } from './avisos';

// Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
useBardo.subscribe((s) => Object.assign(useBardo.getInitialState(), s));
useSala.subscribe((s) => Object.assign(useSala.getInitialState(), s));

const texto = (que: ReactElement) =>
  renderToStaticMarkup(que)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
const e = useBardo.getState;
const jugar = (s: Pelea, ticks: number) => {
  for (let i = 0; i < ticks; i++)
    avanzarPelea(
      s,
      s.peleadores.map(() => CPU),
    );
};
const hasta = (s: Pelea, listo: () => boolean) => {
  for (let i = 0; i < 20000 && !listo(); i++) jugar(s, 1);
  expect(listo()).toBe(true);
};
afterEach(() => e().volver());

describe('las pantallas del todos contra todos', () => {
  it('está en la primera pregunta', () => {
    expect(texto(<MenuDeJuegos />)).toContain('Todos contra todos');
  });

  it('la entrada muestra el online primero, y con quién, dónde y contra cuántos', () => {
    e().elegir({ personaje: 'thiago', escenario: 'oficina', cuantos: 4, tiempo: 0 });
    const t = texto(<Entrada />);
    e().elegir({ tiempo: 180 });
    for (const x of ['Sin límite', 'Online', 'Thiago', 'La oficina', '3 rivales', 'Cómo se pelea'])
      expect(t).toContain(x);
    expect(t.indexOf('Online')).toBeLessThan(t.indexOf('Peleador'));
  });

  it('peleando se ve la vida de todos, el reloj, mi barra y a quién le apunto', () => {
    e().elegir({ personaje: 'thiago', cuantos: 6 });
    e().pelearSolo(3);
    const s = e().pelea!;
    expect(texto(<Tablero />)).toContain('3:00');
    jugar(s, TICKS_CUENTA + 30);
    const t = texto(<Tablero />);
    for (const nombre of e().nombres) expect(t).toContain(nombre);
    for (const x of ['Quedan 6', '¡Todos contra todos!', 'Apuntás a', 'CPU'])
      expect(t).toContain(x);
    s.peleadores[e().yo]!.f.meter = 1;
    expect(texto(<Tablero />)).toContain('K + I: ¡que se pudra!');
  });

  it('la pausa y la tabla del final, del que ganó al primero que cayó', () => {
    e().elegir({ cuantos: 4 });
    e().pelearSolo(3);
    expect(texto(<PausaDeBardo />)).toContain('pelean 4');
    const s = e().pelea!;
    hasta(s, () => s.fase === 'fin');
    e().terminar();
    const t = texto(<Final />);
    for (const x of ['1º', '4º', 'Bajó', 'Daño', 'Revancha', 'Volver al menú'])
      expect(t).toContain(x);
    const puestos = tablaDe(s).map((r) => r.puesto);
    expect(puestos).toEqual([...puestos].sort((a, b) => a - b));
    expect(tablaDe(s)[0]!.i).toBe(s.ganador);
  });

  it('la puerta del online: nombre, crear, entrar y por qué se cortó', () => {
    useSala.setState({ aviso: 'Se fue el que armó la sala.' });
    const t = texto(<Entrada />);
    for (const x of ['Se fue el que armó', 'Cómo te dicen', 'Crear una sala', 'Entrar', 'hasta 8'])
      expect(t).toContain(x);
    useSala.setState({ aviso: null });
    expect(texto(<PuertaOnline volver={() => {}} />)).not.toContain('Se fue');
  });

  describe('en una sala', () => {
    const gente = [
      { lugar: 1, nombre: 'Tito', personaje: 'thiago' },
      { lugar: 2, nombre: '', personaje: 'juan' },
      { lugar: 3, nombre: '', personaje: 'juan' },
    ];
    const adentro = (yo: number, hastaCuantos = 0) =>
      useSala.setState({
        estado: 'adentro',
        codigo: 'BCDFG',
        yo,
        escenario: 'escuela',
        hasta: hastaCuantos,
        peleando: false,
        pings: { 1: 34, 2: 34, 3: 34 },
        gente,
      });
    afterEach(() => useSala.setState({ estado: 'libre', gente: [], solo: false, pings: {} }));

    it('el que la armó elige lugar y relleno y arranca; los demás, solo su peleador', () => {
      adentro(1, 6);
      const jefe = texto(<SalaDeBardo />);
      for (const x of [
        'BCDFG',
        'Copiar el link',
        'Lugar',
        'CPU hasta ser 6',
        '3 minutos',
        'Pelean 6, 3 de la CPU',
        '¡Que se pudra!',
        'Tito',
        'Juan 2',
        '34 ms',
      ])
        expect(jefe).toContain(x);
      adentro(2);
      const otro = texto(<SalaDeBardo />);
      expect(otro).not.toContain('¡Que se pudra!');
      expect(otro).toContain('Tito elige el lugar y arranca: La Técnica');
      useSala.setState({ peleando: true });
      expect(texto(<SalaDeBardo />)).toContain('entrás en la próxima');
    });

    it('peleando: esperar la carga, quién se cortó, el menú que no frena y la revancha', () => {
      adentro(1);
      const puestos = armarPuestos(gente, 0, 1);
      const [vista, firme] = [1, 2].map(() => armarPelea(puestos, 'escuela', 1)!);
      const personas = gente.map((g) => puestos.findIndex((p) => p.lugar === g.lugar));
      const corrida = crearJefe(
        PELEA,
        { vista: vista!, firme: firme!, personas, numero: 1 },
        () => {},
      );
      e().arrancarOnline({
        escenario: 'escuela',
        puestos,
        pelea: vista!,
        yo: personas[0]!,
        corrida,
      });
      expect(texto(<AvisosDePelea />)).toContain('carguen todos');
      // La cuenta no arranca hasta que estén todos.
      expect(renderToStaticMarkup(<Tablero />)).not.toContain('bardo-cartel');
      corrida.arrancar();
      corrida.darDeBaja(1);
      for (let i = 0; i < 20; i++) e().publicar(corrida.cuadro(1 / 60, () => 0));
      expect(texto(<AvisosDePelea />)).toMatch(/Sin señal de Juan( 2)?: pelea la CPU/);
      e().alternarPausa();
      expect(e()).toMatchObject({ menu: true, pausado: false });
      expect(texto(<MenuEnPelea />)).toContain('volver todos a la sala');
      e().terminar();
      const t = texto(<Final />);
      for (const x of ['Siguen 3', 'Revancha', 'Volver a la sala', 'Tito']) expect(t).toContain(x);
      useSala.setState({ yo: 2 });
      expect(texto(<DespuesDePelear />)).toContain('La revancha la larga Tito');
      useSala.setState({ estado: 'libre', solo: true });
      expect(texto(<DespuesDePelear />)).toContain('contra la CPU');
    });
  });
});

describe('los carteles', () => {
  const nombres = ['Tito', 'Juan', 'Mateo'];
  const nueva = () =>
    armarPelea(armarPuestos([{ lugar: 1, nombre: '', personaje: 'juan' }], 3, 1), 'oficina', 1)!;

  it('la cuenta, el arranque, el reloj y quién ganó', () => {
    const s = nueva();
    expect(cartelDe(s, 0, nombres)).toBe('3');
    jugar(s, TICKS_CUENTA - 1);
    expect(cartelDe(s, 0, nombres)).toBe('1');
    jugar(s, 20);
    expect(cartelDe(s, 0, nombres)).toBe('¡Todos contra todos!');
    expect(relojDe(s)).toMatch(/^(3:00|2:59)$/);
    Object.assign(s, { fase: 'fin', ganador: 1 });
    expect(cartelDe(s, 1, nombres)).toBe('¡Quedaste en pie!');
    expect(cartelDe(s, 0, nombres)).toBe('Ganó Juan');
    s.ganador = null;
    expect(cartelDe(s, 0, nombres)).toBe('No quedó nadie');
  });

  it('sin límite, el reloj cuenta para arriba y no apura', () => {
    const s = nueva();
    Object.assign(s, { limite: 0 });
    jugar(s, TICKS_CUENTA);
    expect(relojDe(s)).toBe('0:00');
    Object.assign(s, { tick: TICKS_CUENTA + 75 * 60, faseTicks: 75 * 60 });
    expect(relojDe(s)).toBe('1:15');
    Object.assign(s, { fase: 'fin', faseTicks: 60, tick: s.tick + 60 });
    expect(relojDe(s)).toBe('1:15');
  });

  it('en rojo, con la gente o abajo de algo, dice qué hacer; y el lugar avisa que cambia', () => {
    const s = nueva();
    Object.assign(s, { fase: 'pelea', faseTicks: 900 });
    const yo = s.peleadores[0]!;
    yo.f.health = 5;
    expect(alertaDe(s, 0, nombres)).toContain('En rojo');
    s.peligros = [{ id: 'x', x: yo.f.x, z: yo.f.z, ticks: 40 }];
    expect(alertaDe(s, 0, nombres)).toBe('¡Correte, que cae!');
    yo.gente = 30;
    expect(alertaDe(s, 0, nombres)).toContain('Te tiene la gente');
    expect(cartelDe(s, 0, nombres, 'oficina')).toBeNull();
    s.cambio = 890;
    expect(cartelDe(s, 0, nombres, 'oficina')).toBe('¡Se viene el techo abajo!');
    s.faseTicks = 1100;
    expect(cartelDe(s, 0, nombres, 'oficina')).toBeNull();
  });

  it('avisa que te agarraron y a quién tenés', () => {
    const s = nueva();
    s.fase = 'pelea';
    s.peleadores[0]!.preso = 2;
    s.peleadores[2]!.agarre = { quien: 0, ticks: 0, golpes: 0, espera: 0 };
    expect(alertaDe(s, 0, nombres)).toContain('Te agarró Mateo');
    expect(alertaDe(s, 2, nombres)).toBe('Lo tenés a Tito');
  });

  it('la crónica dice quién bajó a quién y contra qué', () => {
    const baja = { tipo: 'eliminado', de: 0, a: 1 } as const;
    expect(cronicaDe(baja, nombres, 5, 'la fotocopiadora')).toBe(
      'Tito bajó a Juan contra la fotocopiadora',
    );
    for (let t = 0; t < 12; t++) {
      expect(cronicaDe(baja, nombres, t)).toMatch(/Tito.*Juan/);
      expect(cronicaDe({ ...baja, de: 1 }, nombres, t)).toContain('Juan');
    }
    expect(cronicaDe(baja, nombres, 5, DE_ARRIBA)).toBe('A Juan le cayó todo encima');
    expect(cronicaDe({ tipo: 'golpe', de: 0, a: 1 }, nombres, 1)).toBeNull();
  });
});
