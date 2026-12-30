/** Los tres juegos con la pantalla dividida: quién entra a la partida, el tablero de cada uno, la pausa y el final. */
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { REGLAS as DE_BARDO, useBardo } from '../bardo/estado';
import { Entrada as EntradaDeBardo } from '../bardo/ui/Entrada';
import { Final as FinalDeBardo, PausaDeBardo } from '../bardo/ui/PausaYFinal';
import { Tablero as TableroDeBardo } from '../bardo/ui/Tablero';
import { REGLAS as DE_CARRERAS, misKarts, useCarreras } from '../carreras/estado';
import { TICKS } from '../carreras/motor/constantes';
import { Garage } from '../carreras/ui/Garage';
import { PausaDeCarrera, Resultados } from '../carreras/ui/PausaYFinal';
import { Tablero as TableroDeCarreras } from '../carreras/ui/Tablero';
import { ESPERA, terminaron } from '../carreras/useLoop';
import { REGLAS as DE_TANQUES, useTanques } from '../tanques/estado';
import { Entrada as EntradaDeTanques } from '../tanques/ui/Entrada';
import { Final as FinalDeTanques, PausaDeTanques } from '../tanques/ui/PausaYFinal';
import { Tablero as TableroDeTanques } from '../tanques/ui/Tablero';
import { useMandos } from '../ui/useMandos';
import { FLECHAS, WASD } from './controles';
import { useLocal } from './estado';
import { Recuadros } from './Recuadros';

// Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
for (const s of [useLocal, useBardo, useCarreras, useTanques, useMandos] as const)
  (s as typeof useLocal).subscribe((ahora) => Object.assign(s.getInitialState(), ahora));

const html = (que: ReactElement) => renderToStaticMarkup(que);
const texto = (que: ReactElement) =>
  html(que)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

const sentar = (...gente: [control: string, personaje: string][]) =>
  useLocal.setState({
    jugadores: gente.map(([control, personaje]) => ({ control, personaje, listo: true })),
  });

beforeEach(() => {
  useLocal.setState({ jugadores: [], hasta: 4, armando: false, jugando: false });
});
afterEach(() => {
  for (const s of [useBardo, useCarreras, useTanques]) s.getState().volver();
  useLocal.setState({ jugadores: [], armando: false });
});

describe('Varios en esta compu', () => {
  it.each([
    ['carreras', <Garage key="c" />, DE_CARRERAS],
    ['tanques', <EntradaDeTanques key="t" />, DE_TANQUES],
    ['todos contra todos', <EntradaDeBardo key="b" />, DE_BARDO],
  ])('%s: se ofrece en el menú, y dice cómo entra y sale cada uno', (_, menu, reglas) => {
    expect(texto(menu)).toContain('Varios en esta compu');
    sentar([WASD, 'thiago'], [FLECHAS, 'juan'], ['joystick:0', 'mateo']);
    useLocal.getState().preparar(reglas);
    useLocal.getState().atender({ control: WASD, orden: 'elegir' }, reglas);
    const t = texto(menu);
    for (const x of [
      ...['J1 Thiago Teclado: WASD ¡Listo!', 'Juan', 'Teclado: flechas', 'Se desconectó'],
      ...['Libre', 'Falta que todos estén listos', 'Joystick:', 'Celular:', 'Teclado para dos'],
      ...['Para salir', 'Conectar un celular'],
    ])
      expect(t).toContain(x);
  });
});

