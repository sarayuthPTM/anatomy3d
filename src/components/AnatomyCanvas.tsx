import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildAnatomyScene, AnatomyModelSystem } from '../lib/anatomyModelBuilder';
import { AnatomicalPart, CameraPreset, Gender, SystemLayerMap } from '../types/anatomy';
import { anatomicalParts } from '../data/anatomyData';

interface AnatomyCanvasProps {
  gender: Gender;
  systemLayers: SystemLayerMap;
  selectedPart: AnatomicalPart | null;
  onSelectPart: (part: AnatomicalPart | null) => void;
  isXray: boolean;
  explodeProgress: number;
  autoRotate: boolean;
  cameraPreset: CameraPreset | null;
  isAnnotating: boolean;
  brushColor: string;
  brushSize: number;
  isLaserPointer: boolean;
  onCaptureSnapshotReady?: (dataUrl: string) => void;
}

export const AnatomyCanvas: React.FC<AnatomyCanvasProps> = ({
  gender,
  systemLayers,
  selectedPart,
  onSelectPart,
  isXray,
  explodeProgress,
  autoRotate,
  cameraPreset,
  isAnnotating,
  brushColor,
  brushSize,
  isLaserPointer,
  onCaptureSnapshotReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintCanvasRef = useRef<HTMLCanvasElement>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelSystemRef = useRef<AnatomyModelSystem | null>(null);

  const [hoveredPart, setHoveredPart] = useState<AnatomicalPart | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [loadProgress, setLoadProgress] = useState<{ loaded: number; total: number }>({ loaded: 0, total: 4 });
  const [isLoaded, setIsLoaded] = useState(false);

  // Smooth camera lerp targets
  const targetCamPos = useRef<THREE.Vector3 | null>(null);
  const targetLookAt = useRef<THREE.Vector3 | null>(null);
  const systemLayersRef = useRef<SystemLayerMap>(systemLayers);
  const genderRef = useRef<Gender>(gender);
  useEffect(() => {
    systemLayersRef.current = systemLayers;
  }, [systemLayers]);
  useEffect(() => {
    genderRef.current = gender;
    if (modelSystemRef.current) {
      modelSystemRef.current.setGender(gender);
    }
  }, [gender]);

  // Drawing state
  const isDrawing = useRef(false);
  const lastDrawPos = useRef<{ x: number; y: number } | null>(null);

  // Laser pointer position
  const [laserPos, setLaserPos] = useState<{ x: number; y: number } | null>(null);

  // Initialize Three.js Scene
  useEffect(() => {
    if (!containerRef.current || !canvasRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x040814); // Medical navy-dark

    // Subtle grid/pedestal in 3D space right under the human feet (y = -2.5)
    const gridHelper = new THREE.GridHelper(10, 20, 0x1e293b, 0x0f172a);
    gridHelper.position.y = -2.52;
    scene.add(gridHelper);

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.25, 6.4);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true, // For capturing screenshots
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 1.4);
    mainLight.position.set(5, 8, 7);
    mainLight.castShadow = true;
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(0x90e0ef, 0.8);
    fillLight.position.set(-6, 3, 5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x0284c7, 1.6);
    rimLight.position.set(0, 5, -8);
    scene.add(rimLight);

    const bottomWarm = new THREE.DirectionalLight(0xffeedd, 0.4);
    bottomWarm.position.set(0, -6, 2);
    scene.add(bottomWarm);

    // 5. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 20;
    controls.minDistance = 1.0;
    controls.target.set(0, 0.15, 0);
    controlsRef.current = controls;

    // 6. Build Anatomy Models (Real 3D Medical GLB Meshes)
    const modelSystem = buildAnatomyScene(
      scene,
      (loaded, total) => setLoadProgress({ loaded, total }),
      () => setIsLoaded(true)
    );
    modelSystemRef.current = modelSystem;

    // 7. Animation Loop
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Camera lerping
      if (targetCamPos.current && targetLookAt.current) {
        camera.position.lerp(targetCamPos.current, 0.06);
        controls.target.lerp(targetLookAt.current, 0.06);

        if (camera.position.distanceTo(targetCamPos.current) < 0.04) {
          targetCamPos.current = null;
          targetLookAt.current = null;
        }
      }

      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 1.2;
      controls.update();

      // Heart and pulse animation
      modelSystem.tick(elapsedTime);

      renderer.render(scene, camera);
    };

    animate();

    // 8. Resize Handler
    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      if (paintCanvasRef.current) {
        paintCanvasRef.current.width = w;
        paintCanvasRef.current.height = h;
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      modelSystem.dispose();
      renderer.dispose();
    };
  }, []);

  // Update Auto-rotate setting
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Update Materials when layers or selectedPart changes
  useEffect(() => {
    if (modelSystemRef.current) {
      modelSystemRef.current.updateMaterials(systemLayers, isXray, selectedPart ? selectedPart.id : null);
    }
  }, [systemLayers, isXray, selectedPart]);

  // Update Exploded view slider
  useEffect(() => {
    if (modelSystemRef.current) {
      modelSystemRef.current.updateExplode(explodeProgress);
    }
  }, [explodeProgress]);

  // Camera preset change
  useEffect(() => {
    if (cameraPreset && cameraRef.current && controlsRef.current) {
      targetCamPos.current = new THREE.Vector3(...cameraPreset.position);
      targetLookAt.current = new THREE.Vector3(...cameraPreset.target);
    }
  }, [cameraPreset]);

  // Selected Part camera fly-to
  useEffect(() => {
    if (selectedPart && cameraRef.current && controlsRef.current) {
      const [x, y, z] = selectedPart.position;
      targetLookAt.current = new THREE.Vector3(x, y, z);

      const dist = selectedPart.cameraDistance || 2.0;
      targetCamPos.current = new THREE.Vector3(x, y, z + dist);
    }
  }, [selectedPart]);

  // Raycasting (Hover & Click) with Zygote Body style translucent layer penetration
  const raycastAtEvent = useCallback((event: React.MouseEvent) => {
    if (!containerRef.current || !cameraRef.current || !modelSystemRef.current) return null;

    const rect = containerRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(x, y), cameraRef.current);

    const intersects = raycaster.intersectObjects(modelSystemRef.current.clickableObjects, true);
    const layers = systemLayersRef.current;

    if (intersects.length > 0) {
      // Collect valid hits whose system layer is visible
      const validHits: {
        partId: string;
        system: keyof SystemLayerMap;
        manifestOrgan?: { name_en?: string; ta2_latin?: string; path?: string[] };
      }[] = [];

      for (const hit of intersects) {
        let currentObj: THREE.Object3D | null = hit.object;
        while (currentObj && !currentObj.userData?.partId && currentObj.parent) {
          currentObj = currentObj.parent;
        }
        if (currentObj && currentObj.userData?.partId && currentObj.userData?.system) {
          if (!currentObj.visible) continue;
          if (currentObj.userData?.gender && currentObj.userData.gender !== genderRef.current) {
            continue;
          }
          const sys = currentObj.userData.system as keyof SystemLayerMap;
          const pId = currentObj.userData.partId as string;
          const layerCfg = layers[sys];
          const isSharedVisible =
            (pId === 'heart' && (layers.internal.visible || layers.circulatory.visible)) ||
            (pId === 'brain' && layers.nervous.visible);

          if ((layerCfg && layerCfg.visible && layerCfg.opacity > 0.05) || isSharedVisible) {
            validHits.push({
              partId: pId,
              system: sys,
              manifestOrgan: currentObj.userData.manifestOrgan,
            });
          }
        }
      }

      if (validHits.length === 0) return null;

      // Penetrate translucent outer layers (Skin < 75%, Muscles < 65%, Ribcage/Skull < 65%)
      // when there is a deeper anatomical structure behind them
      let chosenHit = validHits[0];
      for (let i = 0; i < validHits.length; i++) {
        const candidate = validHits[i];
        const hasDeeper = i < validHits.length - 1;
        const opacity = layers[candidate.system]?.opacity ?? 1;

        if (candidate.system === 'integumentary' && opacity < 0.75 && hasDeeper) {
          continue;
        }
        if (candidate.system === 'muscular' && opacity < 0.65 && hasDeeper) {
          continue;
        }
        if (candidate.system === 'skeletal' && opacity < 0.65 && hasDeeper) {
          continue;
        }
        chosenHit = candidate;
        break;
      }

      const found = anatomicalParts.find((p) => p.id === chosenHit.partId);
      if (!found) return null;

      if (chosenHit.manifestOrgan) {
        return {
          ...found,
          specificNameEn: chosenHit.manifestOrgan.name_en,
          ta2Latin: chosenHit.manifestOrgan.ta2_latin,
          hierarchyPath: chosenHit.manifestOrgan.path,
        };
      }
      return found;
    }
    return null;
  }, []);

  const handlePointerMove = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }

    if (isLaserPointer && rect) {
      setLaserPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }

    if (isAnnotating) {
      handlePaintMove(e);
      return;
    }

    const hit = raycastAtEvent(e);
    setHoveredPart(hit);
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (isAnnotating) return;
    const hit = raycastAtEvent(e);
    if (hit) {
      onSelectPart(hit);
    }
  };

  // Teacher Drawing Canvas Handlers
  const handlePaintDown = (e: React.MouseEvent) => {
    if (!isAnnotating || !paintCanvasRef.current) return;
    isDrawing.current = true;
    const rect = paintCanvasRef.current.getBoundingClientRect();
    lastDrawPos.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePaintMove = (e: React.MouseEvent) => {
    if (!isDrawing.current || !paintCanvasRef.current || !lastDrawPos.current) return;
    const ctx = paintCanvasRef.current.getContext('2d');
    if (!ctx) return;

    const rect = paintCanvasRef.current.getBoundingClientRect();
    const currentX = e.clientX - rect.left;
    const currentY = e.clientY - rect.top;

    ctx.strokeStyle = brushColor;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(lastDrawPos.current.x, lastDrawPos.current.y);
    ctx.lineTo(currentX, currentY);
    ctx.stroke();

    lastDrawPos.current = { x: currentX, y: currentY };
  };

  const handlePaintUp = () => {
    isDrawing.current = false;
    lastDrawPos.current = null;
  };

  // High-res Snapshot Generator
  const takeSnapshot = useCallback(() => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;

    rendererRef.current.render(sceneRef.current, cameraRef.current);
    const threeDataUrl = rendererRef.current.domElement.toDataURL('image/png');

    // If there is drawing on paintCanvas, merge them
    if (paintCanvasRef.current) {
      const mergedCanvas = document.createElement('canvas');
      mergedCanvas.width = paintCanvasRef.current.width;
      mergedCanvas.height = paintCanvasRef.current.height;
      const mctx = mergedCanvas.getContext('2d');
      if (mctx) {
        const img = new Image();
        img.onload = () => {
          mctx.drawImage(img, 0, 0);
          mctx.drawImage(paintCanvasRef.current!, 0, 0);

          // Add timestamp and title watermark
          mctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
          mctx.fillRect(20, mergedCanvas.height - 50, 480, 36);
          mctx.font = 'bold 15px Prompt, sans-serif';
          mctx.fillStyle = '#38bdf8';
          mctx.fillText('3D Human Anatomy Studio | ระบบกายวิภาคศาสตร์ 3 มิติ', 30, mergedCanvas.height - 26);

          const finalUrl = mergedCanvas.toDataURL('image/png');
          if (onCaptureSnapshotReady) onCaptureSnapshotReady(finalUrl);

          // Trigger download
          const link = document.createElement('a');
          link.download = `Anatomy3D-Snapshot-${Date.now()}.png`;
          link.href = finalUrl;
          link.click();
        };
        img.src = threeDataUrl;
        return;
      }
    }

    if (onCaptureSnapshotReady) onCaptureSnapshotReady(threeDataUrl);
    const link = document.createElement('a');
    link.download = `Anatomy3D-Snapshot-${Date.now()}.png`;
    link.href = threeDataUrl;
    link.click();
  }, [onCaptureSnapshotReady]);

  // Expose takeSnapshot to window for parent trigger
  useEffect(() => {
    (window as any).__takeAnatomySnapshot = takeSnapshot;
    (window as any).__clearAnatomyDrawing = () => {
      if (paintCanvasRef.current) {
        const ctx = paintCanvasRef.current.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, paintCanvasRef.current.width, paintCanvasRef.current.height);
      }
    };
    return () => {
      delete (window as any).__takeAnatomySnapshot;
      delete (window as any).__clearAnatomyDrawing;
    };
  }, [takeSnapshot]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none"
      onPointerMove={handlePointerMove}
      onClick={handleCanvasClick}
    >
      {/* 3D WebGL Canvas */}
      <canvas
        ref={canvasRef}
        className={`w-full h-full block ${isAnnotating ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
      />

      {/* Teacher Paint / Annotation Canvas Overlay */}
      <canvas
        ref={paintCanvasRef}
        className={`absolute inset-0 z-20 pointer-events-${isAnnotating ? 'auto' : 'none'} ${
          isAnnotating ? 'cursor-crosshair' : ''
        }`}
        onMouseDown={handlePaintDown}
        onMouseMove={handlePaintMove}
        onMouseUp={handlePaintUp}
        onMouseLeave={handlePaintUp}
      />

      {/* Laser Pointer Effect */}
      {isLaserPointer && laserPos && (
        <div
          className="absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${laserPos.x}px`, top: `${laserPos.y}px` }}
        >
          <div className="w-5 h-5 rounded-full bg-rose-500/40 animate-ping absolute inset-0" />
          <div className="w-3 h-3 rounded-full bg-rose-500 shadow-[0_0_12px_#f43f5e] border border-white" />
        </div>
      )}

      {/* Hover Tooltip Pin */}
      {hoveredPart && !isAnnotating && (
        <div
          className="absolute z-30 pointer-events-none px-3.5 py-2 rounded-xl bg-slate-900/95 backdrop-blur-md border border-sky-500/40 text-white shadow-2xl -translate-x-1/2 -translate-y-full mb-3 flex items-center gap-2.5 animate-in fade-in zoom-in-95 duration-150"
          style={{ left: `${mousePos.x}px`, top: `${mousePos.y}px` }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse flex-shrink-0" />
          <div className="text-xs">
            <span className="font-bold text-white block leading-snug">{hoveredPart.nameTh}</span>
            <span className="text-[11px] text-sky-300 font-mono font-semibold block">
              {hoveredPart.specificNameEn || hoveredPart.nameEn}
            </span>
            {hoveredPart.ta2Latin && (
              <span className="text-[10px] text-amber-300/90 italic font-serif block">
                TA2: {hoveredPart.ta2Latin}
              </span>
            )}
          </div>
        </div>
      )}

      {/* 3D Medical GLB Loading Overlay */}
      {!isLoaded && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-2 rounded-2xl bg-slate-900/95 border border-sky-500/40 text-sky-300 text-xs font-bold flex items-center gap-3 backdrop-blur-md shadow-2xl">
          <div className="w-4 h-4 rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
          <span>
            กำลังโหลดโมเดลกายวิภาค 3D ความละเอียดสูง ({loadProgress.loaded}/{loadProgress.total})...
          </span>
        </div>
      )}

      {/* Visual X-Ray Overlay Indicator */}
      {isXray && (
        <div className="absolute top-4 left-4 z-10 pointer-events-none px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-400/50 text-cyan-300 text-xs font-bold tracking-wider flex items-center gap-2 backdrop-blur-md shadow-lg">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          โหมดเอกซเรย์ (X-RAY ACTIVE)
        </div>
      )}
    </div>
  );
};
