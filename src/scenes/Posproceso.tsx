/**
 * Dibuja la escena con brillo en las luces, suavizado de bordes y viñeta, y baja la calidad
 * sola si el equipo no llega (`calidad.ts`). Los materiales son mate: no hay reflejos que calcular.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { HalfFloatType, Vector2, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { MEDIDOR_INICIAL, NIVELES, medir } from './calidad';

/** Viñeta y un toque de contraste, ya sobre la imagen final. */
const VINETA = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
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
  const [nivel, setNivel] = useState(0);
  const medidor = useRef(MEDIDOR_INICIAL);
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
    c.addPass(new ShaderPass(VINETA));
    return c;
  }, [gl, scene, camera]);
  useEffect(() => () => compositor.dispose(), [compositor]);

  useEffect(() => {
    const px = Math.min(window.devicePixelRatio, dpr);
    setDpr(px);
    compositor.setPixelRatio(px);
    compositor.setSize(size.width, size.height);
  }, [compositor, dpr, setDpr, size]);

  // Prioridad 1: reemplaza el render automático de R3F y corre después de mover todo.
  useFrame((_, dt) => {
    medidor.current = medir(medidor.current, dt);
    if (medidor.current.nivel !== nivel) setNivel(medidor.current.nivel);
    if (efectos) compositor.render(dt);
    else gl.render(scene, camera);
  }, 1);
  return null;
}
