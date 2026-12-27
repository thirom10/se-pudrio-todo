import { MeshLambertMaterial } from 'three';

/** Mate y con el color en los vértices: lo comparten la pista, el decorado y los karts. */
export const MATE = new MeshLambertMaterial({ vertexColors: true });
