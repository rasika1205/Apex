import type * as THREE from 'three';

/** What a model gets for each picture. All amounts run from 0 to 1 and change softly. */
export interface ModelFrame {
  time: number;
  delta: number;
  /** Pointer or keyboard focus is on the element that shows the model. */
  energy: number;
  busy: number;
  done: number;
  failed: number;
  /** Where the pointer is, seen from the model: -1 to 1. */
  look: { x: number; y: number };
  /** Only on the staircase, where the rocket has a real fire under it: how high it is, and how much it shakes. */
  flight?: { lift: number; shake: number };
}

export interface ModelInstance {
  object: THREE.Object3D;
  /** The mouth of an engine. Its flame leaves downwards. */
  nozzle?: THREE.Object3D;
  update?: (frame: ModelFrame) => void;
}

/** The seed gives models that exist in many versions, such as buildings, their own look. */
export type ModelFactory = (accent: string, seed: number) => ModelInstance;

export type ModelState = 'idle' | 'busy' | 'done' | 'failed';
