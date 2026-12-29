/** Qué muestra el celular de cada uno en cada momento. */
import type { Accion, Vista } from './conexion/mensajes';
import type { Jugador, useMinis } from './estado';
import { celulares, esLaUltima, impedimento, jefeDe, nombreDe } from './estado';
import { emotesDe } from './emotes';
import type { Mando } from './mando';
import type { Patio } from './motor/patio';
import type { ConAire } from './motor/comun';
import { TODOS, miniDe } from './juegos/registro';
import { SORTEO, porQueNo, rondasDe } from './seleccion';

type Estado = ReturnType<typeof useMinis.getState>;

/** Cómo quedó lo elegido, en un renglón. */
export function resumenDeRondas(s: Pick<Estado, 'jugadores' | 'veces'>): string {
  const n = rondasDe(s.veces, celulares(s.jugadores));
  return n === 1 ? '1 ronda' : `${n} rondas, la última vale doble`;
}
export const nombreDeCpu = (cpu: number): string =>
  cpu === 0 ? 'Sin CPU' : `CPU hasta ser ${cpu}`;

/** En la sala y en el podio: los botones cambian según lo que tenga en las manos. */
export function mandoDelPatio(p: Patio, id: string): { mando: Mando; aviso: string } {
  const c = p.gente.find((x) => x.id === id);
  if (c?.loTiene) return { mando: { palanca: true, a: '¡Zafar!' }, aviso: '¡Te agarraron!' };
  return {
    mando: { palanca: true, a: 'Saltar', b: c?.tiene ? 'Lanzar' : 'Agarrar' },
    aviso: '',
  };
}
const botonesDelPatio = (personaje: string): Accion[] => [
  { id: 'empujar', texto: 'Empujar', fuerte: true },
  ...emotesDe(personaje).map((x, k) => ({ id: `emote:${k}`, texto: x.nombre })),
];

/** El aire de uno, en diez pasos: si no, cambiaría en cada cuadro. */
function aireDe(p: unknown, i: number): number | null {
  const s = p as { gente?: Partial<ConAire>[]; malo?: number };
  const c = s.gente?.[i];
  return c?.aire === undefined || s.malo === i ? null : Math.ceil(c.aire * 10);
}

const lugar = (n: number): string => (n === 1 ? '¡Ganaste!' : `${n}º puesto`);

/** Puestos de la tabla general: con los mismos puntos se comparte. */
export const tablaGeneral = (totales: Readonly<Record<string, number>>, ids: readonly string[]) =>
  ids
    .map((id) => ({ id, puntos: totales[id] ?? 0 }))
    .sort((a, b) => b.puntos - a.puntos)
    .map((r, _, todos) => ({ ...r, puesto: 1 + todos.filter((o) => o.puntos > r.puntos).length }));

