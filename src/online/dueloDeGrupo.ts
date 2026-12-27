/**
 * Una pelea entre varias compus, vista desde una: junta la sesión de rollback con los paquetes y mantiene
 * parejos a los dos que están peleando. Es el `duelo.ts` de los grupos y, como él, no sabe por dónde
 * viajan los paquetes.
 *
 * Los botones pasan todos por el jefe, que los reparte apenas le llegan. Los que están esperando su turno
 * miran la misma pelea y nadie los espera a ellos: si uno se atrasa, se pone al día solo.
 */
import type { EngineEvent } from '../engine/types';
import { avanzar } from '../ui/loop';
import type { Partida } from '../ui/partida';
import { crearCuadro } from './cuadro';
import { MAX_BITS } from './paquete';
import { escribirIda, escribirVuelta, leerIda, leerVuelta } from './paqueteDeGrupo';
import { crearSesionDe, DEMORA } from './sesion';
import type { Huella, Reglas, SesionDe } from './sesion';

/** Sin jugar ningún tick igual se manda algo cada tanto, para que el otro no se quede esperando. */
const CADA_ENVIO = 1 / 30;
/** Cuánto pesa cada cuadro en el promedio de la ventaja. */
const PESO = 0.05;
/** Con más botones ya conocidos que estos por delante, apura para ponerse al día. */
const ATRASADO = MAX_BITS / 4;
/** Ticks de más por cuadro mientras se pone al día: lo alcanza rápido sin trabar la pantalla. */
const APURO = 20;
/**
 * Una baja se decide para dentro de estos ticks: tiene que caer más adelante de lo que ya dio por seguro
 * cualquiera de las otras compus.
 */
const AVISO_DE_BAJA = 45;

export interface DueloDeGrupo {
  readonly sesion: SesionDe;
  readonly partida: Partida;
  /** Segundos que lleva frenado esperando a `sesion.esperado`. */
  readonly esperando: number;
  /** Terminó, y ya no puede cambiar quién ganó. */
  readonly terminado: boolean;
  /** Un cuadro de pantalla. `leer` da los botones propios; se llama una vez por tick jugado. */
  cuadro: (dt: number, leer: () => number) => EngineEvent[];
  /**
   * Llega un paquete de `de`. Hay que seguir llamándola aunque la pelea ya haya terminado en esta compu:
   * a otra le pueden faltar los últimos botones.
   */
  recibir: (de: number, datos: ArrayBuffer | Uint8Array) => void;
  /** Jefe: ese jugador se fue. Se les avisa a todos en los próximos paquetes. */
  darDeBaja: (jugador: number) => void;
  sacarHuellas: () => Huella[];
}

