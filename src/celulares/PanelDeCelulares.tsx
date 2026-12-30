/** «Conectar un celular»: la hoja con el QR, que se abre arriba de cualquier menú o de la pausa. */
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { sonarEfecto } from '../audio/blips';
import { linkDeMando } from '../minis/conexion/mensajes';
import { Qr } from '../minis/ui/Qr';
import { Opcion } from '../ui/Opcion';
import { moverFoco } from '../ui/useMandoMenu';
import { recibirDeMinis, useCelulares } from './estado';
import './celulares.css';

const abrir = () => {
  sonarEfecto('menu_elegir');
  useCelulares.getState().abrirPanel();
};
const cuantos = (n: number): string =>
  n === 0 ? 'Conectar un celular' : n === 1 ? '1 celular conectado' : `${n} celulares conectados`;

/** El renglón de los menús. */
export function OpcionDeCelular() {
  const n = useCelulares((s) => s.lista.length);
  return (
    <Opcion
      detalle={
        n ? 'Conectar otro, o ver cuáles están' : 'Usalo de joystick: escaneás un QR y listo'
      }
      onClick={abrir}
    >
      {cuantos(n)}
    </Opcion>
  );
}
/** El botón de la pausa. */
export function BotonDeCelular() {
  const n = useCelulares((s) => s.lista.length);
  return (
    <button className="secundario" onClick={abrir}>
      {cuantos(n)}
    </button>
  );
}

/** Abierto así, un celular no llega a esta compu. */
const soloAca = (): boolean => ['localhost', '127.0.0.1'].includes(window.location.hostname);

/** Va una sola vez, arriba de todo (`App.tsx`). */
export function PanelDeCelulares() {
  useEffect(recibirDeMinis, []);
  return useCelulares((s) => s.panel) ? <Hoja /> : null;
}

function Hoja() {
  const { sala, codigo, error, lista } = useCelulares();
  const { cerrarPanel, abrir, renovar } = useCelulares.getState();
  /** Dónde estaba el foco, para dejarlo ahí al cerrar. */
  const [venia] = useState(() => (typeof document === 'undefined' ? null : document.activeElement));
  useEffect(() => {
    // Lo de abajo sigue escuchando el teclado: mientras está esto, las teclas son de esta hoja.
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopImmediatePropagation();
      const paso = ['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD'].includes(e.code)
        ? 1
        : ['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA'].includes(e.code)
          ? -1
          : 0;
      if (paso) {
        e.preventDefault();
        moverFoco(paso);
      } else if (e.code === 'Escape' && !e.repeat) cerrarPanel();
    };
    window.addEventListener('keydown', tecla, true);
    return () => {
      window.removeEventListener('keydown', tecla, true);
      if (venia instanceof HTMLElement) venia.focus();
    };
  }, [cerrarPanel, venia]);
  const pagina = typeof window === 'undefined' ? 'https://juego.test/' : window.location.href;
  return (
    <div className="celulares-tapa" data-encima="">
      <section className="panel celulares-hoja" role="dialog" aria-label="Conectar un celular">
        <h2>El celular como joystick</h2>
        {sala === 'abierta' ? (
          <div className="celulares-entrada">
            <Qr texto={linkDeMando(pagina, codigo)} />
            <div>
              <p>
                Escaneá el QR, o entrá a esta web desde el celular y poné{' '}
                <strong className="online-codigo">{codigo}</strong>
              </p>
              {lista.length > 0 ? (
                <ul className="sala-gente" aria-label="Celulares conectados">
                  {lista.map((c, i) => (
                    <li key={c.id} style={{ '--acento': c.color } as CSSProperties}>
                      <strong>{c.nombre}</strong>
                      <small>{c.conectado ? `Joystick ${i + 1}` : 'Se cortó: esperando…'}</small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="nota">Todavía no entró ninguno.</p>
              )}
              <p className="nota">
                En Peleas, con 2 jugadores, cada uno usa el suyo. En los demás juegos, cada uno
                tiene su parte de la pantalla entrando por «Varios en esta compu»; si no, manejan
                todos al mismo.
              </p>
              {soloAca() && (
                <p className="nota" role="alert">
                  Abriste el juego como localhost y los celulares no llegan ahí. Se prueba con{' '}
                  <code>npm run celulares</code>.
                </p>
              )}
            </div>
          </div>
        ) : (
          <p role="status">{error ?? 'Abriendo la sala…'}</p>
        )}
        {error && sala === 'abierta' && <p role="alert">{error}</p>}
        <div className="resultados-botones">
          <button autoFocus onClick={cerrarPanel}>
            {lista.length > 0 ? 'Listo' : 'Volver'} <kbd>Esc</kbd>
          </button>
          {sala === 'abierta' && (
            <button className="secundario" onClick={() => void renovar()}>
              Cambiar el código
            </button>
          )}
          {sala === 'cerrada' && (
            <button className="secundario" onClick={() => void abrir()}>
              Probar de nuevo
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