describe('las carreras de a varios', () => {
  const e = useCarreras.getState;
  const largar = (hasta = 8) => {
    sentar([WASD, 'thiago'], ['joystick:0', 'juan'], [FLECHAS, 'mateo']);
    useLocal.setState({ hasta });
    e().largarLocal(5);
    return e().carrera!;
  };

  it('corren todos ellos y, si quieren, la CPU; ninguno repetido', () => {
    const con = largar();
    expect(misKarts(con).map((k) => k.id)).toEqual(['thiago', 'juan', 'mateo']);
    expect(misKarts(con).every((k) => k.humano)).toBe(true);
    expect(new Set(con.karts.map((k) => k.id)).size).toBe(con.karts.length);
    expect(con.karts.filter((k) => !k.humano).length).toBeGreaterThan(0);
    expect(largar(0).karts).toHaveLength(3);
  });

  it('contra el reloj es de a uno: de a varios corren una carrera', () => {
    e().elegir({ modo: 'contrarreloj' });
    expect(largar().modo).toBe('carrera');
    e().elegir({ modo: 'carrera' });
  });

  it('un tablero por jugador, con lo suyo, y avisa al que se quedó sin control', () => {
    const c = largar();
    c.karts.forEach((k, i) => (k.puesto = i + 1));
    const partes = html(
      <Recuadros cuantas={3} forma="filas">
        <TableroDeCarreras />
      </Recuadros>,
    ).split('<section');
    expect(partes).toHaveLength(4);
    e().vistas.forEach((n, i) => {
      expect(partes[i + 1]).toContain(`${n + 1}º`);
      expect(partes[i + 1]).toContain(`>J${i + 1}<`);
      expect(partes[i + 1]!.includes('sin control')).toBe(i === 1);
    });
  });

  it('esperan a que lleguen todos, pero no para siempre', () => {
    const karts = misKarts(largar());
    expect(terminaron(karts, 9000)).toBe(false);
    karts[0]!.llegada = 9000;
    expect(terminaron(karts, 9000 + TICKS * 10)).toBe(false);
    expect(terminaron(karts, 9001 + ESPERA)).toBe(true);
    for (const k of karts) k.llegada = 9000 + TICKS * 10;
    expect(terminaron(karts, 9000 + TICKS * 11)).toBe(false);
    expect(terminaron(karts, 9000 + TICKS * 14)).toBe(true);
  });

  it('la pausa dice quién juega con qué y ofrece el teclado que queda; el final, quién ganó', () => {
    sentar([WASD, 'thiago'], ['joystick:0', 'juan']);
    e().largarLocal(5);
    const t = texto(<PausaDeCarrera />);
    for (const x of ['J1 · Thiago', 'J2 se quedó sin control', 'Que J2 siga con el teclado'])
      expect(t).toContain(x);
    const c = e().carrera!;
    const [uno, dos] = misKarts(c);
    c.karts.forEach((k) => (k.puesto = 5));
    Object.assign(dos!, { puesto: 1, llegada: 9000 });
    c.orden = [dos!.n, ...c.orden.filter((n) => n !== dos!.n)];
    expect(uno!.puesto).toBe(5);
    const final = texto(<Resultados />);
    for (const x of ['¡Ganó J2!', 'Juan J2', 'Thiago J1', 'Cambiar quién juega'])
      expect(final).toContain(x);
    e().otraVez();
    expect(e().vistas).toHaveLength(2);
    e().volver();
    expect(e().vistas).toHaveLength(1);
  });
});

describe('los tanques y el todos contra todos de a varios', () => {
  beforeEach(() => sentar([WASD, 'thiago'], ['joystick:0', 'thiago']));

  it('tanques: cada uno el suyo, y se completa hasta donde se pidió', () => {
    const e = useTanques.getState;
    e().jugarLocal(5);
    expect(e().partida!.tanques).toHaveLength(4);
    expect(e().vistas.map((v) => e().nombres[v.yo])).toEqual(['J1', 'J2']);
    // Mirar atrás o abrir el mapa es de cada uno.
    e().mirar({ mapa: true }, 1);
    expect(e().vistas.map((v) => v.mapa)).toEqual([false, true]);
    const partes = html(
      <Recuadros cuantas={2} forma="columnas">
        <TableroDeTanques />
      </Recuadros>,
    ).split('<section');
    expect(partes[2]).toContain('sin control');
    expect(texto(<PausaDeTanques />)).toContain('Que J2 siga con el teclado');
    e().partida!.tanques[e().vistas[1]!.yo]!.ganadas = 9;
    expect(texto(<FinalDeTanques />)).toContain('¡Ganó J2!');
    useLocal.setState({ hasta: 0 });
    e().otraVez();
    expect(e().partida!.tanques).toHaveLength(2);
    e().volver();
    expect(e().vistas).toHaveLength(1);
  });

  it('todos contra todos: lo mismo, y cada uno mira al suyo', () => {
    const e = useBardo.getState;
    e().pelearLocal(5);
    expect(e().pelea!.peleadores).toHaveLength(4);
    const [uno, dos] = e().vistas;
    expect([uno, dos].map((v) => e().nombres[v!.yo])).toEqual(['J1', 'J2']);
    e().mirarA(3, 1);
    expect(e().vistas).toEqual([uno, { ...dos, mirando: 3 }]);
    const partes = html(
      <Recuadros cuantas={2} forma="filas">
        <TableroDeBardo />
      </Recuadros>,
    ).split('<section');
    expect(partes).toHaveLength(3);
    expect(texto(<PausaDeBardo />)).toContain('J2 se quedó sin control');
    expect(texto(<FinalDeBardo />)).toMatch(/¡Quedó en pie J[12]!|Ganó la CPU/);
    e().volver();
    expect(e().vistas).toHaveLength(1);
  });

  it('con uno solo no arranca', () => {
    sentar([WASD, 'thiago']);
    useBardo.getState().pelearLocal(5);
    useTanques.getState().jugarLocal(5);
    useCarreras.getState().largarLocal(5);
    expect(useBardo.getState().pantalla).toBe('entrada');
    expect(useTanques.getState().pantalla).toBe('entrada');
    expect(useCarreras.getState().pantalla).toBe('garage');
  });
});
