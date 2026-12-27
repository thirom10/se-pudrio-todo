/** El reloj de la pelea: avanza el motor a 60 por segundo, hace sonar lo que pasa y avisa el final. */
import { useEffect } from 'react';
import { useRadio } from '../audio/radio';
import { useJuego } from '../juegos/estado';
import { crearLatido } from '../online/enVivo/latido';
import { avanzar } from '../ui/loop';
import { useMandos } from '../ui/useMandos';
import { CPU, SUELTO } from './bits';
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
    const { enLinea, yo } = estado();
    const peleando = () => estado().pantalla === 'pelea' && !estado().pausado && !estado().menu;
    const control = engancharControles(peleando);
    // "Al azar" cambia de tema en cada pelea.
    useRadio.getState().otraVuelta();
    let acumulado = 0;
    let antes = performance.now();
    let clima = '';
    let cuadros = 0;
    /** Ya caído: los botones son para elegir a quién mirar. */
    let previos = 0;
    let caidoHace = 0;
    const leer = () => {
      const bits = peleando() ? control.leer() : SUELTO;
      const yaNo = !vive(pelea.peleadores[yo]!);
      caidoHace = yaNo ? caidoHace + 1 : 0;
      if (yaNo && caidoHace > 90) {
        const toca = !!deBits(bits).tag && !deBits(previos).tag;
        const nuevo = seguirMirando(pelea, estado().mirando, toca);
        if (nuevo !== estado().mirando) estado().mirarA(nuevo);
      }
      previos = bits;
      return yaNo ? SUELTO : bits;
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
      if (pausado) {
        acumulado = 0;
        return;
      }
      const nuevos: Suceso[] = [];
      if (enLinea) {
        if (++cuadros === CARGADA) yaCargue();
        nuevos.push(...enLinea.cuadro(dt, leer));
        anotarHuellas(enLinea.sacarHuellas());
      } else {
        const avance = avanzar(acumulado, dt);
        acumulado = avance.acumulado;
        for (let i = 0; i < avance.ticks; i++) {
          const mio = leer();
          avanzarPelea(
            pelea,
            pelea.peleadores.map((_, j) => (j === yo ? mio : CPU)),
          );
          nuevos.push(...pelea.sucesos);
        }
      }
      if (nuevos.length) sonarSucesos(nuevos, estado().mirando);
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
      if (s.lista.length < previo.lista.length && peleando()) estado().alternarPausa();
    });
    const tecla = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) estado().alternarPausa();
    };
    window.addEventListener('keydown', tecla);
    return () => {
      cancelAnimationFrame(frame);
      soltarLatido?.();
      control.soltar();
      soltarMandos();
      window.removeEventListener('keydown', tecla);
      ponerEnCurso(null);
      ponerClima('normal');
    };
  }, [pelea]);
}
