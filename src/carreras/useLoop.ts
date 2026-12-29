/** El reloj de la carrera: avanza el motor a 60 por segundo, hace sonar lo que pasa y avisa el final. */
import { useEffect } from 'react';
import { useRadio } from '../audio/radio';
import { useJuego } from '../juegos/estado';
import { PASO, avanzar } from '../ui/loop';
import { useMandos } from '../ui/useMandos';
import { engancharVolante } from './controles';
import { enUltima, miKart, useCarreras } from './estado';
import { anotarMarca } from './marcas';
import { TICKS, TICKS_LARGADA } from './motor/constantes';
import { avanzarCarrera } from './motor/carrera';
import { finDe } from './motor/kart';
import { crearGrabador, guardarFantasma } from './fantasma';
import type { Carrera, Suceso } from './motor/tipos';
import { crearLatido } from '../online/enVivo/latido';
import { anotarHuellas, yaCargue } from './online/useSala';
import { SUELTO, aBits } from './online/volantes';
import { crearMotor, sonarSucesos } from './sonido';

/** Cuánto se ve la llegada antes de la tabla. */
const FESTEJO = TICKS * 3;
/** Cuadros dibujados para darla por cargada: el primero arma toda la pista. */
const CARGADA = 3;

export function useLoop(carrera: Carrera | null): void {
  useEffect(() => {
    if (!carrera) return;
    const estado = useCarreras.getState;
    const { ponerClima, ponerEnCurso } = useJuego.getState();
    const enCurso = { pausar: () => estado().alternarPausa() };
    const { enLinea } = estado();
    const manejando = () => estado().pantalla === 'carrera' && !estado().pausado && !estado().menu;
    const control = engancharVolante(manejando);
    const motor = crearMotor();
    // "Al azar" cambia de tema en cada carrera.
    useRadio.getState().otraVuelta();
    const yo = miKart(carrera);
    const grabador = carrera.modo === 'contrarreloj' ? crearGrabador() : null;
    /** La vuelta terminada pasa a ser el fantasma si le ganó al que había. */
    const grabar = () => {
      if (!grabador || !yo || carrera.fase !== 'carrera') return;
      const hecha = grabador.anotar(yo, carrera.tick);
      if (!hecha || hecha.ticks >= (estado().fantasma?.ticks ?? Infinity)) return;
      guardarFantasma(carrera.pista.id, hecha);
      useCarreras.setState({ fantasma: hecha, fantasmaNuevo: true });
    };
    let acumulado = 0;
    let antes = performance.now();
    let clima = '';
    let cuadros = 0;
    const pasar = (ahora: number) => {
      const dt = Math.max(0, ahora - antes) / 1000;
      antes = Math.max(antes, ahora);
      const { pausado, pantalla, publicar, terminar } = estado();
      const nuevo = pausado ? 'bajo' : enUltima(carrera) ? 'tension' : 'normal';
      if (nuevo !== clima) ponerClima((clima = nuevo) as typeof nuevo);
      const jugando = manejando();
      if ((useJuego.getState().enCurso === enCurso) !== jugando)
        ponerEnCurso(jugando ? enCurso : null);
      if (pausado) {
        acumulado = 0;
        motor.callar();
        return;
      }
      const nuevos: Suceso[] = [];
      if (enLinea) {
        if (++cuadros === CARGADA) yaCargue();
        nuevos.push(...enLinea.cuadro(dt, () => (manejando() ? aBits(control.leer()) : SUELTO)));
        anotarHuellas(enLinea.sacarHuellas());
      } else {
        const avance = avanzar(acumulado, dt);
        acumulado = avance.acumulado;
        for (let i = 0; i < avance.ticks; i++) {
          const v = control.leer();
          avanzarCarrera(carrera, yo ? { [yo.n]: v } : {});
          nuevos.push(...carrera.sucesos);
          grabar();
        }
      }
      if (nuevos.length) sonarSucesos(nuevos, carrera, yo);
      const anotar = () =>
        useCarreras.setState({
          record: anotarMarca(carrera.pista.id, {
            // Las de eliminación tienen otra cantidad de vueltas y las de solo, sin rivales: no se comparan.
            carrera:
              carrera.modo === 'carrera' && yo!.llegada !== null
                ? yo!.llegada - TICKS_LARGADA
                : undefined,
            vuelta: yo!.mejorVuelta ?? undefined,
          }),
        });
      if (
        !enLinea &&
        yo &&
        nuevos.some((s) => (s.tipo === 'llegada' || s.tipo === 'eliminado') && s.kart === yo.n)
      )
        anotar();
      motor.sonar(yo && yo.fuera === null ? yo : undefined, pantalla === 'carrera' ? 1 : 0.35);
      publicar(enLinea ? enLinea.alfa : acumulado / PASO, nuevos);
      const fin = yo ? finDe(yo) : null;
      if (fin !== null && carrera.tick - fin > FESTEJO && pantalla === 'carrera') {
        // Online, recién ahora está confirmado el tiempo.
        if (enLinea) anotar();
        terminar();
      }
    };
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      pasar(ahora);
    });
    const soltarLatido = enLinea ? crearLatido(() => pasar(performance.now())) : null;
    // Si se va el joystick en plena carrera, se pausa.
    const soltarMandos = useMandos.subscribe((s, previo) => {
      if (s.lista.length < previo.lista.length && manejando()) estado().alternarPausa();
    });
    const tecla = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !e.repeat) estado().alternarPausa();
    };
    window.addEventListener('keydown', tecla);
    return () => {
      cancelAnimationFrame(frame);
      soltarLatido?.();
      control.soltar();
      motor.soltar();
      soltarMandos();
      window.removeEventListener('keydown', tecla);
      ponerEnCurso(null);
      ponerClima('normal');
    };
  }, [carrera]);
}
