/**
 * La sala por equipos: quiénes están, de qué lado, qué elige cada uno, la pelea y qué pasa si alguien se
 * va. El jefe (el que la creó) tiene la versión que vale de la sala y decide lo que es de todos; los
 * demás le cuentan lo que hacen y siguen lo que manda. Quién habla con quién está en `grupo.ts`, y la
 * pelea, en `dueloDeGrupo.ts`; acá se juntan con las pantallas.
 */
import { create } from 'zustand';
import type { Accion, EstadoFlujo, Estilo } from '../ui/flujo';
import type { OpcionesDePelea } from '../ui/opciones';
import { ponerGuardia, useGameStore } from '../ui/store';
import { ladoMio, useSeleccion } from '../ui/useSeleccion';
import { SERVIDOR, VERSION } from './config';
import { crearDueloDeGrupo } from './dueloDeGrupo';
import type { DueloDeGrupo } from './dueloDeGrupo';
import { MAX_POR_EQUIPO, partidaDeEquipos, reglasDeEquipos } from './equipos';
import type { Equipos, RegistroDeEquipos } from './equipos';
import { crearGrupo, JEFE } from './grupo';
import type { Grupo } from './grupo';
import { leerMensajeDeGrupo, limpiarNombre } from './mensajesDeGrupo';
import type { Eleccion, Jugador, MensajeDeGrupo, Puesto, VotoDeGrupo } from './mensajesDeGrupo';
import { crearGrupo as pedirGrupo, ErrorDeSala } from './sala';
import type { Entrada } from './sala';
import { cuandoSeaDeGrupo } from './useOnline';

/** Etiqueta de la sala en el servidor: los otros juegos usan otra. */
const JUEGO = 'peleas';
const CLAVE_NOMBRE = 'spt.nombre';

interface EstadoDeEquipos {
  estado: 'libre' | 'creando' | 'conectando' | 'sala';
  codigo: string | null;
  /** Mi número de lugar; el 1 es el jefe. */
  yo: number;
  nombre: string;
  aviso: string | null;
  jugadores: readonly Jugador[];
  /** Los que juegan ahora, desde que se arman los equipos hasta que se vuelve a la sala. */
  puestos: Equipos<Puesto> | null;
  pelea: number;
  /** Ida y vuelta hasta el jefe; para el jefe, hasta el que peor anda (ms). */
  ping: number | null;
  /** Se me cortó y me estoy reconectando. */
  cortado: boolean;
  /** Número del que tiene frenada la pelea. */
  esperando: number | null;
  desfase: RegistroDeEquipos | null;
  crear: () => Promise<void>;
  salir: (aviso?: string) => void;
  ponerNombre: (nombre: string) => void;
  cambiarEquipo: () => void;
  /** Jefe: con los equipos como están, a elegir personajes. */
  empezar: () => void;
  votar: (voto: VotoDeGrupo) => void;
  /** Jefe: saca a uno. En plena pelea, sigue un compañero. */
  seguirSin: (numero: number) => void;
}

const LIBRE = {
  estado: 'libre',
  codigo: null,
  yo: 0,
  jugadores: [],
  puestos: null,
  pelea: 0,
  ping: null,
  cortado: false,
  esperando: null,
  desfase: null,
} as const;

let grupo: Grupo | null = null;
let duelo: DueloDeGrupo | null = null;
/** Jefe: las huellas de cada uno, por tick, hasta que se comparan. */
let huellas = new Map<number, number>();
const pings = new Map<number, number>();

const nombreGuardado = (): string => {
  try {
    return limpiarNombre(localStorage.getItem(CLAVE_NOMBRE));
  } catch {
    return ''; // Sin permiso para guardar.
  }
};

