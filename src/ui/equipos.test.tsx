/** Lo que se ve de las peleas por equipos, y lo que cambió en los controles para el relevo. */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Jugador, MensajeDeGrupo } from '../online/mensajesDeGrupo';
import { leerMensajeDeGrupo } from '../online/mensajesDeGrupo';
import { partidaDeEquipos } from '../online/equipos';
import { useEquipos } from '../online/useEquipos';
import { personajesJugables } from '../characters/registro';
import { fichasDeEquipos } from './fichas';
import { Banco, MiTurno } from './HudEquipos';
import { botonesDe, leerPropios } from './mandos';
import { OPCIONES_DE_SIEMPRE } from './opciones';
import type { Partida } from './partida';
import { SalaDeEquipos } from './SalaDeEquipos';
import { useGameStore } from './store';

// Al dibujar sin navegador, zustand usa el estado inicial: acá hace falta el de ahora.
useEquipos.subscribe((s) => Object.assign(useEquipos.getInitialState(), s));
useGameStore.subscribe((s) => Object.assign(useGameStore.getInitialState(), s));

const ver = (que: React.ReactElement) =>
  renderToStaticMarkup(que)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
const PERSONAJES = [['juan', 'mateo'], ['thiago']] as const;
const jugador = (numero: number, nombre: string, equipo: 0 | 1): Jugador => ({
  numero,
  nombre,
  equipo,
  lugar: [0, 0],
  elegido: null,
  girando: false,
  voto: null,
  cortado: false,
});
const GENTE = [jugador(1, 'Thiago', 0), jugador(2, 'Lucas', 1), jugador(3, 'Fede', 0)];

beforeEach(() => vi.stubGlobal('navigator', { getGamepads: () => [] }));
const flujoInicial = useGameStore.getState().flujo;
afterEach(() => {
  useGameStore.setState({ partida: null, flujo: flujoInicial });
  useEquipos.setState({ estado: 'libre', codigo: null, yo: 1, jugadores: [], puestos: null });
  vi.unstubAllGlobals();
});

/** La pelea vista por el jugador `yo`. */
function enPelea(yo: number, cambiar: (m: Partida['match']) => Partida['match'] = (m) => m) {
  const partida = partidaDeEquipos(PERSONAJES, 'oficina');
  useGameStore.setState({
    partida: { ...partida, match: cambiar(partida.match) },
    flujo: { ...flujoInicial, modo: 'equipos', equipos: PERSONAJES, yo: yo === 2 ? 2 : 1 },
  });
  useEquipos.setState({
    yo,
    puestos: [
      [
        { numero: 1, nombre: 'Thiago' },
        { numero: 3, nombre: 'Fede' },
      ],
      [{ numero: 2, nombre: 'Lucas' }],
    ],
  });
}
const conVida =
  (vida: number, retired = false) =>
  (m: Partida['match']): Partida['match'] => {
    const [a, b] = m.teams!;
    return {
      ...m,
      teams: [
        { ...a, members: a.members.map((x, i) => (i === 1 ? { ...x, health: vida, retired } : x)) },
        b,
      ],
    };
  };

describe('la sala por equipos', () => {
  it('muestra los dos equipos, el código y a quién le toca empezar', () => {
    useEquipos.setState({ estado: 'sala', codigo: 'ABCDE', yo: 1, jugadores: GENTE });
    const linkDe = (c: string) => `x/${c}`;
    const jefe = ver(<SalaDeEquipos linkDe={linkDe} />);
    for (const x of ['ABCDE', 'Thiago', 'Lucas', 'Fede', '2 vs 1', '¡A pelear!'])
      expect(jefe).toContain(x);
    useEquipos.setState({ yo: 2 });
    const otro = ver(<SalaDeEquipos linkDe={linkDe} />);
    expect(otro).not.toContain('¡A pelear!');
    expect(otro).toContain('Empieza el que armó la sala');
    useEquipos.setState({ jugadores: GENTE.filter((j) => j.equipo === 0) });
    expect(ver(<SalaDeEquipos linkDe={linkDe} />)).toContain('al menos uno por equipo');
  });
});

