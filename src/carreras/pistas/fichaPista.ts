/** Todo lo que hace falta para una pista: el trazado, los colores y con qué se decora. */
import type { ReactNode } from 'react';
import type { Texture } from 'three';
import type { V3 } from '../../scenes/encuadres';
import type { ColoresPista } from '../escena/cinta';
import type { Obra } from '../escena/obra';
import type { DatosPista } from '../motor/pista';
import type { Pista } from '../motor/tipos';

export interface FichaPista {
  /** Igual que el nombre de la carpeta. */
  id: string;
  nombre: string;
  descripcion: string;
  /** Orden en la lista. */
  orden: number;
  datos: DatosPista;
  colores: ColoresPista;
  /** Color del final del camino: la bruma y el fondo del menú. */
  niebla: { color: string; desde: number; hasta: number };
  luz: {
    cielo: string;
    piso: string;
    ambiente: number;
    sol: string;
    fuerza: number;
    /** De dónde viene, medido desde el kart. */
    desde: V3;
  };
  /** Cosas fijas y lisas: se unen en unas pocas mallas. */
  decorar: (obra: Obra, pista: Pista) => void;
  /** Lo que no entra en `decorar`: carteles con dibujo, cosas que se mueven. */
  Extras: (props: { pista: Pista }) => ReactNode;
  /** El cielo en 360°; sin esto, es del color de la bruma. */
  textura?: () => Texture;
}
