import { GameObject, ObjectType, Project, Scene } from "./types";

export const DEFAULT_SCENE_COLOR = "#0f172a";

export const generateId = () => Math.random().toString(36).substr(2, 9);

export const DEFAULT_PHYSICS = {
  enabled: false,
  hasGravity: false,
  isSolid: false,
  isStatic: false,
  mass: 1,
  friction: 0.1,
  bounciness: 0.0,
  fixedRotation: true
};

export const DEFAULT_OBJECT: GameObject = {
  id: '',
  name: 'New Object',
  type: ObjectType.SHAPE,
  position: { x: 0, y: 0 },
  z: 0,
  rotation: 0,
  scale: { x: 1, y: 1 },
  size: { x: 100, y: 100 },
  depth: 50, // Default 3D thickness
  color: '#3b82f6',
  visible: true,
  locked: false,
  scripts: [],
  zIndex: 1,
  isUI: false,
  isNetworked: false,
  physics: { ...DEFAULT_PHYSICS },
  animations: [],
  variables: []
};

export const DEFAULT_SCENE: Scene = {
  id: 'scene_main',
  name: 'Scene 1',
  objects: [],
  backgroundColor: DEFAULT_SCENE_COLOR,
  gravity: { x: 0, y: 0.8 }, // Stronger gravity for platformers
  variables: [],
  showJoystick: true
};

export const TEMPLATE_PROJECT: Project = {
  id: 'proj_default',
  name: 'Return Game Project',
  created: Date.now(),
  scenes: [DEFAULT_SCENE],
  activeSceneId: 'scene_main',
  assets: [],
  isMultiplayer: false,
  variables: []
};