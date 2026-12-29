/** Donde se camina sin jugar a nada: la sala mientras se espera, y el podio con su foto. */
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Obra } from '../../carreras/escena/obra';
import { obtenerPersonaje } from '../../characters/registro';
import { poseEscena } from '../../scenes/poses';
import { vestir } from '../../ui/flujo';
import { emotesDe } from '../emotes';
import { nombreDe, useMinis } from '../estado';
import { PATIO, QUIETUD, TARIMAS } from '../motor/patio';
import type { Invitado, Patio } from '../motor/patio';
import { cuarto, pasoDe } from './ayudas';
import { Camara, Decorado, Efectos, Uno } from './comunes';
import type { Persona } from './comunes';
import { animoDe, llorar, tirado } from './festejos';
import { EMPUJA, SALTA, cae, cargando, tropieza } from './poses';
import { Sueltos } from './sueltos';

const adornos = (o: Obra): void => {
  // Guirnalda de luces contra la pared.
  for (let k = 0; k < 25; k++) {
    const x = (k - 12) * 0.72;
    o.bocha(
      [x, 3.95 - Math.cos(k * 1.05) * 0.16, -3.2],
      0.1,
      ['#ffc83a', '#ff7b39', '#46d3c8'][k % 3]!,
    );
  }
  for (const s of [-1, 1]) {
    o.cilindro([s * 5.9, 0.35, -2.9], 0.3, 0.24, 0.7, '#8a4b32', 14);
    o.bocha([s * 5.9, 1.2, -2.9], [0.6, 0.75, 0.6], '#3d8a4a');
  }
};
const sala = (o: Obra): void => {
  cuarto(o, 7, -3.4, '#a07a55');
  o.caja([0, 0.006, -0.1], [PATIO.x * 2, 0.02, PATIO.z * 2], '#3f7f8c');
  o.caja([0, 0.012, -0.1], [PATIO.x * 2 - 0.5, 0.02, PATIO.z * 2 - 0.5], '#4f97a3');
  adornos(o);
};
/** Oro, plata y bronce, en el orden de `TARIMAS`. */
const METALES = ['#ffc83a', '#c9d3e0', '#cf8648'];
const podio = (o: Obra): void => {
  cuarto(o, 7, -3.4, '#3b3560');
  o.cilindro([0, 0.006, 0.2], 5.6, 5.6, 0.02, '#54498a', 48);
  o.cilindro([0, 0.012, 0.2], 5.2, 5.2, 0.02, '#463d75', 48);
  adornos(o);
  TARIMAS.forEach((t, k) => {
    o.bloque([t.x, 0, t.z], [t.mx * 2, t.alto - 0.1, t.mz * 2], '#e9e4d8');
    o.bloque([t.x, t.alto - 0.1, t.z], [t.mx * 2 + 0.06, 0.1, t.mz * 2 + 0.06], METALES[k]!);
    // El número, a rayitas: uno, dos o tres.
    for (let n = 0; n <= k; n++)
      o.caja(
        [t.x + (n - k / 2) * 0.2, (t.alto - 0.1) / 2, t.z + t.mz + 0.01],
        [0.1, Math.min(0.4, t.alto * 0.55), 0.03],
        METALES[k]!,
      );
  });
};

/** Lo que hace según lo que está tocando; `null`, está quieto. */
function moverse(
  c: Invitado,
  personaje: string,
  t: number,
): Omit<Persona, 'x' | 'z' | 'rumbo'> | null {
  if (c.loTiene)
    // Acostado arriba del otro, pataleando.
    return { pose: cae(t), vuelco: -1.45, rapidez: 30, aro: null };
  if (c.vuela) return { pose: cae(t), vuelco: -1.45 - t * 9, rapidez: 30, aro: null };
  if (c.tumbado > 0)
    return c.tumbado > 26
      ? { pose: tropieza(t), rapidez: 34 }
      : { pose: poseEscena('ko', t), caida: 10 };
  if (c.empuja > 0 || c.lanzo > 0) return { pose: EMPUJA, rapidez: 40 };
  if (c.tiene) return { pose: cargando(pasoDe(c, t)), rapidez: 24 };
  const emote = c.emote && emotesDe(personaje)[c.emote.cual];
  if (emote) return { pose: {}, emote: { id: emote.id, lleva: c.emote!.hace / 60 } };
  if (c.vy > 0.1 || c.vy < -3) return { pose: SALTA, rapidez: 26 };
  if (Math.hypot(c.vx, c.vz) > 0.35) return { pose: pasoDe(c, t) };
  return c.quieto < QUIETUD ? { pose: poseEscena('stand', t) } : null;
}
const donde = (p: Patio, i: number) => p.gente[i] ?? { x: 0, z: 0 };

