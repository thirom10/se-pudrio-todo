/** La sala: el QR, quiénes entraron y a qué se va a jugar. */
import { useState } from 'react';
import { sonarEfecto } from '../../audio/blips';
import { useJuego } from '../../juegos/estado';
import { Fila } from '../../ui/Fila';
import { Opcion } from '../../ui/Opcion';
import { Radio } from '../../ui/Radio';
import { useFlechas } from '../../ui/useFlechas';
import { CPU, compuPrivada, enLinea, jefeDe, juegaElTeclado, useMinis } from '../estado';
import { nombreDeCpu } from '../vistas';
import { ElegirJuegos } from './ElegirJuegos';
import { Entrada, Gente, Logo } from './comunes';
import { Invitar } from './Online';

const TECLADO = [
  ['no', 'Solo los demás'],
  ['si', 'Juega uno acá'],
] as const;
/** De esto depende si en esta pantalla se puede mostrar la palabra del que juega acá. */
const MIRADA = [
  ['si', 'La veo solo yo'],
  ['no', 'La vemos varios'],
] as const;

export function Sala() {
  const [hoja, setHoja] = useState<'musica' | 'online' | null>(null);
  const eligiendo = useMinis((s) => s.fase === 'sala' && s.eligiendo);
  const volver = () => {
    if (eligiendo) useMinis.getState().elegirJuegos(false);
    else if (hoja) setHoja(null);
    else useJuego.getState().salir();
  };
  useFlechas(volver);
  const abriendo = useMinis((s) => s.fase === 'abriendo');
  return (
    <div className="menu-arcade garage minis-sala">
      <Logo chico={hoja !== null || eligiendo} />
      {eligiendo ? (
        <>
          <ElegirJuegos />
          <Gente />
        </>
      ) : hoja === 'online' && !abriendo ? (
        <>
          <Invitar volver={volver} />
          <Entrada />
          <Gente />
        </>
      ) : hoja === 'musica' ? (
        <section className="menu-hoja" aria-label="Música">
          <h2>Música</h2>
          <Radio />
          <button className="secundario" onClick={volver}>
            Volver <kbd>Esc</kbd>
          </button>
        </section>
      ) : abriendo ? (
        <Abriendo />
      ) : (
        <>
          <Menu abrirHoja={setHoja} />
          <Entrada />
          <Gente />
        </>
      )}
    </div>
  );
}

function Abriendo() {
  const error = useMinis((s) => s.error);
  const { abrir } = useMinis.getState();
  return (
    <section className="menu-hoja">
      {error ? (
        <>
          <p className="online-aviso" role="alert">
            {error}
          </p>
          <button autoFocus onClick={() => void abrir()}>
            Probar de nuevo
          </button>
          <button className="secundario" onClick={() => useJuego.getState().salir()}>
            Volver <kbd>Esc</kbd>
          </button>
        </>
      ) : (
        <p className="online-estado" role="status">
          Abriendo la sala…
        </p>
      )}
    </section>
  );
}

function Menu({ abrirHoja }: { abrirHoja: (cual: 'musica' | 'online') => void }) {
  const cpu = useMinis((s) => s.cpu);
  const solos = useMinis((s) => jefeDe(s.jugadores) === null && !enLinea(s));
  const teclado = useMinis(juegaElTeclado);
  const online = useMinis(enLinea);
  const privada = useMinis(compuPrivada);
  const { elegir, elegirJuegos, renovar } = useMinis.getState();
  return (
    <nav className="menu-lista" aria-label="Mini juegos">
      <Opcion
        foco
        detalle={solos ? 'Con el teclado, contra la CPU' : 'Elegís los juegos y arranca'}
        onClick={() => {
          sonarEfecto('menu_elegir');
          elegirJuegos(true);
        }}
      >
        Empezar
      </Opcion>
      <Fila
        nombre="CPU"
        valor={String(cpu)}
        opciones={CPU.map((n) => [String(n), nombreDeCpu(n)] as const)}
        alElegir={(v) => elegir({ cpu: Number(v) })}
      />
      {!solos && (
        <Fila
          nombre="Teclado"
          valor={teclado ? 'si' : 'no'}
          opciones={TECLADO}
          alElegir={(v) => elegir({ conTeclado: v === 'si' })}
        />
      )}
      {online && teclado && (
        <Fila
          nombre="Esta pantalla"
          valor={privada ? 'si' : 'no'}
          opciones={MIRADA}
          alElegir={(v) => elegir({ privada: v === 'si' })}
        />
      )}
      <Opcion
        detalle="Cada uno en su casa, viendo todo en su compu"
        onClick={() => abrirHoja('online')}
      >
        Jugar online
      </Opcion>
      <Opcion detalle="Si el QR no anda más" onClick={() => void renovar()}>
        Cambiar el código
      </Opcion>
      <Opcion detalle="Radio y volumen" onClick={() => abrirHoja('musica')}>
        Música
      </Opcion>
      <Opcion detalle="Volver a elegir a qué jugar" onClick={() => useJuego.getState().salir()}>
        Cambiar de juego
      </Opcion>
    </nav>
  );
}
