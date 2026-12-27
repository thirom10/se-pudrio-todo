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
import { isFree } from '../engine/depth';
import type { DepthArena, Obstacle, PropSpawn } from '../engine/types';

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
  /** Hasta dónde se puede caminar y con qué se choca en la pelea 3D. */
  pelea3d?: FichaPelea3d;
}

/** Muebles que solo aparecen en la pelea 3D (`comun/Extras3d.tsx`). */
export type Mueble3d = 'metegol' | 'cajas' | 'valla' | 'pupitres' | 'parrilla' | 'banco';

/** Algo con lo que se choca. Redondo (`radio`) o rectangular derecho (`ancho` en x, `fondo` en z). */
export interface Obstaculo3d {
  id: string;
  /** Como va en el cartel, con artículo: «el escritorio». Sin nombre frena, pero no lastima. */
  nombre?: string;
  x: number;
  z: number;
  radio?: number;
  ancho?: number;
  fondo?: number;
  /** Lo que se tira pasa por arriba si va más alto. */
  alto: number;
  /**
   * Cuántos golpes livianos aguanta antes de romperse (los fuertes valen por dos; los especiales y las
   * caídas lo rompen de una). Sin esto no se rompe: paredes, árboles, postes. Lo que se rompe se dibuja
   * adentro de un `<Rompible id>` con este mismo id.
   */
  aguante?: number;
  /** Si el decorado no lo trae, qué dibujar ahí. */
  mueble?: Mueble3d;
}

export interface FichaPelea3d {
  limites: { xMin: number; xMax: number; zMin: number; zMax: number };
  /** Con qué se choca en los límites, con artículo: «la pared». */
  borde: string;
  obstaculos: readonly Obstaculo3d[];
  /** Zonas más altas que la calle (escalones, veredas). Solo cambia el dibujo; vale la última. */
  pisos?: readonly Piso3d[];
  /** Tramos de cinta de peligro, donde el límite no se ve solo. */
  cinta?: readonly (readonly [x: number, z: number])[][];
}

export interface Piso3d {
  xMin?: number;
  xMax?: number;
  zMin?: number;
  zMax?: number;
  alto: number;
}

/** Objeto tirable de respaldo: nombre (va de id al motor) y X sobre el piso. */
export interface PropRespaldo {
  nombre: string;
  x: number;
  /** Solo en la pelea 3D; en la clásica está todo sobre la misma línea. */
  z?: number;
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

  errores.push(...validarPelea3d(ficha));

  return opciones.carpeta ? errores.map((e) => `${opciones.carpeta}/ficha.ts: ${e}`) : errores;
}

/** Lugar para que se paren los dos y se puedan mover al empezar (m). */
const LUGAR_AL_EMPEZAR = 0.8;

function validarPelea3d(ficha: FichaEscenario): string[] {
  const p = ficha.pelea3d;
  if (!p) return [];
  const errores: string[] = [];
  const { xMin, xMax, zMin, zMax } = p.limites;
  if (![xMin, xMax, zMin, zMax].every(Number.isFinite) || xMin >= xMax || zMin >= zMax)
    return ['pelea3d: los límites no tienen sentido'];
  if (!p.borde.trim()) errores.push('pelea3d: falta con qué se choca en el borde');
  const vistos = new Set<string>();
  for (const o of p.obstaculos) {
    if (vistos.has(o.id)) errores.push(`pelea3d: hay dos obstáculos «${o.id}»`);
    vistos.add(o.id);
    const caja = o.ancho !== undefined && o.fondo !== undefined;
    if (!(o.radio !== undefined ? o.radio > 0 : caja && o.ancho! > 0 && o.fondo! > 0))
      errores.push(`pelea3d: «${o.id}» necesita radio, o ancho y fondo`);
    if (!(o.alto > 0)) errores.push(`pelea3d: «${o.id}» necesita alto`);
    if (o.aguante !== undefined && !(Number.isInteger(o.aguante) && o.aguante > 0))
      errores.push(`pelea3d: el aguante de «${o.id}» tiene que ser un entero mayor que 0`);
    if (o.aguante !== undefined && !o.nombre)
      errores.push(`pelea3d: «${o.id}» se rompe, así que necesita nombre`);
  }
  if (errores.length > 0) return errores;
  const arena = arena3dDe(ficha);
  for (const [cual, s] of [
    ['spawnP1', ficha.spawnP1],
    ['spawnP2', ficha.spawnP2],
  ] as const)
    if (!isFree(arena, s, LUGAR_AL_EMPEZAR))
      errores.push(`pelea3d: algo tapa el lugar donde arranca ${cual}`);
  for (const o of ficha.props ?? [])
    if (!isFree(arena, { x: o.x, z: o.z ?? 0 }))
      errores.push(`pelea3d: el prop «${o.nombre}» quedó metido en algo`);
  return errores;
}

/** Lo que el motor necesita saber del lugar en la pelea 3D. Sin datos, un patio vacío. */
export function arena3dDe(ficha: FichaEscenario): DepthArena {
  const p = ficha.pelea3d;
  if (!p) return { ...ficha.limites, zMin: -3, zMax: 3, edge: 'el borde', obstacles: [] };
  return {
    ...p.limites,
    edge: p.borde,
    obstacles: p.obstaculos.map((o): Obstacle => ({
      id: o.id,
      x: o.x,
      z: o.z,
      height: o.alto,
      ...(o.nombre ? { name: o.nombre } : {}),
      ...(o.aguante !== undefined ? { toughness: o.aguante } : {}),
      ...(o.radio !== undefined
        ? { radius: o.radio }
        : { halfX: (o.ancho ?? 0) / 2, halfZ: (o.fondo ?? 0) / 2 }),
    })),
  };
}

/** Alto del piso en un punto, para apoyar a los luchadores en los escalones y las veredas. */
export function altoDelPiso(ficha: FichaEscenario, x: number, z: number): number {
  let alto = 0;
  for (const p of ficha.pelea3d?.pisos ?? [])
    if (
      x >= (p.xMin ?? -Infinity) &&
      x <= (p.xMax ?? Infinity) &&
      z >= (p.zMin ?? -Infinity) &&
      z <= (p.zMax ?? Infinity)
    )
      alto = p.alto;
  return alto;
}

/**
 * Objetos tirables para `createMatch({ ... }, { props })`: los `prop_*` leídos del `.glb`
 * (`leerEmpties(...).props`) y, si no hay ninguno, los de respaldo de la ficha. El nombre es el
 * id; si se repite se le agrega `-2`, `-3`… para que el motor los distinga.
 */
export function propsParaMotor(
  ficha: FichaEscenario,
  leidos: readonly PropLeido[] = [],
  en3d = false,
): PropSpawn[] {
  const vistos = new Map<string, number>();
  const id = (nombre: string): string => {
    const n = (vistos.get(nombre) ?? 0) + 1;
    vistos.set(nombre, n);
    return n === 1 ? nombre : `${nombre}-${n}`;
  };
  const enPiso = (z = 0) => (en3d ? { z } : {});
  if (leidos.length > 0)
    return leidos.map((p) => ({
      id: id(p.nombre),
      x: p.posicion.x,
      y: p.posicion.y,
      ...enPiso(p.posicion.z),
    }));
  return (ficha.props ?? []).map((p) => ({ id: id(p.nombre), x: p.x, ...enPiso(p.z) }));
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