export const useEquipos = create<EstadoDeEquipos>((set, get) => ({
  ...LIBRE,
  nombre: nombreGuardado(),
  aviso: null,
  crear: async () => {
    if (get().estado !== 'libre') return;
    set({ ...LIBRE, estado: 'creando', aviso: null });
    try {
      const entrada = await pedirGrupo(SERVIDOR, MAX_POR_EQUIPO * 2, JUEGO);
      // Se arrepintió mientras tanto.
      if (get().estado !== 'creando') return abrir(entrada).cerrar();
      grupo = abrir(entrada);
      set({
        estado: 'sala',
        codigo: entrada.codigo,
        yo: JEFE,
        jugadores: [nuevoJugador(JEFE, get().nombre, 0)],
      });
    } catch (e) {
      if (!(e instanceof ErrorDeSala)) console.error(e);
      if (get().estado === 'creando')
        set({
          ...LIBRE,
          aviso: e instanceof ErrorDeSala ? e.message : 'Algo falló al abrir la sala.',
        });
    }
  },
  salir: (aviso) => {
    if (get().estado === 'libre') return;
    const chau: MensajeDeGrupo = {
      t: 'chau',
      aviso: soyJefe() ? 'Se fue el que armó la sala.' : '',
    };
    if (soyJefe()) difundir(chau);
    else decir(JEFE, chau);
    grupo?.cerrar();
    grupo = null;
    duelo = null;
    pings.clear();
    set({ ...LIBRE });
    // El aviso va después: al pasar por otras pantallas se borra.
    alMenu();
    set({ aviso: aviso ?? null });
  },
  ponerNombre: (crudo) => {
    const nombre = limpiarNombre(crudo);
    set({ nombre });
    try {
      localStorage.setItem(CLAVE_NOMBRE, nombre);
    } catch {
      // Sin permiso para guardar: queda por esta vez.
    }
  },
  cambiarEquipo: () => {
    const { yo, jugadores } = get();
    const mio = jugadores.find((j) => j.numero === yo);
    if (!mio) return;
    const equipo = mio.equipo === 0 ? 1 : 0;
    if (soyJefe()) ponerEnEquipo(yo, equipo);
    else decir(JEFE, { t: 'equipo', equipo });
  },
  empezar: () => {
    const { jugadores, puestos } = get();
    if (!soyJefe() || puestos || !sePuedeEmpezar(jugadores)) return;
    const [uno, dos] = ([0, 1] as const).map((lado) =>
      deEquipo(jugadores, lado).map(({ numero, nombre }) => ({ numero, nombre })),
    ) as [Puesto[], Puesto[]];
    difundir({ t: 'puestos', puestos: [uno, dos] });
    aElegir([uno, dos]);
  },
  votar: (voto) => {
    const { yo, jugadores } = get();
    if (jugadores.find((j) => j.numero === yo)?.voto) return;
    cambiar(yo, { voto });
    if (soyJefe()) contarVotos();
    else decir(JEFE, { t: 'voto', voto });
  },
  seguirSin: (numero) => {
    if (!soyJefe() || numero === JEFE) return;
    decir(numero, { t: 'chau', aviso: 'Siguieron sin vos: se había cortado tu conexión.' });
    grupo?.echar(numero);
    seFue(numero);
  },
}));

const { getState: ahora, setState: poner } = useEquipos;
const soyJefe = (): boolean => ahora().yo === JEFE;

// ---------- La sala ----------

const nuevoJugador = (numero: number, nombre: string, equipo: 0 | 1): Jugador => ({
  numero,
  nombre: nombre || `Jugador ${numero}`,
  equipo,
  lugar: [1, equipo === 0 ? 0 : 2],
  elegido: null,
  girando: false,
  voto: null,
  cortado: false,
});

/** Los de un equipo, en el orden en que entran a pelear: el de llegada. */
export const deEquipo = (jugadores: readonly Jugador[], lado: 0 | 1): Jugador[] =>
  jugadores.filter((j) => j.equipo === lado).sort((a, b) => a.numero - b.numero);

