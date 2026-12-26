/**
 * Una pelea entre dos compus, de un lado: junta la sesión de rollback con los paquetes y mantiene a los
 * dos al mismo ritmo. No sabe por dónde viajan los paquetes (`enviar`), así se prueba sin red.
 */
import type { EngineEvent } from '../engine/types';
import { avanzar } from '../ui/loop';
import type { Partida } from '../ui/partida';
import { crearCuadro } from './cuadro';
import { escribirPaquete, leerPaquete, MAX_BITS } from './paquete';
import { crearSesion } from './sesion';
import type { Huella, Sesion } from './sesion';

/** Sin jugar ningún tick igual se manda algo cada tanto, para que el otro no se quede esperando. */
const CADA_ENVIO = 1 / 30;
/** Cuánto pesa cada cuadro en el promedio de la ventaja. */
const PESO = 0.05;

export interface Duelo {
  readonly sesion: Sesion;
  readonly partida: Partida;
  /** Segundos que lleva frenado esperando al rival. */
  readonly esperando: number;
  /** Terminó, y ya no puede cambiar quién ganó. */
  readonly terminado: boolean;
  /** Un cuadro de pantalla. `leer` da los botones propios; se llama una vez por tick jugado. */
  cuadro: (dt: number, leer: () => number) => EngineEvent[];
  recibir: (datos: ArrayBuffer | Uint8Array) => void;
  /** Los botones propios que el rival no confirmó, para mandarlos por el canal seguro al terminar. */
  pendientes: () => { desde: number; bits: number[] };
  /** Los que mandó el rival al terminar. */
  completar: (desde: number, bits: readonly number[]) => void;
  sacarHuellas: () => Huella[];
}

export function crearDuelo({
  yo,
  partida,
  pelea,
  enviar,
}: {
  yo: 1 | 2;
  partida: Partida;
  /** Número de pelea en la sala: 1, 2 (revancha), 3… */
  pelea: number;
  enviar: (datos: Uint8Array<ArrayBuffer>) => void;
}): Duelo {
  const sesion = crearSesion(yo, crearCuadro(partida));
  let acumulado = 0;
  let sinEnviar = 0;
  let esperando = 0;
  /** Cuántos ticks propios ya tiene el rival. */
  let confirmados = 0;
  let suTick = 0;
  let suVentaja = 0;
  /** Cuántos ticks se va adelante del rival, en promedio. */
  let adelanto = 0;

  const ventaja = () => sesion.tick - suTick;
  const pendientes = () => ({ desde: confirmados, bits: sesion.mias.slice(confirmados) });
  const mandar = () => {
    sinEnviar = 0;
    enviar(
      escribirPaquete({
        pelea,
        tick: sesion.tick,
        ventaja: ventaja(),
        recibidos: sesion.recibidos,
        ...pendientes(),
      }),
    );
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
      // El que va adelante afloja apenas (no se nota) hasta que los dos van parejos.
      adelanto += ((ventaja() - suVentaja) / 2 - adelanto) * PESO;
      const ritmo = adelanto > 3 ? 0.85 : adelanto > 0.75 ? 0.96 : 1;
      const avance = avanzar(acumulado, dt * ritmo);
      acumulado = avance.acumulado;
      let jugados = 0;
      while (jugados < avance.ticks && sesion.puedeAvanzar()) {
        sesion.avanzar(leer());
        jugados++;
      }
      if (jugados < avance.ticks) acumulado = 0;
      if (jugados > 0) esperando = 0;
      else if (!sesion.puedeAvanzar()) esperando += dt;
      sinEnviar += dt;
      if (jugados > 0 || sinEnviar >= CADA_ENVIO) mandar();
      return sesion.sacarEventos();
    },
    recibir: (datos) => {
      const p = leerPaquete(datos);
      if (!p || p.pelea !== (pelea & 255)) return;
      // Pueden llegar desordenados: vale el más nuevo.
      if (p.tick >= suTick) {
        suTick = p.tick;
        suVentaja = p.ventaja;
      }
      if (p.recibidos <= sesion.mias.length) confirmados = Math.max(confirmados, p.recibidos);
      sesion.recibir(p.desde, p.bits);
    },
    pendientes,
    completar: (desde, bits) => sesion.recibir(desde, bits.slice(0, MAX_BITS)),
    sacarHuellas: sesion.sacarHuellas,
  };
}
