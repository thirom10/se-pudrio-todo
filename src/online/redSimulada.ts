/**
 * Una internet de mentira: entrega con demora, desparejo y perdiendo paquetes. Sirve para las pruebas y
 * para "Probar el lag" del menú.
 */
export interface CalidadDeRed {
  /** Lo que tarda en llegar, de ida (ms). */
  readonly ida: number;
  /** Cuánto puede variar para cada lado (ms). */
  readonly variacion: number;
  /** Parte de los paquetes que se pierde, de 0 a 1. */
  readonly perdida: number;
}

type Datos = Uint8Array<ArrayBuffer>;

export interface RedSimulada {
  /** Manda algo para el lado `para`. */
  enviar: (para: 0 | 1, datos: Datos) => void;
  /** Entrega lo que ya debería haber llegado a los `ahora` ms. */
  entregar: (ahora: number, recibir: (lado: 0 | 1, datos: Datos) => void) => void;
}

export function crearRedSimulada(calidad: CalidadDeRed, azar: () => number): RedSimulada {
  let reloj = 0;
  let enViaje: { llega: number; para: 0 | 1; datos: Datos }[] = [];
  return {
    enviar: (para, datos) => {
      if (azar() < calidad.perdida) return;
      const demora = calidad.ida + (azar() * 2 - 1) * calidad.variacion;
      enViaje.push({ llega: reloj + Math.max(0, demora), para, datos });
    },
    entregar: (ahora, recibir) => {
      reloj = ahora;
      const llegan = enViaje.filter((p) => p.llega <= ahora).sort((a, b) => a.llega - b.llega);
      if (llegan.length === 0) return;
      enViaje = enViaje.filter((p) => p.llega > ahora);
      for (const p of llegan) recibir(p.para, p.datos);
    },
  };
}