/** Los equipos pueden ser desparejos, pero ninguno puede estar vacío. */
export const sePuedeEmpezar = (jugadores: readonly Jugador[]): boolean =>
  ([0, 1] as const).every((lado) => {
    const n = deEquipo(jugadores, lado).length;
    return n >= 1 && n <= MAX_POR_EQUIPO;
  });

const decir = (para: number, m: MensajeDeGrupo): void => grupo?.enviar(para, JSON.stringify(m));
/** Jefe: a todos los demás, menos a `salvo`. */
const difundir = (m: MensajeDeGrupo, salvo?: number): void => {
  for (const { numero } of ahora().jugadores)
    if (numero !== ahora().yo && numero !== salvo) decir(numero, m);
};

/** Cambia algo de un jugador; si soy el jefe, se enteran todos. */
function cambiar(numero: number, que: Partial<Jugador>): void {
  poner(({ jugadores }) => ({
    jugadores: jugadores.map((j) => (j.numero === numero ? { ...j, ...que } : j)),
  }));
  contarSala();
}
const contarSala = (): void => {
  if (soyJefe()) difundir({ t: 'sala', jugadores: ahora().jugadores });
};

function ponerEnEquipo(numero: number, equipo: 0 | 1): void {
  const { jugadores, puestos } = ahora();
  // Con la pelea armada los equipos no se tocan, y en uno lleno no entra nadie más.
  if (puestos?.flat().some((p) => p.numero === numero)) return;
  if (deEquipo(jugadores, equipo).length < MAX_POR_EQUIPO) cambiar(numero, { equipo });
}

function abrir(entrada: Entrada): Grupo {
  const este = crearGrupo(SERVIDOR, entrada, {
    alConectar: () => {
      if (entrada.yo !== JEFE) decir(JEFE, { t: 'hola', version: VERSION, nombre: ahora().nombre });
    },
    alCambiar: (numero, estado) => {
      if (soyJefe()) cambiar(numero, { cortado: estado === 'cortada' });
      else poner({ cortado: estado === 'cortada' });
    },
    alMensaje: (numero, texto) => {
      const m = leerMensajeDeGrupo(texto);
      if (!m || grupo !== este) return;
      if (soyJefe()) alJefe(numero, m);
      else delJefe(m);
    },
    alPaquete: (numero, datos) => {
      const de = indiceDe(numero);
      if (de >= 0) duelo?.recibir(de, datos);
    },
    alMedir: (numero, ping) => {
      const antes = pings.get(numero);
      // Promediado, para que el número no baile.
      pings.set(numero, antes === undefined ? ping : antes * 0.7 + ping * 0.3);
      const peor = Math.round(Math.max(...pings.values()));
      if (peor !== ahora().ping) poner({ ping: peor });
    },
    alIrse: (numero, hablamos) => {
      if (grupo !== este) return;
      pings.delete(numero);
      if (soyJefe()) return seFue(numero);
      ahora().salir(
        hablamos
          ? 'Se cortó la conexión con el que armó la sala.'
          : 'No se pudieron conectar: puede que alguna de las dos redes lo bloquee.',
      );
    },
  });
  return este;
}

// Con el mismo código se entra a una sala de dos o a una por equipos: si es de estas, sigue acá.
cuandoSeaDeGrupo((entrada) => {
  if (ahora().estado !== 'libre') return;
  poner({
    ...LIBRE,
    estado: 'conectando',
    codigo: entrada.codigo,
    yo: entrada.yo,
    aviso: null,
  });
  grupo = abrir(entrada);
  if (entrada.juego && entrada.juego !== JUEGO)
    ahora().salir('Esa sala es de otro juego: volvé a “Cambiar de juego” y entrá desde ahí.');
});

