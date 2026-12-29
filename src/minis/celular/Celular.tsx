/** La página que abre el QR: el celular como joystick. Qué muestra lo decide la pantalla (`vistas.ts`). */
import { useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { codigoDe } from '../../online/sala';
import { MAX_NOMBRE, limpiarNombre, mandoDeUrl } from '../conexion/mensajes';
import type { Vista } from '../conexion/mensajes';
import { Escribir } from './Escribir';
import { Joystick } from './Joystick';
import { Lienzo } from './Lienzo';
import { useDespierto } from './useDespierto';
import { useMando } from './useMando';
import './celular.css';

export function Celular() {
  const estado = useMando((s) => s.estado);
  const vista = useMando((s) => s.vista);
  const color = vista?.color ?? '#ff7b39';
  useDespierto(estado === 'adentro' || estado === 'volviendo');
  useEffect(() => {
    document.title = 'Joystick · Se Pudrió Todo';
    // Que dos toques rápidos no hagan zoom en plena partida.
    document
      .querySelector('meta[name="viewport"]')
      ?.setAttribute(
        'content',
        'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover',
      );
    const codigo = mandoDeUrl(window.location.search);
    if (codigo) useMando.getState().entrar(codigo);
    const alVolver = () => {
      const { despertar, soltar } = useMando.getState();
      if (document.hidden) soltar();
      else despertar();
    };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', alVolver);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', alVolver);
      useMando.getState().salir();
    };
  }, []);

  const conSala = vista && (estado === 'adentro' || estado === 'volviendo');
  return (
    <main className="celular" style={{ '--color': color } as CSSProperties}>
      {conSala ? <Adentro vista={vista} /> : <Puerta />}
      {estado === 'volviendo' && (
        <div className="celular-tapa" role="status">
          <strong>Volviendo a entrar…</strong>
          <span>Si no vuelve, fijate que tengas wifi.</span>
        </div>
      )}
    </main>
  );
}

/** Entrando, o afuera: con el código a mano por si el QR falló. */
function Puerta() {
  const { estado, motivo, codigo: anterior, entrar } = useMando();
  const [codigo, setCodigo] = useState(anterior);
  if (estado === 'entrando')
    return (
      <section className="celular-puerta" role="status">
        <h1>Entrando…</h1>
        <p>Sala {anterior}</p>
      </section>
    );
  const probar = (e: FormEvent) => {
    e.preventDefault();
    if (codigo.length === 5) entrar(codigo);
  };
  return (
    <section className="celular-puerta">
      <h1>Se pudrió todo</h1>
      {motivo && <p role="alert">{motivo}</p>}
      <form onSubmit={probar}>
        <label htmlFor="codigo">El código que está al lado del QR</label>
        <input
          id="codigo"
          value={codigo}
          onChange={(e) => setCodigo(codigoDe(e.target.value))}
          placeholder="CÓDIGO"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <button className="grande fuerte" disabled={codigo.length !== 5}>
          Entrar
        </button>
      </form>
    </section>
  );
}

function Adentro({ vista }: { vista: Vista }) {
  const { enviar, salir } = useMando.getState();
  const { mando, extra } = vista;
  const jugando = !!mando || !!extra;
  return (
    <>
      <header className="celular-arriba">
        <i className="celular-color" aria-hidden="true" />
        <div>
          <h1>{vista.titulo || (vista.nombre ?? '')}</h1>
          {vista.detalle && <p>{vista.detalle}</p>}
        </div>
        {!jugando && (
          <button className="celular-salir" onClick={salir}>
            Salir
          </button>
        )}
      </header>
      {mando && <Joystick mando={mando} />}
      {extra?.tipo === 'lienzo' && <Lienzo key={extra.turno} extra={extra} />}
      {extra?.tipo === 'escribir' && <Escribir key={extra.turno} />}
      {!jugando && (
        <div className="celular-menu">
          {vista.elegir && <Perfil />}
          <div className="celular-acciones">
            {vista.acciones.map((a) => (
              <button
                key={a.id}
                className={a.fuerte ? 'grande fuerte' : 'grande'}
                onClick={() => {
                  navigator.vibrate?.(15);
                  enviar({ t: 'accion', id: a.id });
                }}
              >
                {a.texto}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Perfil() {
  const perfil = useMando((s) => s.perfil);
  const personajes = useMando((s) => s.personajes);
  const { presentarse } = useMando.getState();
  return (
    <div className="celular-perfil">
      <label htmlFor="nombre">Cómo te dicen</label>
      <input
        id="nombre"
        value={perfil.nombre}
        maxLength={MAX_NOMBRE}
        onChange={(e) => presentarse({ nombre: limpiarNombre(e.target.value) })}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        enterKeyHint="done"
        placeholder="Tu nombre"
        autoComplete="off"
        spellCheck={false}
      />
      <div className="celular-personajes" role="radiogroup" aria-label="Personaje">
        {personajes.map((p) => (
          <button
            key={p.id}
            role="radio"
            aria-checked={p.id === perfil.personaje}
            style={{ '--suyo': p.color } as CSSProperties}
            onClick={() => presentarse({ personaje: p.id })}
          >
            {p.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}
