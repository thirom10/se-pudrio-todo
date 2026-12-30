/** Dibuja la escena una vez por jugador, cada una en su parte de la pantalla. */
import { DirectionalLight, PerspectiveCamera } from 'three';
import type { Camera, Clock, Scene, WebGLRenderer } from 'three';
import type { Recuadro } from './division';
import type { Division } from './porVista';

type Medida = { width: number; height: number };

export interface Cuadro {
  scene: Scene;
  /** La de siempre: de ahí salen hasta dónde se ve cerca y lejos. */
  camera: Camera;
  /** Lo que mide la pantalla entera. */
  size: Medida;
  clock: Clock;
  partes: readonly Recuadro[];
  division: Division;
  /** Para qué partes se vuelven a calcular las sombras. */
  sombras: 'ninguna' | 'la primera' | 'todas';
}

export function dibujar(gl: WebGLRenderer, c: Cuadro, dt: number): void {
  const { scene, camera, size, clock, division } = c;
  gl.shadowMap.autoUpdate = false;
  gl.setScissorTest(true);
  c.partes.forEach((p, vista) => {
    const [x, y] = [Math.round(p.x * size.width), Math.round(p.y * size.height)];
    const width = Math.round((p.x + p.w) * size.width) - x;
    const height = Math.round((p.y + p.h) * size.height) - y;
    Object.assign(division.medidas[vista]!, { width, height });
    const suya = division.camaras[vista]!;
    const aspect = width / Math.max(1, height);
    if (camera instanceof PerspectiveCamera && suya.aspect !== aspect) {
      Object.assign(suya, { aspect, near: camera.near, far: camera.far });
      suya.updateProjectionMatrix();
    }
    for (const acomodar of division.antes)
      acomodar({ vista, camera: suya, size: { width, height }, clock }, dt);
    gl.shadowMap.needsUpdate = c.sombras === 'todas' || (c.sombras === 'la primera' && vista === 0);
    // WebGL cuenta desde abajo.
    const abajo = size.height - y - height;
    gl.setViewport(x, abajo, width, height);
    gl.setScissor(x, abajo, width, height);
    gl.render(scene, suya);
  });
  gl.setScissorTest(false);
}

/** Prende o apaga las sombras sin volver a armar los materiales. Dice si a alguna todavía no se le calcularon. */
export function acomodarLuces(scene: Scene, sombras: boolean): boolean {
  let falta = false;
  scene.traverse((o) => {
    if (!(o instanceof DirectionalLight) || !o.castShadow) return;
    o.shadow.intensity = sombras ? 1 : 0;
    falta ||= !o.shadow.map;
  });
  return falta;
}

/** Al volver a una sola pantalla, todo como estaba. */
export function devolver(gl: WebGLRenderer, scene: Scene, { width, height }: Medida): void {
  gl.setScissorTest(false);
  gl.setViewport(0, 0, width, height);
  gl.shadowMap.autoUpdate = true;
  acomodarLuces(scene, true);
}