describe('la pelea por equipos en pantalla', () => {
  it('cada compañero tiene su barra, y se sabe cuál es la de uno', () => {
    enPelea(3, conVida(50));
    const fichas = fichasDeEquipos(PERSONAJES)!;
    const mitad = renderToStaticMarkup(<Banco jugador={1} equipos={fichas} />);
    expect(mitad.match(/% de vida/g)).toHaveLength(2);
    expect(mitad).toContain('Vos');
    expect(mitad).toContain('Thiago');
    // El que juega solo no tiene a quién mostrar: su barra es la grande.
    expect(renderToStaticMarkup(<Banco jugador={2} equipos={fichas} />)).toBe('');
  });

  it('al que cayó y al que se fue se los marca distinto', () => {
    const fichas = fichasDeEquipos(PERSONAJES)!;
    enPelea(1, conVida(0));
    expect(ver(<Banco jugador={1} equipos={fichas} />)).toContain('Fede · afuera');
    enPelea(1, conVida(0, true));
    expect(ver(<Banco jugador={1} equipos={fichas} />)).toContain('Fede · se fue');
  });

  it('dice la tecla del relevo al que pelea y le avisa al que espera', () => {
    enPelea(1);
    expect(ver(<MiTurno />)).toContain('Q');
    enPelea(3);
    expect(ver(<MiTurno />)).toContain('Pelea Thiago');
    enPelea(1, conVida(0));
    expect(ver(<MiTurno />)).toContain('último que queda');
    enPelea(3, conVida(0));
    expect(ver(<MiTurno />)).toContain('Quedaste afuera');
    enPelea(2);
    expect(ver(<MiTurno />)).toBe('');
  });

  it('seis con el mismo personaje se distinguen por la ropa', () => {
    const tres = ['juan', 'juan', 'juan'];
    const colores = fichasDeEquipos([tres, tres])!
      .flat()
      .map((f) => f.colores.primario);
    expect(new Set(colores).size).toBe(6);
  });
});

describe('el botón del relevo en los joysticks ya configurados', () => {
  it('se suma en uno libre, sin tocar los que ya estaban', () => {
    const deFabrica = botonesDe({ mapping: 'standard', axes: [], buttons: [] });
    const { tag, ...viejos } = deFabrica;
    expect(leerPropios(JSON.stringify({ a: viejos })).a).toEqual(deFabrica);
    const ocupado = { ...viejos, punchLight: tag };
    const b = leerPropios(JSON.stringify({ a: ocupado })).a!;
    expect(b).toMatchObject(ocupado);
    expect(Object.values(ocupado)).not.toContain(b.tag);
  });
});

describe('los mensajes de la sala por equipos', () => {
  const id = personajesJugables[0]!.id;
  it.each<MensajeDeGrupo>([
    { t: 'hola', version: 'a', nombre: 'Juan' },
    { t: 'equipo', equipo: 1 },
    { t: 'elijo', lugar: [1, 2], elegido: id, girando: false },
    { t: 'voto', voto: 'sala' },
    { t: 'huella', n: 1, tick: 60, valor: 7 },
    { t: 'listo', n: 1 },
    { t: 'chau', aviso: '' },
    { t: 'sala', jugadores: GENTE },
    { t: 'puestos', puestos: [[{ numero: 1, nombre: 'A' }], [{ numero: 2, nombre: 'B' }]] },
    {
      t: 'mapas',
      personajes: [[id], [id, id]],
      escenario: 'oficina',
      estilo: '3d',
      opciones: OPCIONES_DE_SIEMPRE,
    },
    { t: 'mapa', escenario: 'oficina', estilo: '3d', opciones: OPCIONES_DE_SIEMPRE },
    { t: 'personajes' },
    {
      t: 'pelea',
      n: 2,
      personajes: [[id], [id]],
      escenario: 'oficina',
      estilo: '3d',
      opciones: OPCIONES_DE_SIEMPRE,
    },
    { t: 'sigue', que: 'revancha', aviso: '' },
    { t: 'desfase', tick: 3 },
  ])('$t va y vuelve igual', (m) => {
    expect(leerMensajeDeGrupo(JSON.stringify(m))).toEqual(m);
  });

  it.each([
    'no es json',
    'null',
    '[]',
    '{"t":"cualquiera"}',
    '{"t":"equipo","equipo":2}',
    '{"t":"elijo","lugar":[-1,0],"elegido":null,"girando":false}',
    '{"t":"mapa","escenario":"narnia"}',
    `{"t":"mapas","personajes":[["${id}"],[]],"escenario":"oficina"}`,
    `{"t":"mapas","personajes":[["${id}"],["nadie"]],"escenario":"oficina"}`,
    `{"t":"mapas","personajes":[["${id}","${id}","${id}","${id}"],["${id}"]],"escenario":"oficina"}`,
    '{"t":"mapa","escenario":"oficina","estilo":"3d"}',
    '{"t":"mapa","escenario":"oficina","estilo":"3d","opciones":{"rounds":"tres","tiempo":"toString"}}',
    `{"t":"sala","jugadores":[{"numero":99}]}`,
    ' '.repeat(9000),
  ])('descarta %s', (x) => {
    expect(leerMensajeDeGrupo(x)).toBeNull();
  });

  it('un nombre largo o con saltos de línea se recorta', () => {
    const m = leerMensajeDeGrupo(
      '{"t":"hola","version":"a","nombre":"  Juan\\n\\u202e Pérez el más grande "}',
    );
    expect(m).toMatchObject({ nombre: 'Juan Pérez e' });
  });
});
