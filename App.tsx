
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Project, Scene, GameObject, ObjectType, ToolMode, Vector2, ScriptEvent, Asset, Variable, VariableScope } from './types';
import { DEFAULT_SCENE, DEFAULT_OBJECT, TEMPLATE_PROJECT, generateId } from './constants';
import Viewport from './components/Viewport';
import Inspector from './components/Inspector';
import { 
  Box, Type, Image as ImageIcon, Monitor, Hand, MousePointer2, 
  FolderOpen, Save, Play, Download, Plus, Trash2, 
  ChevronRight, ChevronDown, Smartphone, Layout, StopCircle, Upload, Music, Globe, LogOut, Grid, Menu, X, Settings, Video, FileBox, Calendar, Clock
} from 'lucide-react';
import JSZip from 'jszip';

const STORAGE_KEY = 'return_engine_projects_v2';

const App: React.FC = () => {
  // --- STATE ---
  const [project, setProject] = useState<Project>(TEMPLATE_PROJECT);
  const [savedProjects, setSavedProjects] = useState<Project[]>([]);
  const [activeSceneId, setActiveSceneId] = useState<string>(TEMPLATE_PROJECT.activeSceneId);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [tool, setTool] = useState<ToolMode>('select');
  const [camera, setCamera] = useState<Vector2>({ x: 0, y: 0 });
  const [cameraRotation, setCameraRotation] = useState<Vector2>({ x: 45, y: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [is3DMode, setIs3DMode] = useState(false);
  const [showProjectManager, setShowProjectManager] = useState(true);
  
  // Mobile/UI State
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  // Runtime State
  const [isPlaying, setIsPlaying] = useState(false);
  const [runtimeScene, setRuntimeScene] = useState<Scene | null>(null);
  const requestRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pressedKeys = useRef<Set<string>>(new Set());
  const joystickVector = useRef<Vector2>({ x: 0, y: 0 });

  // Derived State
  const activeScene = isPlaying && runtimeScene ? runtimeScene : (project.scenes.find(s => s.id === activeSceneId) || project.scenes[0]);

  // --- INITIALIZATION & STORAGE ---

  const loadSavedProjects = () => {
      try {
          const stored = localStorage.getItem(STORAGE_KEY);
          if (stored) {
              setSavedProjects(JSON.parse(stored));
          }
      } catch (e) {
          console.error("Error loading projects", e);
      }
  };

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    loadSavedProjects();
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const saveProjectToStorage = (proj: Project) => {
      try {
          const updatedProjects = savedProjects.filter(p => p.id !== proj.id);
          updatedProjects.unshift({ ...proj, created: Date.now() }); // Update timestamp
          // Limit storage to avoid quota exceeded (keep last 10)
          const trimmed = updatedProjects.slice(0, 10);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
          setSavedProjects(trimmed);
      } catch (e) {
          console.error("Storage limit reached", e);
          alert("Almacenamiento lleno. Elimina proyectos antiguos.");
      }
  };

  const deleteProject = (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      if (confirm("¿Estás seguro de eliminar este proyecto?")) {
          const updated = savedProjects.filter(p => p.id !== id);
          setSavedProjects(updated);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      }
  };

  // Auto-save effect
  useEffect(() => {
      if (!showProjectManager && !isPlaying) {
          const timeoutId = setTimeout(() => {
              // Use requestIdleCallback if available for optimization
              if ('requestIdleCallback' in window) {
                  // @ts-ignore
                  window.requestIdleCallback(() => saveProjectToStorage(project));
              } else {
                  saveProjectToStorage(project);
              }
          }, 2000); 
          return () => clearTimeout(timeoutId);
      }
  }, [project, showProjectManager, isPlaying]);

  // --- INPUT HANDLING ---
  useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => pressedKeys.current.add(e.key);
      const handleKeyUp = (e: KeyboardEvent) => pressedKeys.current.delete(e.key);
      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      return () => {
          window.removeEventListener('keydown', handleKeyDown);
          window.removeEventListener('keyup', handleKeyUp);
      };
  }, []);

  const handleJoystickMove = (vec: Vector2) => {
      joystickVector.current = vec;
  };

  // --- PHYSICS & LOGIC ENGINE ---
  
  const checkCollision = (objA: GameObject, objB: GameObject) => {
      const xOverlap = objA.position.x < objB.position.x + objB.size.x && objA.position.x + objA.size.x > objB.position.x;
      const yOverlap = objA.position.y < objB.position.y + objB.size.y && objA.position.y + objA.size.y > objB.position.y;
      
      let zOverlap = true;
      if (is3DMode) {
          zOverlap = Math.abs(objA.z - objB.z) < (objA.depth + objB.depth) / 2;
      }

      return xOverlap && yOverlap && zOverlap;
  };

  const executeScript = (script: ScriptEvent, sourceObjId: string, objects: GameObject[], dt: number): { stop: boolean } => {
      let stop = false;
      const targetId = script.parameters.targetId && script.parameters.targetId !== 'self' ? script.parameters.targetId : sourceObjId;
      const targetObjIndex = objects.findIndex(o => o.id === targetId);

      if (targetObjIndex === -1 && 
          script.action !== 'loadScene' && 
          script.action !== 'setVariable' && 
          script.action !== 'checkVariable' && 
          script.action !== 'playSound') {
          return { stop };
      }
      
      const updateTarget = (updates: Partial<GameObject>) => {
          if (targetObjIndex !== -1) {
              objects[targetObjIndex] = { ...objects[targetObjIndex], ...updates };
          }
      };
      
      const targetObj = objects[targetObjIndex];
      const getVariable = (id: string) => project.variables.find(v => v.id === id);

      switch (script.action) {
          case 'move':
              updateTarget({
                  position: {
                      x: targetObj.position.x + (script.parameters.x || 0),
                      y: targetObj.position.y + (script.parameters.y || 0)
                  }
              });
              break;
          case 'moveWithJoystick':
              const speed = script.parameters.speed || 5;
              if (Math.abs(joystickVector.current.x) > 0.1 || Math.abs(joystickVector.current.y) > 0.1) {
                  const angle = Math.atan2(joystickVector.current.y, joystickVector.current.x) * (180 / Math.PI);
                  const updates: Partial<GameObject> = {};
                  if (!script.parameters.disableRotation) updates.rotation = angle + 90;

                  if (targetObj.physics.enabled) {
                      updates.velocity = { x: joystickVector.current.x * speed, y: targetObj.velocity?.y || 0 };
                  } else {
                      updates.position = {
                          x: targetObj.position.x + joystickVector.current.x * speed,
                          y: targetObj.position.y + joystickVector.current.y * speed
                      };
                  }
                  updateTarget(updates);
              } else if (targetObj.physics.enabled) {
                  updateTarget({ velocity: { x: 0, y: targetObj.velocity?.y || 0 } });
              }
              break;
          case 'jump':
              if (targetObj.physics.enabled && targetObj.isGrounded) {
                  updateTarget({
                      velocity: { x: targetObj.velocity?.x || 0, y: (script.parameters.force || -10) },
                      isGrounded: false
                  });
              }
              break;
          case 'rotate':
               updateTarget({ rotation: targetObj.rotation + (script.parameters.amount || 5) });
              break;
          case 'destroy':
              updateTarget({ visible: false, position: {x: -99999, y: -99999} }); 
              break;
          case 'playSound':
               if (script.trigger !== 'onUpdate') {
                   const soundAsset = project.assets.find(a => a.name === script.parameters.soundName);
                   if (soundAsset) {
                       const audio = new Audio(soundAsset.url);
                       audio.play().catch(e => console.error("Audio play error", e));
                   }
               }
               break;
          case 'setAnimation':
              if (targetObj.activeAnimationId !== script.parameters.animId) {
                  updateTarget({ activeAnimationId: script.parameters.animId });
              }
              break;
          case 'cameraFollow':
              if (!targetObj) break;
              const lerpFactor = 0.1;
              const targetX = -targetObj.position.x;
              const targetY = -targetObj.position.y;
              setCamera(prev => ({
                  x: prev.x + (targetX - prev.x) * lerpFactor,
                  y: prev.y + (targetY - prev.y) * lerpFactor
              }));
              break;
          case 'patrol':
              const patrolSpeed = script.parameters.speed || 2;
              updateTarget({ position: { x: targetObj.position.x + patrolSpeed, y: targetObj.position.y }});
              break;
          case 'setVariable':
               const variable = getVariable(script.parameters.variableId);
               if (variable) {
                   let newVal = variable.value;
                   const valParam = isNaN(Number(script.parameters.value)) ? script.parameters.value : Number(script.parameters.value);
                   
                   if (script.parameters.operation === 'add') newVal += valParam;
                   else if (script.parameters.operation === 'sub') newVal -= valParam;
                   else newVal = valParam;
                   variable.value = newVal;
               }
               break;
          case 'checkVariable':
                const checkVar = getVariable(script.parameters.variableId);
                if (checkVar) {
                    const val = checkVar.value;
                    const checkVal = isNaN(Number(script.parameters.value)) ? script.parameters.value : Number(script.parameters.value);
                    let conditionMet = false;
                    if (script.parameters.condition === 'equal' && val == checkVal) conditionMet = true;
                    if (script.parameters.condition === 'greater' && val > checkVal) conditionMet = true;
                    if (script.parameters.condition === 'less' && val < checkVal) conditionMet = true;
                    if (!conditionMet) stop = true;
                }
                break;
      }
      return { stop };
  };

  const updateLoop = () => {
      if (!isPlaying || !runtimeScene) return;
      
      const nextObjects = [...runtimeScene.objects];
      const gravity = runtimeScene.gravity || { x: 0, y: 0.5 };
      
      // 1. Physics & Animation Pass
      for (let i = 0; i < nextObjects.length; i++) {
          const originalObj = nextObjects[i];
          if (originalObj.isUI) continue; 

          let obj = { ...originalObj };
          let modified = false;

          if (obj.physics.enabled && !obj.physics.isStatic) {
              modified = true;
              if (obj.physics.hasGravity) {
                  obj.velocity = { x: obj.velocity?.x || 0, y: (obj.velocity?.y || 0) + gravity.y };
              } else if (!obj.velocity) {
                  obj.velocity = {x:0, y:0};
              }

              obj.position = {
                  x: obj.position.x + obj.velocity.x,
                  y: obj.position.y + obj.velocity.y
              };

              obj.isGrounded = false;
              for (const solid of nextObjects) {
                  if (solid.id === obj.id || !solid.physics.isSolid) continue;
                  
                  if (checkCollision(obj, solid)) {
                      if (obj.velocity.y > 0 && obj.position.y < solid.position.y + solid.size.y/2) {
                          obj.position.y = solid.position.y - obj.size.y;
                          obj.velocity.y = 0;
                          obj.isGrounded = true;
                          obj.velocity.x *= (1 - (solid.physics.friction || 0.1));
                      } 
                      else if (obj.velocity.y < 0 && obj.position.y > solid.position.y + solid.size.y/2) {
                           obj.position.y = solid.position.y + solid.size.y;
                           obj.velocity.y = 0;
                      }
                  }
              }

              if (obj.position.y > 2000) {
                  obj.position = { x: 0, y: 0 };
                  obj.velocity = { x: 0, y: 0 };
              }
          }

          if (obj.animations.length > 0 && obj.activeAnimationId) {
              const activeAnim = obj.animations.find(a => a.id === obj.activeAnimationId);
              if (activeAnim && activeAnim.frames.length > 0) {
                  const now = Date.now();
                  const interval = 1000 / activeAnim.speed;
                  if (!obj.lastAnimTime || now - obj.lastAnimTime > interval) {
                      modified = true;
                      const nextIndex = ((obj.currentFrameIndex || 0) + 1);
                      if (nextIndex >= activeAnim.frames.length) {
                          obj.currentFrameIndex = activeAnim.loop ? 0 : activeAnim.frames.length - 1;
                      } else {
                          obj.currentFrameIndex = nextIndex;
                      }
                      obj.lastAnimTime = now;
                      obj.content = activeAnim.frames[obj.currentFrameIndex].imageUrl;
                  }
              }
          }

          if (modified) nextObjects[i] = obj;
      }

      // 2. Script Execution
      for (let i = 0; i < nextObjects.length; i++) {
          const obj = nextObjects[i];
          if (obj.scripts.length === 0) continue;

          for (const script of obj.scripts) {
              let shouldRun = false;
              if (script.trigger === 'onUpdate') shouldRun = true;
              if (script.trigger === 'onJoystick' && activeScene.showJoystick) shouldRun = true;
              if (script.trigger === 'onKey' && script.key && pressedKeys.current.has(script.key)) shouldRun = true;

              if (shouldRun) {
                  const result = executeScript(script, obj.id, nextObjects, 1);
                  if (result.stop) break;
              }
          }
      }

      // 3. Multiplayer Ghost Simulation
      if (project.isMultiplayer) {
          const ghostId = "mp_ghost";
          const time = Date.now() / 1000;
          let ghostIndex = nextObjects.findIndex(o => o.id === ghostId);
          if (ghostIndex === -1) {
               nextObjects.push({
                   ...DEFAULT_OBJECT, id: ghostId, name: "Remote Player",
                   position: { x: 100, y: 0 }, color: '#ef4444',
                   physics: { ...DEFAULT_OBJECT.physics, hasGravity: true, enabled: true }, scripts: []
               });
          } else {
              nextObjects[ghostIndex] = {
                  ...nextObjects[ghostIndex],
                  position: { x: 100 + Math.sin(time) * 100, y: nextObjects[ghostIndex].position.y }
              };
          }
      }

      setRuntimeScene({ ...runtimeScene, objects: nextObjects });
      requestRef.current = requestAnimationFrame(updateLoop);
  };

  useEffect(() => {
      if (isPlaying) {
          requestRef.current = requestAnimationFrame(updateLoop);
      } else {
          cancelAnimationFrame(requestRef.current!);
      }
      return () => cancelAnimationFrame(requestRef.current!);
  }, [isPlaying, runtimeScene]);

  // --- ACTIONS ---

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      setRuntimeScene(null);
      setCamera({x: 0, y: 0});
      setCameraRotation({x: 45, y: 0});
      setZoom(1);
    } else {
      const sceneClone = JSON.parse(JSON.stringify(activeScene));
      sceneClone.objects = sceneClone.objects.map((o: GameObject) => ({
          ...o, velocity: { x: 0, y: 0 }, isGrounded: false, currentFrameIndex: 0, lastAnimTime: 0
      }));
      setRuntimeScene(sceneClone);
      setIsPlaying(true);
      if (isMobile) { setLeftPanelOpen(false); setRightPanelOpen(false); }
    }
  };

  const handleUpdateObject = (id: string, changes: Partial<GameObject>) => {
    if (isPlaying && runtimeScene) return;
    const newObjects = activeScene.objects.map(obj => obj.id === id ? { ...obj, ...changes } : obj);
    const updatedScenes = project.scenes.map(s => s.id === activeSceneId ? { ...s, objects: newObjects } : s);
    setProject({ ...project, scenes: updatedScenes });
  };
  
  const handleUpdateScene = (changes: Partial<Scene>) => {
      const updatedScenes = project.scenes.map(s => s.id === activeSceneId ? { ...s, ...changes } : s);
      setProject({ ...project, scenes: updatedScenes });
  };

  const handleAddObject = (type: ObjectType) => {
      const newObj: GameObject = {
          ...DEFAULT_OBJECT,
          id: generateId(),
          name: `${type} ${activeScene.objects.length + 1}`,
          type: type,
          position: { x: -camera.x, y: -camera.y },
          content: type === ObjectType.BUTTON ? 'Button' : type === ObjectType.TEXT ? 'New Text' : undefined
      };
      const updatedScenes = project.scenes.map(s => s.id === activeSceneId ? { ...s, objects: [...s.objects, newObj] } : s);
      setProject({ ...project, scenes: updatedScenes });
      setSelectedObjectId(newObj.id);
      setTool('select');
  };

  const handleDeleteObject = (id: string) => {
      const updatedScenes = project.scenes.map(s => s.id === activeSceneId ? { ...s, objects: s.objects.filter(o => o.id !== id) } : s);
      setProject({ ...project, scenes: updatedScenes });
      setSelectedObjectId(null);
  };

  const handleCloneObject = (id: string) => {
      const obj = activeScene.objects.find(o => o.id === id);
      if (!obj) return;
      const newObj = { ...obj, id: generateId(), name: `${obj.name} (Copy)`, position: { x: obj.position.x + 20, y: obj.position.y + 20 } };
      const updatedScenes = project.scenes.map(s => s.id === activeSceneId ? { ...s, objects: [...s.objects, newObj] } : s);
      setProject({ ...project, scenes: updatedScenes });
      setSelectedObjectId(newObj.id);
  };

  const handleAddScript = (objectId: string) => {
      const newScript: ScriptEvent = { id: generateId(), trigger: 'onClick', action: 'move', parameters: { targetId: 'self' } };
      handleUpdateObject(objectId, { scripts: [...(activeScene.objects.find(o => o.id === objectId)?.scripts || []), newScript] });
  };

  const handleUpdateScript = (objectId: string, index: number, changes: Partial<ScriptEvent>) => {
      const obj = activeScene.objects.find(o => o.id === objectId);
      if (!obj) return;
      const newScripts = [...obj.scripts];
      newScripts[index] = { ...newScripts[index], ...changes };
      handleUpdateObject(objectId, { scripts: newScripts });
  };

  const handleRemoveScript = (objectId: string, index: number) => {
      const obj = activeScene.objects.find(o => o.id === objectId);
      if (!obj) return;
      const newScripts = obj.scripts.filter((_, i) => i !== index);
      handleUpdateObject(objectId, { scripts: newScripts });
  };

  const handleAddScene = () => {
      const newScene: Scene = { ...DEFAULT_SCENE, id: generateId(), name: `Scene ${project.scenes.length + 1}`, objects: [] };
      setProject({ ...project, scenes: [...project.scenes, newScene] });
      setActiveSceneId(newScene.id);
  };

  const handleDeleteScene = (id: string) => {
      if (project.scenes.length <= 1) return;
      const remainingScenes = project.scenes.filter(s => s.id !== id);
      setProject({ ...project, scenes: remainingScenes });
      if (activeSceneId === id) setActiveSceneId(remainingScenes[0].id);
  };

  const handleAddVariable = (scope: VariableScope) => {
      const newVar: Variable = { id: generateId(), name: `Var_${project.variables.length}`, type: 'number', value: 0, scope };
      setProject({ ...project, variables: [...project.variables, newVar] });
  };
  
  const handleUpdateVariable = (id: string, changes: Partial<Variable>) => {
      const newVars = project.variables.map(v => v.id === id ? { ...v, ...changes } : v);
      setProject({ ...project, variables: newVars });
  };

  const handleDeleteVariable = (id: string) => {
      setProject({ ...project, variables: project.variables.filter(v => v.id !== id) });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = (event) => {
              const url = event.target?.result as string;
              let type: Asset['type'] = 'model';
              if (file.type.startsWith('image')) type = 'image';
              else if (file.type.startsWith('audio')) type = 'audio';
              else if (file.type.startsWith('video')) type = 'video';
              else if (file.name.endsWith('.glb') || file.name.endsWith('.gltf') || file.name.endsWith('.obj')) type = 'model';

              const newAsset: Asset = { id: generateId(), name: file.name, type: type, url: url };
              if (type === 'image') {
                  const img = new Image();
                  img.onload = () => { newAsset.width = img.width; newAsset.height = img.height; setProject(prev => ({ ...prev, assets: [...prev.assets, newAsset] })); };
                  img.src = url;
              } else {
                   setProject(prev => ({ ...prev, assets: [...prev.assets, newAsset] }));
              }
          };
          reader.readAsDataURL(file);
      }
  };

  // --- EXPORT SYSTEM ---
  const handleExportWeb = async () => {
    const zip = new JSZip();
    
    // Minified Vanilla JS Engine for Export
    // This string contains a complete game engine logic to be embedded in index.html
    const runtimeEngine = `
      const project = ${JSON.stringify(project)};
      let activeSceneId = project.activeSceneId;
      let activeScene = project.scenes.find(s => s.id === activeSceneId);
      const canvas = document.createElement('canvas');
      document.body.appendChild(canvas);
      const ctx = canvas.getContext('2d');
      let camera = {x: 0, y: 0};
      let pressedKeys = new Set();
      
      // Setup Canvas
      function resize() { 
          canvas.width = window.innerWidth; 
          canvas.height = window.innerHeight; 
      }
      window.addEventListener('resize', resize);
      resize();

      // Inputs
      window.addEventListener('keydown', e => pressedKeys.add(e.key));
      window.addEventListener('keyup', e => pressedKeys.delete(e.key));
      canvas.addEventListener('click', e => {
          const rect = canvas.getBoundingClientRect();
          const clickX = e.clientX - rect.left - canvas.width/2 - camera.x;
          const clickY = e.clientY - rect.top - canvas.height/2 - camera.y;
          
          activeScene.objects.forEach(obj => {
              if (clickX >= obj.position.x && clickX <= obj.position.x + obj.size.x &&
                  clickY >= obj.position.y && clickY <= obj.position.y + obj.size.y) {
                  // Trigger Click Scripts
                  if(obj.scripts) {
                      obj.scripts.forEach(s => {
                          if(s.trigger === 'onClick') executeScript(s, obj);
                      });
                  }
              }
          });
      });

      // Script Executor (Simplified)
      function executeScript(script, sourceObj) {
          const target = script.parameters.targetId === 'self' || !script.parameters.targetId ? sourceObj : activeScene.objects.find(o => o.id === script.parameters.targetId);
          if(!target && script.action !== 'loadScene' && script.action !== 'playSound') return;

          if(script.action === 'move') {
              target.position.x += (script.parameters.x || 0);
              target.position.y += (script.parameters.y || 0);
          } else if(script.action === 'jump' && target.isGrounded) {
              target.velocity.y = (script.parameters.force || -10);
              target.isGrounded = false;
          } else if(script.action === 'playSound') {
              const asset = project.assets.find(a => a.name === script.parameters.soundName);
              if(asset) new Audio(asset.url).play();
          } else if (script.action === 'loadScene') {
              // Not fully implemented in simple export but logic placeholder
              console.log("Change scene");
          }
      }

      // Physics Helper
      function checkCollision(objA, objB) {
         return objA.position.x < objB.position.x + objB.size.x &&
                objA.position.x + objA.size.x > objB.position.x &&
                objA.position.y < objB.position.y + objB.size.y &&
                objA.position.y + objA.size.y > objB.position.y;
      }

      // Main Loop
      function loop() {
          ctx.fillStyle = activeScene.backgroundColor || '#000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          
          ctx.save();
          // Camera follow logic (simplified, centers on first player-like object or 0,0)
          ctx.translate(canvas.width/2 + camera.x, canvas.height/2 + camera.y);

          const gravity = activeScene.gravity || {x: 0, y: 0.5};

          // Physics & Logic Update
          activeScene.objects.forEach(obj => {
              if(!obj.visible) return;

              // Physics
              if(obj.physics && obj.physics.enabled && !obj.physics.isStatic) {
                  obj.velocity = obj.velocity || {x: 0, y: 0};
                  
                  // Gravity
                  if(obj.physics.hasGravity) obj.velocity.y += gravity.y;

                  // Move X
                  obj.position.x += obj.velocity.x;
                  // Collision X (Simplified)
                  
                  // Move Y
                  obj.position.y += obj.velocity.y;

                  // Collisions
                  obj.isGrounded = false;
                  activeScene.objects.forEach(solid => {
                      if(obj !== solid && solid.physics && solid.physics.isSolid) {
                          if(checkCollision(obj, solid)) {
                             // Simple ground resolution
                             if(obj.velocity.y > 0) {
                                 obj.position.y = solid.position.y - obj.size.y;
                                 obj.velocity.y = 0;
                                 obj.isGrounded = true;
                             }
                          }
                      }
                  });
                  
                  // Floor safety
                  if(obj.position.y > 2000) { obj.position.y = 0; obj.velocity.y = 0; }
              }

              // Scripts (Update & Key)
              if(obj.scripts) {
                  obj.scripts.forEach(s => {
                      if(s.trigger === 'onUpdate') executeScript(s, obj);
                      if(s.trigger === 'onKey' && pressedKeys.has(s.key)) executeScript(s, obj);
                  });
              }
          });

          // Render
          activeScene.objects.sort((a,b) => (a.zIndex || 0) - (b.zIndex || 0)).forEach(obj => {
              if(!obj.visible) return;
              ctx.save();
              // Standard Transform
              ctx.translate(obj.position.x + obj.size.x/2, obj.position.y + obj.size.y/2);
              ctx.rotate((obj.rotation || 0) * Math.PI / 180);
              
              if(obj.type === 'SPRITE' && obj.content) {
                  const img = new Image();
                  img.src = obj.content;
                  if(img.complete) ctx.drawImage(img, -obj.size.x/2, -obj.size.y/2, obj.size.x, obj.size.y);
              } else if (obj.type === 'TEXT') {
                  ctx.fillStyle = obj.color;
                  ctx.font = "20px Arial";
                  ctx.fillText(obj.content, -obj.size.x/2, 0);
              } else {
                  ctx.fillStyle = obj.color;
                  ctx.fillRect(-obj.size.x/2, -obj.size.y/2, obj.size.x, obj.size.y);
              }
              ctx.restore();
          });

          ctx.restore();
          requestAnimationFrame(loop);
      }
      
      // Start
      loop();
    `;

    const htmlContent = `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${project.name}</title>
    <style>body, html { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #000; touch-action: none; }</style>
</head>
<body>
    <script>
        // Return Game Engine Web Runtime
        ${runtimeEngine}
    </script>
</body>
</html>`;

    zip.file("index.html", htmlContent);
    const blob = await zip.generateAsync({type:"blob"});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${project.name.replace(/\s+/g, '_')}_export.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExitProject = () => {
      saveProjectToStorage(project);
      setShowProjectManager(true);
      setIsPlaying(false);
  };

  // --- RENDER ---
  if (showProjectManager) {
      return (
          <div className="h-screen w-screen bg-slate-950 text-white flex flex-col items-center p-8 overflow-y-auto custom-scrollbar">
              <div className="max-w-5xl w-full">
                  <h1 className="text-4xl font-bold mb-2 text-blue-500 tracking-tight text-center md:text-left">Return Game Engine</h1>
                  <p className="text-slate-400 mb-8 text-center md:text-left">Gestor de Proyectos. Crea, edita y exporta.</p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {/* New Project Card */}
                      <div className="bg-slate-900 p-6 rounded-lg border border-dashed border-slate-700 hover:border-blue-500 transition-all cursor-pointer group flex flex-col items-center justify-center min-h-[200px]" 
                          onClick={() => {
                              const newProj = {...TEMPLATE_PROJECT, id: generateId(), created: Date.now()};
                              setProject(newProj);
                              setActiveSceneId(newProj.activeSceneId);
                              setShowProjectManager(false);
                          }}>
                          <div className="bg-blue-600/20 w-16 h-16 rounded-full flex items-center justify-center text-blue-400 mb-4 group-hover:scale-110 transition-transform"><Plus size={32}/></div>
                          <h3 className="text-lg font-bold">Crear Nuevo</h3>
                          <p className="text-slate-500 text-sm">Proyecto en blanco</p>
                      </div>

                      {/* Saved Projects List */}
                      {savedProjects.map(proj => (
                          <div key={proj.id} className="bg-slate-800 p-5 rounded-lg border border-slate-700 hover:border-blue-500 transition-colors relative group flex flex-col min-h-[200px]" 
                               onClick={() => {
                                  setProject(proj);
                                  setActiveSceneId(proj.activeSceneId);
                                  setShowProjectManager(false);
                               }}>
                              <div className="flex-1">
                                  <div className="flex justify-between items-start mb-2">
                                      <div className="bg-slate-700 p-2 rounded text-blue-400"><FolderOpen size={24}/></div>
                                      <button onClick={(e) => deleteProject(e, proj.id)} className="text-slate-600 hover:text-red-500 p-1"><Trash2 size={16}/></button>
                                  </div>
                                  <h3 className="text-xl font-bold mb-1 truncate">{proj.name}</h3>
                                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
                                      <Calendar size={12}/> {new Date(proj.created).toLocaleDateString()}
                                      <Clock size={12}/> {new Date(proj.created).toLocaleTimeString()}
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                      <span className="bg-slate-900 px-2 py-1 rounded text-xs text-slate-400">{proj.scenes.length} Escenas</span>
                                      <span className="bg-slate-900 px-2 py-1 rounded text-xs text-slate-400">{proj.assets.length} Assets</span>
                                  </div>
                              </div>
                              <div className="mt-4 pt-4 border-t border-slate-700/50 flex justify-between items-center">
                                  <span className="text-xs text-slate-500 uppercase font-bold tracking-wider">Guardado Local</span>
                                  <ChevronRight size={16} className="text-slate-500 group-hover:text-blue-500 group-hover:translate-x-1 transition-all"/>
                              </div>
                          </div>
                      ))}
                  </div>
              </div>
          </div>
      );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-white overflow-hidden font-sans fixed inset-0">
      
      {/* Top Toolbar */}
      <div className="h-12 bg-slate-900 border-b border-slate-800 flex items-center px-2 md:px-4 justify-between z-30 shrink-0">
        <div className="flex items-center gap-2 md:gap-4">
           {/* Mobile Menu Toggles */}
           <div className="flex md:hidden gap-1">
               <button onClick={() => setLeftPanelOpen(!leftPanelOpen)} className={`p-1 rounded ${leftPanelOpen ? 'bg-slate-700' : ''}`}><Menu size={18}/></button>
               <button onClick={() => setRightPanelOpen(!rightPanelOpen)} className={`p-1 rounded ${rightPanelOpen ? 'bg-slate-700' : ''}`}><Settings size={18}/></button>
           </div>

          <button onClick={handleExitProject} className="text-slate-400 hover:text-white flex items-center gap-1 md:gap-2 text-[10px] md:text-xs font-bold uppercase tracking-wider bg-slate-800/50 px-2 py-1 rounded hover:bg-slate-800">
              <LogOut size={14}/> <span className="hidden md:inline">Guardar y Salir</span>
          </button>
          <div className="h-4 w-px bg-slate-700 mx-1"/>
          <h1 className="font-bold text-xs md:text-sm text-slate-200 truncate max-w-[100px] md:max-w-xs">{project.name}</h1>
        </div>

        <div className="flex items-center gap-2 bg-slate-800/50 p-1 rounded-lg border border-slate-700/50 absolute left-1/2 transform -translate-x-1/2">
           {!isPlaying ? (
               <button onClick={handleTogglePlay} className="bg-green-600 hover:bg-green-500 text-white px-4 md:px-6 py-1 rounded flex items-center gap-2 font-bold text-xs md:text-sm transition-all shadow-lg shadow-green-900/20">
                   <Play size={14} fill="currentColor" /> <span className="hidden md:inline">JUGAR</span>
               </button>
           ) : (
               <button onClick={handleTogglePlay} className="bg-red-600 hover:bg-red-500 text-white px-4 md:px-6 py-1 rounded flex items-center gap-2 font-bold text-xs md:text-sm transition-all animate-pulse">
                   <StopCircle size={14} fill="currentColor" /> <span className="hidden md:inline">DETENER</span>
               </button>
           )}
        </div>

        <div className="flex items-center gap-2">
           <button onClick={handleExportWeb} className="bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white px-2 py-1.5 rounded text-xs flex items-center gap-1 md:gap-2 border border-blue-900 transition-colors">
               <Download size={14}/> <span className="hidden md:inline">Exportar Web</span>
           </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        
        {/* Left Sidebar (Scenes, Assets & Hierarchy) */}
        {!isPlaying && (
            <div className={`
                fixed md:relative top-12 md:top-0 bottom-0 left-0 w-64 bg-slate-900 border-r border-slate-800 flex flex-col z-20 transition-transform duration-300 shadow-xl md:shadow-none
                ${leftPanelOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
                ${!leftPanelOpen && 'md:hidden'}
            `}>
                <div className="flex justify-between items-center p-2 md:hidden bg-slate-900 border-b border-slate-800">
                    <span className="text-xs font-bold text-slate-500">Gestor</span>
                    <button onClick={() => setLeftPanelOpen(false)}><X size={14}/></button>
                </div>
                
                {/* Scene Manager */}
                 <div className="h-1/4 flex flex-col min-h-0 border-b border-slate-800">
                    <div className="p-3 border-b border-slate-800 flex justify-between items-center bg-slate-800/50">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2"><Grid size={12}/> Escenas</span>
                        <button onClick={handleAddScene} className="text-slate-400 hover:text-white"><Plus size={14}/></button>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                        {project.scenes.map(scene => (
                            <div 
                                key={scene.id}
                                onClick={() => setActiveSceneId(scene.id)}
                                className={`flex items-center justify-between p-2 rounded cursor-pointer text-xs ${activeSceneId === scene.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
                            >
                                <span className="truncate">{scene.name}</span>
                                {project.scenes.length > 1 && (
                                    <button onClick={(e) => { e.stopPropagation(); handleDeleteScene(scene.id); }} className="text-slate-400 hover:text-white"><Trash2 size={10}/></button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Scene Hierarchy */}
                <div className="flex-1 flex flex-col min-h-0 border-b border-slate-800">
                    <div className="p-3 border-b border-slate-800 flex justify-between items-center bg-slate-800/50">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2"><Layout size={12}/> Jerarquía</span>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                        {activeScene.objects.map(obj => (
                            <div 
                                key={obj.id}
                                onClick={() => { setSelectedObjectId(obj.id); setTool('select'); if(isMobile) setLeftPanelOpen(false); }}
                                className={`flex items-center gap-2 p-2 rounded cursor-pointer text-xs ${selectedObjectId === obj.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
                            >
                                {obj.type === ObjectType.SHAPE && <Box size={12}/>}
                                {obj.type === ObjectType.SPRITE && <ImageIcon size={12}/>}
                                {obj.type === ObjectType.VIDEO && <Video size={12} className="text-red-400"/>}
                                {obj.type === ObjectType.MODEL && <FileBox size={12} className="text-orange-400"/>}
                                {obj.type === ObjectType.TEXT && <Type size={12}/>}
                                <span className="truncate">{obj.name}</span>
                                {obj.isUI && <span className="ml-auto text-[9px] bg-yellow-500/20 text-yellow-500 px-1 rounded">UI</span>}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Assets Panel */}
                <div className="h-1/3 flex flex-col min-h-0 bg-slate-900">
                    <div className="p-3 border-b border-slate-800 flex justify-between items-center bg-slate-800/50">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2"><FolderOpen size={12}/> Archivos</span>
                        <button onClick={() => fileInputRef.current?.click()} className="text-slate-400 hover:text-white"><Upload size={14}/></button>
                        <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} accept="image/*,audio/*,video/*,.glb,.gltf,.obj" />
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 grid grid-cols-3 gap-2 content-start">
                        {project.assets.map(asset => (
                            <div key={asset.id} className="aspect-square bg-slate-800 rounded border border-slate-700 flex items-center justify-center relative group overflow-hidden">
                                {asset.type === 'image' && <img src={asset.url} className="w-full h-full object-cover" />}
                                {asset.type === 'video' && <Video className="text-red-500"/>}
                                {asset.type === 'audio' && <Music className="text-blue-500"/>}
                                {asset.type === 'model' && <FileBox className="text-orange-500"/>}
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                    <span className="text-[9px] text-white px-1 text-center truncate w-full">{asset.name}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        )}

        {/* Main Viewport Area */}
        <div className="flex-1 relative bg-black flex flex-col w-full h-full">
            
            {/* Toolbar (Only in Edit Mode) */}
            {!isPlaying && (
                <div className="absolute top-4 left-4 flex flex-col gap-2 z-10 bg-slate-800/90 backdrop-blur p-1.5 rounded-lg border border-slate-700 shadow-xl">
                    <button onClick={() => setTool('select')} className={`p-2 rounded ${tool === 'select' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`} title="Seleccionar">
                        <MousePointer2 size={18} />
                    </button>
                    <button onClick={() => setTool('hand')} className={`p-2 rounded ${tool === 'hand' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`} title="Mover Vista">
                        <Hand size={18} />
                    </button>
                    <div className="h-px w-full bg-slate-700 my-1" />
                    <button onClick={() => handleAddObject(ObjectType.SPRITE)} className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-700" title="Añadir Imagen">
                        <ImageIcon size={18} />
                    </button>
                    <button onClick={() => handleAddObject(ObjectType.VIDEO)} className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-700" title="Añadir Video">
                        <Video size={18} />
                    </button>
                    <button onClick={() => handleAddObject(ObjectType.MODEL)} className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-700" title="Añadir Modelo 3D">
                        <FileBox size={18} />
                    </button>
                    <button onClick={() => handleAddObject(ObjectType.SHAPE)} className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-700" title="Añadir Forma">
                        <Box size={18} />
                    </button>
                    <button onClick={() => handleAddObject(ObjectType.TEXT)} className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-700" title="Añadir Texto">
                        <Type size={18} />
                    </button>
                    <button onClick={() => handleAddObject(ObjectType.BUTTON)} className="p-2 rounded text-slate-400 hover:text-white hover:bg-slate-700" title="Añadir Botón">
                        <Monitor size={18} />
                    </button>
                    <div className="h-px w-full bg-slate-700 my-1" />
                    <button onClick={() => setIs3DMode(!is3DMode)} className={`p-2 rounded ${is3DMode ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`} title="Modo 3D">
                        <Box size={18} className="rotate-45" />
                    </button>
                </div>
            )}

            <Viewport 
                objects={activeScene.objects}
                selectedObjectId={selectedObjectId}
                onSelectObject={setSelectedObjectId}
                onUpdateObject={handleUpdateObject}
                onObjectClickInPlayMode={(obj) => {
                    if (!isPlaying || !runtimeScene) return;
                    const nextObjects = [...runtimeScene.objects];
                    let modified = false;
                    for (const s of obj.scripts) {
                        if (s.trigger === 'onClick') {
                            const result = executeScript(s, obj.id, nextObjects, 0);
                            modified = true;
                            if (result.stop) break;
                        }
                    }
                    if(modified) setRuntimeScene({ ...runtimeScene, objects: nextObjects });
                }}
                tool={tool}
                camera={camera}
                zoom={zoom}
                setCamera={setCamera}
                setZoom={setZoom}
                is3DMode={is3DMode}
                isPlaying={isPlaying}
                onJoystickMove={handleJoystickMove}
                cameraRotation={cameraRotation}
                setCameraRotation={setCameraRotation}
                showJoystick={activeScene.showJoystick}
            />
            
            {/* Bottom Status Bar (Hidden on Mobile while playing) */}
            {(!isPlaying || !isMobile) && (
                <div className="h-6 bg-slate-900 border-t border-slate-800 flex items-center px-4 justify-between text-[10px] text-slate-500 select-none z-20 shrink-0">
                    <div className="flex gap-4">
                        <span className="hidden md:inline">X: {camera.x.toFixed(0)} Y: {camera.y.toFixed(0)}</span>
                        <span>Zoom: {(zoom * 100).toFixed(0)}%</span>
                        {is3DMode && <span>Ángulo: {cameraRotation.x.toFixed(0)}° / {cameraRotation.y.toFixed(0)}°</span>}
                        <span>Objs: {activeScene.objects.length}</span>
                    </div>
                    <div className="flex gap-2">
                        {is3DMode && <span className="text-purple-400 font-bold">VISTA 3D</span>}
                        {project.isMultiplayer && <span className="text-green-400 font-bold flex items-center gap-1"><Globe size={10}/> ONLINE</span>}
                    </div>
                </div>
            )}
        </div>

        {/* Right Sidebar (Inspector) */}
        {!isPlaying && (
            <div className={`
                fixed md:relative top-12 md:top-0 bottom-0 right-0 w-80 bg-slate-900 border-l border-slate-800 z-20 transition-transform duration-300 shadow-xl md:shadow-none
                ${rightPanelOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}
                ${!rightPanelOpen && 'md:hidden'}
            `}>
                <div className="flex justify-between items-center p-2 md:hidden bg-slate-900 border-b border-slate-800">
                    <span className="text-xs font-bold text-slate-500">Propiedades</span>
                    <button onClick={() => setRightPanelOpen(false)}><X size={14}/></button>
                </div>

                <Inspector 
                    selectedObject={activeScene.objects.find(o => o.id === selectedObjectId) || null}
                    onUpdateObject={handleUpdateObject}
                    onDeleteObject={handleDeleteObject}
                    onCloneObject={handleCloneObject}
                    onAddScript={handleAddScript}
                    onUpdateScript={handleUpdateScript}
                    onRemoveScript={handleRemoveScript}
                    availableAssets={project.assets}
                    globalVariables={project.variables}
                    onAddVariable={handleAddVariable}
                    onUpdateVariable={handleUpdateVariable}
                    onDeleteVariable={handleDeleteVariable}
                    sceneObjects={activeScene.objects}
                    activeScene={activeScene}
                    onUpdateScene={handleUpdateScene}
                />
            </div>
        )}
      </div>
    </div>
  );
};

export default App;
