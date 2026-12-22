/** Mini radio del menú y la pausa: elegir estación, sumar música propia y el volumen. */
import { useEffect, useId } from 'react';
import { APAGADA, AZAR, dialDe, useRadio } from '../audio/radio';
import { Volumen } from './Volumen';

export function Radio() {
  const { id, propias, aviso, sintonizar, mover, prender, cargar, agregar, borrar } = useRadio();
  const entrada = useId();
  useEffect(() => void cargar(), [cargar]);
  const dial = dialDe(propias);
  const apagada = id === APAGADA;
  const actual = dial.find((s) => s.id === id);
  return (
    <section className="radio" aria-label="Radio">
      <div className="radio-frente">
        <button className="secundario" aria-label="Estación anterior" onClick={() => mover(-1)}>
          ◀
        </button>
        <div className={`radio-visor ${apagada ? 'apagado' : ''}`} aria-live="polite">
          <span className="radio-dial">{apagada ? '--.-' : (actual?.dial ?? '…')}</span>
          <span className="radio-texto">
            <strong>{apagada ? 'Radio apagada' : (actual?.nombre ?? 'Sintonizando…')}</strong>
            <small>{apagada ? 'Sin música' : actual?.detalle}</small>
          </span>
          <span className="radio-barras" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
        <button className="secundario" aria-label="Estación siguiente" onClick={() => mover(1)}>
          ▶
        </button>
      </div>
      <div className="radio-teclas">
        <select
          aria-label="Elegir música"
          value={apagada ? '' : id}
          onChange={(e) => sintonizar(e.target.value)}
        >
          {apagada && <option value="">Elegir música…</option>}
          {dial.map((s) => (
            <option key={s.id} value={s.id}>
              {s.id === AZAR ? s.nombre : `${s.nombre} (${s.detalle})`}
            </option>
          ))}
        </select>
        <button className="secundario" onClick={prender}>
          {apagada ? 'Prender' : 'Apagar'}
        </button>
        <label className="radio-archivo" htmlFor={entrada}>
          + Tu música
          <input
            id={entrada}
            type="file"
            accept="audio/*,.mp3,.ogg,.wav,.m4a,.flac,.opus"
            multiple
            onChange={(e) => {
              const archivos = [...(e.target.files ?? [])];
              e.target.value = '';
              if (archivos.length) void agregar(archivos);
            }}
          />
        </label>
        {propias.some((p) => p.id === id) && (
          <button className="secundario" onClick={() => void borrar(id)}>
            Quitar
          </button>
        )}
      </div>
      {aviso && (
        <p className="radio-aviso" role="alert">
          {aviso}
        </p>
      )}
      <Volumen />
    </section>
  );
}
