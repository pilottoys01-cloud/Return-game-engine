import React, { useRef, useState, useEffect, useMemo } from 'react';
import { GameObject, ObjectType, ToolMode, Vector2 } from '../types';
import { Move, MousePointer2, Hand, Maximize, RotateCw } from 'lucide-react';

// Removed global declaration that was breaking JSX.IntrinsicElements

interface ViewportProps {
  objects: GameObject[];
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  onUpdateObject: (id: string, changes: Partial<GameObject>) => void;
  onObjectClickInPlayMode: (obj: GameObject) => void;
  tool: ToolMode;
  camera: Vector2;
  zoom: number;
  setCamera: (pos: Vector2) => void;
  setZoom: (zoom: number) => void;
  is3DMode: boolean;
  isPlaying: boolean;
  onJoystickMove?: (vec: Vector2) => void;
  cameraRotation?: Vector2;
  setCameraRotation?: (rot: Vector2) => void;
  showJoystick?: boolean;
}

const Joystick: React.FC<{ onMove: (vec: Vector2) => void }> = ({ onMove }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [active, setActive] = useState(false);
    const [pos, setPos] = useState({ x: 0, y: 0 });
    const [origin, setOrigin] = useState({ x: 0, y: 0 });
    const touchId = useRef<number | null>(null);

    const handleStart = (e: React.PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setActive(true);
        setOrigin({ x: e.clientX, y: e.clientY });
        setPos({ x: 0, y: 0 });
        touchId.current = e.pointerId;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
    };

    const handleMove = (e: React.PointerEvent) => {
        if (!active) return;
        const dx = e.clientX - origin.x;
        const dy = e.clientY - origin.y;
        
        const radius = 40;
        const distance = Math.sqrt(dx*dx + dy*dy);
        const factor = distance > radius ? radius / distance : 1;
        
        const clampedX = dx * factor;
        const clampedY = dy * factor;

        setPos({ x: clampedX, y: clampedY });
        onMove({ x: clampedX / radius, y: clampedY / radius });
    };

    const handleEnd = (e: React.PointerEvent) => {
        if (e.pointerId !== touchId.current) return;
        setActive(false);
        setPos({ x: 0, y: 0 });
        onMove({ x: 0, y: 0 });
        touchId.current = null;
    };

    return (
        <div 
            className="absolute bottom-8 left-8 w-24 h-24 bg-white/10 rounded-full backdrop-blur-sm border border-white/20 flex items-center justify-center z-50 pointer-events-auto"
            style={{ touchAction: 'none' }}
            onPointerDown={handleStart}
            onPointerMove={handleMove}
            onPointerUp={handleEnd}
            onPointerCancel={handleEnd}
        >
            <div 
                className="w-10 h-10 bg-white/50 rounded-full shadow-lg"
                style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
            />
        </div>
    );
};

