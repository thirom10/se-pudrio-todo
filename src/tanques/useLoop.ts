/** El reloj de la partida: avanza el motor a 60 por segundo, hace sonar lo que pasa y avisa el final. */
import { useEffect } from 'react';
import { useRadio } from '../audio/radio';
import { useJuego } from '../juegos/estado';
import { crearLatido } from '../online/enVivo/latido';
import { PASO, avanzar } from '../ui/loop';
import { mandosConectados } from '../ui/mandos';
import { useMandos } from '../ui/useMandos';
import { CPU, SUELTO, aBits } from './bits';
import { engancharControles } from './controles';
import type { Pedido } from './controles';
import { useTanques } from './estado';
import { centrarMirada, mirada, moverMirada } from './mirada';
import { DT, TICKS } from './motor/constantes';
import { avanzarPartida, cuantosViven, terminada } from './motor/partida';
import type { Partida, Suceso } from './motor/tipos';
import { anotarHuellas, yaCargue } from './online/useSala';
import { engancharRaton } from './raton';
import { crearAlarma, crearMotor, sonarSucesos } from './sonido';

/** Cuadros dibujados para darla por cargada: el primero arma todo. */
const CARGADA = 3;
/** Lo que se queda la cámara con el tanque propio después de que lo bajan. */
export const DUELO = TICKS * 1.6;
/** Lo más rápido que mueve la mirada el stick derecho (rad/s, y partes de `alza` por segundo). */
const OJEA = 3.4;
const OJEA_ALZA = 1.6;
/** Contra la CPU, ya sin tanque, el resto de la ronda se puede apurar. */
const APURO = 6;

/** A quién mira el que ya no tiene tanque: al que lo bajó y, si ese tampoco está o pide otro, al que sigue. */
export function aQuienMirar(s: Partida, yo: number, mirando: number, cambia: boolean): number {
  const mio = s.tanques[yo]!;
  if (mio.vive || s.tick - mio.cayo < DUELO || cuantosViven(s) === 0) return yo;
  const sirve = (i: number) => s.tanques[i]!.vive;
  if (mirando === yo && !cambia && sirve(mio.verdugo)) return mio.verdugo;
  if (sirve(mirando) && !cambia) return mirando;
  const n = s.tanques.length;
  for (let k = 1; k <= n; k++) if (sirve((mirando + k) % n)) return (mirando + k) % n;
  return mirando;
}

