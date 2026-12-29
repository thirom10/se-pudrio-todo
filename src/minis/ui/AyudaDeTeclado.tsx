/** Para el que juega en esta compu: lo que en el celular dice cada botón, acá con su tecla. */
import type { Mando } from '../mando';
import { TECLA_DE } from '../teclado';

export function AyudaDeTeclado({ mando }: { mando: Mando | null }) {
  if (!mando) return null;
  return (
    <p className="minis-teclas">
      {mando.palanca && (
        <span>
          <kbd>WASD</kbd> o flechas: mover
        </span>
      )}
      {(['a', 'b'] as const).map(
        (b) =>
          mando[b] && (
            <span key={b}>
              <kbd>{TECLA_DE[b]}</kbd> {mando[b]}
            </span>
          ),
      )}
    </p>
  );
}