/** Lo que le llega al jefe de un invitado. */
function alJefe(de: number, m: MensajeDeGrupo): void {
  const { jugadores, pelea } = ahora();
  if (m.t === 'hola') {
    if (jugadores.some((j) => j.numero === de)) return;
    if (m.version !== VERSION) {
      const aviso = 'Tienen versiones distintas del juego: recarguen la página todos.';
      decir(de, { t: 'chau', aviso });
      return grupo?.echar(de);
    }
    // Entra al equipo con menos gente.
    const [a, b] = [deEquipo(jugadores, 0).length, deEquipo(jugadores, 1).length];
    poner({ jugadores: [...jugadores, nuevoJugador(de, m.nombre, a <= b ? 0 : 1)] });
    return contarSala();
  }
  if (!jugadores.some((j) => j.numero === de)) return;
  switch (m.t) {
    case 'chau':
      grupo?.soltar(de);
      return seFue(de);
    case 'equipo':
      return ponerEnEquipo(de, m.equipo);
    case 'elijo': {
      const { lugar, elegido, girando } = m;
      cambiar(de, { lugar, elegido, girando });
      return mostrarRival();
    }
    case 'voto':
      cambiar(de, { voto: m.voto });
      return contarVotos();
    case 'listo':
      if (m.n !== pelea) return;
      difundir(m, de);
      return useGameStore.getState().aplicar({ tipo: 'introTerminada' });
    case 'huella':
      if (m.n === pelea) comparar(m.tick, m.valor);
  }
}

/** Lo que le llega a un invitado: siempre es del jefe. */
function delJefe(m: MensajeDeGrupo): void {
  const { aplicar } = useGameStore.getState();
  switch (m.t) {
    case 'sala':
      poner({ jugadores: m.jugadores, estado: 'sala' });
      return mostrarRival();
    case 'chau':
      return ahora().salir(m.aviso || 'Se fue el que armó la sala.');
    case 'puestos':
      return aElegir(m.puestos);
    case 'mapas':
      if (!ahora().puestos) return;
      aplicar({ tipo: 'escenario', id: m.escenario });
      aplicar({ tipo: 'estilo', valor: m.estilo });
      aplicar({ tipo: 'opciones', valor: m.opciones });
      return aplicar(verMapas(m.personajes));
    case 'mapa':
      aplicar({ tipo: 'escenario', id: m.escenario });
      aplicar({ tipo: 'estilo', valor: m.estilo });
      return aplicar({ tipo: 'opciones', valor: m.opciones });
    case 'personajes':
      if (useGameStore.getState().flujo.pantalla === 'mapa') aplicar({ tipo: 'volver' });
      return;
    case 'pelea':
      if (!ahora().puestos) return;
      aplicar({ tipo: 'escenario', id: m.escenario });
      aplicar({ tipo: 'estilo', valor: m.estilo });
      aplicar({ tipo: 'opciones', valor: m.opciones });
      armarPelea(m.n, m.personajes, m.escenario, m.estilo, m.opciones);
      return aplicar({ tipo: 'elegir', p1: m.personajes[0][0]!, p2: m.personajes[1][0]! });
    case 'listo':
      if (m.n === ahora().pelea) aplicar({ tipo: 'introTerminada' });
      return;
    case 'sigue':
      return seguir(m.que, m.aviso);
    case 'desfase':
      return anotarDesfase(m.tick);
  }
}

/** Uno se fue o se cayó del todo. Solo lo sabe el jefe, que decide cómo sigue. */
function seFue(numero: number): void {
  const { jugadores, puestos } = ahora();
  const quien = jugadores.find((j) => j.numero === numero);
  if (!quien) return;
  poner({ jugadores: jugadores.filter((j) => j.numero !== numero) });
  contarSala();
  if (!puestos?.flat().some((p) => p.numero === numero)) return;
  // Peleando, sigue un compañero. Votando, se cuenta sin él. Antes de pelear, hay que rearmar.
  if (duelo && !duelo.terminado) duelo.darDeBaja(indiceDe(numero));
  else if (duelo) contarVotos();
  else mandarSeguir('sala', `Se fue ${quien.nombre}: armen los equipos de nuevo.`);
}

// ---------- Elegir personajes ----------

