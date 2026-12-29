/** Una persona, para las pruebas: aprieta lo que apretaría la CPU, con su propio azar y mirando su pantalla. */
import { SUELTO } from '../bits';
import { pilotear } from '../motor/cpu';
import type { Partida, Piloto } from '../motor/tipos';

export function alguien(semilla: number) {
  let azar = semilla;
  let piloto: Piloto | null = null;
  return (s: Partida, yo: number): number => {
    if (s.fase !== 'ronda' || !s.tanques[yo]!.vive) return SUELTO;
    piloto ??= { ...s.tanques[yo]!.piloto };
    // Sin tocar lo que está en pantalla: solo se acuerda de lo suyo.
    const tanques = s.tanques.map((t, i) => (i === yo ? { ...t, piloto: piloto! } : t));
    const copia = { ...s, azar, tanques };
    const bits = pilotear(copia, yo);
    azar = copia.azar;
    return bits;
  };
}