export function useLoop(partida: Partida | null): void {
  useEffect(() => {
    if (!partida) return;
    const estado = useTanques.getState;
    const { ponerClima, ponerEnCurso } = useJuego.getState();
    const enCurso = { pausar: () => estado().alternarPausa() };
    const { enLinea, yo } = estado();
    const jugando = () => estado().pantalla === 'partida' && !estado().pausado && !estado().menu;
    const control = engancharControles(jugando);
    const raton = engancharRaton({
      jugando,
      velocidad: () => Number(estado().velocidad),
      alMover: (gira, sube) => partida.fase !== 'cuenta' && moverMirada(gira, sube),
      alCambiar: (capturado) => estado().mirar({ capturado }),
      // Esc lo suelta el navegador, sin avisarle a la página: es la pausa.
      alPerderlo: () => estado().alternarPausa(),
    });
    centrarMirada();
    // Con un joystick enchufado no se lo saca de las manos: si hace clic, sí.
    const pedirRaton = () => mandosConectados().length === 0 && raton.pedir();
    pedirRaton();
    const motor = crearMotor();
    const ajeno = crearMotor();
    const alarma = crearAlarma();
    // "Al azar" cambia de tema en cada partida.
    useRadio.getState().otraVuelta();
    let acumulado = 0;
    let antes = performance.now();
    let clima = '';
    let cuadros = 0;
    let jugaba = true;
    let previo: Pedido | null = null;
    const leer = (): number => {
      const vivo = partida.tanques[yo]!.vive;
      const mira = mirada.suelta ? mirada.rumbo : null;
      // Con el menú abierto se queda quieto, apuntando a donde estaba.
      if (!jugando()) return vivo ? aBits({ avanza: 0, gira: 0, dispara: false, mira }) : SUELTO;
      const p = control.leer();
      if (raton.dispara()) p.dispara = true;
      // En la cuenta la cámara baja al tanque: recién después se la puede mover.
      if (p.centra || partida.fase === 'cuenta') centrarMirada();
      else moverMirada(p.ojeaX * OJEA * DT, p.ojeaY * OJEA_ALZA * DT);
      const { mirando, atras, mapa, mirar } = estado();
      const recien = (que: 'cambia' | 'mapa') => p[que] && !previo?.[que];
      const nuevo = aQuienMirar(partida, yo, mirando, recien('cambia'));
      if (nuevo !== mirando) centrarMirada();
      if (nuevo !== mirando || p.atras !== atras) mirar({ mirando: nuevo, atras: p.atras });
      if (recien('mapa')) mirar({ mapa: !mapa });
      previo = p;
      return vivo ? aBits({ ...p, mira: mirada.suelta ? mirada.rumbo : null }) : SUELTO;
    };
    const pasar = (ahora: number) => {
      const dt = Math.max(0, ahora - antes) / 1000;
      antes = Math.max(antes, ahora);
      const { pausado, pantalla, publicar, terminar } = estado();
      const quedan = cuantosViven(partida);
      const nuevo =
        pausado || pantalla === 'final'
          ? 'bajo'
          : partida.fase === 'ronda' && quedan === 2 && partida.tanques.length > 2
            ? 'tension'
            : 'normal';
      if (nuevo !== clima) ponerClima((clima = nuevo) as typeof nuevo);
      const juega = jugando();
      if (juega !== jugaba) (juega ? pedirRaton : raton.devolver)();
      jugaba = juega;
      if ((useJuego.getState().enCurso === enCurso) !== juega) ponerEnCurso(juega ? enCurso : null);
      if (pausado) {
        acumulado = 0;
        motor.sonar(undefined, 0);
        ajeno.sonar(undefined, 0);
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
          const apura = previo?.dispara && estado().mirando !== yo;
          for (let k = apura ? APURO : 1; k > 0; k--) {
            avanzarPartida(
              partida,
              partida.tanques.map((t) => (t.n === yo ? mio : CPU)),
            );
            nuevos.push(...partida.sucesos);
          }
        }
      }
      const oido = partida.tanques[estado().mirando]!;
      if (nuevos.length) sonarSucesos(nuevos, oido);
      alarma(partida, partida.tanques[yo]!);
      const volumen = pantalla === 'partida' ? 1 : 0.3;
      motor.sonar(oido, volumen);
      // El motor del más cercano se escucha del otro lado de la pared.
      const otros = partida.tanques.filter((t) => t.vive && t !== oido);
      const lejos = (t: (typeof otros)[number]) => Math.hypot(t.x - oido.x, t.z - oido.z);
      const cerca = otros.sort((a, b) => lejos(a) - lejos(b))[0];
      ajeno.sonar(cerca, cerca ? volumen * 1.4 * Math.max(0, 1 - lejos(cerca) / 21) : 0);
      publicar(enLinea ? enLinea.alfa : acumulado / PASO, nuevos);
      // Online, recién cuando está confirmado quién ganó.
      if (pantalla === 'partida' && terminada(enLinea ? enLinea.linea.firme : partida)) terminar();
    };
    let frame = requestAnimationFrame(function cuadro(ahora) {
      frame = requestAnimationFrame(cuadro);
      pasar(ahora);
    });
    const soltarLatido = enLinea ? crearLatido(() => pasar(performance.now())) : null;
    // Si se va el joystick en plena partida, se pausa.
    const soltarMandos = useMandos.subscribe((s, previa) => {
      if (s.lista.length < previa.lista.length && jugando()) estado().alternarPausa();
    });
    const tecla = (e: KeyboardEvent) => {
      // Hay navegadores que además de soltar el mouse avisan la tecla: sería abrir y cerrar.
      if (e.code !== 'Escape' || e.repeat || performance.now() - raton.soltado() < 300) return;
      estado().alternarPausa();
    };
    window.addEventListener('keydown', tecla);
    return () => {
      cancelAnimationFrame(frame);
      soltarLatido?.();
      control.soltar();
      raton.soltar();
      motor.soltar();
      ajeno.soltar();
      soltarMandos();
      window.removeEventListener('keydown', tecla);
      ponerEnCurso(null);
      ponerClima('normal');
    };
  }, [partida]);
}
