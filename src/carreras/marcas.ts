/** Los mejores tiempos de cada pista, guardados en el navegador. */
export interface Marca {
  /** En ticks de 1/60 s. */
  carrera?: number;
  vuelta?: number;
}

const CLAVE = 'se-pudrio-todo:marcas';

const tiempo = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

export function leerMarcas(texto: string | null): Record<string, Marca> {
  try {
    const todo = JSON.parse(texto ?? '{}') as Record<string, Marca> | null;
    return Object.fromEntries(
      Object.entries(todo ?? {}).map(([id, m]) => [
        id,
        {
          ...(tiempo(m?.carrera) ? { carrera: m.carrera } : {}),
          ...(tiempo(m?.vuelta) ? { vuelta: m.vuelta } : {}),
        },
      ]),
    );
  } catch {
    return {};
  }
}

/** La mejor de cada cosa, y qué se mejoró. */
export function mejorar(antes: Marca, nueva: Marca) {
  const gana = (k: keyof Marca) => tiempo(nueva[k]) && !(antes[k]! <= nueva[k]);
  return {
    marca: {
      ...antes,
      ...(gana('carrera') ? { carrera: nueva.carrera } : {}),
      ...(gana('vuelta') ? { vuelta: nueva.vuelta } : {}),
    } as Marca,
    carrera: gana('carrera'),
    vuelta: gana('vuelta'),
  };
}

function guardadas(): Record<string, Marca> {
  try {
    return leerMarcas(localStorage.getItem(CLAVE));
  } catch {
    return {};
  }
}

export const marcaDe = (pista: string): Marca => guardadas()[pista] ?? {};

/** Guarda lo que se haya mejorado y dice qué fue. */
export function anotarMarca(pista: string, nueva: Marca): { carrera: boolean; vuelta: boolean } {
  const todas = guardadas();
  const { marca, carrera, vuelta } = mejorar(todas[pista] ?? {}, nueva);
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ ...todas, [pista]: marca }));
  } catch {
    // Sin permiso para guardar: vale para esta carrera nomás.
  }
  return { carrera, vuelta };
}
