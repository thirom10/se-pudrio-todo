/**
 * Una sola sala de celulares para toda la página. La abre el primero que la necesita: los mini juegos, con su
 * sala, o «Conectar un celular», que los usa de joystick en los demás juegos (`src/celulares`). Cuando se pasa
 * de uno al otro, los celulares siguen conectados y solo cambia lo que muestran: nadie vuelve a escanear nada.
 */
import { abrirMesa } from './mesa';
import type { Mesa, OidoDeMesa, PerfilDeMesa } from './mesa';

/** Alguien que está en la sala, para contárselo al que la recibe. */
interface Presente extends PerfilDeMesa {
  conectado: boolean;
}

interface Compartida {
  real: Mesa;
  duenio: OidoDeMesa;
  gente: Map<string, Presente>;
}

/** El que se queda con los celulares cuando los mini juegos terminan. */
export interface Heredero {
  oido: OidoDeMesa;
  /** Los mini juegos se los llevaron. */
  alPrestar: () => void;
  /** Volvieron, y con esto se les habla. */
  alRecibir: (mesa: Mesa) => void;
}

let actual: Compartida | null = null;
let heredero: Heredero | null = null;

/** Mientras la página esté abierta, al terminar los mini juegos los celulares son de `quien`. */
export function heredarMesa(quien: Heredero): () => void {
  heredero = quien;
  return () => {
    if (heredero === quien) heredero = null;
  };
}

/** Usa la sala que haya, con los que ya entraron, o abre una. El `oido` pasa a ser el que manda. */
export async function tomarMesa(
  servidor: string,
  version: string,
  oido: OidoDeMesa,
): Promise<Mesa> {
  if (actual) {
    const c = actual;
    if (c.duenio !== oido && c.duenio === heredero?.oido) heredero.alPrestar();
    pasarA(c, oido);
    return fachada(c, oido);
  }
  const gente: Compartida['gente'] = new Map();
  let c: Compartida | null = null;
  const real = await abrirMesa(servidor, version, {
    get conPantallas() {
      return !!c?.duenio.conPantallas;
    },
    alEntrar: (id, perfil) => {
      if (!c?.duenio.alEntrar(id, perfil)) return false;
      gente.set(id, { ...perfil, conectado: gente.get(id)?.conectado ?? false });
      return true;
    },
    alMensaje: (id, m) => {
      const quien = gente.get(id);
      if (quien && m.t === 'perfil')
        Object.assign(quien, { nombre: m.nombre, personaje: m.personaje });
      if (m.t === 'chau') gente.delete(id);
      c?.duenio.alMensaje(id, m);
    },
    alCambiar: (id, conectado) => {
      const quien = gente.get(id);
      if (quien) quien.conectado = conectado;
      c?.duenio.alCambiar(id, conectado);
    },
  });
  c = { real, duenio: oido, gente };
  actual ??= c;
  return fachada(c, oido);
}

/** El nuevo dueño se entera de quiénes están, apenas termina de recibir la mesa. */
function pasarA(c: Compartida, oido: OidoDeMesa): void {
  c.duenio = oido;
  // Las otras compus venían a ver los mini juegos: de joystick no sirven.
  if (!oido.conPantallas)
    for (const [id, p] of [...c.gente]) {
      if (!p.pantalla) continue;
      c.gente.delete(id);
      c.real.echar(id);
    }
  setTimeout(() => {
    if (c.duenio !== oido) return;
    for (const [id, p] of [...c.gente]) {
      if (!oido.alEntrar(id, p)) c.gente.delete(id);
      else if (p.conectado) oido.alCambiar(id, true);
    }
  });
}

function fachada(c: Compartida, oido: OidoDeMesa): Mesa {
  const { real } = c;
  return {
    get codigo() {
      return real.codigo;
    },
    enviar: real.enviar,
    enviarRapido: real.enviarRapido,
    pantallas: real.pantallas,
    echar: real.echar,
    leer: real.leer,
    leerPad: real.leerPad,
    padUsado: real.padUsado,
    olvidarToques: real.olvidarToques,
    renovar: real.renovar,
    cerrar: () => {
      // Ya es de otro: no es suya para cerrar.
      if (c.duenio !== oido) return;
      const siguen = [...c.gente.values()].some((p) => p.conectado && !p.pantalla);
      if (heredero && heredero.oido !== oido && siguen && actual === c) {
        pasarA(c, heredero.oido);
        heredero.alRecibir(fachada(c, heredero.oido));
        return;
      }
      if (actual === c) actual = null;
      real.cerrar();
    },
  };
}