// Optimization: Memoized Game Entity to prevent unnecessary re-renders of DOM nodes
const GameEntity = React.memo(({ obj, isPlaying, isSelected, is3DMode, onPointerDown }: {
    obj: GameObject,
    isPlaying: boolean,
    isSelected: boolean,
    is3DMode: boolean,
    onPointerDown: (e: React.PointerEvent) => void
}) => {
    // Determine content type
    const isVideo = obj.type === ObjectType.VIDEO || (obj.type === ObjectType.SPRITE && obj.content?.match(/\.(mp4|webm)|data:video/));
    const isModel = obj.type === ObjectType.MODEL;

    return (
        <div
            onPointerDown={onPointerDown}
            className={`absolute flex items-center justify-center select-none 
                ${!isPlaying && 'hover:ring-1 hover:ring-white/50 group'} 
                ${isSelected ? 'ring-2 ring-blue-500 z-50' : ''}
                ${isPlaying && (obj.type === ObjectType.BUTTON || obj.scripts.length > 0) ? 'cursor-pointer active:scale-95 transition-transform' : ''}
                ${isPlaying ? 'pointer-events-auto' : ''}
            `}
            style={{
                transform: `translate3d(${obj.position.x}px, ${obj.position.y}px, ${is3DMode && !obj.isUI ? obj.z : 0}px) rotate(${obj.rotation}deg) scale(${obj.scale.x}, ${obj.scale.y})`,
                width: obj.size.x,
                height: obj.size.y,
                backgroundColor: (obj.type === ObjectType.SPRITE || obj.type === ObjectType.VIDEO || obj.type === ObjectType.MODEL) ? 'transparent' : obj.color,
                zIndex: obj.zIndex,
                // Changed from 'cover' to '100% 100%' to show full image
                backgroundImage: (obj.type === ObjectType.SPRITE && obj.content && !isVideo && !isModel) ? `url(${obj.content})` : 'none',
                backgroundSize: '100% 100%', 
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                color: obj.type === ObjectType.TEXT || obj.type === ObjectType.BUTTON ? obj.color : 'white',
                boxShadow: is3DMode && !obj.isUI && !isModel ? `0 0 0 1px rgba(0,0,0,0.1), ${obj.depth}px ${obj.depth}px 0px rgba(0,0,0,0.2)` : 'none',
                transformStyle: is3DMode ? 'preserve-3d' : 'flat',
                border: obj.type === ObjectType.BUTTON ? `2px solid ${obj.color}` : 'none',
                borderRadius: obj.type === ObjectType.BUTTON ? '8px' : '0px',
                touchAction: 'none', // Important for mobile interactions
                willChange: 'transform', // GPU Optimization
                backfaceVisibility: 'hidden' // GPU Optimization
            }}
        >
            {isVideo && obj.content && (
                <video 
                    src={obj.content} 
                    className="w-full h-full object-fill pointer-events-none" 
                    autoPlay={isPlaying} 
                    muted={!isPlaying} // Mute in editor to avoid noise
                    loop 
                    playsInline
                />
            )}

            {isModel && obj.content && (
                // @ts-ignore
                <model-viewer
                    src={obj.content}
                    ar
                    camera-controls={isPlaying} // Allow user to rotate camera around model in play mode
                    auto-rotate={!isPlaying}
                    shadow-intensity="1"
                    style={{ width: '100%', height: '100%' }}
                ></model-viewer>
            )}

            {obj.type === ObjectType.TEXT && (
                <span style={{ fontSize: 24, pointerEvents: 'none', whiteSpace: 'nowrap' }}>{obj.content || 'Texto'}</span>
            )}
            
            {obj.type === ObjectType.BUTTON && (
                <div className="flex items-center justify-center w-full h-full font-bold pointer-events-none">
                    {obj.content || 'Botón'}
                </div>
            )}
            
            {!isPlaying && isSelected && (
                <div className="absolute -top-6 left-0 bg-blue-500 text-xs px-1 text-white rounded whitespace-nowrap z-50 pointer-events-none">
                    {obj.name}
                </div>
            )}
        </div>
    );
}, (prev, next) => {
    // Custom comparison function for performance
    if (prev.isSelected !== next.isSelected) return false;
    if (prev.is3DMode !== next.is3DMode) return false;
    if (prev.isPlaying !== next.isPlaying) return false;
    
    const o1 = prev.obj;
    const o2 = next.obj;
    
    // Deep compare relevant visual props only
    return (
        o1.position.x === o2.position.x &&
        o1.position.y === o2.position.y &&
        o1.rotation === o2.rotation &&
        o1.size.x === o2.size.x &&
        o1.size.y === o2.size.y &&
        o1.content === o2.content &&
        o1.color === o2.color &&
        o1.visible === o2.visible &&
        o1.z === o2.z &&
        o1.depth === o2.depth &&
        o1.scale.x === o2.scale.x &&
        o1.scale.y === o2.scale.y
    );
});

