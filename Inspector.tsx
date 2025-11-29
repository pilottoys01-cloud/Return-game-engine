
import React, { useState } from 'react';
import { GameObject, ObjectType, ScriptEvent, Animation, Variable, VariableScope, Scene } from '../types';
import { Trash2, Copy, Layers, Play, Settings, Type, Image as ImageIcon, Box, Monitor, Zap, Film, Plus, X, ChevronRight, ChevronDown, Globe, Database, Video, Music, Gamepad2, FileBox } from 'lucide-react';
import { generateId } from '../constants';

interface InspectorProps {
  selectedObject: GameObject | null;
  onUpdateObject: (id: string, changes: Partial<GameObject>) => void;
  onDeleteObject: (id: string) => void;
  onCloneObject: (id: string) => void;
  onAddScript: (objectId: string) => void;
  onUpdateScript: (objectId: string, scriptIndex: number, change: Partial<ScriptEvent>) => void;
  onRemoveScript: (objectId: string, scriptIndex: number) => void;
  availableAssets: any[];
  globalVariables: Variable[];
  onAddVariable: (scope: VariableScope) => void;
  onUpdateVariable: (id: string, changes: Partial<Variable>) => void;
  onDeleteVariable: (id: string) => void;
  sceneObjects?: GameObject[];
  activeScene: Scene;
  onUpdateScene: (changes: Partial<Scene>) => void;
}

