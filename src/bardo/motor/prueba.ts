/** Peleas de prueba, para no repetir el armado en cada test. */
import { personajesJugables } from '../../characters/registro';
import { fichaAFighter } from '../../characters/ficha';
import { arena3dDe, propsParaMotor } from '../../stages/fichaEscenario';
import { obtenerEscenario } from '../../stages/registro';
import { CPU } from '../bits';
import { crearPelea } from './pelea';
import type { OpcionesDePelea } from './pelea';
import type { Pelea } from './tipos';

/** `n` peleadores en un escenario; `humanos`, cuántos no son de la CPU. */
export function peleaDe(
  n: number,
  {
    escenario = 'oficina',
    humanos = 0,
    ...o
  }: Partial<OpcionesDePelea> & { escenario?: string; humanos?: number } = {},
): Pelea {
  const ficha = obtenerEscenario(escenario)!;
  return crearPelea(
    Array.from({ length: n }, (_, i) => {
      const quien = personajesJugables[i % personajesJugables.length]!;
      return { id: quien.id, def: fichaAFighter(quien), humano: i < humanos };
    }),
    {
      arena: arena3dDe(ficha),
      conGente: escenario !== 'oficina',
      cosas: propsParaMotor(ficha, [], true),
      semilla: 7,
      ...o,
    },
  );
}

export const todosCpu = (s: Pelea): number[] => s.peleadores.map(() => CPU);