const Viewport: React.FC<ViewportProps> = ({
  objects,
  selectedObjectId,
  onSelectObject,
  onUpdateObject,
  onObjectClickInPlayMode,
  tool,
  camera,
  zoom,
  setCamera,
  setZoom,
  is3DMode,
  isPlaying,
  onJoystickMove,
  cameraRotation = { x: 45, y: 0 },
  setCameraRotation,
  showJoystick = true
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [dragStart, setDragStart] = useState<Vector2>({ x: 0, y: 0 });
  const [draggingObjectId, setDraggingObjectId] = useState<string | null>(null);

  // Memoize lists to avoid filter overhead on every render
  const worldObjects = useMemo(() => objects.filter(o => !o.isUI), [objects]);
  const uiObjects = useMemo(() => objects.filter(o => o.isUI), [objects]);

  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const zoomSensitivity = 0.001;
    const newZoom = Math.min(Math.max(zoom - e.deltaY * zoomSensitivity, 0.1), 5);
    setZoom(newZoom);
  };

  const screenToWorld = (screenX: number, screenY: number) => {
    if (!containerRef.current) return { x: 0, y: 0 };
    const rect = containerRef.current.getBoundingClientRect();
    return {
      x: (screenX - rect.left - rect.width / 2 - camera.x) / zoom,
      y: (screenY - rect.top - rect.height / 2 - camera.y) / zoom,
    };
  };

  const handlePointerDown = (e: React.PointerEvent, objectId?: string) => {
    if (isPlaying) {
      if (objectId) {
        const obj = objects.find(o => o.id === objectId);
        if (obj) onObjectClickInPlayMode(obj);
      }
      return;
    }
    
    // Right Click for Rotation
    if (e.button === 2) {
        e.preventDefault();
        setIsRotating(true);
        setDragStart({ x: e.clientX, y: e.clientY });
        return;
    }

    e.preventDefault();
    if (tool === 'hand' || (!objectId && tool === 'select')) {
      setIsDragging(true);
      setDragStart({ x: e.clientX, y: e.clientY });
    } else if (objectId && tool !== 'hand') {
      e.stopPropagation();
      onSelectObject(objectId);
      setDraggingObjectId(objectId);
      const obj = objects.find(o => o.id === objectId);
      if (obj) {
        const mouseWorld = screenToWorld(e.clientX, e.clientY);
        setDragStart({ 
          x: mouseWorld.x - obj.position.x, 
          y: mouseWorld.y - obj.position.y 
        });
      }
    } else {
        onSelectObject(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isPlaying) return;

    if (isRotating && setCameraRotation) {
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        
        // Adjust rotation sensitivity
        const newPitch = Math.min(Math.max(cameraRotation.x - dy * 0.5, 0), 90); // Limit pitch
        const newYaw = cameraRotation.y + dx * 0.5;
        
        setCameraRotation({ x: newPitch, y: newYaw });
        setDragStart({ x: e.clientX, y: e.clientY });
        return;
    }

    if (isDragging && tool === 'hand') {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      setCamera({ x: camera.x + dx, y: camera.y + dy });
      setDragStart({ x: e.clientX, y: e.clientY });
    } else if (draggingObjectId) {
      const mouseWorld = screenToWorld(e.clientX, e.clientY);
      let newX = mouseWorld.x - dragStart.x;
      let newY = mouseWorld.y - dragStart.y;
      
      if (e.shiftKey) {
          newX = Math.round(newX / 20) * 20;
          newY = Math.round(newY / 20) * 20;
      }

      onUpdateObject(draggingObjectId, {
        position: { x: newX, y: newY }
      });
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    setIsRotating(false);
    setDraggingObjectId(null);
  };

  return (
    <div 
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden touch-none ${isPlaying ? 'cursor-default' : tool === 'hand' ? 'cursor-grab' : 'cursor-default'} ${!isPlaying ? 'checkerboard' : 'bg-black'}`}
      onPointerDown={(e) => handlePointerDown(e)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      onWheel={handleWheel}
      onContextMenu={(e) => e.preventDefault()}
      style={{ 
        perspective: is3DMode ? '1000px' : 'none',
        touchAction: 'none'
      }}
    >
      {isPlaying && (
          <div className="absolute inset-0 z-50 pointer-events-none overflow-hidden">
             {uiObjects.map(obj => (
                 <GameEntity 
                    key={obj.id} 
                    obj={obj} 
                    isPlaying={isPlaying} 
                    isSelected={false} 
                    is3DMode={false} 
                    onPointerDown={(e) => handlePointerDown(e, obj.id)}
                 />
             ))}
             {onJoystickMove && showJoystick && <Joystick onMove={onJoystickMove} />}
          </div>
      )}

      <div 
        className="absolute transition-transform duration-75 ease-out origin-center will-change-transform"
        style={{
          transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${zoom}) ${is3DMode ? `rotateX(${cameraRotation.x}deg) rotateY(${cameraRotation.y}deg)` : ''}`,
          width: '100%',
          height: '100%',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          transformStyle: 'preserve-3d'
        }}
      >
        {!isPlaying && (
          <>
            <div className="absolute w-4 h-1 bg-red-500 rounded-full" style={{ left: -8, top: 0 }} />
            <div className="absolute w-1 h-4 bg-green-500 rounded-full" style={{ left: 0, top: -8 }} />
          </>
        )}

        {worldObjects.map(obj => {
             if (!obj.visible && isPlaying) return null;
             return (
                 <GameEntity 
                    key={obj.id} 
                    obj={obj} 
                    isPlaying={isPlaying} 
                    isSelected={selectedObjectId === obj.id} 
                    is3DMode={is3DMode} 
                    onPointerDown={(e) => handlePointerDown(e, obj.id)}
                 />
             );
        })}
      </div>
    </div>
  );
};

export default Viewport;