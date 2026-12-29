/**
 * El joystick en los menús: la cruceta o el stick pasan de botón en botón (y mueven los volúmenes),
 * A o Start eligen y saltean las cinemáticas, B vuelve y Start pausa la pelea.
 */
import { useEffect } from 'react';
import { leerMenu, mandosConectados } from './mandos';
import type { OrdenDeMenu } from './mandos';
import { useJuego } from '../juegos/estado';
import { useGameStore } from './store';
import { sincronizarMandos, useMandos } from './useMandos';

/** Índice que sigue al moverse `paso` lugares en una lista circular; sin foco, el primero. */
export function siguienteFoco(actual: number, total: number, paso: 1 | -1): number {
  if (total === 0) return -1;
  return actual < 0 ? 0 : (actual + paso + total) % total;
}

/** Dónde hay botones para recorrer: los paneles y el menú principal. */
const MENUS = ':is(.panel, .menu-arcade)';
/** Una hoja que tapa lo demás: mientras está, el joystick es de ella. */
const ENCIMA = '[data-encima]';

export function moverFoco(paso: 1 | -1): void {
  const lista = [
    ...(document.querySelector(ENCIMA) ?? document).querySelectorAll<HTMLElement>(
      `${MENUS} :is(button:not([disabled]), select, input:is([type='range'], [type='text']))`,
    ),
  ];
  // Con un solo botón no hay a dónde ir: se mueve la hoja, para poder leerla entera.
  if (lista.length === 1 && lista[0] === document.activeElement) {
    const hoja = lista[0]!.closest(MENUS);
    hoja?.scrollBy({ top: paso * hoja.clientHeight * 0.4, behavior: 'smooth' });
    return;
  }
  const i = siguienteFoco(lista.indexOf(document.activeElement as HTMLElement), lista.length, paso);
  lista[i]?.focus();
}

function aceptar(): void {
  const { flujo, despachar } = useGameStore.getState();
  const foco = document.activeElement;
  if (foco instanceof HTMLButtonElement && foco.closest(MENUS)) foco.click();
  else if (flujo.pantalla === 'intro') despachar({ tipo: 'introTerminada' });
  else if (flujo.pantalla === 'victoria') despachar({ tipo: 'victoriaTerminada' });
}

/** Izquierda y derecha sobre un volumen lo cambian; `false` si el foco no está en uno. */
function moverVolumen(paso: 1 | -1): boolean {
  const foco = document.activeElement;
  if (!(foco instanceof HTMLInputElement) || foco.type !== 'range') return false;
  if (paso > 0) foco.stepUp(5);
  else foco.stepDown(5);
  foco.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

/** Izquierda y derecha en una fila de opciones (`Fila.tsx`) pasan a la otra; `false` si no es una. */
function cambiarFila(paso: 1 | -1): boolean {
  const foco = document.activeElement;
  if (!(foco instanceof HTMLElement) || foco.dataset.fila === undefined) return false;
  const code = paso > 0 ? 'ArrowRight' : 'ArrowLeft';
  foco.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
  return true;
}

export function useMandoMenu(): void {
  useEffect(() => {
    let antes: Set<OrdenDeMenu>[] = [];
    let frame = requestAnimationFrame(function cuadro() {
      frame = requestAnimationFrame(cuadro);
      sincronizarMandos();
      const previo = antes;
      antes = mandosConectados().map((m, i) => leerMenu(m, previo[i]));
      if (useMandos.getState().probando) return;
      // Uno recién enchufado solo anota: el botón que lo despertó no elige nada.
      const nuevas = new Set(
        antes.flatMap((a, i) => (previo[i] ? [...a].filter((x) => !previo[i]!.has(x)) : [])),
      );
      const nuevo = (x: OrdenDeMenu) => nuevas.has(x);
      // Mientras se maneja, el joystick es del juego: acá solo se mira la pausa.
      const { enCurso } = useJuego.getState();
      const encima = !!document.querySelector(ENCIMA);
      if (enCurso && !encima) {
        if (nuevo('pausa')) enCurso.pausar();
        return;
      }
      const { flujo, pausado, alternarPausa, alternarMovimientos } = useGameStore.getState();
      if (flujo.pantalla === 'pelea' && nuevo('pausa') && !encima) return alternarPausa();
      if (flujo.pantalla === 'pelea' && !pausado && !encima) {
        if (flujo.modo === 'practica' && nuevo('select')) alternarMovimientos();
        return;
      }
      // Los selectores tienen sus propios controles (`useSeleccion.ts`).
      if (!encima && (flujo.pantalla === 'seleccion' || flujo.pantalla === 'mapa')) return;
      if (nuevo('up') || (nuevo('left') && !moverVolumen(-1) && !cambiarFila(-1))) moverFoco(-1);
      if (nuevo('down') || (nuevo('right') && !moverVolumen(1) && !cambiarFila(1))) moverFoco(1);
      if (nuevo('elegir') || nuevo('pausa')) aceptar();
      // B vuelve, igual que Esc.
      if (nuevo('volver') && (flujo.pantalla === 'menu' || encima))
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    });
    return () => cancelAnimationFrame(frame);
  }, []);
}
