/**
 * Pelea 3D: corta lo que queda entre la cámara y los luchadores, como en los juegos de casas vistas
 * desde arriba: de las paredes y los muebles de adelante se ve solo la parte de abajo. Así la cámara
 * puede dar toda la vuelta sin que nada tape la pelea.
 */
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { Mesh, Plane, Vector3 } from 'three';
import type { Group, Material, Object3D } from 'three';
import { usePorVista } from '../local/porVista';

/** Desde cuántos metros adelante de la pelea se corta. */
const ADELANTE = 0.15;
/** Hasta qué altura queda lo de adelante: un escritorio entero, media pared. */
export const ALTO_RECORTE = 1;
/** Con la pared encima, más abajo, para que no tape las piernas. */
export const ALTO_CONTRA_EL_BORDE = 0.25;
/** Lo que está del otro lado del borde (gente, garitas, la pared del frente): apenas la huella. */
export const ALTO_AFUERA = 0.14;
/** Los materiales nuevos (algo que se funde o se carga tarde) se buscan cada tantos cuadros. */
const CADA = 30;
/** Sin corte, los planos quedan acá. */
const LEJOS = 1e4;

export interface Corte {
  /** Un punto de la línea de la pelea y hacia dónde está la cámara. */
  x: number;
  z: number;
  nx: number;
  nz: number;
  alto: number;
}

/** Lo de arriba de `alto` y lo de adelante de la pelea: se corta donde valen los dos a la vez. */
class Tijera {
  private readonly arriba = new Plane(new Vector3(0, -1, 0), LEJOS);
  private readonly adelante = new Plane(new Vector3(0, 0, -1), LEJOS);
  private readonly tocados = new Set<Material>();

  mover(c: Corte | null): void {
    this.arriba.constant = c ? c.alto : LEJOS;
    this.adelante.normal.set(c ? -c.nx : 0, 0, c ? -c.nz : -1);
    this.adelante.constant = c ? c.x * c.nx + c.z * c.nz + ADELANTE : LEJOS;
  }

  marcar(raiz: Object3D): void {
    raiz.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      for (const m of [o.material as Material | Material[]].flat()) {
        if (this.tocados.has(m)) continue;
        this.tocados.add(m);
        m.clippingPlanes = [this.arriba, this.adelante];
        m.clipIntersection = true;
      }
    });
  }

  /** Hay materiales que usan otras escenas: quedan como estaban. */
  soltar(): void {
    for (const m of this.tocados) {
      m.clippingPlanes = null;
      m.clipIntersection = false;
    }
    this.tocados.clear();
  }
}

export function Recorte({
  cual,
  children,
}: {
  /** Con la pantalla dividida, el corte es distinto para cada parte. */
  cual: (vista: number) => Corte | null;
  children: ReactNode;
}) {
  const g = useRef<Group>(null);
  const get = useThree((s) => s.get);
  const tijera = useRef<Tijera | null>(null);
  const cuadro = useRef(0);

  useEffect(() => {
    const { gl } = get();
    const antes = gl.localClippingEnabled;
    gl.localClippingEnabled = true;
    return () => {
      gl.localClippingEnabled = antes;
      tijera.current?.soltar();
      tijera.current = null;
    };
  }, [get]);

  usePorVista(({ vista }) => {
    const t = (tijera.current ??= new Tijera());
    if (cuadro.current++ % CADA === 0 && g.current) t.marcar(g.current);
    t.mover(cual(vista));
  });

  return <group ref={g}>{children}</group>;
}
