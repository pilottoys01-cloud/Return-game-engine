
export type Vector2 = { x: number; y: number };
export type Vector3 = { x: number; y: number; z: number };

export enum ObjectType {
  SPRITE = 'SPRITE',
  TEXT = 'TEXT',
  SHAPE = 'SHAPE',
  BUTTON = 'BUTTON',
  CONTAINER = 'CONTAINER',
  VIDEO = 'VIDEO',
  MODEL = 'MODEL'
}

export interface AnimationFrame {
  id: string;
  imageUrl: string;
}

export interface Animation {
  id: string;
  name: string;
  frames: AnimationFrame[];
  speed: number; // frames per second
  loop: boolean;
}

export interface PhysicsConfig {
  enabled: boolean;
  hasGravity: boolean;
  isSolid: boolean; // Objects can collide with this (Platforms)
  isStatic: boolean; // Does not move when hit
  mass: number;
  friction: number;
  bounciness: number;
  fixedRotation: boolean;
}

export type VariableScope = 'local' | 'global' | 'cloud';

export interface Variable {
    id: string;
    name: string;
    type: 'number' | 'string' | 'boolean';
    value: any;
    scope: VariableScope;
}

export interface ScriptEvent {
  id: string;
  trigger: 'onStart' | 'onClick' | 'onUpdate' | 'onCollide' | 'onKey' | 'onJoystick';
  key?: string; // For onKey trigger (e.g., "ArrowUp", "Space")
  action: 'move' | 'destroy' | 'playSound' | 'loadScene' | 'rotate' | 'log' | 'setVisibility' | 'jump' | 'cameraFollow' | 'setAnimation' | 'applyForce' | 'patrol' | 'moveWithJoystick' | 'setVariable' | 'checkVariable' | 'playVideo' | 'pauseVideo';
  parameters: Record<string, any>;
}

export interface GameObject {
  id: string;
  name: string;
  type: ObjectType;
  position: Vector2;
  z: number; // 3D Depth Position
  rotation: number;
  scale: Vector2;
  size: Vector2;
  depth: number; // 3D Depth Size
  color: string;
  content?: string; // For text, image url, audio source, or video source
  visible: boolean;
  locked: boolean;
  scripts: ScriptEvent[];
  zIndex: number; // Visual layering (CSS)
  isUI?: boolean; // Renders on top, ignores camera
  
  // Systems
  physics: PhysicsConfig;
  animations: Animation[];
  activeAnimationId?: string;
  variables: Variable[]; // Local variables
  
  // Multiplayer
  isNetworked: boolean; // Should this object sync across clients?

  // Runtime State (Not saved in JSON usually, but kept here for simplicity)
  velocity?: Vector2;
  isGrounded?: boolean;
  currentFrameIndex?: number;
  lastAnimTime?: number;
}

export interface Scene {
  id: string;
  name: string;
  objects: GameObject[];
  backgroundColor: string;
  gravity: Vector2; // Global gravity for the scene
  variables: Variable[]; // Scene-scoped variables
  showJoystick: boolean; // Toggle Joystick visibility
}

export interface Asset {
  id: string;
  name: string;
  type: 'image' | 'audio' | 'video' | 'model';
  url: string;
  width?: number; // Metadata for resizing
  height?: number;
}

export interface Project {
  id: string;
  name: string;
  created: number;
  scenes: Scene[];
  activeSceneId: string;
  assets: Asset[];
  isMultiplayer: boolean;
  variables: Variable[]; // Global and Cloud variables
}

export type ToolMode = 'select' | 'hand' | 'move' | 'rotate' | 'scale';