export function EscenaDeSala() {
  const jugadores = useMinis((s) => s.jugadores);
  const fichas = vestir([jugadores.map((j) => obtenerPersonaje(j.personaje)!), []])[0];
  return (
    <>
      <Decorado armar={sala} />
      {jugadores.map((j, i) => (
        <Uno
          key={j.id}
          i={i}
          ficha={fichas[i]!}
          nombre={nombreDe(j)}
          color={j.color}
          piso={0}
          leer={(t) => {
            const c = useMinis.getState().patio.gente.find((x) => x.id === j.id);
            if (!c) return null;
            const base = { x: c.x, y: c.y, z: c.z, rumbo: c.rumbo };
            const hace = moverse(c, j.personaje, t);
            if (hace) return { ...base, ...hace };
            const que = !j.conectado ? 'sit' : Math.floor(t / 3 + i) % 4 ? 'stand' : 'wave';
            return {
              ...base,
              rumbo: 0,
              pose: poseEscena(que, t + i),
              tizne: j.conectado ? 0 : 0.6,
            };
          }}
        />
      ))}
      <Sueltos />
      <Efectos<Patio> donde={donde} />
      <Camara centro={[0, 1.5, -0.2]} medioX={6.6} medioZ={1.6} grados={14} />
    </>
  );
}

export function EscenaDePodio() {
  const participantes = useMinis((s) => s.participantes);
  const fichas = useMinis((s) => s.fichas);
  const numero = useMinis((s) => s.numero);
  return (
    <>
      <Decorado armar={podio} />
      {participantes.map((p, i) =>
        fichas[i] ? (
          <Uno
            key={`${numero}-${p.id}`}
            i={i}
            ficha={fichas[i]}
            nombre={p.nombre}
            color={p.color}
            piso={0}
            leer={(t) => {
              const { patio, puestos } = useMinis.getState();
              const c = patio.gente[i];
              if (!c) return null;
              // Arriba de la tarima, el aro del piso quedaría adentro.
              const base = {
                x: c.x,
                y: c.y,
                z: c.z,
                rumbo: c.rumbo,
                ...(c.y > 0.2 ? { aro: null } : {}),
              };
              const hace = moverse(c, p.personaje, t);
              if (hace) return { ...base, ...hace };
              const animo = animoDe(puestos[i] ?? 1, Math.max(...puestos));
              if (animo === 'festeja') return { ...base, rumbo: 0, pose: {}, festeja: true };
              return animo === 'llora'
                ? { ...base, rumbo: 0, pose: llorar(t + i) }
                : { ...base, rumbo: 0.5, pose: tirado(t + i), caida: 10 };
            }}
          />
        ) : null,
      )}
      <Sueltos />
      <Efectos<Patio> donde={donde} />
      <Camara centro={[0, 1.35, -0.3]} medioX={4.7} medioZ={1.7} grados={13} />
      <Fotografo />
    </>
  );
}

const ANCHO_DE_LA_FOTO = 960;
/** Cuando el contador llega a cero, guarda lo que se está viendo. Después del posproceso, en el mismo cuadro. */
function Fotografo() {
  const gl = useThree((s) => s.gl);
  const lista = useRef(false);
  useFrame(() => {
    const { fase, falta, guardarFoto } = useMinis.getState();
    if (lista.current || fase !== 'festejo' || falta > 0) return;
    lista.current = true;
    try {
      const pantalla = gl.domElement;
      const chica = document.createElement('canvas');
      chica.width = Math.min(ANCHO_DE_LA_FOTO, pantalla.width);
      chica.height = Math.round((chica.width * pantalla.height) / pantalla.width);
      chica.getContext('2d')!.drawImage(pantalla, 0, 0, chica.width, chica.height);
      guardarFoto(chica.toDataURL('image/jpeg', 0.86));
    } catch {
      // Sin foto: el juego sigue solo.
    }
  }, 2);
  return null;
}
