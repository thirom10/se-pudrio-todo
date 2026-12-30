/** Escucha todos los controles a la vez: para entrar a elegir, y para el que se queda sin el suyo. */
import { useEffect, useRef } from 'react';
import { useCelulares } from '../celulares/estado';
import { mandosConectados } from '../ui/mandos';
import { useMandos } from '../ui/useMandos';
import { crearOido, pedidoDeTecla, sinControl } from './controles';
import type { Pedido } from './controles';
import { useLocal } from './estado';

const controles = () => useLocal.getState().jugadores.map((j) => j.control);

/** Mientras se elige, el teclado y los joysticks son de esta pantalla y no mueven el menú. */
export function useEntradas(alPedir: (p: Pedido) => void, alSalir: () => void): void {
  const ultimo = useRef({ alPedir, alSalir });
  useEffect(() => {
    ultimo.current = { alPedir, alSalir };
  });
  const panel = useCelulares((s) => s.panel);
  // Con la hoja del QR abierta, vuelven a mover el menú: así se cierra desde un celular.
  useEffect(() => {
    useMandos.getState().probar(!panel);
    return () => useMandos.getState().probar(false);
  }, [panel]);
  useEffect(() => {
    const tapado = () => useCelulares.getState().panel;
    const tecla = (e: KeyboardEvent) => {
      if (tapado() || e.ctrlKey || e.metaKey || e.altKey) return;
      const pedido = pedidoDeTecla(e.code);
      if (!pedido && e.code !== 'Escape') return;
      // Alguien llegó a un botón con Tab: Enter y Espacio son para apretarlo.
      const enBoton = e.target instanceof HTMLElement && !!e.target.closest('button');
      if (enBoton && pedido?.orden === 'elegir') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (pedido) ultimo.current.alPedir(pedido);
      else ultimo.current.alSalir();
    };
    window.addEventListener('keydown', tecla, true);
    const oir = crearOido();
    let frame = requestAnimationFrame(function cuadro() {
      frame = requestAnimationFrame(cuadro);
      const pedidos = oir(mandosConectados(), controles());
      if (!tapado()) for (const p of pedidos) ultimo.current.alPedir(p);
    });
    return () => {
      window.removeEventListener('keydown', tecla, true);
      cancelAnimationFrame(frame);
    };
  }, []);
}

/**
 * Jugando de a varios: si alguien se quedó sin control, el primer joystick o celular libre que apriete Elegir toma su
 * lugar. Se llama una vez por cuadro.
 */
export function crearReemplazo(): () => void {
  const oir = crearOido();
  return () => {
    const mandos = mandosConectados();
    const pedidos = oir(mandos, controles());
    for (const p of pedidos) {
      const [i] = sinControl(controles(), mandos);
      if (i === undefined) return;
      if (p.orden === 'elegir' && !controles().includes(p.control))
        useLocal.getState().cambiarControl(i, p.control);
    }
  };
}
