/** La página que abre el QR: el celular como joystick. Qué muestra lo decide la pantalla (`vistas.ts`). */
import { useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { codigoDe, salaDeUrl } from '../../online/sala';
import { MAX_NOMBRE, limpiarNombre, linkDeMando, mandoDeUrl } from '../conexion/mensajes';
import type { Vista } from '../conexion/mensajes';
import { JUEGOS } from '../../juegos/registro';
import { linkCompleto } from '../../telefono';
import { Escaner } from './Escaner';
import { useHayEscaner } from './useHayEscaner';
import { Buscar } from './Buscar';
import { Escribir } from './Escribir';
import { Gesto } from './Gesto';
import { Joystick } from './Joystick';
import { Juegos } from './Juegos';
import { Lienzo } from './Lienzo';
import { Permiso } from './Permiso';
import { Elegir, Secreto } from './Secreto';
import { PadEntero } from './PadEntero';
import { usePantallaCompleta } from './usePantallaCompleta';
import { useDespierto } from './useDespierto';
import { useMando } from './useMando';
import { useSensor } from './useSensor';
import './celular.css';
import './sensores.css';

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

  // El que entró con el código o la cámara: si el navegador recarga la página, vuelve solo a la misma sala.
  const codigo = useMando((s) => (s.estado === 'adentro' ? s.codigo : ''));
  useEffect(() => {
    if (codigo) window.history.replaceState(null, '', linkDeMando(window.location.href, codigo));
  }, [codigo]);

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

/** El link que se manda para jugar online es para una compu: en el celular, sirve su código. */
const invitacion = (): string => {
  const { search = '' } = window.location;
  return new URLSearchParams(search).get('juego') === 'minis' ? salaDeUrl(search) : '';
};

/** Entrando, o afuera: con la cámara o el código. Es también lo que ve el que abre la web en un celular. */
export function Puerta() {
  const { estado, motivo, codigo: anterior, entrar } = useMando();
  const [invitado] = useState(invitacion);
  const [codigo, setCodigo] = useState(anterior || invitado);
  const [escaneando, setEscaneando] = useState(false);
  const [aviso, setAviso] = useState('');
  const hayEscaner = useHayEscaner();
  if (estado === 'entrando')
    return (
      <section className="celular-puerta" role="status">
        <h1>Entrando…</h1>
        <p>Sala {anterior}</p>
      </section>
    );
  if (escaneando)
    return (
      <Escaner
        alLeer={(leido) => {
          navigator.vibrate?.(60);
          setEscaneando(false);
          entrar(leido);
        }}
        alCerrar={(motivo = '') => {
          setAviso(motivo);
          setEscaneando(false);
        }}
      />
    );
  const probar = (e: FormEvent) => {
    e.preventDefault();
    if (codigo.length === 5) entrar(codigo);
  };
  const enLaCompu = JUEGOS.filter((j) => !j.enTelefono).map((j) => j.nombre);
  return (
    <section className="celular-puerta">
      <h1>Se pudrió todo</h1>
      {(aviso || motivo) && <p role="alert">{aviso || motivo}</p>}
      {invitado && (
        <p>
          <strong>Te invitaron a los mini juegos.</strong> Abrí este mismo link en una compu para
          verlos. Si ya los estás viendo en una pantalla, entrá con el código.
        </p>
      )}
      <p>
        Este celular es el <strong>joystick</strong>, para los mini juegos y para los demás. Abrí
        esta web en una compu, elegí Mini juegos o Conectar un celular y{' '}
        {hayEscaner ? 'escaneá el QR que aparece' : 'apuntale con la cámara al QR que aparece'}, o
        escribí su código.
      </p>
      {hayEscaner && (
        <button className="grande fuerte" onClick={() => setEscaneando(true)}>
          Escanear el QR
        </button>
      )}
      <form onSubmit={probar}>
        <label htmlFor="codigo">El código que está debajo del QR</label>
        <input
          id="codigo"
          value={codigo}
          onChange={(e) => setCodigo(codigoDe(e.target.value))}
          placeholder="CÓDIGO"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <button className={hayEscaner ? 'grande' : 'grande fuerte'} disabled={codigo.length !== 5}>
          Entrar con el código
        </button>
      </form>
      <p className="celular-otros">
        {enLaCompu.join(', ')}: se ven en la compu y los manejás desde acá.{' '}
        <a href={linkCompleto(window.location.href)}>Abrir todo acá igual</a> (va lento y hace falta
        un joystick).
      </p>
    </section>
  );
}

function Adentro({ vista }: { vista: Vista }) {
  const { enviar, salir } = useMando.getState();
  const { extra, paseo, aire } = vista;
  /** En la sala, si está caminando o mirando el menú. */
  const [camina, setCamina] = useState(false);
  const mando = vista.mando ?? (camina ? paseo : null);
  const { pad } = vista;
  // Con el joystick entero, Salir va solo en los menús: al lado de Pausa se tocaría sin querer.
  const jugando = !!mando || !!extra || pad?.mueve === 'palanca';
  const { completa, alternar, enIphone } = usePantallaCompleta();
  useSensor(vista.sensor);
  const eligiendo = !jugando && !pad ? vista.juegos : undefined;
  return (
    <>
      <header className="celular-arriba">
        <i className="celular-color" aria-hidden="true" />
        <div>
          <h1>{vista.titulo || (vista.nombre ?? '')}</h1>
          {vista.detalle && <p>{vista.detalle}</p>}
        </div>
        {alternar && (
          <button
            className="celular-salir celular-completa"
            aria-label={completa ? 'Salir de pantalla completa' : 'Pantalla completa'}
            onClick={alternar}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d={
                  completa
                    ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'
                    : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
                }
              />
            </svg>
          </button>
        )}
        {jugando && !vista.mando && paseo && (
          <button className="celular-salir" onClick={() => setCamina(false)}>
            Menú
          </button>
        )}
        {!jugando && (
          <button className="celular-salir" onClick={salir}>
            Salir
          </button>
        )}
      </header>
      {aire !== null && (
        <div className={`celular-aire ${aire <= 3 ? 'poco' : ''}`} aria-label="Aire">
          <i style={{ transform: `scaleX(${aire / 10})` }} />
        </div>
      )}
      {mando && vista.emotes.length > 0 && (
        <div className="celular-emotes" role="group" aria-label="Emotes">
          {vista.emotes.map((a) => (
            <button
              key={a.id}
              className={a.fuerte ? 'fuerte' : ''}
              onClick={() => {
                navigator.vibrate?.(12);
                enviar({ t: 'accion', id: a.id });
              }}
            >
              {a.texto}
            </button>
          ))}
        </div>
      )}
      {extra?.tipo === 'color' && <Buscar extra={extra} />}
      {extra?.tipo === 'secreto' && <Secreto extra={extra} />}
      {extra?.tipo === 'elegir' && (
        <Elegir key={extra.turno} extra={extra} alElegir={(id) => enviar({ t: 'accion', id })} />
      )}
      {mando?.gesto ? (
        <Gesto mando={mando} />
      ) : (
        // Buscando con la cámara no hay nada que apretar: que la imagen use todo el lugar.
        mando && (!extra || mando.a) && <Joystick mando={mando} />
      )}
      {extra?.tipo === 'lienzo' && <Lienzo key={extra.turno} extra={extra} />}
      {extra?.tipo === 'escribir' && <Escribir key={extra.turno} />}
      {pad && <PadEntero key={pad.id} pad={pad} />}
      {eligiendo && <Juegos juegos={eligiendo} acciones={vista.acciones} />}
      {!jugando && !pad && !eligiendo && (
        <div className="celular-menu">
          {vista.sensor && <Permiso sensor={vista.sensor} />}
          {vista.elegir && <Perfil />}
          {paseo && (
            <button className="grande" onClick={() => setCamina(true)}>
              Caminar por la sala
            </button>
          )}
          {enIphone && (
            <p className="celular-otros">
              Para jugar en pantalla completa en el iPhone: Compartir, Agregar a inicio, y entrá
              desde ese ícono.
            </p>
          )}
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