/** Número de jugador para la pelea, desde 0: los de un equipo y después los del otro. */
const indiceDe = (numero: number): number =>
  ahora()
    .puestos?.flat()
    .findIndex((p) => p.numero === numero) ?? -1;

const miLado = (puestos: Equipos<Puesto>): 1 | 2 =>
  puestos[1].some((p) => p.numero === ahora().yo) ? 2 : 1;

const verMapas = (personajes: Equipos<string>): Accion => ({
  tipo: 'verMapas',
  p1: personajes[0][0]!,
  p2: personajes[1][0]!,
  equipos: personajes,
});

function aElegir(puestos: Equipos<Puesto>): void {
  duelo = null;
  poner({ puestos, aviso: null, desfase: null, esperando: null });
  olvidarEleccion();
  useGameStore.getState().aplicar({ tipo: 'equipos', yo: miLado(puestos) });
  mostrarRival();
}

/** Lo elegido y lo votado antes no vale para la próxima. */
function olvidarEleccion(): void {
  poner(({ jugadores }) => ({
    jugadores: jugadores.map((j) => ({ ...j, elegido: null, girando: false, voto: null })),
  }));
  contarSala();
}

/** Los personajes de cada puesto, o `null` si alguno todavía no eligió. */
export function personajesElegidos(
  puestos: Equipos<Puesto> | null,
  jugadores: readonly Jugador[],
): Equipos<string> | null {
  if (!puestos) return null;
  const ids = puestos.map((lado) =>
    lado.map(({ numero }) => {
      const j = jugadores.find((x) => x.numero === numero);
      return j && !j.girando ? j.elegido : null;
    }),
  );
  return ids.flat().includes(null) ? null : (ids as unknown as Equipos<string>);
}

/** Del otro lado del selector se ve al rival que tengo enfrente. */
export function rivalDeEnfrente(
  puestos: Equipos<Puesto> | null,
  jugadores: readonly Jugador[],
  yo: number,
): Jugador | undefined {
  if (!puestos) return undefined;
  const mio = puestos[1].some((p) => p.numero === yo) ? 1 : 0;
  const otros = puestos[mio === 0 ? 1 : 0];
  const cual = otros[puestos[mio].findIndex((p) => p.numero === yo) % otros.length];
  return jugadores.find((j) => j.numero === cual?.numero);
}

function mostrarRival(): void {
  const { flujo } = useGameStore.getState();
  if (flujo.modo !== 'equipos' || flujo.pantalla !== 'seleccion') return;
  const { puestos, jugadores, yo } = ahora();
  const rival = rivalDeEnfrente(puestos, jugadores, yo);
  if (!rival) return;
  const lado = ladoMio() ? 0 : 1;
  const { s, recibir } = useSeleccion.getState();
  const [f, c] = s.cursor[lado];
  if (
    f !== rival.lugar[0] ||
    c !== rival.lugar[1] ||
    s.elegido[lado] !== rival.elegido ||
    s.girando[lado] !== rival.girando
  )
    recibir(lado, rival);
}

// Lo que muevo en el selector lo ven todos.
useSeleccion.subscribe(({ s }, { s: antes }) => {
  const { flujo } = useGameStore.getState();
  if (flujo.modo !== 'equipos' || flujo.pantalla !== 'seleccion') return;
  const lado = ladoMio();
  if (
    s.cursor[lado] === antes.cursor[lado] &&
    s.elegido[lado] === antes.elegido[lado] &&
    s.girando[lado] === antes.girando[lado]
  )
    return;
  const mio: Eleccion = {
    lugar: s.cursor[lado],
    elegido: s.elegido[lado],
    girando: s.girando[lado],
  };
  cambiar(ahora().yo, mio);
  if (!soyJefe()) decir(JEFE, { t: 'elijo', ...mio });
});

// ---------- La pelea ----------