const Inspector: React.FC<InspectorProps> = ({
  selectedObject,
  onUpdateObject,
  onDeleteObject,
  onCloneObject,
  onAddScript,
  onUpdateScript,
  onRemoveScript,
  availableAssets,
  globalVariables,
  onAddVariable,
  onUpdateVariable,
  onDeleteVariable,
  sceneObjects = [],
  activeScene,
  onUpdateScene
}) => {
  const [activeTab, setActiveTab] = useState<'props' | 'logic' | 'physics' | 'anim' | 'vars'>('props');

  // Render Global Variables Manager when no object is selected
  if (!selectedObject) {
    return (
      <div className="w-80 bg-slate-900 border-l border-slate-700 p-8 flex flex-col items-center justify-center text-slate-500 h-full">
        <Settings className="w-12 h-12 mb-4 opacity-50" />
        <p className="text-center text-sm mb-6">Selecciona un objeto para editar sus propiedades.</p>
        
        {/* SCENE SETTINGS */}
        <div className="w-full bg-slate-800 p-4 rounded mb-6 border border-slate-700">
             <h3 className="text-center text-xs font-bold mb-4 uppercase text-slate-400">Configuración de Escena</h3>
             <div className="space-y-3">
                 <div className="flex justify-between items-center">
                     <label className="text-xs text-slate-300 flex items-center gap-2"><Gamepad2 size={12}/> Mostrar Joystick</label>
                     <input type="checkbox" checked={activeScene.showJoystick} onChange={(e) => onUpdateScene({ showJoystick: e.target.checked })} className="accent-blue-500"/>
                 </div>
                 <div className="flex justify-between items-center">
                     <label className="text-xs text-slate-300">Color Fondo</label>
                     <input type="color" value={activeScene.backgroundColor} onChange={(e) => onUpdateScene({ backgroundColor: e.target.value })} className="bg-transparent w-6 h-6 border-none"/>
                 </div>
                 <div className="flex justify-between items-center">
                     <label className="text-xs text-slate-300">Gravedad Y</label>
                     <input type="number" step="0.1" value={activeScene.gravity?.y || 0} onChange={(e) => onUpdateScene({ gravity: { x: 0, y: parseFloat(e.target.value) } })} className="bg-slate-900 w-16 px-1 rounded text-right"/>
                 </div>
             </div>
        </div>

        <div className="mt-2 pt-8 border-t border-slate-800 w-full">
            <h3 className="text-center text-xs font-bold mb-4 uppercase">Variables Globales</h3>
             <button onClick={() => setActiveTab('vars')} className={`w-full py-2 rounded flex items-center justify-center gap-2 mb-2 ${activeTab === 'vars' ? 'bg-blue-600 text-white' : 'bg-slate-800 hover:bg-slate-700'}`}>
                 <Database size={16}/> Gestionar Variables
             </button>
             {activeTab === 'vars' && (
                 <div className="mt-4 space-y-2">
                     <div className="flex gap-2">
                         <button onClick={() => onAddVariable('global')} className="flex-1 bg-blue-900/50 hover:bg-blue-800 text-[10px] py-1 rounded text-blue-200 border border-blue-900">Global</button>
                         <button onClick={() => onAddVariable('cloud')} className="flex-1 bg-purple-900/50 hover:bg-purple-800 text-[10px] py-1 rounded text-purple-200 border border-purple-900">Cloud</button>
                     </div>
                     <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
                         {globalVariables.map(v => (
                             <div key={v.id} className="bg-slate-800 p-2 rounded text-xs border border-slate-700">
                                 <div className="flex justify-between items-center mb-1">
                                     <input value={v.name} onChange={(e) => onUpdateVariable(v.id, {name: e.target.value})} className="bg-transparent font-bold w-20 text-slate-200 focus:outline-none"/>
                                     <span className={`text-[9px] px-1 rounded uppercase font-bold ${v.scope === 'cloud' ? 'bg-purple-600 text-white' : 'bg-blue-600 text-white'}`}>{v.scope}</span>
                                     <button onClick={() => onDeleteVariable(v.id)} className="text-slate-500 hover:text-red-400"><Trash2 size={10}/></button>
                                 </div>
                                 <div className="flex items-center gap-2">
                                     <select value={v.type} onChange={(e) => onUpdateVariable(v.id, {type: e.target.value as any})} className="bg-slate-900 rounded px-1 text-[10px] py-0.5 border border-slate-700">
                                         <option value="number">Num</option>
                                         <option value="string">Txt</option>
                                         <option value="boolean">Bool</option>
                                     </select>
                                     <input 
                                        value={v.value} 
                                        onChange={(e) => onUpdateVariable(v.id, {value: v.type === 'number' ? parseFloat(e.target.value) : e.target.value})} 
                                        className="bg-slate-900 rounded flex-1 px-1 py-0.5 border border-slate-700"
                                        type={v.type === 'number' ? 'number' : 'text'}
                                     />
                                 </div>
                             </div>
                         ))}
                         {globalVariables.length === 0 && <p className="text-[10px] text-center italic opacity-50">Sin variables globales</p>}
                     </div>
                 </div>
             )}
        </div>
      </div>
    );
  }

  const handleChange = (field: keyof GameObject, value: any) => {
    onUpdateObject(selectedObject.id, { [field]: value });
  };

  const handlePhysicsChange = (field: string, value: any) => {
    onUpdateObject(selectedObject.id, {
      physics: { ...selectedObject.physics, [field]: value }
    });
  };

  const handleVectorChange = (field: 'position' | 'scale' | 'size', axis: 'x' | 'y', value: string) => {
    const num = parseFloat(value) || 0;
    onUpdateObject(selectedObject.id, {
      [field]: { ...selectedObject[field], [axis]: num }
    });
  };

  const handleSetAsset = (url: string, width?: number, height?: number) => {
      handleChange('content', url);
  };

  const handleFitToImage = () => {
      if(!selectedObject.content) return;
      const asset = availableAssets.find(a => a.url === selectedObject.content);
      if(asset && asset.width && asset.height) {
          onUpdateObject(selectedObject.id, { size: { x: asset.width, y: asset.height }});
      }
  };

  // Animation Handlers
  const handleAddAnimation = () => {
    const newAnim: Animation = {
      id: generateId(),
      name: `Anim ${selectedObject.animations.length + 1}`,
      frames: [],
      speed: 8,
      loop: true
    };
    onUpdateObject(selectedObject.id, { animations: [...selectedObject.animations, newAnim] });
  };

  const handleUpdateAnimation = (idx: number, changes: Partial<Animation>) => {
    const newAnims = [...selectedObject.animations];
    newAnims[idx] = { ...newAnims[idx], ...changes };
    onUpdateObject(selectedObject.id, { animations: newAnims });
  };

  const handleRemoveAnimation = (idx: number) => {
    const newAnims = selectedObject.animations.filter((_, i) => i !== idx);
    onUpdateObject(selectedObject.id, { animations: newAnims });
  };

  const handleAddFrame = (animIdx: number, url: string) => {
      if (!url) return;
      const newAnims = [...selectedObject.animations];
      newAnims[animIdx].frames.push({ id: generateId(), imageUrl: url });
      onUpdateObject(selectedObject.id, { animations: newAnims });
  };

  const handleRemoveFrame = (animIdx: number, frameIdx: number) => {
      const newAnims = [...selectedObject.animations];
      newAnims[animIdx].frames = newAnims[animIdx].frames.filter((_, i) => i !== frameIdx);
      onUpdateObject(selectedObject.id, { animations: newAnims });
  };

  return (
    <div className="w-80 bg-slate-900 border-l border-slate-700 flex flex-col h-full text-sm">
      {/* Header */}
      <div className="p-4 border-b border-slate-800 bg-slate-800/50">
        <div className="flex items-center gap-2 mb-3">
            {selectedObject.type === ObjectType.SHAPE && <Box size={16} className="text-blue-400"/>}
            {selectedObject.type === ObjectType.SPRITE && <ImageIcon size={16} className="text-purple-400"/>}
            {selectedObject.type === ObjectType.VIDEO && <Video size={16} className="text-red-400"/>}
            {selectedObject.type === ObjectType.MODEL && <FileBox size={16} className="text-orange-400"/>}
            {selectedObject.type === ObjectType.TEXT && <Type size={16} className="text-green-400"/>}
            {selectedObject.type === ObjectType.BUTTON && <Monitor size={16} className="text-yellow-400"/>}
            <input 
                type="text" 
                value={selectedObject.name} 
                onChange={(e) => handleChange('name', e.target.value)}
                className="bg-transparent font-bold text-white focus:outline-none focus:border-b border-blue-500 w-full"
            />
        </div>
        <div className="flex gap-2">
            <button onClick={() => onCloneObject(selectedObject.id)} className="flex-1 bg-slate-700 hover:bg-slate-600 py-1 rounded text-xs flex items-center justify-center gap-1"><Copy size={12}/> Clonar</button>
            <button onClick={() => onDeleteObject(selectedObject.id)} className="flex-1 bg-red-900/30 hover:bg-red-900/50 text-red-200 py-1 rounded text-xs flex items-center justify-center gap-1"><Trash2 size={12}/> Eliminar</button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800">
        <button onClick={() => setActiveTab('props')} className={`flex-1 py-2 text-center border-b-2 ${activeTab === 'props' ? 'border-blue-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`} title="Propiedades"><Settings size={16} className="mx-auto"/></button>
        <button onClick={() => setActiveTab('logic')} className={`flex-1 py-2 text-center border-b-2 ${activeTab === 'logic' ? 'border-yellow-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`} title="Lógica / Eventos"><Zap size={16} className="mx-auto"/></button>
        <button onClick={() => setActiveTab('physics')} className={`flex-1 py-2 text-center border-b-2 ${activeTab === 'physics' ? 'border-green-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`} title="Físicas"><Box size={16} className="mx-auto"/></button>
        <button onClick={() => setActiveTab('anim')} className={`flex-1 py-2 text-center border-b-2 ${activeTab === 'anim' ? 'border-purple-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'}`} title="Animación"><Film size={16} className="mx-auto"/></button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
        
        {/* PROPERTIES TAB */}
        {activeTab === 'props' && (
            <>
                {/* Transform */}
                <div className="space-y-3">
                    <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider">Transformación</h3>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="text-[10px] text-slate-500 mb-1 block">Pos X</label>
                            <input type="number" value={selectedObject.position.x} onChange={(e) => handleVectorChange('position', 'x', e.target.value)} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-blue-500 outline-none" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500 mb-1 block">Pos Y</label>
                            <input type="number" value={selectedObject.position.y} onChange={(e) => handleVectorChange('position', 'y', e.target.value)} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-blue-500 outline-none" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500 mb-1 block">Ancho</label>
                            <input type="number" value={selectedObject.size.x} onChange={(e) => handleVectorChange('size', 'x', e.target.value)} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-blue-500 outline-none" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500 mb-1 block">Alto</label>
                            <input type="number" value={selectedObject.size.y} onChange={(e) => handleVectorChange('size', 'y', e.target.value)} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-blue-500 outline-none" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500 mb-1 block">Rotación</label>
                            <input type="number" value={selectedObject.rotation} onChange={(e) => handleChange('rotation', parseFloat(e.target.value))} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-blue-500 outline-none" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500 mb-1 block">Capa (Z-Index)</label>
                            <input type="number" value={selectedObject.zIndex} onChange={(e) => handleChange('zIndex', parseFloat(e.target.value))} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-blue-500 outline-none" />
                        </div>
                        <div>
                            <label className="text-[10px] text-purple-400 mb-1 block font-bold">Pos Z (3D)</label>
                            <input type="number" value={selectedObject.z} onChange={(e) => handleChange('z', parseFloat(e.target.value))} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-purple-500 outline-none" />
                        </div>
                        <div>
                            <label className="text-[10px] text-purple-400 mb-1 block font-bold">Profundidad (3D)</label>
                            <input type="number" value={selectedObject.depth} onChange={(e) => handleChange('depth', parseFloat(e.target.value))} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-purple-500 outline-none" />
                        </div>
                    </div>
                </div>

                {/* Appearance */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                    <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider">Apariencia</h3>
                    
                    <div className="flex items-center justify-between">
                        <label className="text-xs text-slate-300">Visible</label>
                        <input type="checkbox" checked={selectedObject.visible} onChange={(e) => handleChange('visible', e.target.checked)} className="accent-blue-500" />
                    </div>

                    <div className="flex items-center justify-between">
                        <label className="text-xs text-yellow-400 font-bold" title="Fijar a pantalla (Interfaz de Usuario)">Es Interfaz (HUD)</label>
                        <input type="checkbox" checked={selectedObject.isUI} onChange={(e) => handleChange('isUI', e.target.checked)} className="accent-yellow-500" />
                    </div>

                     {selectedObject.type !== ObjectType.SPRITE && selectedObject.type !== ObjectType.VIDEO && selectedObject.type !== ObjectType.MODEL && (
                        <div>
                            <label className="text-xs text-slate-500 mb-1 block">Color</label>
                            <div className="flex gap-2">
                                <input type="color" value={selectedObject.color} onChange={(e) => handleChange('color', e.target.value)} className="bg-transparent h-8 w-8 cursor-pointer border-none" />
                                <input type="text" value={selectedObject.color} onChange={(e) => handleChange('color', e.target.value)} className="flex-1 bg-slate-800 rounded px-2 py-1 text-white border border-slate-700" />
                            </div>
                        </div>
                    )}

                    {(selectedObject.type === ObjectType.TEXT || selectedObject.type === ObjectType.BUTTON) && (
                        <div>
                            <label className="text-xs text-slate-500 mb-1 block">Contenido de Texto</label>
                            <input type="text" value={selectedObject.content} onChange={(e) => handleChange('content', e.target.value)} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 focus:border-blue-500 outline-none" />
                        </div>
                    )}

                     {(selectedObject.type === ObjectType.SPRITE || selectedObject.type === ObjectType.VIDEO || selectedObject.type === ObjectType.MODEL) && (
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <label className="text-xs text-slate-500">
                                    {selectedObject.type === ObjectType.MODEL ? 'Modelo 3D (GLB)' : 'Imagen / Video'}
                                </label>
                                <button onClick={handleFitToImage} className="text-[9px] bg-blue-900/50 text-blue-300 px-1 py-0.5 rounded border border-blue-900 hover:bg-blue-800">Auto-ajustar Tamaño</button>
                            </div>
                            {availableAssets.filter(a => a.type === 'image' || a.type === 'video' || a.type === 'model').length > 0 ? (
                                <div className="grid grid-cols-4 gap-2 bg-slate-800 p-2 rounded max-h-32 overflow-y-auto">
                                    {availableAssets.filter(a => a.type === 'image' || a.type === 'video' || a.type === 'model').map(asset => (
                                        <div 
                                            key={asset.id} 
                                            onClick={() => handleSetAsset(asset.url, asset.width, asset.height)}
                                            className={`aspect-square bg-slate-900 rounded cursor-pointer border-2 relative ${selectedObject.content === asset.url ? 'border-blue-500' : 'border-transparent hover:border-slate-500'}`}
                                        >
                                            {asset.type === 'image' && <img src={asset.url} className="w-full h-full object-cover rounded-sm" />}
                                            {asset.type === 'video' && <div className="w-full h-full flex items-center justify-center text-red-400"><Video size={16} /></div>}
                                            {asset.type === 'model' && <div className="w-full h-full flex items-center justify-center text-orange-400"><FileBox size={16} /></div>}
                                            
                                            <span className="absolute bottom-0 text-[8px] bg-black/50 text-white w-full truncate px-1">{asset.name}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500 italic">Sube archivos en el panel izquierdo.</p>
                            )}
                        </div>
                    )}
                </div>

                {/* Multiplayer Settings */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                     <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider flex items-center gap-1"><Globe size={12}/> Multiplayer Online</h3>
                     <div className="flex items-center justify-between">
                        <label className="text-xs text-slate-300">Sincronizar en Red</label>
                        <input type="checkbox" checked={selectedObject.isNetworked} onChange={(e) => handleChange('isNetworked', e.target.checked)} className="accent-blue-500" />
                    </div>
                </div>
            </>
        )}

        {/* LOGIC TAB */}
        {activeTab === 'logic' && (
            <div className="space-y-4">
                 <div className="flex justify-between items-center">
                     <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider">Scripts Visuales</h3>
                     <button onClick={() => onAddScript(selectedObject.id)} className="text-blue-400 hover:text-blue-300 text-xs flex items-center gap-1"><Plus size={12}/> Agregar Evento</button>
                 </div>

                 {selectedObject.scripts.length === 0 && (
                     <div className="text-center py-8 text-slate-600 border border-dashed border-slate-800 rounded">
                         <Zap size={24} className="mx-auto mb-2 opacity-50"/>
                         <p>No hay eventos.</p>
                     </div>
                 )}

                 {selectedObject.scripts.map((script, idx) => (
                     <div key={script.id} className="bg-slate-800 rounded border border-slate-700 p-3 space-y-3 relative group">
                         <button onClick={() => onRemoveScript(selectedObject.id, idx)} className="absolute top-2 right-2 text-slate-600 hover:text-red-400"><X size={14}/></button>
                         
                         {/* Trigger */}
                         <div>
                             <label className="text-[10px] text-yellow-500 uppercase font-bold block mb-1">CUANDO (Trigger)</label>
                             <select 
                                value={script.trigger}
                                onChange={(e) => onUpdateScript(selectedObject.id, idx, { trigger: e.target.value as any })}
                                className="w-full bg-slate-900 rounded px-2 py-1 text-white border border-slate-700 text-xs"
                             >
                                 <option value="onStart">Al Iniciar (On Start)</option>
                                 <option value="onClick">Al Tocar/Clic (On Click)</option>
                                 <option value="onUpdate">Siempre (Game Loop)</option>
                                 <option value="onCollide">Al Chocar (On Collision)</option>
                                 <option value="onKey">Tecla Presionada (Keyboard)</option>
                                 <option value="onJoystick">Al mover Joystick</option>
                             </select>
                         </div>

                         {script.trigger === 'onKey' && (
                             <div>
                                 <label className="text-[10px] text-slate-400 block mb-1">Tecla</label>
                                 <select 
                                    value={script.key || 'Space'}
                                    onChange={(e) => onUpdateScript(selectedObject.id, idx, { key: e.target.value })}
                                    className="w-full bg-slate-900 rounded px-2 py-1 text-white border border-slate-700 text-xs"
                                 >
                                     <option value="ArrowUp">Flecha Arriba</option>
                                     <option value="ArrowDown">Flecha Abajo</option>
                                     <option value="ArrowLeft">Flecha Izquierda</option>
                                     <option value="ArrowRight">Flecha Derecha</option>
                                     <option value=" ">Espacio</option>
                                     <option value="Enter">Enter</option>
                                 </select>
                             </div>
                         )}

                         {/* Action */}
                         <div>
                             <label className="text-[10px] text-blue-500 uppercase font-bold block mb-1">HACER (Action)</label>
                             <select 
                                value={script.action}
                                onChange={(e) => onUpdateScript(selectedObject.id, idx, { action: e.target.value as any })}
                                className="w-full bg-slate-900 rounded px-2 py-1 text-white border border-slate-700 text-xs"
                             >
                                 <option value="move">Mover (Translate)</option>
                                 <option value="moveWithJoystick">Mover con Joystick</option>
                                 <option value="jump">Saltar (Física)</option>
                                 <option value="rotate">Rotar</option>
                                 <option value="destroy">Destruir Objeto</option>
                                 <option value="loadScene">Cambiar Escena</option>
                                 <option value="playSound">Reproducir Sonido</option>
                                 <option value="cameraFollow">Cámara Seguir</option>
                                 <option value="setAnimation">Cambiar Animación</option>
                                 <option value="patrol">Patrullar (IA Simple)</option>
                                 <option value="setVariable">Fijar Variable</option>
                                 <option value="checkVariable">Verificar Variable</option>
                             </select>
                         </div>
                         
                         {/* Target Selection */}
                         <div>
                             <label className="text-[10px] text-slate-400 block mb-1">Objetivo (Target)</label>
                             <select 
                                value={script.parameters.targetId || 'self'}
                                onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, targetId: e.target.value } })}
                                className="w-full bg-slate-900 rounded px-2 py-1 text-white border border-slate-700 text-xs"
                             >
                                 <option value="self">Mismo Objeto (Self)</option>
                                 {sceneObjects.filter(o => o.id !== selectedObject.id).map(obj => (
                                     <option key={obj.id} value={obj.id}>{obj.name}</option>
                                 ))}
                             </select>
                         </div>

                         {/* Parameters based on action */}
                         <div className="bg-slate-900/50 p-2 rounded">
                            {script.action === 'move' && (
                                <div className="grid grid-cols-2 gap-2">
                                    <input type="number" placeholder="X" value={script.parameters.x || 0} onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, x: parseFloat(e.target.value) } })} className="bg-slate-800 rounded px-2 py-1 text-xs w-full"/>
                                    <input type="number" placeholder="Y" value={script.parameters.y || 0} onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, y: parseFloat(e.target.value) } })} className="bg-slate-800 rounded px-2 py-1 text-xs w-full"/>
                                </div>
                            )}
                            {script.action === 'moveWithJoystick' && (
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="col-span-2 flex justify-between items-center mb-1">
                                         <label className="text-xs text-slate-400">Velocidad</label>
                                         <input type="number" placeholder="Speed" value={script.parameters.speed || 5} onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, speed: parseFloat(e.target.value) } })} className="bg-slate-800 rounded px-2 py-1 text-xs w-16 text-right"/>
                                    </div>
                                    <div className="col-span-2 flex justify-between items-center">
                                         <label className="text-xs text-slate-400">Rotar con Movimiento</label>
                                         <input type="checkbox" checked={!script.parameters.disableRotation} onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, disableRotation: !e.target.checked } })} />
                                    </div>
                                </div>
                            )}
                            {script.action === 'setVariable' && (
                                <div className="space-y-2">
                                    <select 
                                        value={script.parameters.variableId || ''} 
                                        onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, variableId: e.target.value } })}
                                        className="w-full bg-slate-800 rounded px-2 py-1 text-xs"
                                    >
                                        <option value="">Seleccionar Variable...</option>
                                        {globalVariables.map(v => (
                                            <option key={v.id} value={v.id}>{v.name} ({v.scope})</option>
                                        ))}
                                    </select>
                                    <div className="flex gap-2">
                                        <select 
                                            value={script.parameters.operation || 'set'} 
                                            onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, operation: e.target.value } })}
                                            className="w-1/3 bg-slate-800 rounded px-2 py-1 text-xs"
                                        >
                                            <option value="set">Fijar (=)</option>
                                            <option value="add">Sumar (+)</option>
                                            <option value="sub">Restar (-)</option>
                                        </select>
                                        <input 
                                            type="text" 
                                            placeholder="Valor"
                                            value={script.parameters.value} 
                                            onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, value: e.target.value } })} 
                                            className="flex-1 bg-slate-800 rounded px-2 py-1 text-xs"
                                        />
                                    </div>
                                </div>
                            )}
                            {script.action === 'checkVariable' && (
                                <div className="space-y-2">
                                    <select 
                                        value={script.parameters.variableId || ''} 
                                        onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, variableId: e.target.value } })}
                                        className="w-full bg-slate-800 rounded px-2 py-1 text-xs"
                                    >
                                        <option value="">Si variable...</option>
                                        {globalVariables.map(v => (
                                            <option key={v.id} value={v.id}>{v.name}</option>
                                        ))}
                                    </select>
                                    <div className="flex gap-2">
                                        <select 
                                            value={script.parameters.condition || 'equal'} 
                                            onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, condition: e.target.value } })}
                                            className="w-1/3 bg-slate-800 rounded px-2 py-1 text-xs"
                                        >
                                            <option value="equal">Igual (==)</option>
                                            <option value="greater">Mayor (&gt;)</option>
                                            <option value="less">Menor (&lt;)</option>
                                        </select>
                                        <input 
                                            type="text" 
                                            placeholder="Valor"
                                            value={script.parameters.value} 
                                            onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, value: e.target.value } })} 
                                            className="flex-1 bg-slate-800 rounded px-2 py-1 text-xs"
                                        />
                                    </div>
                                    <p className="text-[9px] text-slate-500 italic">Si es falso, se detiene la ejecución.</p>
                                </div>
                            )}
                            {script.action === 'jump' && (
                                <div className="flex gap-2 items-center">
                                    <label className="text-xs text-slate-400">Fuerza:</label>
                                    <input type="number" value={script.parameters.force || -10} onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, force: parseFloat(e.target.value) } })} className="bg-slate-800 rounded px-2 py-1 text-xs w-full"/>
                                </div>
                            )}
                            {script.action === 'patrol' && (
                                <div className="flex gap-2 items-center">
                                    <label className="text-xs text-slate-400">Distancia:</label>
                                    <input type="number" value={script.parameters.distance || 100} onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, distance: parseFloat(e.target.value) } })} className="bg-slate-800 rounded px-2 py-1 text-xs w-full"/>
                                    <label className="text-xs text-slate-400">Vel:</label>
                                    <input type="number" value={script.parameters.speed || 2} onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, speed: parseFloat(e.target.value) } })} className="bg-slate-800 rounded px-2 py-1 text-xs w-full"/>
                                </div>
                            )}
                            {script.action === 'rotate' && (
                                <div className="flex gap-2 items-center">
                                    <label className="text-xs text-slate-400">Grados:</label>
                                    <input type="number" value={script.parameters.amount || 5} onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, amount: parseFloat(e.target.value) } })} className="bg-slate-800 rounded px-2 py-1 text-xs w-full"/>
                                </div>
                            )}
                            {script.action === 'playSound' && (
                                <select 
                                    value={script.parameters.soundName || ''}
                                    onChange={(e) => onUpdateScript(selectedObject.id, idx, { parameters: { ...script.parameters, soundName: e.target.value } })}
                                    className="w-full bg-slate-800 rounded px-2 py-1 text-xs"
                                >
                                    <option value="">Selecciona audio...</option>
                                    {availableAssets.filter(a => a.type === 'audio').map(a => (
                                        <option key={a.id} value={a.name}>{a.name}</option>
                                    ))}
                                </select>
                            )}
                         </div>
                     </div>
                 ))}
            </div>
        )}

        {/* PHYSICS TAB */}
        {activeTab === 'physics' && (
            <div className="space-y-4">
                 <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider mb-2">Motor de Físicas</h3>
                 <div className="flex items-center justify-between mb-4 bg-slate-800 p-2 rounded">
                        <label className="text-xs text-white font-bold">Activar Físicas</label>
                        <input type="checkbox" checked={selectedObject.physics.enabled} onChange={(e) => handlePhysicsChange('enabled', e.target.checked)} className="accent-green-500 scale-125" />
                 </div>

                 {selectedObject.physics.enabled && (
                     <div className="space-y-3 pl-2 border-l-2 border-slate-700">
                         <div className="flex items-center justify-between">
                            <label className="text-xs text-slate-300">Gravedad</label>
                            <input type="checkbox" checked={selectedObject.physics.hasGravity} onChange={(e) => handlePhysicsChange('hasGravity', e.target.checked)} className="accent-blue-500" />
                        </div>
                        <div className="flex items-center justify-between">
                            <label className="text-xs text-slate-300" title="Actúa como suelo/pared">Es Sólido (Plataforma)</label>
                            <input type="checkbox" checked={selectedObject.physics.isSolid} onChange={(e) => handlePhysicsChange('isSolid', e.target.checked)} className="accent-blue-500" />
                        </div>
                        <div className="flex items-center justify-between">
                            <label className="text-xs text-slate-300" title="No se mueve al ser golpeado">Estático (Inamovible)</label>
                            <input type="checkbox" checked={selectedObject.physics.isStatic} onChange={(e) => handlePhysicsChange('isStatic', e.target.checked)} className="accent-blue-500" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500 block mb-1">Masa (Peso)</label>
                            <input type="number" value={selectedObject.physics.mass} onChange={(e) => handlePhysicsChange('mass', parseFloat(e.target.value))} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 text-xs" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500 block mb-1">Rebote (0-1)</label>
                            <input type="number" step="0.1" max="1" min="0" value={selectedObject.physics.bounciness} onChange={(e) => handlePhysicsChange('bounciness', parseFloat(e.target.value))} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 text-xs" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-500 block mb-1">Fricción (0-1)</label>
                            <input type="number" step="0.1" max="1" min="0" value={selectedObject.physics.friction} onChange={(e) => handlePhysicsChange('friction', parseFloat(e.target.value))} className="w-full bg-slate-800 rounded px-2 py-1 text-white border border-slate-700 text-xs" />
                        </div>
                     </div>
                 )}
            </div>
        )}

        {/* ANIMATION TAB */}
        {activeTab === 'anim' && (
            <div className="space-y-4">
                 <div className="flex justify-between items-center">
                     <h3 className="font-bold text-slate-400 text-xs uppercase tracking-wider">Animaciones</h3>
                     <button onClick={handleAddAnimation} className="text-purple-400 hover:text-purple-300 text-xs flex items-center gap-1"><Plus size={12}/> Nueva</button>
                 </div>
                 
                 {selectedObject.animations.map((anim, idx) => (
                     <div key={anim.id} className="bg-slate-800 rounded border border-slate-700 p-3 relative group">
                         <div className="flex justify-between items-center mb-2">
                             <input 
                                value={anim.name} 
                                onChange={(e) => handleUpdateAnimation(idx, { name: e.target.value })}
                                className="bg-transparent text-xs font-bold text-white w-24 focus:outline-none"
                             />
                             <div className="flex gap-2">
                                 <button onClick={() => onUpdateObject(selectedObject.id, { activeAnimationId: anim.id })} title="Reproducir esta" className={`p-1 rounded ${selectedObject.activeAnimationId === anim.id ? 'text-green-400 bg-green-900/30' : 'text-slate-500'}`}><Play size={10}/></button>
                                 <button onClick={() => handleRemoveAnimation(idx)} className="text-slate-500 hover:text-red-400"><X size={12}/></button>
                             </div>
                         </div>
                         
                         <div className="grid grid-cols-2 gap-2 mb-2">
                             <div>
                                <label className="text-[9px] text-slate-500 block">Velocidad (FPS)</label>
                                <input type="number" value={anim.speed} onChange={(e) => handleUpdateAnimation(idx, { speed: parseFloat(e.target.value) })} className="w-full bg-slate-900 rounded px-1 py-0.5 text-xs text-white border border-slate-700"/>
                             </div>
                             <div className="flex items-center pt-3 gap-2">
                                <label className="text-[9px] text-slate-500">Loop</label>
                                <input type="checkbox" checked={anim.loop} onChange={(e) => handleUpdateAnimation(idx, { loop: e.target.checked })}/>
                             </div>
                         </div>

                         {/* Frames */}
                         <div className="space-y-1">
                             <p className="text-[9px] text-slate-500 font-bold uppercase">Fotogramas ({anim.frames.length})</p>
                             <div className="flex flex-wrap gap-1">
                                 {anim.frames.map((frame, fIdx) => (
                                     <div key={frame.id} className="w-8 h-8 relative group/frame">
                                         <img src={frame.imageUrl} className="w-full h-full object-cover rounded border border-slate-600 bg-slate-900"/>
                                         <button onClick={() => handleRemoveFrame(idx, fIdx)} className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-3 h-3 flex items-center justify-center text-[8px] opacity-0 group-hover/frame:opacity-100">×</button>
                                     </div>
                                 ))}
                                 <div className="dropdown relative group/add">
                                     <button className="w-8 h-8 border border-dashed border-slate-600 rounded flex items-center justify-center text-slate-500 hover:text-white hover:border-white text-xs">+</button>
                                     <div className="absolute top-full left-0 mt-1 w-32 bg-slate-800 border border-slate-600 rounded shadow-xl hidden group-hover/add:block z-50 p-1 max-h-32 overflow-y-auto">
                                         {availableAssets.filter(a => a.type === 'image').map(a => (
                                             <div key={a.id} onClick={() => handleAddFrame(idx, a.url)} className="flex items-center gap-1 p-1 hover:bg-slate-700 cursor-pointer">
                                                 <img src={a.url} className="w-4 h-4 rounded"/>
                                                 <span className="text-[9px] truncate">{a.name}</span>
                                             </div>
                                         ))}
                                         {availableAssets.filter(a => a.type === 'image').length === 0 && <span className="text-[9px] p-1 text-slate-500">Sin imágenes</span>}
                                     </div>
                                 </div>
                             </div>
                         </div>
                     </div>
                 ))}
                 {selectedObject.animations.length === 0 && (
                     <p className="text-xs text-slate-500 italic text-center">Añade una animación para empezar.</p>
                 )}
            </div>
        )}
      </div>
    </div>
  );
};

export default Inspector;