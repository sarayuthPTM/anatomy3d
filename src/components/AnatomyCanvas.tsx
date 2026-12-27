import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildAnatomyScene, AnatomyModelSystem } from '../lib/anatomyModelBuilder';
import { createStudioPedestalTexture } from '../lib/anatomyMaterials';
import { AnatomicalPart, CameraPreset, Gender, SystemLayerMap } from '../types/anatomy';
import { anatomicalParts } from '../data/anatomyData';
import { HeartColorTheme, HeartSliceAxis, HeartViewMode } from '../data/heartGuideData';
import { OrganDeepGuide } from '../data/organDeepGuides';
import { AlertTriangle, RotateCcw } from 'lucide-react';

const FLOATING_PIN_IDS_COMMON = [
  'brain',
  'thyroid',
  'clavicle',
  'heart',
  'lungs',
  'liver',
  'stomach',
  'kidneys',
  'intestines',
  'appendix',
  'pelvis',
  'femur',
  'patella',
];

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
  heartViewMode: HeartViewMode;
  heartHighlightNodes: string[];
  isHeartBeating: boolean;
  heartColorTheme: HeartColorTheme;
  heartSliceAxis: HeartSliceAxis;
  heartSliceProgress: number;
  heartSliceVessels: boolean;
  organDeepGuide: OrganDeepGuide | null;
  organDeepMode: 'full' | 'slice';
  organDeepHighlightNodes: Array<{ meshFile: string; node: string }>;
  organSliceAxis: HeartSliceAxis;
  organSliceProgress: number;
  showLabels?: boolean;
  siteTitle?: string;
  schoolName?: string;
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
  heartViewMode,
  heartHighlightNodes,
  isHeartBeating,
  heartColorTheme,
  heartSliceAxis,
  heartSliceProgress,
  heartSliceVessels,
  organDeepGuide,
  organDeepMode,
  organDeepHighlightNodes,
  organSliceAxis,
  organSliceProgress,
  showLabels = false,
  siteTitle = '3D Anatomy Studio',
  schoolName = '',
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
  const [loadProgress, setLoadProgress] = useState<{ loaded: number; total: number; label?: string }>({
    loaded: 0,
    total: 11,
  });
  const [isLoaded, setIsLoaded] = useState(false);
  const [failedFiles, setFailedFiles] = useState<string[]>([]);
  const [contextLost, setContextLost] = useState(false);

  // Smooth camera lerp targets
  const targetCamPos = useRef<THREE.Vector3 | null>(null);
  const targetLookAt = useRef<THREE.Vector3 | null>(null);
  const systemLayersRef = useRef<SystemLayerMap>(systemLayers);
  const genderRef = useRef<Gender>(gender);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const hoverRafRef = useRef<number | null>(null);
  const lastHoverTsRef = useRef<number>(0);
  const pendingPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);
  const isZoomingUntilRef = useRef<number>(0);
  const selectedPartRef = useRef<AnatomicalPart | null>(selectedPart);
  const showLabelsRef = useRef<boolean>(showLabels);
  const organDeepGuideRef = useRef<OrganDeepGuide | null>(organDeepGuide);
  const organDeepModeRef = useRef<'full' | 'slice'>(organDeepMode);
  const organDeepHighlightRef = useRef<Array<{ meshFile: string; node: string }>>(organDeepHighlightNodes);
  const organSliceAxisRef = useRef<HeartSliceAxis>(organSliceAxis);
  const organSliceProgressRef = useRef<number>(organSliceProgress);
  const heartSliceAxisRef = useRef<HeartSliceAxis>(heartSliceAxis);
  const heartSliceProgressRef = useRef<number>(heartSliceProgress);
  const siteTitleRef = useRef<string>(siteTitle);
  const schoolNameRef = useRef<string>(schoolName);
  const pinElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect(() => {
    selectedPartRef.current = selectedPart;
  }, [selectedPart]);
  useEffect(() => {
    showLabelsRef.current = showLabels;
  }, [showLabels]);
  useEffect(() => {
    organDeepGuideRef.current = organDeepGuide;
    organDeepModeRef.current = organDeepMode;
    organDeepHighlightRef.current = organDeepHighlightNodes;
    organSliceAxisRef.current = organSliceAxis;
    organSliceProgressRef.current = organSliceProgress;
  }, [organDeepGuide, organDeepMode, organDeepHighlightNodes, organSliceAxis, organSliceProgress]);
  useEffect(() => {
    heartSliceAxisRef.current = heartSliceAxis;
    heartSliceProgressRef.current = heartSliceProgress;
  }, [heartSliceAxis, heartSliceProgress]);
  useEffect(() => {
    siteTitleRef.current = siteTitle;
    schoolNameRef.current = schoolName;
  }, [siteTitle, schoolName]);

  // Drawing state
  const isDrawing = useRef(false);
  const lastDrawPos = useRef<{ x: number; y: number } | null>(null);

  // Laser pointer position
  const [laserPos, setLaserPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    systemLayersRef.current = systemLayers;
  }, [systemLayers]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    genderRef.current = gender;
    if (modelSystemRef.current) {
      modelSystemRef.current.ensureLoaded(systemLayersRef.current, gender);
      modelSystemRef.current.setGender(gender);
    }
  }, [gender]);

  // Initialize Three.js Scene
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x060b18);

    // Subtle medical-studio floor grid + glowing calibration pedestal
    const gridHelper = new THREE.GridHelper(10, 20, 0x1e293b, 0x0f172a);
    gridHelper.position.y = -2.52;
    scene.add(gridHelper);

    const pedestalTex = createStudioPedestalTexture();
    const pedestalGeo = new THREE.CircleGeometry(2.6, 64);
    const pedestalMat = new THREE.MeshBasicMaterial({
      map: pedestalTex,
      transparent: true,
      depthWrite: false,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.rotation.x = -Math.PI / 2;
    pedestal.position.y = -2.505;
    scene.add(pedestal);

    // 2. Camera (near=0.05 so close-up heart valve inspection never clips!)
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 100);
    camera.position.set(0, 0.25, 6.6);
    cameraRef.current = camera;

    // 3. Renderer (ACES Filmic ToneMapping + sRGB — optimized without wasted shadow pass!)
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = false;
    renderer.localClippingEnabled = true;
    rendererRef.current = renderer;

    // 4. Procedural Studio Environment IBL (zero external download!)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // 5. Balanced Medical Studio Lighting (rich sculpted skin & vibrant organs, zero chalky overexposure)
    const hemiLight = new THREE.HemisphereLight(0xeaf2ff, 0x241916, 0.40);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffeedd, 0.95);
    keyLight.position.set(4.5, 6.5, 6.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbcd9fa, 0.38);
    fillLight.position.set(-5.5, 2.5, 4.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x60b8ff, 0.68);
    rimLight.position.set(0, 4.5, -7.5);
    scene.add(rimLight);

    const bottomBounce = new THREE.DirectionalLight(0xdfbeaa, 0.15);
    bottomBounce.position.set(0, -5, 3);
    scene.add(bottomBounce);

    // 6. OrbitControls (cancel camera fly-to immediately on user drag/zoom!)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxDistance = 18;
    controls.minDistance = 0.28;
    controls.target.set(0, 0.1, 0);
    controlsRef.current = controls;

    const handleControlStart = () => {
      targetCamPos.current = null;
      targetLookAt.current = null;
    };
    controls.addEventListener('start', handleControlStart);

    // 7. WebGL Context Loss & Restore Recovery
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      modelSystemRef.current?.updateMaterials(
        systemLayersRef.current,
        false,
        null
      );
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    // 8. Build Anatomy Models (Fast Core Load + On-Demand Heavy Layers)
    const modelSystem = buildAnatomyScene(scene, {
      onProgress: (loaded, total, label) => {
        setLoadProgress({ loaded, total, label });
        if (loaded < total) setIsLoaded(false);
      },
      onLoaded: (failedCount) => {
        setIsLoaded(true);
        if (failedCount === 0) setFailedFiles([]);
        // If an Organ Deep Explorer (e.g. Brain / Respiratory with Diaphragm) is active when lazy GLBs finish, re-apply immediately!
        const activeGuide = organDeepGuideRef.current;
        if (activeGuide && modelSystemRef.current) {
          modelSystemRef.current.setOrganDeepMode(
            activeGuide,
            organDeepModeRef.current,
            organDeepHighlightRef.current,
            organSliceAxisRef.current,
            organSliceProgressRef.current
          );
          const hit = modelSystemRef.current.getOrganDeepFocusTarget(activeGuide, organDeepHighlightRef.current);
          if (hit) {
            const w = containerRef.current?.clientWidth || window.innerWidth || 1024;
            const isMobile = w < 768;
            const dist = hit.distance * (isMobile ? 1.25 : 1.0);
            const shiftX = !isMobile ? dist * 0.12 : 0;
            const shiftY = isMobile ? -(dist * 0.05) : 0;
            targetLookAt.current = new THREE.Vector3(hit.target[0] + shiftX, hit.target[1] + shiftY, hit.target[2]);
            // Brain sagittal cut clips x < cutX, exposing the medial face toward -X!
            targetCamPos.current =
              activeGuide.id === 'brain'
                ? new THREE.Vector3(
                    hit.target[0] - dist * 0.78,
                    hit.target[1] + dist * 0.12 + shiftY,
                    hit.target[2] + dist * 0.34
                  )
                : new THREE.Vector3(
                    hit.target[0] + shiftX + 0.14,
                    hit.target[1] + shiftY + 0.08,
                    hit.target[2] + dist
                  );
          }
          return;
        }
        // If user searched for a lazy-loaded structure (e.g. muscular/nervous/female), focus & highlight right after load completes!
        const sp = selectedPartRef.current;
        if (sp?.meshFile && sp?.nodeName && modelSystemRef.current) {
          const hit = modelSystemRef.current.getOrganFocusTarget(sp.meshFile, sp.nodeName);
          if (hit) {
            modelSystemRef.current.setHighlightedSubOrgan(sp.meshFile, sp.nodeName);
            targetLookAt.current = new THREE.Vector3(...hit.target);
            targetCamPos.current = new THREE.Vector3(hit.target[0], hit.target[1], hit.target[2] + hit.distance);
          }
        }
      },
      onError: (files) => {
        setFailedFiles(files);
      },
    });
    modelSystemRef.current = modelSystem;

    // 9. Animation Loop
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      if (targetCamPos.current && targetLookAt.current) {
        camera.position.lerp(targetCamPos.current, 0.07);
        controls.target.lerp(targetLookAt.current, 0.07);
        if (
          camera.position.distanceTo(targetCamPos.current) < 0.04 &&
          controls.target.distanceTo(targetLookAt.current) < 0.04
        ) {
          targetCamPos.current = null;
          targetLookAt.current = null;
        }
      }

      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 1.1;
      controls.update();

      modelSystem.tick(elapsedTime);
      renderer.render(scene, camera);

      // Update 3D floating anatomical label pins directly on DOM (zero React re-renders!)
      if (
        showLabelsRef.current &&
        prevHeartModeRef.current === 'off' &&
        !organDeepGuideRef.current &&
        pinElsRef.current.size > 0
      ) {
        const w = container.clientWidth || 1;
        const h = container.clientHeight || 1;
        const tmpV = new THREE.Vector3();
        pinElsRef.current.forEach((el, partId) => {
          const wp = modelSystem.getProjectedPinWorldPos(partId, genderRef.current);
          if (!wp) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            return;
          }
          tmpV.copy(wp).project(camera);
          const behind = tmpV.z > 1 || tmpV.z < -1;
          const sx = (tmpV.x * 0.5 + 0.5) * w;
          const sy = (-tmpV.y * 0.5 + 0.5) * h;
          const inView = !behind && sx > 30 && sx < w - 30 && sy > 76 && sy < h - 88;
          if (!inView) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          } else {
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
          }
        });
      }
    };

    animate();

    // 10. Resize Handler (preserves existing drawings when possible)
    const handleResize = () => {
      if (!containerRef.current) return;
      const w = Math.max(containerRef.current.clientWidth, 1);
      const h = Math.max(containerRef.current.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      if (paintCanvasRef.current && (paintCanvasRef.current.width !== w || paintCanvasRef.current.height !== h)) {
        paintCanvasRef.current.width = w;
        paintCanvasRef.current.height = h;
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => {
      cancelAnimationFrame(animationFrameId);
      if (hoverRafRef.current !== null) {
        cancelAnimationFrame(hoverRafRef.current);
      }
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', handleControlStart);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      modelSystem.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      pedestalTex.dispose();
      gridHelper.geometry.dispose();
      (gridHelper.material as THREE.Material).dispose();
      envTarget.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
    };
  }, []);

  // Heartbeat Play/Pause control (stops immediately when heart is clicked or dissected!)
  useEffect(() => {
    const sys = modelSystemRef.current;
    if (!sys) return;
    sys.setHeartBeating(isHeartBeating);
  }, [isHeartBeating]);

  // Real-time 3D clipping plane update (zero shader/material churn while dragging slice slider!)
  useEffect(() => {
    const sys = modelSystemRef.current;
    if (!sys) return;
    sys.updateHeartSlicePlane(heartSliceAxis, heartSliceProgress);
  }, [heartSliceAxis, heartSliceProgress]);

  // Heart Deep Dissection Mode materials (4 chambers, 4 valves, inflow/outflow great vessels)
  // Kept BEFORE updateMaterials so exiting Heart Mode to search an organ restores
  // base materials first and applies the new sub-organ highlight cleanly.
  const prevHeartModeRef = useRef<HeartViewMode>('off');
  const prevHeartCameraKeyRef = useRef<string>('');
  useEffect(() => {
    const sys = modelSystemRef.current;
    if (!sys) return;
    const prev = prevHeartModeRef.current;
    prevHeartModeRef.current = heartViewMode;

    sys.setHeartFocusMode(
      heartViewMode,
      heartHighlightNodes,
      heartColorTheme,
      heartSliceAxisRef.current,
      heartSliceProgressRef.current,
      heartSliceVessels
    );

    const camKey = `${heartViewMode}|${heartHighlightNodes.join(',')}`;
    const shouldFlyCamera = camKey !== prevHeartCameraKeyRef.current;
    prevHeartCameraKeyRef.current = camKey;

    if (heartViewMode !== 'off') {
      setHoveredPart(null);
      if (shouldFlyCamera) {
        const targetInfo = sys.getHeartFocusTarget(heartHighlightNodes);
        if (targetInfo) {
          const containerW = containerRef.current?.clientWidth || window.innerWidth || 1024;
          const containerH = containerRef.current?.clientHeight || window.innerHeight || 768;
          const isMobilePortrait = containerW < 768;
          const aspect = containerW / Math.max(containerH, 1);

          // Widen camera slightly on narrow portrait phones so SVC, Aortic arch & IVC all fit!
          const distScale = isMobilePortrait
            ? Math.max(1.22, Math.min(1.6, 0.88 / Math.max(aspect, 0.42)))
            : 1.0;
          const dist = targetInfo.distance * distScale;

          // Frame heart in the clear zone:
          // - Mobile: slightly higher on screen (shift lookAt Y down) above compact bottom panel
          // - Desktop: slightly left of center (shift lookAt X right) clear of right-side panel
          const shiftX = !isMobilePortrait
            ? (heartHighlightNodes.length > 0 ? dist * 0.10 : dist * 0.14)
            : 0;
          const shiftY = isMobilePortrait ? -(dist * 0.05) : 0.01;

          const lookX = targetInfo.target[0] + shiftX;
          const lookY = targetInfo.target[1] + shiftY;
          const lookZ = targetInfo.target[2];

          targetLookAt.current = new THREE.Vector3(lookX, lookY, lookZ);
          // Slightly angled front-left view so chambers, aorta, vena cava & pulmonary trunk read clearly!
          const angleX = heartHighlightNodes.length > 0 ? 0.08 : 0.18;
          const angleY = heartHighlightNodes.length > 0 ? 0.05 : 0.10;
          targetCamPos.current = new THREE.Vector3(
            lookX + angleX,
            lookY + angleY,
            lookZ + dist
          );
        }
      }
    } else if (prev !== 'off') {
      targetLookAt.current = new THREE.Vector3(0, 0.5, 0);
      targetCamPos.current = new THREE.Vector3(0, 0.7, 6.5);
    }
  }, [heartViewMode, heartHighlightNodes, heartColorTheme, heartSliceVessels]);

  // Generic Organ Deep Dissection Explorer (Brain, Lungs/Respiratory, Digestive)
  const prevOrganGuideIdRef = useRef<string | null>(null);
  const prevOrganCamKeyRef = useRef<string>('');
  useEffect(() => {
    const sys = modelSystemRef.current;
    if (!sys) return;
    if (heartViewMode !== 'off') return;

    const prevId = prevOrganGuideIdRef.current;
    prevOrganGuideIdRef.current = organDeepGuide ? organDeepGuide.id : null;

    sys.setOrganDeepMode(
      organDeepGuide,
      organDeepMode,
      organDeepHighlightNodes,
      organSliceAxis,
      organSliceProgress
    );

    const camKey = organDeepGuide
      ? `${organDeepGuide.id}|${organDeepHighlightNodes.map((h) => h.node).join(',')}`
      : '';
    const shouldFly = camKey !== prevOrganCamKeyRef.current;
    prevOrganCamKeyRef.current = camKey;

    if (organDeepGuide) {
      setHoveredPart(null);
      if (shouldFly) {
        const hit = sys.getOrganDeepFocusTarget(organDeepGuide, organDeepHighlightNodes);
        if (hit) {
          const w = containerRef.current?.clientWidth || window.innerWidth || 1024;
          const isMobile = w < 768;
          const dist = hit.distance * (isMobile ? 1.25 : 1.0);
          const shiftX = !isMobile ? dist * 0.12 : 0;
          const shiftY = isMobile ? -(dist * 0.05) : 0;
          targetLookAt.current = new THREE.Vector3(hit.target[0] + shiftX, hit.target[1] + shiftY, hit.target[2]);
          // Brain sagittal cut clips x < cutX, exposing the medial face toward -X!
          targetCamPos.current =
            organDeepGuide.id === 'brain'
              ? new THREE.Vector3(
                  hit.target[0] - dist * 0.78,
                  hit.target[1] + dist * 0.12 + shiftY,
                  hit.target[2] + dist * 0.34
                )
              : new THREE.Vector3(
                  hit.target[0] + shiftX + 0.14,
                  hit.target[1] + shiftY + 0.08,
                  hit.target[2] + dist
                );
        }
      }
    } else if (prevId) {
      targetLookAt.current = new THREE.Vector3(0, 0.5, 0);
      targetCamPos.current = new THREE.Vector3(0, 0.7, 6.5);
    }
  }, [heartViewMode, organDeepGuide, organDeepMode, organDeepHighlightNodes, organSliceAxis, organSliceProgress]);

  // Update Materials & lazy-load any newly enabled layers (muscular, nervous, female)
  useEffect(() => {
    const sys = modelSystemRef.current;
    if (!sys) return;
    if (heartViewMode === 'off' && !organDeepGuide) {
      // Clear sub-organ highlight before updating base materials so origMats stay in sync!
      sys.setHighlightedSubOrgan(null, null);
    }
    sys.ensureLoaded(systemLayers, genderRef.current);
    sys.updateMaterials(
      systemLayers,
      isXray,
      selectedPart ? selectedPart.id : null
    );
    if (heartViewMode === 'off' && !organDeepGuide && selectedPart?.meshFile && selectedPart?.nodeName) {
      sys.setHighlightedSubOrgan(selectedPart.meshFile, selectedPart.nodeName);
    }
  }, [systemLayers, isXray, selectedPart, heartViewMode, organDeepGuide]);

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

  // Selected Part camera fly-to (uses exact Box3 bounds for any of the 3,700+ sub-structures!)
  useEffect(() => {
    if (!selectedPart || !cameraRef.current || !controlsRef.current) return;
    if (selectedPart.meshFile && selectedPart.nodeName && modelSystemRef.current) {
      const exact = modelSystemRef.current.getOrganFocusTarget(
        selectedPart.meshFile,
        selectedPart.nodeName
      );
      if (exact) {
        targetLookAt.current = new THREE.Vector3(...exact.target);
        targetCamPos.current = new THREE.Vector3(
          exact.target[0],
          exact.target[1],
          exact.target[2] + exact.distance
        );
        return;
      }
    }
    const [x, y, z] = selectedPart.cameraTarget || selectedPart.position;
    targetLookAt.current = new THREE.Vector3(x, y, z);

    const dist = selectedPart.cameraDistance || 2.0;
    targetCamPos.current = new THREE.Vector3(x, y, z + dist);
  }, [selectedPart]);

  // Fast, scoped raycasting over ONLY visible & current-gender meshes
  const raycastAtCoords = useCallback((clientX: number, clientY: number) => {
    if (prevHeartModeRef.current !== 'off' || organDeepGuideRef.current) return null;
    if (!containerRef.current || !cameraRef.current || !modelSystemRef.current) return null;

    const rect = containerRef.current.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;

    const layers = systemLayersRef.current;
    const visibleTargets = modelSystemRef.current.getVisibleClickableObjects(layers, genderRef.current);
    if (visibleTargets.length === 0) return null;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(x, y), cameraRef.current);

    const intersects = raycaster.intersectObjects(visibleTargets, false);
    if (intersects.length === 0) return null;

    const validHits: {
      partId: string;
      system: keyof SystemLayerMap;
      meshFile?: string;
      nodeName?: string;
      manifestOrgan?: { name_en?: string; ta2_latin?: string; path?: string[] };
    }[] = [];

    for (const hit of intersects) {
      const obj = hit.object;
      if (!obj.visible || !obj.userData?.partId || !obj.userData?.system) continue;
      if (obj.userData?.gender && obj.userData.gender !== genderRef.current) continue;
      validHits.push({
        partId: obj.userData.partId as string,
        system: obj.userData.system as keyof SystemLayerMap,
        meshFile: obj.userData.meshFile as string | undefined,
        nodeName: obj.userData.nodeName as string | undefined,
        manifestOrgan: obj.userData.manifestOrgan,
      });
    }

    if (validHits.length === 0) return null;

    // Penetrate translucent outer layers when deeper structures lie behind
    let chosenHit = validHits[0];
    for (let i = 0; i < validHits.length; i++) {
      const candidate = validHits[i];
      const hasDeeper = i < validHits.length - 1;
      const opacity = layers[candidate.system]?.opacity ?? 1;

      if (candidate.system === 'integumentary' && opacity < 0.75 && hasDeeper) continue;
      if (candidate.system === 'muscular' && opacity < 0.65 && hasDeeper) continue;
      if (candidate.system === 'skeletal' && opacity < 0.65 && hasDeeper) continue;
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
        meshFile: chosenHit.meshFile,
        nodeName: chosenHit.nodeName,
      };
    }
    return found;
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      const rx = e.clientX - rect.left;
      const ry = e.clientY - rect.top;
      setMousePos({ x: rx, y: ry });
      if (isLaserPointer) {
        setLaserPos({ x: rx, y: ry });
      }
    }

    // Skip heavy raycasting while annotating, orbiting, or scrolling/zooming
    const now = performance.now();
    if (isAnnotating || pointerDownPos.current !== null || now < isZoomingUntilRef.current) {
      return;
    }

    // Throttle hover raycast to max ~12 Hz (every 80ms) so mouse movement stays silky 60 FPS
    pendingPointerRef.current = { clientX: e.clientX, clientY: e.clientY };
    if (now - lastHoverTsRef.current < 80) return;
    if (hoverRafRef.current === null) {
      hoverRafRef.current = requestAnimationFrame(() => {
        hoverRafRef.current = null;
        lastHoverTsRef.current = performance.now();
        if (pendingPointerRef.current && !isDrawing.current && pointerDownPos.current === null) {
          const hit = raycastAtCoords(
            pendingPointerRef.current.clientX,
            pendingPointerRef.current.clientY
          );
          setHoveredPart(hit);
        }
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isAnnotating || !pointerDownPos.current) {
      pointerDownPos.current = null;
      return;
    }
    // Distinguish crisp click (< 6px movement) from orbit drag!
    const dist = Math.hypot(
      e.clientX - pointerDownPos.current.x,
      e.clientY - pointerDownPos.current.y
    );
    pointerDownPos.current = null;
    if (dist < 6) {
      const hit = raycastAtCoords(e.clientX, e.clientY);
      if (hit) {
        onSelectPart(hit);
      }
    }
  };

  const handlePointerLeave = () => {
    setHoveredPart(null);
    setLaserPos(null);
    pointerDownPos.current = null;
  };

  // Teacher Drawing Canvas Handlers (supports both mouse & touch pointer events)
  const handlePaintDown = (e: React.PointerEvent) => {
    if (!isAnnotating || !paintCanvasRef.current) return;
    isDrawing.current = true;
    paintCanvasRef.current.setPointerCapture(e.pointerId);
    const rect = paintCanvasRef.current.getBoundingClientRect();
    lastDrawPos.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePaintMove = (e: React.PointerEvent) => {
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

  const handleRetryLoad = () => {
    setFailedFiles([]);
    setIsLoaded(false);
    modelSystemRef.current?.retryFailed();
  };

  // High-res Snapshot Generator
  const takeSnapshot = useCallback(() => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;

    rendererRef.current.render(sceneRef.current, cameraRef.current);
    const threeDataUrl = rendererRef.current.domElement.toDataURL('image/png');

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

          const titleLine = `${siteTitleRef.current || '3D Anatomy Studio'}${schoolNameRef.current ? ` • ${schoolNameRef.current}` : ''} (${genderRef.current === 'female' ? 'หญิง' : 'ชาย'})`;
          const creditLine = 'พัฒนาเว็บโดย ว่าที่ ร.ต.ศรายุทธ พงค์ทองเมือง (Antigravity) • ตรวจสอบกายวิภาคโดย นางสาวเจตินาร์ นายนุ้ย';
          const barW = Math.min(mergedCanvas.width - 32, 690);
          mctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
          mctx.fillRect(16, mergedCanvas.height - 62, barW, 48);
          mctx.font = 'bold 14px Prompt, sans-serif';
          mctx.fillStyle = '#38bdf8';
          mctx.fillText(titleLine, 26, mergedCanvas.height - 40);
          mctx.font = '11px Prompt, sans-serif';
          mctx.fillStyle = '#fde68a';
          mctx.fillText(creditLine, 26, mergedCanvas.height - 22);

          const finalUrl = mergedCanvas.toDataURL('image/png');
          if (onCaptureSnapshotReady) onCaptureSnapshotReady(finalUrl);

          const link = document.createElement('a');
          link.download = `Anatomy3D-${genderRef.current}-${Date.now()}.png`;
          link.href = finalUrl;
          link.click();
        };
        img.src = threeDataUrl;
        return;
      }
    }

    if (onCaptureSnapshotReady) onCaptureSnapshotReady(threeDataUrl);
    const link = document.createElement('a');
    link.download = `Anatomy3D-${genderRef.current}-${Date.now()}.png`;
    link.href = threeDataUrl;
    link.click();
  }, [onCaptureSnapshotReady]);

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

  // Clamp hover tooltip inside container bounds
  const tooltipX = containerRef.current
    ? Math.max(110, Math.min(containerRef.current.clientWidth - 110, mousePos.x))
    : mousePos.x;
  const tooltipY = Math.max(76, mousePos.y - 12);
  const progressPct = Math.round((loadProgress.loaded / Math.max(loadProgress.total, 1)) * 100);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onWheel={() => {
        isZoomingUntilRef.current = performance.now() + 220;
      }}
    >
      {/* 3D WebGL Canvas */}
      <canvas
        ref={canvasRef}
        className={`w-full h-full block touch-none ${
          isAnnotating ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Teacher Paint / Annotation Canvas Overlay */}
      <canvas
        ref={paintCanvasRef}
        className={`absolute inset-0 z-20 touch-none ${
          isAnnotating ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
        }`}
        onPointerDown={handlePaintDown}
        onPointerMove={handlePaintMove}
        onPointerUp={handlePaintUp}
        onPointerCancel={handlePaintUp}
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

      {/* 3D Floating Anatomical Label Pins */}
      {showLabels && heartViewMode === 'off' && !organDeepGuide && (
        <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
          {[...FLOATING_PIN_IDS_COMMON, gender === 'female' ? 'uterus' : 'prostate'].map((id) => {
            const part = anatomicalParts.find((p) => p.id === id);
            if (!part) return null;
            return (
              <button
                key={id}
                ref={(el) => {
                  if (el) pinElsRef.current.set(id, el);
                  else pinElsRef.current.delete(id);
                }}
                onClick={() => onSelectPart(part)}
                className="absolute top-0 left-0 px-2 py-0.5 rounded-full bg-slate-950/88 hover:bg-sky-500 text-sky-100 hover:text-slate-950 border border-sky-400/50 text-[10px] font-bold shadow-lg flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                style={{ opacity: 0, pointerEvents: 'none', willChange: 'transform, opacity' }}
                title={`${part.nameEn}${part.ta2Latin ? ` • TA2: ${part.ta2Latin}` : ''}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
                <span>{part.nameTh.replace(/\s*\(.*?\)\s*/g, '')}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Hover Tooltip Pin (clamped safely within viewport) */}
      {hoveredPart && !isAnnotating && (
        <div
          className="absolute z-30 pointer-events-none px-3.5 py-2 rounded-xl bg-slate-900/95 backdrop-blur-md border border-sky-500/40 text-white shadow-2xl -translate-x-1/2 -translate-y-full flex items-center gap-2.5 max-w-[300px]"
          style={{ left: `${tooltipX}px`, top: `${tooltipY}px` }}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse flex-shrink-0" />
          <div className="text-xs min-w-0">
            <span className="font-bold text-white block leading-snug truncate">{hoveredPart.nameTh}</span>
            <span className="text-[11px] text-sky-300 font-mono font-semibold block truncate">
              {hoveredPart.specificNameEn || hoveredPart.nameEn}
            </span>
            {hoveredPart.ta2Latin && (
              <span className="text-[10px] text-amber-300/90 italic font-serif block truncate">
                TA2: {hoveredPart.ta2Latin}
              </span>
            )}
          </div>
        </div>
      )}

      {/* 3D Medical GLB Progressive Loading Overlay */}
      {!isLoaded && (
        <div className="absolute top-[6.85rem] sm:top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-2.5 rounded-2xl bg-slate-900/95 border border-sky-500/40 text-sky-200 text-xs font-bold flex flex-col gap-1.5 min-w-[260px] max-w-[calc(100vw-2rem)] backdrop-blur-md shadow-2xl">
          <div className="flex items-center gap-2.5">
            <div className="w-4 h-4 rounded-full border-2 border-sky-400 border-t-transparent animate-spin flex-shrink-0" />
            <span className="truncate">
              กำลังโหลดโมเดล 3D ({loadProgress.loaded}/{loadProgress.total})
            </span>
            <span className="ml-auto font-mono text-sky-400">{progressPct}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {loadProgress.label && (
            <span className="text-[10px] font-normal text-slate-400 truncate">{loadProgress.label}</span>
          )}
        </div>
      )}

      {/* Partial Load Error & Retry Banner */}
      {isLoaded && failedFiles.length > 0 && (
        <div className="absolute top-[6.85rem] sm:top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-amber-950/95 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-3 backdrop-blur-md shadow-xl">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>โหลดบางส่วนไม่สำเร็จ ({failedFiles.length} ไฟล์)</span>
          <button
            onClick={handleRetryLoad}
            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            ลองใหม่
          </button>
        </div>
      )}

      {/* WebGL Context Lost Banner */}
      {contextLost && (
        <div className="absolute inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="max-w-sm rounded-2xl bg-slate-900 border border-rose-500/40 p-5 text-center space-y-3 shadow-2xl">
            <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
            <h3 className="text-sm font-bold text-white">กราฟิก 3D หยุดทำงานชั่วคราว</h3>
            <p className="text-xs text-slate-400">
              หน่วยความจำการ์ดจอบนอุปกรณ์ไม่เพียงพอ กรุณากดโหลดหน้าใหม่เพื่อกลับมาใช้งาน
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              โหลดใหม่
            </button>
          </div>
        </div>
      )}

      {/* Visual X-Ray Overlay Indicator */}
      {isXray && (
        <div className="absolute top-20 right-4 z-10 pointer-events-none px-3 py-1 rounded-full bg-cyan-950/85 border border-cyan-400/50 text-cyan-300 text-xs font-bold tracking-wider flex items-center gap-2 backdrop-blur-md shadow-lg">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          โหมดเอกซเรย์ (X-RAY)
        </div>
      )}
    </div>
  );
};