/** Desde acá ya se reciben botones, aunque la pantalla todavía esté mostrando las entradas. */
function armarPelea(
  n: number,
  personajes: Equipos<string>,
  escenario: string,
  estilo: Estilo,
  opciones: OpcionesDePelea,
): void {
  const { puestos, yo } = ahora();
  const lista = puestos!.flat();
  const [uno] = puestos!;
  huellas = new Map();
  poner({ pelea: n, esperando: null, desfase: null });
  olvidarVotos();
  const este = grupo;
  duelo = crearDueloDeGrupo({
    yo: lista.findIndex((p) => p.numero === yo),
    jefe: lista.findIndex((p) => p.numero === JEFE),
    partida: partidaDeEquipos(personajes, escenario, estilo, opciones),
    reglas: reglasDeEquipos([uno.map((_, i) => i), puestos![1].map((_, i) => i + uno.length)]),
    pelea: n,
    enviar: (para, datos) => este?.enviarRapido(lista[para]!.numero, datos),
  });
}
const olvidarVotos = (): void =>
  poner(({ jugadores }) => ({ jugadores: jugadores.map((j) => ({ ...j, voto: null })) }));

/** La pelea en curso, para el loop de la pantalla. */
export const dueloActual = (): DueloDeGrupo | null => duelo;

/** La pantalla de la pelea ya está: se terminan las entradas para todos. */
export function avisarListo(): void {
  const m: MensajeDeGrupo = { t: 'listo', n: ahora().pelea };
  if (soyJefe()) difundir(m);
  else decir(JEFE, m);
}

export function anotarHuellas(lista: readonly { tick: number; valor: number }[]): void {
  const n = ahora().pelea;
  for (const { tick, valor } of lista) {
    if (soyJefe()) comparar(tick, valor);
    else decir(JEFE, { t: 'huella', n, tick, valor });
  }
}

/** Jefe: la primera huella de cada tick es contra la que se comparan las demás. */
function comparar(tick: number, valor: number): void {
  const primera = huellas.get(tick);
  if (primera === undefined) huellas.set(tick, valor);
  else if (primera !== valor && !ahora().desfase) {
    difundir({ t: 'desfase', tick });
    anotarDesfase(tick);
  }
}

function anotarDesfase(tick: number): void {
  const { puestos, yo } = ahora();
  const { equipos, escenario, estilo, opciones } = useGameStore.getState().flujo;
  if (!duelo || !puestos || !equipos) return;
  const corrido = puestos[0].length;
  poner({
    desfase: {
      version: VERSION,
      personajes: equipos,
      puestos: [puestos[0].map((_, i) => i), puestos[1].map((_, i) => i + corrido)],
      escenario,
      estilo,
      opciones,
      yo: indiceDe(yo),
      botones: duelo.sesion.botones.map((b) => [...b]),
      bajas: [...duelo.sesion.bajas],
      tick,
    },
  });
}

// ---------- Después de la pelea ----------

/** Los que jugaron y siguen en la sala. */
const quedan = (): Jugador[] => ahora().jugadores.filter((j) => indiceDe(j.numero) >= 0);

/** Jefe: cuando votaron todos, sigue lo más tranquilo que haya pedido alguno. */
function contarVotos(): void {
  if (!soyJefe()) return;
  const { puestos } = ahora();
  const votan = quedan();
  if (!puestos || votan.some((j) => !j.voto)) return;
  const pidio = (v: VotoDeGrupo) => votan.some((j) => j.voto === v);
  if (votan.length < puestos.flat().length)
    return mandarSeguir('sala', 'Se fue alguien: armen los equipos de nuevo.');
  mandarSeguir(pidio('sala') ? 'sala' : pidio('personajes') ? 'personajes' : 'revancha');
}

function mandarSeguir(que: VotoDeGrupo, aviso = ''): void {
  difundir({ t: 'sigue', que, aviso });
  seguir(que, aviso);
}

