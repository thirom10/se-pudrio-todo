/** Cómo se le dice a cada control, y quién se quedó sin el suyo. */
import { claveDeMando, mandosConectados, nombreDeMando, nombreElegir } from '../ui/mandos';
import type { EstadoMando } from '../ui/mandos';
import { useMandos } from '../ui/useMandos';
import { FLECHAS, WASD, ladoDe, sinControl } from './controles';
import type { Control } from './controles';
import { useLocal } from './estado';

/** Con qué juega alguien, dicho corto. */
export function nombreDelControl(
  c: Control,
  todos: readonly Control[],
  mandos: readonly EstadoMando[],
): string {
  const lado = ladoDe(todos, c);
  if (lado) return lado === 'entero' ? 'Teclado' : `Teclado: ${c === WASD ? 'WASD' : 'flechas'}`;
  const m = mandos.find((x) => claveDeMando(x) === c && !x.cortado);
  if (!m) return 'Se desconectó';
  return m.celular ? (m.id ?? 'Celular') : nombreDeMando(m.id);
}

/** Cómo se aprieta Elegir con ese control. */
export function elegirCon(c: Control, mandos: readonly EstadoMando[]): string {
  if (c === WASD) return 'Espacio';
  if (c === FLECHAS) return 'Enter';
  return nombreElegir(mandos.find((x) => claveDeMando(x) === c));
}

/** Los que ahora no tienen con qué jugar. */
export function useSinControl(): number[] {
  const jugadores = useLocal((s) => s.jugadores);
  // Cambia al enchufar, al desenchufar y al cortarse un celular.
  useMandos((s) => s.lista);
  return sinControl(
    jugadores.map((j) => j.control),
    mandosConectados(),
  );
}
