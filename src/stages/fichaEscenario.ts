/**
 * Ficha de escenario y lectura de los empties del `.glb`.
 *
 * El modelo sale de Blender con *empties* llamados `spawn_p1`, `spawn_p2`, `camera` y
 * `prop_<nombre>` (docs/ARTE.md). Si todavía no hay `.glb`, o falta un empty, se usan los
 * valores de respaldo de la ficha y `leerEmpties` avisa. Como Blender exporta +Y arriba,
 * three ya recibe la escena en el mismo eje: no hay que girar nada.
 */
import { Vector3 } from 'three';
import type { Object3D } from 'three';
import type { PropSpawn } from '../engine/types';

/** Nombre de carpeta: minúscula, sin tildes, sin espacios, sin guiones bajos. */
const ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const PREFIJO_PROP = 'prop_';

/** Punto en el mundo, en metros, con +Y arriba (mismo convenio que docs/ARTE.md). */
export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Un objeto agarrable del escenario. */
export interface PropLeido {
  nombre: string;
  posicion: Vec3;
}

export interface FichaColoresEscenario {
  piso: string;
  fondo: string;
  niebla?: string;
}

export interface FichaLuz {
  /** Intensidad de la luz ambiental. */
  ambiental: number;
  /** Intensidad de la direccional (la del sol de la oficina). */
  direccional: number;
  /** De dónde viene la direccional. */
  posicion: Vec3;
}

export interface FichaEscenario {
  /** Nombre de la carpeta. */
  id: string;
  nombre: string;
  descripcion?: string;
  /** Ruta del `.glb` relativo a la carpeta; si falta, se arma el escenario provisorio. */
  modelo?: string;
  colores: FichaColoresEscenario;
  luz: FichaLuz;
  /** El frente tiene una puerta que se abre en los finales; si no, los guiones no la hacen sonar. */
  puerta?: boolean;
  /**
   * Cordón del lado de la cámara: desde esa `z` el piso está `alto` metros más arriba (o más abajo, si
   * es negativo). Lo usan los finales, que se van caminando para ahí.
   */
  cordon?: { z: number; alto: number };
  /** Respaldo del empty `spawn_p1`. */
  spawnP1: Vec3;
  /** Respaldo del empty `spawn_p2`. */
  spawnP2: Vec3;
  /** Respaldo del empty `camera`. */
  camera: Vec3;
  /** Pasillo de pelea: la acción ocurre entre estos X (docs/ARTE.md: -5 a 5). */
  limites: { xMin: number; xMax: number };
  /** Respaldo de los empties `prop_*`: objetos tirables cuando el `.glb` no trae ninguno. */
  props?: readonly PropRespaldo[];
}

/** Objeto tirable de respaldo: nombre (va de id al motor) y X sobre el piso. */
export interface PropRespaldo {
  nombre: string;
  x: number;
}

/** Resultado de leer la escena cargada más los respaldos de la ficha. */
export interface LecturaEscenario {
  spawnP1: Vec3;
  spawnP2: Vec3;
  camera: Vec3;
  props: PropLeido[];
  /** Cosas que faltaron o están mal nombradas; no cortan la carga. */
  advertencias: string[];
}

export interface OpcionesEscenario {
  /** Nombre real de la carpeta, para comparar con `id`. */
  carpeta?: string;
}

function esVec3(v: unknown): v is Vec3 {
  return (
    typeof v === 'object' &&
    v !== null &&
    ['x', 'y', 'z'].every((k) => Number.isFinite((v as Record<string, unknown>)[k]))
  );
}

function validarVec3(donde: string, v: unknown, errores: string[]): void {
  if (!esVec3(v)) errores.push(`${donde} necesita x, y, z numéricos`);
}

/** Errores legibles de una ficha de escenario; vacía si está bien. */
export function validarFichaEscenario(
  ficha: FichaEscenario,
  opciones: OpcionesEscenario = {},
): string[] {
  const errores: string[] = [];
  const id = typeof ficha.id === 'string' ? ficha.id : String(ficha.id ?? '');

  if (!ID.test(id)) {
    errores.push(
      `el id «${id}» no sirve de nombre de carpeta: minúscula, sin tildes, sin espacios y sin guiones bajos`,
    );
  }
  if (opciones.carpeta && id !== opciones.carpeta) {
    errores.push(`el id «${id}» no coincide con la carpeta «${opciones.carpeta}»`);
  }
  if (!ficha.nombre?.trim()) errores.push('falta el nombre del escenario');
  if (ficha.modelo !== undefined && !ficha.modelo.trim())
    errores.push('la ruta del modelo está vacía');

  const colores = ficha.colores ?? ({} as FichaColoresEscenario);
  for (const [campo, valor] of Object.entries(colores)) {
    if (typeof valor === 'string' && !HEX.test(valor)) {
      errores.push(`el color ${campo} «${valor}» no es un hexadecimal tipo #1a2b3c`);
    }
  }

  const luz = ficha.luz;
  if (!luz) errores.push('falta la configuración de luz');
  else {
    if (!Number.isFinite(luz.ambiental) || luz.ambiental < 0)
      errores.push('luz.ambiental no puede ser negativa');
    if (!Number.isFinite(luz.direccional) || luz.direccional < 0) {
      errores.push('luz.direccional no puede ser negativa');
    }
    validarVec3('luz.posicion', luz.posicion, errores);
  }

  validarVec3('spawnP1', ficha.spawnP1, errores);
  validarVec3('spawnP2', ficha.spawnP2, errores);
  validarVec3('camera', ficha.camera, errores);

  const limites = ficha.limites;
  if (
    !limites ||
    !Number.isFinite(limites.xMin) ||
    !Number.isFinite(limites.xMax) ||
    limites.xMin >= limites.xMax
  ) {
    errores.push(`los límites del pasillo no tienen sentido (${limites?.xMin}..${limites?.xMax})`);
  } else if (esVec3(ficha.spawnP1) && !dentro(ficha.spawnP1.x, limites)) {
    errores.push(`spawnP1 está afuera del pasillo ${limites.xMin}..${limites.xMax}`);
  } else if (esVec3(ficha.spawnP2) && !dentro(ficha.spawnP2.x, limites)) {
    errores.push(`spawnP2 está afuera del pasillo ${limites.xMin}..${limites.xMax}`);
  }

  for (const prop of ficha.props ?? []) {
    if (!prop.nombre?.trim()) errores.push('un prop de respaldo no tiene nombre');
    else if (!Number.isFinite(prop.x) || (limites && !dentro(prop.x, limites)))
      errores.push(`el prop «${prop.nombre}» está afuera del pasillo (x ${prop.x})`);
  }

  return opciones.carpeta ? errores.map((e) => `${opciones.carpeta}/ficha.ts: ${e}`) : errores;
}