function seguir(que: VotoDeGrupo, aviso: string): void {
  const { flujo, aplicar } = useGameStore.getState();
  if (que === 'sala' || !flujo.equipos) {
    duelo = null;
    poner({ puestos: null, esperando: null, desfase: null });
    olvidarEleccion();
    alMenu();
    return poner({ aviso: aviso || null });
  }
  // Por si todavía estaba mirando la escena del que ganó.
  aplicar({ tipo: 'victoriaTerminada' });
  if (que === 'revancha') {
    armarPelea(ahora().pelea + 1, flujo.equipos, flujo.escenario, flujo.estilo, flujo.opciones);
    return aplicar({ tipo: 'revancha' });
  }
  duelo = null;
  olvidarEleccion();
  aplicar({ tipo: 'elegirPersonaje' });
}

function alMenu(): void {
  const { flujo, aplicar } = useGameStore.getState();
  if (flujo.modo !== 'equipos') return;
  // Del mapa, `volver` lleva a los personajes: hace falta dos veces para llegar al menú.
  if (flujo.pantalla === 'mapa') aplicar({ tipo: 'volver' });
  aplicar({ tipo: 'volver' });
}

/** Lo que no puede decidir uno solo se le cuenta al resto, o se espera a que lo haga el jefe. */
function guardia(accion: Accion, flujo: EstadoFlujo): boolean {
  if (flujo.modo !== 'equipos') return true;
  const jefe = soyJefe();
  switch (accion.tipo) {
    case 'verMapas': {
      const personajes = personajesElegidos(ahora().puestos, ahora().jugadores);
      if (!jefe || flujo.pantalla !== 'seleccion' || !personajes) return false;
      difundir({
        t: 'mapas',
        personajes,
        escenario: flujo.escenario,
        estilo: flujo.estilo,
        opciones: flujo.opciones,
      });
      useGameStore.getState().aplicar(verMapas(personajes));
      return false;
    }
    case 'escenario':
      if (jefe && flujo.pantalla === 'mapa' && accion.id !== flujo.escenario)
        difundir({
          t: 'mapa',
          escenario: accion.id,
          estilo: flujo.estilo,
          opciones: flujo.opciones,
        });
      return jefe;
    case 'estilo':
      if (jefe && flujo.pantalla === 'mapa' && accion.valor !== flujo.estilo)
        difundir({
          t: 'mapa',
          escenario: flujo.escenario,
          estilo: accion.valor,
          opciones: flujo.opciones,
        });
      return jefe;
    case 'opciones':
      if (jefe && flujo.pantalla === 'mapa')
        difundir({
          t: 'mapa',
          escenario: flujo.escenario,
          estilo: flujo.estilo,
          opciones: accion.valor,
        });
      return jefe;
    case 'elegir':
      if (jefe && flujo.pantalla === 'mapa' && flujo.equipos) {
        const n = ahora().pelea + 1;
        const { equipos: personajes, escenario, estilo, opciones } = flujo;
        difundir({ t: 'pelea', n, personajes, escenario, estilo, opciones });
        armarPelea(n, personajes, escenario, estilo, opciones);
      }
      return jefe;
    case 'volver':
      if (jefe && flujo.pantalla === 'mapa') {
        difundir({ t: 'personajes' });
        olvidarEleccion();
        return true;
      }
      // Del selector, el jefe los lleva a todos de vuelta a la sala; los demás se van.
      if (jefe && flujo.pantalla === 'seleccion') mandarSeguir('sala');
      else ahora().salir();
      return false;
    case 'revancha':
    case 'elegirPersonaje':
      if (flujo.escenaTerminada)
        ahora().votar(accion.tipo === 'revancha' ? 'revancha' : 'personajes');
      return false;
    default:
      return true;
  }
}
ponerGuardia(guardia);

// Los avisos duran hasta que se sale del menú.
useGameStore.subscribe(({ flujo }) => {
  if (flujo.pantalla !== 'menu' && ahora().aviso) poner({ aviso: null });
});

if (typeof window !== 'undefined') window.addEventListener('pagehide', () => ahora().salir());
