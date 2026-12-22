/** Volumen de la música y de los efectos (los subtítulos no cambian). Se recuerda en el navegador. */
import { useState } from 'react';
import { sonarEfecto } from '../audio/blips';
import { fijarVolumen, volumenes } from '../audio/mezcla';
import type { Volumenes } from '../audio/mezcla';

const CANALES: readonly (readonly [keyof Volumenes, string])[] = [
  ['musica', 'Música'],
  ['efectos', 'Efectos'],
];

export function Volumen() {
  const [v, setV] = useState(volumenes);
  return (
    <div className="volumen">
      {CANALES.map(([canal, nombre]) => (
        <label key={canal}>
          {nombre}
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(v[canal] * 100)}
            onChange={(e) => {
              fijarVolumen(canal, Number(e.target.value) / 100);
              setV(volumenes());
            }}
            // Al soltar, un golpe de muestra para calcular el volumen.
            onPointerUp={() => canal === 'efectos' && sonarEfecto('golpe')}
          />
        </label>
      ))}
    </div>
  );
}
