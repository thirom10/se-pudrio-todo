/** El reloj de la pelea: avanza el motor a 60 por segundo, hace sonar lo que pasa y avisa el final. */
import { useEffect } from 'react';
import { useRadio } from '../audio/radio';
import { useJuego } from '../juegos/estado';
import { crearLatido } from '../online/enVivo/latido';
import { avanzar } from '../ui/loop';
import { useMandos } from '../ui/useMandos';
import { CPU, SUELTO } from './bits';
import { crearReemplazo } from '../local/entradas';
import { fuentes, useLocal } from '../local/estado';
import { hayQuePausar } from '../local/pausa';
import { engancharControles } from './controles';
import { useBardo } from './estado';
import { avanzarPelea, terminada } from './motor/pelea';
import { cuantosViven, vive } from './motor/sentidos';
import type { Pelea, Suceso } from './motor/tipos';
import { anotarHuellas, yaCargue } from './online/useSala';
import { deBits } from '../online/entradas';
import { sonarSucesos } from './sonido';

/** Cuadros dibujados para darla por cargada: el primero arma todo el escenario. */
const CARGADA = 3;

/** El que cayó mira a otro; con cambiar de rival, al que sigue. */
export function seguirMirando(s: Pelea, mirando: number, cambiar: boolean): number {
  const n = s.peleadores.length;
  const sirve = (i: number) => vive(s.peleadores[i]!);
  if (!cambiar && (sirve(mirando) || cuantosViven(s) === 0)) return mirando;
  for (let k = 1; k <= n; k++) if (sirve((mirando + k) % n)) return (mirando + k) % n;
  return mirando;
}

export function useLoop(pelea: Pelea | null): void {
  useEffect(() => {
    if (!pelea) return;
    const estado = useBardo.getState;
    const { ponerClima, ponerEnCurso } = useJuego.getState();
    const enCurso = { pausar: () => estado().alternarPausa() };
    const { enLinea, vistas } = estado();
    const mios = vistas.map((v) => v.yo);
    const varios = mios.length > 1;
    useLocal.setState({ jugando: varios });
    const reemplazar = varios ? crearReemplazo() : null;
    const peleando = () => estado().pantalla === 'pelea' && !estado().pausado && !estado().menu;
    const control = engancharControles(peleando);
    // "Al azar" cambia de tema en cada pelea.
    useRadio.getState().otraVuelta();
    let acumulado = 0;
    let antes = performance.now();
    let clima = '';
    let cuadros = 0;
    /** Ya caído: los botones son para elegir a quién mirar. */
    const previos = mios.map(() => 0);
    const caidoHace = mios.map(() => 0);
    /** Lo que aprieta cada uno de los de esta compu. Al que se quedó sin control lo maneja la CPU. */
    const leerTodos = (): number[] => {
      const pedidos = peleando()
        ? control.leerTodos(fuentes(mios.length))
        : mios.map((): number | null => SUELTO);
      return pedidos.map((p, i) => {
        const bits = p ?? SUELTO;
        const yaNo = !vive(pelea.peleadores[mios[i]!]!);
        caidoHace[i] = yaNo ? caidoHace[i]! + 1 : 0;
        if (yaNo && caidoHace[i]! > 90) {
          const { mirando } = estado().vistas[i]!;
          const toca = !!deBits(bits).tag && !deBits(previos[i]!).tag;
          const nuevo = seguirMirando(pelea, mirando, toca);
          if (nuevo !== mirando) estado().mirarA(nuevo, i);
        }
        previos[i] = bits;
        return yaNo ? SUELTO : (p ?? CPU);
      });
    };
    const pasar = (ahora: number) => {
      const dt = Math.max(0, ahora - antes) / 1000;
      antes = Math.max(antes, ahora);
      const { pausado, pantalla, publicar, terminar } = estado();
      const quedan = cuantosViven(pelea);
      const nuevo =
        pausado || pantalla === 'final'
          ? 'bajo'
          : quedan === 2 && pelea.peleadores.length > 2
            ? 'tension'
            : 'normal';
      if (nuevo !== clima) ponerClima((clima = nuevo) as typeof nuevo);
      const jugando = peleando();
      if ((useJuego.getState().enCurso === enCurso) !== jugando)
        ponerEnCurso(jugando ? enCurso : null);
      reemplazar?.();
      if (pausado) {
        acumulado = 0;
        return;
      }
      const nuevos: Suceso[] = [];
      if (enLinea) {
        if (++cuadros === CARGADA) yaCargue();
        nuevos.push(...enLinea.cuadro(dt, () => leerTodos()[0]!));
        anotarHuellas(enLinea.sacarHuellas());
      } else {
        const avance = avanzar(acumulado, dt);
        acumulado = avance.acumulado;
        for (let i = 0; i < avance.ticks; i++) {
          const suyos = leerTodos();
          avanzarPelea(
            pelea,
            pelea.peleadores.map((_, j) => suyos[mios.indexOf(j)] ?? CPU),
          );
          nuevos.push(...pelea.sucesos);
        }
      }
      if (nuevos.length)
        sonarSucesos(
          nuevos,
          estado().vistas.map((v) => v.mirando),
        );
      publicar(nuevos);
      // Online, recién cuando está confirmado quién ganó.
      if (pantalla === 'pelea' && terminada(enLinea ? enLinea.linea.firme : pelea)) terminar();
    };
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      pasar(ahora);
    });
    const soltarLatido = enLinea ? crearLatido(() => pasar(performance.now())) : null;
    // Si se va el joystick en plena pelea, se pausa.
    const soltarMandos = useMandos.subscribe((s, previo) => {
      if (peleando() && hayQuePausar(mios.length, s.lista, previo.lista)) estado().alternarPausa();
    });
    const tecla = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) estado().alternarPausa();
    };
    window.addEventListener('keydown', tecla);
    return () => {
      cancelAnimationFrame(frame);
      soltarLatido?.();
      control.soltar();
      useLocal.setState({ jugando: false });
      soltarMandos();
      window.removeEventListener('keydown', tecla);
      ponerEnCurso(null);
      ponerClima('normal');
    };
  }, [pelea]);
}
