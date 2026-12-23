/**
 * El joystick en los menús: la cruceta o el stick pasan de botón en botón, A elige (y saltea las
 * cinemáticas) y Start pausa la pelea.
 */
import { useEffect } from 'react';
import { BOTON, leerMando, mandosConectados } from './mandos';
import { useGameStore } from './store';

/** Índice que sigue al moverse `paso` lugares en una lista circular; sin foco, el primero. */
export function siguienteFoco(actual: number, total: number, paso: 1 | -1): number {
  if (total === 0) return -1;
  return actual < 0 ? 0 : (actual + paso + total) % total;
}

/** Dónde hay botones para recorrer: los paneles y el menú principal. */
const MENUS = ':is(.panel, .menu-arcade)';

export function moverFoco(paso: 1 | -1): void {
  const lista = [
    ...document.querySelectorAll<HTMLElement>(
      `${MENUS} :is(button:not([disabled]), select, input[type='range'])`,
    ),
  ];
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

export function useMandoMenu(): void {
  useEffect(() => {
    let antes = new Set<string>();
    let frame = requestAnimationFrame(function cuadro() {
      frame = requestAnimationFrame(cuadro);
      const ahora = new Set<string>();
      for (const m of mandosConectados()) {
        const a = leerMando(m);
        if (a.has('up') || a.has('left')) ahora.add('antes');
        if (a.has('down') || a.has('right')) ahora.add('despues');
        if (m.buttons[BOTON.a]?.pressed) ahora.add('ok');
        if (m.buttons[1]?.pressed) ahora.add('volver');
        if (m.buttons[BOTON.start]?.pressed) ahora.add('pausa');
      }
      const nuevo = (x: string) => ahora.has(x) && !antes.has(x);
      const { flujo, pausado, alternarPausa } = useGameStore.getState();
      const peleando = flujo.pantalla === 'pelea' && !pausado;
      if (flujo.pantalla === 'pelea' && nuevo('pausa')) alternarPausa();
      // Los selectores tienen sus propios controles (`useSeleccion.ts`).
      else if (!peleando && !['seleccion', 'mapa'].includes(flujo.pantalla)) {
        if (nuevo('antes')) moverFoco(-1);
        if (nuevo('despues')) moverFoco(1);
        if (nuevo('ok')) aceptar();
        // B vuelve, igual que Esc.
        if (nuevo('volver') && flujo.pantalla === 'menu')
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
      }
      antes = ahora;
    });
    return () => cancelAnimationFrame(frame);
  }, []);
}