export function vistaDe(s: Estado, j: Jugador): Vista {
  const jefe = jefeDe(s.jugadores);
  const manda = jefe === j.id;
  const delJefe = s.jugadores.find((x) => x.id === jefe);
  const espera = delJefe ? `Maneja ${nombreDe(delJefe)}` : '';
  const vista = (que: Partial<Vista>): Vista => ({
    titulo: '',
    detalle: '',
    nombre: j.nombre,
    personaje: j.personaje,
    color: j.color,
    mando: null,
    extra: null,
    sensor: null,
    aire: null,
    emotes: [],
    paseo: null,
    acciones: [],
    elegir: false,
    ...que,
  });
  const seguir = (texto: string): Accion[] =>
    manda ? [{ id: 'seguir', texto, fuerte: true }] : [];

  if (s.pausado)
    return vista({
      titulo: 'Pausa',
      detalle: manda ? '' : espera,
      // Que no se apague y haya que volver a dar el permiso.
      sensor:
        s.mini && (s.fase === 'previa' || s.fase === 'juego')
          ? (miniDe(s.mini).sensor ?? null)
          : null,
      acciones: manda ? [...seguir('Seguir'), { id: 'sala', texto: 'Volver a la sala' }] : [],
    });
  const i = s.participantes.findIndex((p) => p.id === j.id);
  const mini = s.mini ? miniDe(s.mini) : null;
  switch (s.fase) {
    case 'previa':
      if (!mini || i < 0) break;
      return vista({
        titulo: mini.nombre,
        detalle: esLaUltima(s) ? `Vale doble. ${mini.lema}` : mini.lema,
        sensor: mini.sensor ?? null,
        acciones: s.listos.includes(j.id)
          ? [...seguir('Empezar ya')]
          : [{ id: 'listo', texto: '¡Listo!', fuerte: true }],
      });
    case 'juego': {
      if (!mini || !s.partida || i < 0) break;
      const p = s.partida;
      if (p.fase === 'fin') return vista({ titulo: lugar(p.puestos![i]!), detalle: mini.nombre });
      const {
        titulo = '',
        detalle = '',
        mando = mini.mando,
        extra = null,
      } = mini.celular?.(
        p,
        i,
        s.participantes.map((x) => x.nombre),
      ) ?? {};
      const sensor = mini.sensor ?? null;
      return vista({
        titulo,
        detalle,
        mando,
        extra,
        sensor,
        aire: mando?.b ? aireDe(p, i) : null,
      });
    }
    case 'festejo': {
      if (i < 0) break;
      const { mando, aviso } = mandoDelPatio(s.patio, j.id);
      return vista({
        titulo: aviso || lugar(s.puestos[i]!),
        detalle: 'Hacé lo que quieras hasta la foto',
        mando,
        emotes: botonesDelPatio(s.participantes[i]!.personaje),
      });
    }
    case 'puntos': {
      if (i < 0) break;
      if (s.eleccion?.quien === j.id)
        return vista({
          titulo: 'Vas último: elegís vos',
          detalle: 'Cuál queda para el final, que vale doble',
          acciones: s.eleccion.opciones.map((id) => ({
            id: `elige:${id}`,
            texto: miniDe(id).nombre,
            fuerte: true,
          })),
        });
      const suma = s.sumaron[i] ?? 0;
      return vista({
        titulo: `+${suma} ${suma === 1 ? 'punto' : 'puntos'}`,
        detalle: `Vas ${s.totales[j.id] ?? 0} en total`,
        acciones: s.eleccion ? [] : seguir('Siguiente'),
      });
    }
    case 'podio': {
      const r = tablaGeneral(s.totales, Object.keys(s.totales)).find((x) => x.id === j.id);
      return vista({
        titulo: r ? lugar(r.puesto) : 'Terminó',
        detalle: r ? `${r.puntos} puntos` : '',
        acciones: seguir('Volver a la sala'),
        elegir: true,
      });
    }
    case 'sala': {
      if (s.eligiendo) {
        const falta = impedimento(s);
        const gente = celulares(s.jugadores);
        return vista({
          titulo: '¿Qué jugamos?',
          detalle: manda
            ? (falta ?? resumenDeRondas(s))
            : delJefe
              ? `${nombreDe(delJefe)} está eligiendo los juegos`
              : 'Están eligiendo los juegos',
          paseo: mandoDelPatio(s.patio, j.id).mando,
          emotes: botonesDelPatio(j.personaje),
          elegir: true,
          ...(manda && {
            juegos: TODOS.map((id) => ({
              id,
              nombre: miniDe(id).nombre,
              veces: s.veces[id],
              falta: porQueNo(id, gente),
            })),
            acciones: [
              { id: 'todos', texto: 'Todos' },
              { id: 'ninguno', texto: 'Ninguno' },
              { id: 'sorteo', texto: `${SORTEO} al azar` },
              { id: 'volver', texto: 'Volver' },
              ...(falta ? [] : [{ id: 'empezar', texto: '¡Empezar!', fuerte: true }]),
            ],
          }),
        });
      }
      return vista({
        titulo: 'Estás adentro',
        detalle: manda ? 'Vos manejás el menú' : espera,
        paseo: mandoDelPatio(s.patio, j.id).mando,
        emotes: botonesDelPatio(j.personaje),
        elegir: true,
        acciones: manda
          ? [
              { id: 'juegos', texto: 'Elegir los juegos y empezar', fuerte: true },
              { id: 'cpu', texto: nombreDeCpu(s.cpu) },
            ]
          : [],
      });
    }
  }
  return vista({ titulo: 'Entrás en el próximo', detalle: 'Ya casi: están terminando este' });
}