export function crearDueloDeGrupo({
  yo,
  jefe,
  partida,
  reglas,
  pelea,
  enviar,
}: {
  /** Números de jugador, desde 0. */
  yo: number;
  jefe: number;
  partida: Partida;
  reglas: Reglas;
  /** Número de pelea en la sala: 1, 2 (revancha), 3… */
  pelea: number;
  /** Los invitados solo le mandan al jefe. */
  enviar: (para: number, datos: Uint8Array<ArrayBuffer>) => void;
}): DueloDeGrupo {
  const sesion = crearSesionDe(yo, crearCuadro(partida), reglas);
  const { botones } = sesion;
  const todos = botones.map((_, j) => j);
  let acumulado = 0;
  let sinEnviar = 0;
  let esperando = 0;
  /** Paquetes que llegaron desde el último cuadro: con muchos, esta pantalla no está dibujando. */
  let sinCuadro = 0;
  /** Cuántos ticks se va adelante del otro que está peleando, en promedio. */
  let adelanto = 0;
  /** Lo último que dijo cada uno de su propia ventaja, y con qué tick (u orden) lo dijo. */
  const ventajas = todos.map(() => 0);
  const vistos = todos.map(() => 0);
  /** `confirmados[g][j]`: cuántos botones de `j` ya tiene `g`. */
  const confirmados = todos.map(() => todos.map(() => 0));
  let orden = 0;

  /** Ticks que se va adelante de lo último que se sabe del otro. */
  const ventaja = (): number => {
    const j = sesion.esperado;
    return j === null ? 0 : sesion.tick - (botones[j]!.length - DEMORA);
  };
  const faltan = (g: number, j: number) => {
    const desde = confirmados[g]![j]!;
    return { desde, bits: botones[j]!.slice(desde, desde + MAX_BITS) };
  };

  const mandarA = (g: number) => {
    if (yo !== jefe)
      return enviar(
        jefe,
        escribirIda({
          pelea,
          tick: sesion.tick,
          ventaja: ventaja(),
          recibidos: botones.map((b) => b.length),
          ...faltan(jefe, yo),
        }),
      );
    ventajas[yo] = ventaja();
    enviar(
      g,
      escribirVuelta({
        pelea,
        orden: ++orden,
        recibidos: botones[g]!.length,
        bajas: [...sesion.bajas],
        tiras: todos
          .filter((j) => j !== g)
          .map((j) => ({ jugador: j, ventaja: ventajas[j]!, ...faltan(g, j) })),
      }),
    );
  };
  const mandar = () => {
    sinEnviar = 0;
    if (yo !== jefe) return mandarA(jefe);
    for (const g of todos) if (g !== yo && !sesion.bajas.has(g)) mandarA(g);
  };

  const alJefe = (de: number, datos: ArrayBuffer | Uint8Array) => {
    const p = leerIda(datos);
    if (!p || p.pelea !== (pelea & 255) || p.recibidos.length !== todos.length) return;
    if (sesion.bajas.has(de)) return;
    if (p.tick >= vistos[de]!) {
      vistos[de] = p.tick;
      ventajas[de] = p.ventaja;
    }
    p.recibidos.forEach((n, j) => {
      if (n <= botones[j]!.length) confirmados[de]![j] = Math.max(confirmados[de]![j]!, n);
    });
    const antes = botones[de]!.length;
    sesion.recibir(de, p.desde, p.bits);
    // Los botones de los que están peleando no esperan al próximo cuadro.
    if (botones[de]!.length > antes && reglas.adentro(sesion.cuadro).includes(de))
      for (const g of todos) if (g !== yo && g !== de && !sesion.bajas.has(g)) mandarA(g);
    if (++sinCuadro > 2 * todos.length) mandarA(de);
  };

  const alInvitado = (datos: ArrayBuffer | Uint8Array) => {
    const p = leerVuelta(datos);
    if (!p || p.pelea !== (pelea & 255)) return;
    for (const [j, desde] of p.bajas) if (j < todos.length) sesion.darDeBaja(j, desde);
    if (p.recibidos <= sesion.mias.length)
      confirmados[jefe]![yo] = Math.max(confirmados[jefe]![yo]!, p.recibidos);
    for (const t of p.tiras) {
      if (t.jugador >= todos.length) continue;
      if (p.orden > orden) ventajas[t.jugador] = t.ventaja;
      sesion.recibir(t.jugador, t.desde, t.bits);
    }
    orden = Math.max(orden, p.orden);
    // Sin dibujar igual contesta cada tanto, para que el jefe le siga mandando lo que falta. No a cada
    // paquete: si ninguno de los dos dibuja, tienen que terminar por callarse.
    if (++sinCuadro % (2 * todos.length) === 0) mandarA(jefe);
  };

  return {
    sesion,
    get partida() {
      return sesion.cuadro.partida;
    },
    get esperando() {
      return esperando;
    },
    get terminado() {
      return sesion.seguro.partida.terminada;
    },
    cuadro: (dt, leer) => {
      sinCuadro = 0;
      const rival = sesion.esperado;
      const peleo = reglas.adentro(sesion.cuadro).includes(yo);
      let ritmo: number;
      if (peleo && rival !== null) {
        // De los dos que pelean, el que va adelante afloja apenas hasta que van parejos.
        adelanto += ((ventaja() - ventajas[rival]!) / 2 - adelanto) * PESO;
        ritmo = adelanto > 3 ? 0.85 : adelanto > 0.75 ? 0.96 : 1;
      } else {
        // El que mira va un pelito atrás: así ve lo que pasó y no lo que se supone.
        adelanto = 0;
        ritmo = sesion.atraso < 0 ? 0.9 : sesion.atraso > DEMORA + 3 ? 1.1 : 1;
      }
      const avance = avanzar(acumulado, dt * ritmo);
      acumulado = avance.acumulado;
      const ticks =
        avance.ticks + (sesion.atraso > ATRASADO ? Math.min(APURO, sesion.atraso - DEMORA) : 0);
      let jugados = 0;
      while (jugados < ticks && sesion.puedeAvanzar()) {
        sesion.avanzar(leer());
        jugados++;
      }
      if (jugados < ticks) acumulado = 0;
      if (jugados > 0) esperando = 0;
      else if (!sesion.puedeAvanzar()) esperando += dt;
      sinEnviar += dt;
      if (jugados > 0 || sinEnviar >= CADA_ENVIO) mandar();
      return sesion.sacarEventos();
    },
    recibir: (de, datos) => {
      if (yo === jefe) alJefe(de, datos);
      else if (de === jefe) alInvitado(datos);
    },
    darDeBaja: (j) => {
      if (yo !== jefe || j === yo || sesion.bajas.has(j)) return;
      const desde = Math.max(sesion.tick, ...botones.map((b) => b.length)) + AVISO_DE_BAJA;
      // Hasta la baja juega quieto, para que nadie se quede esperando sus botones.
      const suyos = botones[j]!.length;
      sesion.recibir(
        j,
        suyos,
        Array.from({ length: desde - suyos }, () => 0),
      );
      sesion.darDeBaja(j, desde);
    },
    sacarHuellas: sesion.sacarHuellas,
  };
}
