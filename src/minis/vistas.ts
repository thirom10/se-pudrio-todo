/** Qué muestra el celular de cada uno en cada momento. */
import type { Accion, Vista } from './conexion/mensajes';
import type { Cual, Jugador, useMinis } from './estado';
import { impedimento, jefeDe, nombreDe } from './estado';
import { miniDe } from './juegos/registro';

type Estado = ReturnType<typeof useMinis.getState>;

export const nombreDeCual = (cual: Cual): string =>
  cual === 'mezcla' ? 'Todos mezclados' : miniDe(cual).nombre;
export const nombreDeCpu = (cpu: number): string =>
  cpu === 0 ? 'Sin CPU' : `CPU hasta ser ${cpu}`;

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
      acciones: manda ? [...seguir('Seguir'), { id: 'sala', texto: 'Volver a la sala' }] : [],
    });
  const i = s.participantes.findIndex((p) => p.id === j.id);
  const mini = s.mini ? miniDe(s.mini) : null;
  switch (s.fase) {
    case 'previa':
      if (!mini || i < 0) break;
      return vista({
        titulo: mini.nombre,
        detalle: mini.lema,
        acciones: s.listos.includes(j.id)
          ? [...seguir('Empezar ya')]
          : [{ id: 'listo', texto: '¡Listo!', fuerte: true }],
      });
    case 'juego': {
      if (!mini || !s.partida || i < 0) break;
      const p = s.partida as typeof s.partida & { gente?: { afuera: number | null }[] };
      if (p.fase === 'fin') return vista({ titulo: lugar(p.puestos![i]!), detalle: mini.nombre });
      if (p.gente?.[i]?.afuera != null)
        return vista({
          titulo: 'Quedaste afuera',
          detalle: 'Mirá la pantalla: ya viene el próximo',
        });
      const {
        titulo = '',
        detalle = '',
        mando = mini.mando,
        extra = null,
      } = mini.celular?.(p, i) ?? {};
      return vista({ titulo, detalle, mando, extra });
    }
    case 'puntos': {
      if (i < 0) break;
      const suma = s.sumaron[i] ?? 0;
      const ultima = s.ronda + 1 >= s.lista.length;
      return vista({
        titulo: `+${suma} ${suma === 1 ? 'punto' : 'puntos'}`,
        detalle: `Vas ${s.totales[j.id] ?? 0} en total`,
        acciones: seguir(ultima ? 'Ver el podio' : 'Siguiente'),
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
      const falta = impedimento(s);
      return vista({
        titulo: 'Estás adentro',
        detalle: falta ?? (manda ? 'Vos manejás el menú' : espera),
        elegir: true,
        acciones: manda
          ? [
              ...(falta ? [] : [{ id: 'empezar', texto: '¡Empezar!', fuerte: true }]),
              { id: 'cual', texto: nombreDeCual(s.cual) },
              { id: 'rondas', texto: `${s.rondas} rondas` },
              { id: 'cpu', texto: nombreDeCpu(s.cpu) },
            ]
          : [],
      });
    }
  }
  return vista({ titulo: 'Entrás en el próximo', detalle: 'Ya casi: están terminando este' });
}
