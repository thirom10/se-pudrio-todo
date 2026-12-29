/**
 * Dibuja la escena con brillo en las luces, suavizado de bordes y viñeta, y baja la calidad
 * sola si el equipo no llega (`calidad.ts`). Los materiales son mate: no hay reflejos que calcular.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  HalfFloatType,
  PerspectiveCamera,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type { Camera } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { esTelefono } from '../telefono';
import { MEDIDOR_DE_TELEFONO, MEDIDOR_INICIAL, NIVELES, medir } from './calidad';
import { DURACION_ONDA, leerSismo } from './sismo';

/** Onda expansiva en pantalla: centro (0 a 1), radio (en altos de pantalla) y cuánto deforma. */
const ONDA = { value: new Vector4() };
const ASPECTO = { value: 1 };
const centro = new Vector3();

/** Lleva la onda del sismo a la pantalla de esta cámara. */
function ubicarOnda(camera: Camera): void {
  const s = leerSismo();
  const p = s.hace / DURACION_ONDA;
  ONDA.value.w = 0;
  if (s.onda <= 0 || p >= 1 || !(camera instanceof PerspectiveCamera)) return;
  centro.set(...s.centro);
  const lejos = Math.max(0.4, centro.distanceTo(camera.position));
  centro.project(camera);
  if (centro.z > 1) return;
  const alto = 2 * lejos * Math.tan((camera.fov * Math.PI) / 360);
  ONDA.value.set(
    centro.x / 2 + 0.5,
    centro.y / 2 + 0.5,
    s.radio / alto,
    0.045 * Math.min(1.5, s.onda) * (1 - p) ** 1.5,
  );
  ASPECTO.value = camera.aspect;
}

/** Viñeta, un toque de contraste y la onda expansiva, ya sobre la imagen final. */
const VINETA = {
  uniforms: { tDiffuse: { value: null }, onda: ONDA, aspecto: ASPECTO },
  vertexShader: `varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec4 onda; uniform float aspecto;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      float luz = 0.0;
      if (onda.w > 0.0) {
        vec2 d = (vUv - onda.xy) * vec2(aspecto, 1.0);
        float r = length(d) + 1e-5;
        float q = (r - onda.z) / (0.045 + onda.z * 0.16);
        float cresta = exp(-q * q * 3.0);
        uv -= d / r / vec2(aspecto, 1.0) * cresta * onda.w;
        luz = cresta * onda.w * 4.0;
      }
      vec4 c = texture2D(tDiffuse, uv);
      c.rgb += luz * vec3(1.0, 0.9, 0.74) * (0.35 + c.rgb);
      vec3 s = c.rgb * c.rgb * (3.0 - 2.0 * c.rgb);
      c.rgb = mix(c.rgb, s, 0.28);
      vec2 q = vUv - 0.5;
      c.rgb *= 1.0 - smoothstep(0.32, 0.86, length(q * vec2(1.05, 0.95))) * 0.55;
      gl_FragColor = c;
    }`,
};

export function Posproceso() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const setDpr = useThree((s) => s.setDpr);
  const [inicial] = useState(() => (esTelefono() ? MEDIDOR_DE_TELEFONO : MEDIDOR_INICIAL));
  const [nivel, setNivel] = useState(inicial.nivel);
  const medidor = useRef(inicial);
  const { dpr, efectos } = NIVELES[nivel]!;

  const compositor = useMemo(() => {
    const destino = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
    const c = new EffectComposer(gl, destino);
    c.addPass(new RenderPass(scene, camera));
    // El brillo es difuso: a media resolución se ve igual y cuesta la cuarta parte.
    const brillo = new UnrealBloomPass(new Vector2(4, 4), 0.1, 0.35, 1.04);
    const medir = brillo.setSize.bind(brillo);
    brillo.setSize = (w, h) => medir(Math.ceil(w / 2), Math.ceil(h / 2));
    c.addPass(brillo);
    c.addPass(new OutputPass());
    const final = new ShaderPass(VINETA);
    // El pase copia los uniformes: se le vuelven a dar los compartidos.
    final.uniforms.onda = ONDA;
    final.uniforms.aspecto = ASPECTO;
    c.addPass(final);
    return c;
  }, [gl, scene, camera]);
  useEffect(() => () => compositor.dispose(), [compositor]);

  useEffect(() => {
    const px = Math.min(window.devicePixelRatio, dpr);
    setDpr(px);
    // Sin efectos no se usa: que no ocupe memoria de video.
    if (!efectos) return;
    compositor.setPixelRatio(px);
    compositor.setSize(size.width, size.height);
  }, [compositor, dpr, efectos, setDpr, size]);

  // Prioridad 1: reemplaza el render automático de R3F y corre después de mover todo.
  useFrame((_, dt) => {
    medidor.current = medir(medidor.current, dt);
    if (medidor.current.nivel !== nivel) setNivel(medidor.current.nivel);
    ubicarOnda(camera);
    if (efectos) compositor.render(dt);
    else gl.render(scene, camera);
  }, 1);
  return null;
}