/**
 * Objetos tirables para `createMatch({ ... }, { props })`: los `prop_*` leídos del `.glb`
 * (`leerEmpties(...).props`) y, si no hay ninguno, los de respaldo de la ficha. El nombre es el
 * id; si se repite se le agrega `-2`, `-3`… para que el motor los distinga.
 */
export function propsParaMotor(
  ficha: FichaEscenario,
  leidos: readonly PropLeido[] = [],
): PropSpawn[] {
  const vistos = new Map<string, number>();
  const id = (nombre: string): string => {
    const n = (vistos.get(nombre) ?? 0) + 1;
    vistos.set(nombre, n);
    return n === 1 ? nombre : `${nombre}-${n}`;
  };
  if (leidos.length > 0)
    return leidos.map((p) => ({ id: id(p.nombre), x: p.posicion.x, y: p.posicion.y }));
  return (ficha.props ?? []).map((p) => ({ id: id(p.nombre), x: p.x }));
}

function dentro(x: number, limites: { xMin: number; xMax: number }): boolean {
  return x >= limites.xMin && x <= limites.xMax;
}

/**
 * Definir la ficha de un escenario, con validación al cargar el módulo.
 * Se usa como `export default definirEscenario(ficha)`.
 */
export function definirEscenario(
  ficha: FichaEscenario,
  opciones: OpcionesEscenario = {},
): FichaEscenario {
  const errores = validarFichaEscenario(ficha, opciones);
  if (errores.length > 0) {
    throw new Error(
      `La ficha del escenario «${ficha.id}» tiene problemas:\n- ${errores.join('\n- ')}`,
    );
  }
  return ficha;
}

function comoVec3(v: { x: number; y: number; z: number }): Vec3 {
  return { x: v.x, y: v.y, z: v.z };
}

/**
 * Lee los empties de una escena `.glb` ya cargada y devuelve dónde arranca cada jugador,
 * dónde va la cámara y qué objetos se pueden agarrar. Las posiciones son del mundo, así
 * que el empty puede estar anidado dentro de un armador o un grupo con transform.
 *
 * `root` suele ser `gltf.scene`. Los nombres se comparan exactos (así los exporta Blender).
 */
export function leerEmpties(root: Object3D, ficha: FichaEscenario): LecturaEscenario {
  const advertencias: string[] = [];
  const vistos = new Map<string, Vec3>();
  const props: PropLeido[] = [];
  const tmp = new Vector3();

  // getWorldPosition necesita los matrices de mundo al día, sin tocar la transformación de nada.
  root.updateWorldMatrix(true, true);

  const nombre = (o: Object3D): string => o.name.trim();
  const registrar = (clave: string, o: Object3D): void => {
    if (vistos.has(clave)) {
      advertencias.push(`hay más de un empty llamado «${clave}»; uso el primero que encontré`);
      return;
    }
    vistos.set(clave, comoVec3(o.getWorldPosition(tmp)));
  };

  root.traverse((o) => {
    const n = nombre(o);
    if (n === 'spawn_p1' || n === 'spawn_p2' || n === 'camera') {
      registrar(n, o);
      return;
    }
    if (!n.startsWith(PREFIJO_PROP)) return;
    const prop = n.slice(PREFIJO_PROP.length);
    if (!prop) {
      advertencias.push('un empty se llama «prop_» sin nombre de objeto; lo ignoro');
      return;
    }
    props.push({ nombre: prop, posicion: comoVec3(o.getWorldPosition(tmp)) });
  });

  const tomar = (clave: string, respaldo: Vec3): Vec3 => {
    const v = vistos.get(clave);
    if (!v) {
      advertencias.push(`el escenario no tiene el empty «${clave}»; uso el valor de la ficha`);
      return respaldo;
    }
    return v;
  };

  return {
    spawnP1: tomar('spawn_p1', ficha.spawnP1),
    spawnP2: tomar('spawn_p2', ficha.spawnP2),
    camera: tomar('camera', ficha.camera),
    props,
    advertencias,
  };
}
