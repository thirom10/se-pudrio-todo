/** El reloj de todo: avanza el mini juego a 60 por segundo, le cuenta a los celulares y hace sonar. */
import { useEffect } from 'react';
import { sonarEfecto } from '../audio/blips';
import { useJuego } from '../juegos/estado';
import { avanzar } from '../ui/loop';
import { COMPU, mandarVistas, useMinis } from './estado';
import { CUENTA, TICKS } from './motor/tipos';
import { sonarSucesos } from './sonido';
import { esTecla, teclado } from './teclado';

/** Cada cuánto se mira si algún celular tiene que mostrar otra cosa (ms). */
const CADA = 80;

export function useLoop(): void {
  useEffect(() => {
    const estado = useMinis.getState;
    const { ponerClima, ponerEnCurso } = useJuego.getState();
    const enCurso = { pausar: () => estado().pausar() };
    let acumulado = 0;
    let antes = performance.now();
    let mandado = 0;
    let clima = '';
    const pasar = (ahora: number) => {
      const dt = Math.max(0, ahora - antes) / 1000;
      antes = Math.max(antes, ahora);
      const avance = avanzar(acumulado, dt);
      acumulado = avance.acumulado;
      const tick = estado().partida?.tick ?? 0;
      sonarSucesos(estado().pasar(avance.ticks, Math.min(dt, 0.25)));
      const { fase, pausado, partida } = estado();
      if (fase === 'juego' && partida && partida.tick <= CUENTA + 1) {
        // 3, 2, 1… y la largada, más aguda.
        const numero = (t: number) => Math.ceil(Math.max(0, CUENTA - t) / TICKS);
        if (numero(partida.tick) !== numero(tick) || tick === 0)
          sonarEfecto(partida.tick >= CUENTA ? 'campanada' : 'menu_mover');
      }
      const jugando = fase === 'juego' && !pausado;
      // En la cinemática, la música baja para que se escuche al relator.
      const nuevo = pausado || fase === 'previa' ? 'bajo' : jugando ? 'tension' : 'normal';
      if (nuevo !== clima) ponerClima((clima = nuevo) as typeof nuevo);
      // Jugando, un joystick enchufado en la compu solo pausa.
      if ((useJuego.getState().enCurso === enCurso) !== jugando)
        ponerEnCurso(jugando ? enCurso : null);
      if (ahora - mandado > CADA) {
        mandado = ahora;
        mandarVistas();
      }
    };
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      pasar(ahora);
    });
    const jugandoAca = () => {
      const { fase, pausado, participantes } = estado();
      return (
        (fase === 'juego' || fase === 'festejo') &&
        !pausado &&
        participantes.some((p) => p.id === COMPU)
      );
    };
    const suelta = (e: KeyboardEvent) => teclado.soltar(e.code);
    // Si se cambia de ventana con una tecla apretada, nunca llega que se soltó.
    const soltarTodo = () => teclado.soltarTodo();
    const tecla = (e: KeyboardEvent) => {
      if (esTecla(e.code) && jugandoAca()) {
        e.preventDefault();
        teclado.apretar(e.code);
      }
      // En el podio, los emotes y el empujón tienen tecla propia.
      const gesto =
        e.code === 'KeyL' ? 'empujar' : /^Digit[1-9]$/.test(e.code) ? +e.code[5]! : null;
      if (gesto !== null && !e.repeat && estado().fase === 'festejo' && jugandoAca())
        estado().gesto(COMPU, gesto === 'empujar' ? gesto : `emote:${gesto - 1}`);
      if (e.code !== 'Escape' || e.repeat) return;
      // En la sala y en la tabla, Esc es del menú.
      if (['previa', 'juego', 'festejo', 'puntos'].includes(estado().fase)) estado().pausar();
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('keyup', suelta);
    window.addEventListener('blur', soltarTodo);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('keyup', suelta);
      window.removeEventListener('blur', soltarTodo);
      soltarTodo();
      ponerEnCurso(null);
      ponerClima('normal');
    };
  }, []);
}
