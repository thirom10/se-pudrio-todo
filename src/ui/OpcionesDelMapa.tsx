/**
 * Rounds y tiempo, encima de la lista de mapas. Los controles los lleva `SelectorMapa.tsx`, que es el que
 * sabe qué se está manejando; acá se dibuja y se atiende al mouse.
 */
import { detalleRounds, detalleTiempo, NOMBRE_ROUNDS, NOMBRE_TIEMPO } from './opciones';
import type { FilaDeOpciones, OpcionesDePelea, Rounds, Tiempo } from './opciones';

export function OpcionesDelMapa({
  fila,
  opciones,
  peleadores,
  alPararse,
  alElegir,
  cerrar,
}: {
  /** El renglón donde está parado el cursor. */
  fila: FilaDeOpciones;
  opciones: OpcionesDePelea;
  peleadores: number;
  alPararse: (fila: FilaDeOpciones) => void;
  alElegir: (opciones: OpcionesDePelea) => void;
  cerrar: () => void;
}) {
  const { rounds, tiempo } = opciones;
  return (
    <div className="mapa-opciones" role="dialog" aria-label="Opciones de la pelea">
      <Renglon
        nombre="Rounds"
        nombres={NOMBRE_ROUNDS}
        valor={rounds}
        detalle={detalleRounds(rounds)}
        elegido={fila === 'rounds'}
        alPararse={() => alPararse('rounds')}
        alElegir={(v: Rounds) => alElegir({ ...opciones, rounds: v })}
      />
      <Renglon
        nombre="Tiempo"
        nombres={NOMBRE_TIEMPO}
        valor={tiempo}
        detalle={detalleTiempo(tiempo, peleadores)}
        elegido={fila === 'tiempo'}
        alPararse={() => alPararse('tiempo')}
        alElegir={(v: Tiempo) => alElegir({ ...opciones, tiempo: v })}
      />
      <button type="button" tabIndex={-1} onClick={cerrar}>
        Listo
      </button>
    </div>
  );
}

function Renglon<T extends string>({
  nombre,
  nombres,
  valor,
  detalle,
  elegido,
  alPararse,
  alElegir,
}: {
  nombre: string;
  nombres: Readonly<Record<T, string>>;
  valor: T;
  detalle: string;
  elegido: boolean;
  alPararse: () => void;
  alElegir: (v: T) => void;
}) {
  return (
    <section className={elegido ? 'elegido' : ''} onMouseEnter={alPararse}>
      <h3>{nombre}</h3>
      <div className="mapa-botonera" role="radiogroup" aria-label={nombre}>
        {(Object.keys(nombres) as T[]).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            tabIndex={-1}
            aria-checked={v === valor}
            onClick={() => v !== valor && alElegir(v)}
          >
            {nombres[v]}
          </button>
        ))}
      </div>
      <p aria-live="polite">{detalle}</p>
    </section>
  );
}
