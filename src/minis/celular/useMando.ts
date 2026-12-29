/** El celular conectado: su estado, lo que la pantalla le dice que muestre y quién es. */
import { create } from 'zustand';
import { SERVIDOR, VERSION } from '../../online/config';
import { entrarComoMando } from '../conexion/celular';
import type { Celular, EstadoDeCelular } from '../conexion/celular';
import { limpiarNombre } from '../conexion/mensajes';
import type { DeCelular, PersonajeParaElegir, Vista } from '../conexion/mensajes';

const GUARDADO = 'se-pudrio-todo:mando';

interface Perfil {
  id: string;
  nombre: string;
  personaje: string;
}
/** Sin `crypto.randomUUID`: en una página sin https, como al probar en casa, no está. */
const inventarId = () =>
  Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8)).join('');

function leerPerfil(): Perfil {
  try {
    const p = JSON.parse(localStorage.getItem(GUARDADO) ?? '{}') as Partial<Perfil>;
    if (typeof p.id === 'string' && p.id)
      return { id: p.id, nombre: limpiarNombre(p.nombre), personaje: String(p.personaje ?? '') };
  } catch {
    // Sin permiso para guardar (modo privado): se es uno nuevo en cada visita.
  }
  return { id: inventarId(), nombre: '', personaje: '' };
}
function guardar(p: Perfil): void {
  try {
    localStorage.setItem(GUARDADO, JSON.stringify(p));
  } catch {
    // Lo mismo.
  }
}

interface EstadoDeMando {
  perfil: Perfil;
  estado: EstadoDeCelular | 'libre';
  /** Por qué quedó afuera. */
  motivo: string;
  codigo: string;
  vista: Vista | null;
  personajes: readonly PersonajeParaElegir[];
  entrar: (codigo: string) => void;
  salir: () => void;
  enviar: (m: DeCelular) => void;
  mover: Celular['mover'];
  /** Lo que se toca en el joystick entero. */
  tocarPad: (que: (pad: Celular['pad']) => void) => void;
  soltar: () => void;
  despertar: () => void;
  presentarse: (que: Partial<Pick<Perfil, 'nombre' | 'personaje'>>) => void;
}

let celular: Celular | null = null;

export const useMando = create<EstadoDeMando>((set, get) => ({
  perfil: leerPerfil(),
  estado: 'libre',
  motivo: '',
  codigo: '',
  vista: null,
  personajes: [],
  entrar: (codigo) => {
    celular?.cerrar();
    guardar(get().perfil);
    set({ estado: 'entrando', motivo: '', codigo, vista: null });
    const mio = entrarComoMando(SERVIDOR, VERSION, codigo, () => get().perfil, {
      alCambiar: (estado, motivo = '') => {
        // Uno que ya se reemplazó no opina.
        if (celular === mio) set({ estado, motivo });
      },
      alMensaje: (m) => {
        if (celular !== mio) return;
        if (m.t === 'bienvenida') set({ personajes: m.personajes });
        else if (m.t === 'codigo') set({ codigo: m.codigo });
        else if (m.t === 'vibrar') navigator.vibrate?.(m.ms);
        else if (m.t === 'vista') {
          const { perfil } = get();
          // La pantalla le asignó un personaje.
          if (!perfil.personaje) {
            const con = { ...perfil, personaje: m.vista.personaje };
            guardar(con);
            set({ perfil: con });
          }
          set({ vista: m.vista });
        }
      },
    });
    celular = mio;
  },
  salir: () => {
    celular?.cerrar();
    celular = null;
    set({ estado: 'libre', motivo: '', vista: null });
  },
  enviar: (m) => celular?.enviar(m),
  mover: (que) => celular?.mover(que),
  tocarPad: (que) => {
    if (celular) que(celular.pad);
  },
  soltar: () => celular?.soltarTodo(),
  despertar: () => celular?.despertar(),
  presentarse: (que) => {
    const perfil = { ...get().perfil, ...que };
    guardar(perfil);
    set({ perfil });
    celular?.enviar({ t: 'perfil', nombre: perfil.nombre, personaje: perfil.personaje });
  },
}));
