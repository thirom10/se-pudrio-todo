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
import type { Carrera, Suceso } from './motor/tipos';
import { crearMotor, sonarSucesos } from './sonido';

/** Cuánto se ve la llegada antes de la tabla. */
const FESTEJO = TICKS * 3;

export function useLoop(carrera: Carrera | null): void {
  useEffect(() => {
    if (!carrera) return;
    const estado = useCarreras.getState;
    const { ponerClima, ponerEnCurso } = useJuego.getState();
    const enCurso = { pausar: () => estado().alternarPausa() };
    const manejando = () => estado().pantalla === 'carrera' && !estado().pausado;
    const control = engancharVolante(manejando);
    const motor = crearMotor();
    // "Al azar" cambia de tema en cada carrera.
    useRadio.getState().otraVuelta();
    const yo = miKart(carrera);
    let acumulado = 0;
    let antes = performance.now();
    let clima = '';
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      const dt = (ahora - antes) / 1000;
      antes = ahora;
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
      const avance = avanzar(acumulado, dt);
      acumulado = avance.acumulado;
      const nuevos: Suceso[] = [];
      for (let i = 0; i < avance.ticks; i++) {
        const v = control.leer();
        avanzarCarrera(carrera, yo ? { [yo.n]: v } : {});
        nuevos.push(...carrera.sucesos);
      }
      if (nuevos.length) sonarSucesos(nuevos, carrera, yo);
      if (yo && nuevos.some((s) => s.tipo === 'llegada' && s.kart === yo.n))
        useCarreras.setState({
          record: anotarMarca(carrera.pista.id, {
            carrera: yo.llegada! - TICKS_LARGADA,
            vuelta: yo.mejorVuelta ?? undefined,
          }),
        });
      motor.sonar(yo, pantalla === 'carrera' ? 1 : 0.35);
      publicar(acumulado / PASO, nuevos);
      if (yo?.llegada != null && carrera.tick - yo.llegada > FESTEJO) terminar();
    });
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
      control.soltar();
      motor.soltar();
      soltarMandos();
      window.removeEventListener('keydown', tecla);
      ponerEnCurso(null);
      ponerClima('normal');
    };
  }, [carrera]);
}
