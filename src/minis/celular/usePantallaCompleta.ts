/**
 * La página del joystick en pantalla completa, sin la barra del navegador. Se pide sola con el primer toque
 * adentro de la sala (el navegador no deja sin un toque) y después queda el botón: si alguien la saca, no se
 * insiste. En el iPhone una web no puede: ahí se agrega a la pantalla de inicio, que la abre completa.
 */
import { useEffect, useState } from 'react';

type Raiz = HTMLElement & { webkitRequestFullscreen?: () => void };
type Documento = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};

const estaCompleta = (): boolean => {
  const d = document as Documento;
  return !!(d.fullscreenElement ?? d.webkitFullscreenElement);
};
/** Abierta desde el ícono de la pantalla de inicio: ya no hay barras. */
const desdeElInicio = (): boolean =>
  !!globalThis.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
const sePuede = (): boolean => {
  const raiz = document.documentElement as Raiz;
  return !!(raiz.requestFullscreen ?? raiz.webkitRequestFullscreen);
};

async function pedir(): Promise<void> {
  const raiz = document.documentElement as Raiz;
  try {
    if (raiz.requestFullscreen) await raiz.requestFullscreen({ navigationUI: 'hide' });
    else raiz.webkitRequestFullscreen?.();
  } catch {
    // Dijo que no: queda el botón.
  }
}
function salir(): void {
  const d = document as Documento;
  if (d.exitFullscreen) void d.exitFullscreen().catch(() => {});
  else d.webkitExitFullscreen?.();
}

/** Se pide sola una vez por visita. */
let pedida = false;

export function usePantallaCompleta(): {
  completa: boolean;
  /** `null`, este celular no puede. */
  alternar: (() => void) | null;
  enIphone: boolean;
} {
  const [completa, setCompleta] = useState(estaCompleta);
  const [puede] = useState(() => sePuede() && !desdeElInicio());
  const [enIphone] = useState(
    () => /iPhone|iPod/.test(navigator.userAgent) && !sePuede() && !desdeElInicio(),
  );
  useEffect(() => {
    const cambio = () => setCompleta(estaCompleta());
    const eventos = ['fullscreenchange', 'webkitfullscreenchange'];
    for (const x of eventos) document.addEventListener(x, cambio);
    return () => {
      for (const x of eventos) document.removeEventListener(x, cambio);
    };
  }, []);
  useEffect(() => {
    if (!puede || pedida) return;
    // Al soltar el dedo: para el navegador, apoyarlo todavía no es un toque.
    const primero = (e: Event) => {
      // Con el teclado del celular abierto, el salto a completa lo cerraría.
      if (e.target instanceof HTMLInputElement) return;
      pedida = true;
      document.removeEventListener('click', primero);
      document.removeEventListener('touchend', primero);
      // El botón ya la pide él.
      if (e.target instanceof Element && e.target.closest('.celular-completa')) return;
      if (!estaCompleta()) void pedir();
    };
    document.addEventListener('click', primero);
    document.addEventListener('touchend', primero);
    return () => {
      document.removeEventListener('click', primero);
      document.removeEventListener('touchend', primero);
    };
  }, [puede]);
  return {
    completa,
    alternar: puede ? () => (completa ? salir() : void pedir()) : null,
    enIphone,
  };
}
