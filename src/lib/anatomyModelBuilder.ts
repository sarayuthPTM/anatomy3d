import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { BodySystem, Gender, SystemLayerMap } from '../types/anatomy';
import { initialSystemLayers } from '../data/anatomyData';
import {
  applyLivingSkinVertexColors,
  createFibrousValveBumpTexture,
  createLivingSkinMaterial,
  createMyocardiumBumpTexture,
} from './anatomyMaterials';
import {
  ALL_HEART_DEEP_NODES,
  HEART_ANATOMICAL_COLORS,
  HEART_CHAMBER_NODES,
  HEART_CORONARY_NODES,
  HEART_INFLOW_NODES,
  HEART_MESH_FILE,
  HEART_NODE_COLORS,
  HEART_OUTFLOW_NODES,
  HEART_PAPILLARY_NODES,
  HEART_VALVE_NODES,
  HeartColorTheme,
  HeartSliceAxis,
  HeartViewMode,
} from '../data/heartGuideData';
import { OrganDeepGuide } from '../data/organDeepGuides';

export interface ManifestOrganInfo {
  organ_id: string;
  name_en: string;
  ta2_latin: string;
  system: string;
  mesh_file: string;
  node: string;
  path: string[];
}

export interface AnatomyModelSystem {
  systemGroups: Record<BodySystem, THREE.Group>;
  clickableObjects: THREE.Object3D[];
  getVisibleClickableObjects: (layers: SystemLayerMap, gender: Gender) => THREE.Object3D[];
  partObjectsMap: Map<string, THREE.Object3D>;
  getOrganFocusTarget: (meshFile: string, nodeName: string) => { target: [number, number, number]; distance: number } | null;
  setHighlightedSubOrgan: (meshFile: string | null, nodeName: string | null) => void;
  setHeartFocusMode: (
    mode: HeartViewMode,
    highlightNodes?: string[],
    colorTheme?: HeartColorTheme,
    sliceAxis?: HeartSliceAxis,
    sliceProgress?: number,
    sliceVessels?: boolean
  ) => void;
  updateHeartSlicePlane: (axis: HeartSliceAxis, progress: number) => void;
  setHeartBeating: (beating: boolean) => void;
  getHeartFocusTarget: (nodes?: string[]) => { target: [number, number, number]; distance: number } | null;
  setOrganDeepMode: (
    guide: OrganDeepGuide | null,
    mode: 'full' | 'slice',
    highlightNodes: Array<{ meshFile: string; node: string }>,
    sliceAxis: HeartSliceAxis,
    sliceProgress: number
  ) => void;
  updateOrganSlicePlane: (axis: HeartSliceAxis, progress: number) => void;
  getOrganDeepFocusTarget: (
    guide: OrganDeepGuide,
    highlightNodes: Array<{ meshFile: string; node: string }>
  ) => { target: [number, number, number]; distance: number } | null;
  getProjectedPinWorldPos: (partId: string, gender: Gender) => THREE.Vector3 | null;
  updateMaterials: (layers: SystemLayerMap, isXray: boolean, selectedPartId: string | null) => void;
  updateExplode: (progress: number) => void;
  setGender: (gender: Gender) => void;
  ensureLoaded: (layers: SystemLayerMap, gender: Gender) => void;
  retryFailed: () => void;
  tick: (time: number) => void;
  dispose: () => void;
}

export interface AnatomyLoadCallbacks {
  onProgress?: (loaded: number, total: number, currentLabel?: string) => void;
  onLoaded?: (failedCount: number) => void;
  onError?: (failedFiles: string[]) => void;
}

const TENDON_KEYWORDS =
  /\b(tendo|tendon|tendons|tendinis|aponeurosis|retinaculum|septum intermusculare|linea alba|inguinal ligament|iliotibial tract)\b/i;

const FASCIA_SLEEVE_KEYWORDS =
  /\b(antebrachial fascia|brachial fascia|crural fascia|deltoid fascia|fascia lata|investing abdominal fascia|superficial investing cervical fascia|masseteric fascia|pectoral fascia|popliteal fascia|superficial layer of temporal fascia|clavipectoral fascia|iliopsoas fascia|transversalis fascia|thoracolumbar fascia|dorsal fascia of hand|diaphragmatic fascia|piriformis fascia)\b/i;

const MALE_VESSEL_KEYWORDS =
  /\b(artery of penis|vein of penis|veins of penis|testicular artery|testicular vein|external pudendal|artery of bulb of penis|urethral artery)\b/i;

function fnv1aHash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function varyColor(baseHex: string, seedKey: string, spreadL = 0.045, spreadS = 0.03): THREE.Color {
  const color = new THREE.Color(baseHex);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  const h = fnv1aHash(seedKey);
  const u1 = ((h & 0xffff) / 0xffff) * 2 - 1;
  const u2 = (((h >>> 16) & 0xffff) / 0xffff) * 2 - 1;
  hsl.l = Math.max(0.08, Math.min(0.94, hsl.l + u1 * spreadL));
  hsl.s = Math.max(0.04, Math.min(0.95, hsl.s + u2 * spreadS));
  color.setHSL(hsl.h, hsl.s, hsl.l);
  return color;
}

function classifyMedicalMaterialStyle(
  organ: ManifestOrganInfo,
  partId: string,
  targetSystem: BodySystem
): {
  subKind: string;
  color: string;
  roughness: number;
  metalness: number;
  envMapIntensity: number;
  polygonOffset: boolean;
} {
  const label = `${organ.name_en} ${organ.node} ${organ.path.join(' ')}`.toLowerCase();

  if (targetSystem === 'skeletal') {
    if (/\b(tooth|incisor|canine|premolar|molar|dentis|enamel)\b/i.test(label)) {
      return { subKind: 'tooth', color: '#f5f0e6', roughness: 0.22, metalness: 0.04, envMapIntensity: 0.7, polygonOffset: false };
    }
    if (/\b(cartilage|cartilago|chondr)\b/i.test(label)) {
      return { subKind: 'cartilage', color: '#c3d6df', roughness: 0.36, metalness: 0.02, envMapIntensity: 0.55, polygonOffset: false };
    }
    if (/\b(disc|discus|meniscus|symphysis)\b/i.test(label)) {
      return { subKind: 'disc', color: '#cfc4ae', roughness: 0.56, metalness: 0.0, envMapIntensity: 0.4, polygonOffset: false };
    }
    if (/\b(spongy bone|trabecular)\b/i.test(label)) {
      return { subKind: 'spongy', color: '#cbb799', roughness: 0.68, metalness: 0.0, envMapIntensity: 0.35, polygonOffset: false };
    }
    return { subKind: 'bone', color: '#e7dec9', roughness: 0.46, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
  }

  if (targetSystem === 'muscular') {
    if (TENDON_KEYWORDS.test(label)) {
      return { subKind: 'tendon', color: '#e3d9c6', roughness: 0.4, metalness: 0.02, envMapIntensity: 0.45, polygonOffset: true };
    }
    return { subKind: 'muscle', color: '#a03840', roughness: 0.48, metalness: 0.02, envMapIntensity: 0.42, polygonOffset: false };
  }

  if (targetSystem === 'circulatory' && partId !== 'heart') {
    if (/\b(vein|veins|vena|venae|venous|sinus|jugular|cava|azygos|hemiazygos|saphenous|cephalic|basilic|portal)\b/i.test(label)) {
      return { subKind: 'vein', color: '#3262b5', roughness: 0.3, metalness: 0.04, envMapIntensity: 0.58, polygonOffset: false };
    }
    return { subKind: 'artery', color: '#cf2629', roughness: 0.3, metalness: 0.04, envMapIntensity: 0.58, polygonOffset: false };
  }

  if (targetSystem === 'nervous' || partId === 'brain') {
    if (/\b(sclera)\b/i.test(label)) {
      return { subKind: 'sclera', color: '#f4f1ea', roughness: 0.14, metalness: 0.02, envMapIntensity: 0.75, polygonOffset: false };
    }
    if (/\b(iris)\b/i.test(label)) {
      return { subKind: 'iris', color: '#3f6885', roughness: 0.18, metalness: 0.04, envMapIntensity: 0.8, polygonOffset: false };
    }
    if (/\b(cornea|lens)\b/i.test(label)) {
      return { subKind: 'cornea', color: '#d8ecf8', roughness: 0.1, metalness: 0.05, envMapIntensity: 0.9, polygonOffset: false };
    }
    if (partId === 'brain') {
      if (/\b(white matter|corpus callosum|fornix|internal capsule|peduncle|tract|fasciculus|commissure|pons|medulla)\b/i.test(label)) {
        return { subKind: 'white_matter', color: '#ebe0d3', roughness: 0.4, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
      }
      if (/\b(ventricle|choroid)\b/i.test(label)) {
        return { subKind: 'ventricle', color: '#8fb8d8', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.55, polygonOffset: false };
      }
      if (/\b(cerebellum|cerebellar)\b/i.test(label)) {
        return { subKind: 'cerebellum', color: '#c7908c', roughness: 0.42, metalness: 0.02, envMapIntensity: 0.48, polygonOffset: false };
      }
      return { subKind: 'cortex', color: '#dca4a1', roughness: 0.38, metalness: 0.02, envMapIntensity: 0.52, polygonOffset: false };
    }
    return { subKind: 'nerve', color: '#e7ca56', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.52, polygonOffset: false };
  }

  // Internal & Reproductive Organs
  if (partId === 'heart') {
    if (/\b(valve|leaflet)\b/i.test(label)) {
      return { subKind: 'heart_valve', color: '#e5dac7', roughness: 0.38, metalness: 0.02, envMapIntensity: 0.48, polygonOffset: false };
    }
    return { subKind: 'myocardium', color: '#ad242c', roughness: 0.28, metalness: 0.04, envMapIntensity: 0.65, polygonOffset: false };
  }
  if (partId === 'lungs') {
    return { subKind: 'lung', color: '#d88f98', roughness: 0.46, metalness: 0.02, envMapIntensity: 0.45, polygonOffset: false };
  }
  if (partId === 'trachea') {
    if (/\b(thyroid gland|suprarenal|parathyroid)\b/i.test(label)) {
      return { subKind: 'thyroid', color: '#c6695a', roughness: 0.38, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
    }
    return { subKind: 'trachea', color: '#bfd6e6', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.55, polygonOffset: false };
  }
  if (partId === 'liver') {
    if (/\b(gallbladder|bile|cystic|hepatic duct|hepatopancreatic)\b/i.test(label)) {
      return { subKind: 'gallbladder', color: '#497d3e', roughness: 0.28, metalness: 0.04, envMapIntensity: 0.62, polygonOffset: false };
    }
    return { subKind: 'liver', color: '#7d3427', roughness: 0.28, metalness: 0.04, envMapIntensity: 0.64, polygonOffset: false };
  }
  if (partId === 'stomach') {
    return { subKind: 'stomach', color: '#ce7f6b', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.52, polygonOffset: false };
  }
  if (partId === 'pancreas') {
    return { subKind: 'pancreas', color: '#e2c37e', roughness: 0.42, metalness: 0.02, envMapIntensity: 0.46, polygonOffset: false };
  }
  if (partId === 'spleen') {
    if (/\b(spleen)\b/i.test(label)) {
      return { subKind: 'spleen', color: '#6f2c4c', roughness: 0.3, metalness: 0.04, envMapIntensity: 0.6, polygonOffset: false };
    }
    if (/\b(thymus)\b/i.test(label)) {
      return { subKind: 'thymus', color: '#dbb68f', roughness: 0.44, metalness: 0.02, envMapIntensity: 0.45, polygonOffset: false };
    }
    return { subKind: 'lymph', color: '#7aa674', roughness: 0.42, metalness: 0.02, envMapIntensity: 0.45, polygonOffset: false };
  }
  if (partId === 'intestines' || partId === 'appendix') {
    if (partId === 'appendix') {
      return { subKind: 'appendix', color: '#cf7c66', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.52, polygonOffset: false };
    }
    if (/\b(colon|caecum|appendix|rectum|anal|taenia)\b/i.test(label)) {
      return { subKind: 'colon', color: '#b9755a', roughness: 0.38, metalness: 0.02, envMapIntensity: 0.48, polygonOffset: false };
    }
    return { subKind: 'small_intestine', color: '#d98f76', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
  }
  if (partId === 'kidneys') {
    if (/\b(ureter|pelvis)\b/i.test(label)) {
      return { subKind: 'ureter', color: '#dab892', roughness: 0.38, metalness: 0.02, envMapIntensity: 0.48, polygonOffset: false };
    }
    if (/\b(suprarenal|adrenal)\b/i.test(label)) {
      return { subKind: 'adrenal', color: '#dba55a', roughness: 0.4, metalness: 0.02, envMapIntensity: 0.48, polygonOffset: false };
    }
    return { subKind: 'kidney', color: '#8f3c2f', roughness: 0.3, metalness: 0.04, envMapIntensity: 0.6, polygonOffset: false };
  }
  if (partId === 'bladder') {
    return { subKind: 'bladder', color: '#d6866a', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.52, polygonOffset: false };
  }
  if (partId === 'ovaries') {
    return { subKind: 'ovary', color: '#f2d8bc', roughness: 0.38, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
  }
  if (partId === 'testes') {
    return { subKind: 'testis', color: '#da9b93', roughness: 0.36, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
  }
  if (partId === 'thyroid') {
    return { subKind: 'thyroid', color: '#c6695a', roughness: 0.36, metalness: 0.02, envMapIntensity: 0.54, polygonOffset: false };
  }
  if (partId === 'esophagus') {
    return { subKind: 'esophagus', color: '#ce7f6b', roughness: 0.36, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
  }
  if (partId === 'uterus') {
    if (/\b(ovary)\b/i.test(label)) {
      return { subKind: 'ovary', color: '#f2d8bc', roughness: 0.38, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
    }
    if (/\b(ligament|mesosalpinx|mesovarium|pouch)\b/i.test(label)) {
      return { subKind: 'uterus_lig', color: '#e2c8cc', roughness: 0.46, metalness: 0.0, envMapIntensity: 0.42, polygonOffset: false };
    }
    if (/\b(tube|fallopian|fibria|fimbria|infundibulum|ampulla)\b/i.test(label)) {
      return { subKind: 'fallopian', color: '#de7586', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.54, polygonOffset: false };
    }
    if (/\b(vagina)\b/i.test(label)) {
      return { subKind: 'vagina', color: '#c06275', roughness: 0.4, metalness: 0.02, envMapIntensity: 0.48, polygonOffset: false };
    }
    return { subKind: 'uterus', color: '#cd5770', roughness: 0.32, metalness: 0.02, envMapIntensity: 0.56, polygonOffset: false };
  }
  if (partId === 'mammary') {
    if (/\b(duct|sinus)\b/i.test(label)) {
      return { subKind: 'mammary_duct', color: '#f5e5cc', roughness: 0.3, metalness: 0.02, envMapIntensity: 0.55, polygonOffset: false };
    }
    if (/\b(ligament)\b/i.test(label)) {
      return { subKind: 'mammary_lig', color: '#e6daca', roughness: 0.42, metalness: 0.0, envMapIntensity: 0.42, polygonOffset: false };
    }
    return { subKind: 'mammary_gland', color: '#dc7886', roughness: 0.36, metalness: 0.02, envMapIntensity: 0.52, polygonOffset: false };
  }
  if (partId === 'prostate') {
    if (/\b(testis|epididymis)\b/i.test(label)) {
      return { subKind: 'testis', color: '#da9b93', roughness: 0.36, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
    }
    if (/\b(ductus deferens|seminal)\b/i.test(label)) {
      return { subKind: 'vas', color: '#d8a38c', roughness: 0.38, metalness: 0.02, envMapIntensity: 0.48, polygonOffset: false };
    }
    return { subKind: 'prostate', color: '#ba585e', roughness: 0.34, metalness: 0.02, envMapIntensity: 0.52, polygonOffset: false };
  }

  return { subKind: 'default', color: '#d8cfc0', roughness: 0.48, metalness: 0.02, envMapIntensity: 0.5, polygonOffset: false };
}

function getOrCreateSharedMaterial(
  pool: Map<string, THREE.MeshStandardMaterial>,
  organ: ManifestOrganInfo,
  partId: string,
  targetSystem: BodySystem,
  partGender?: Gender
): THREE.MeshStandardMaterial {
  const style = classifyMedicalMaterialStyle(organ, partId, targetSystem);
  // Subtle deterministic 3-bucket variation keeps organic depth while sharing ~80 materials across 3,500+ meshes!
  const bucket = fnv1aHash(organ.organ_id || organ.node) % 3;
  const key = `${targetSystem}|${partId}|${partGender || 'all'}|${style.subKind}|${bucket}`;
  const cached = pool.get(key);
  if (cached) return cached;

  const shift = bucket === 0 ? -0.025 : bucket === 1 ? 0 : 0.025;
  const color = varyColor(style.color, `${key}_v`, 0.01 + Math.abs(shift), 0.015);
  // Solid closed systems (bones, muscles, vessels) use FrontSide to cut GPU fragment shading in half!
  const isClosedSolid =
    targetSystem === 'skeletal' || targetSystem === 'muscular' || targetSystem === 'circulatory';
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: style.roughness,
    metalness: style.metalness,
    envMapIntensity: style.envMapIntensity,
    side: isClosedSolid ? THREE.FrontSide : THREE.DoubleSide,
    polygonOffset: style.polygonOffset,
    polygonOffsetFactor: style.polygonOffset ? -1 : 0,
    polygonOffsetUnits: style.polygonOffset ? -1 : 0,
  });
  pool.set(key, mat);
  return mat;
}

function classifyOrganToPart(
  organ: ManifestOrganInfo,
  isFemaleDataset: boolean
): {
  partId: string;
  targetSystem: BodySystem;
  explodeDir: THREE.Vector3;
  partGender?: Gender;
  skip?: boolean;
} {
  const mf = organ.mesh_file;
  const name = organ.name_en.toLowerCase();
  const node = organ.node.toLowerCase();
  const pathStr = organ.path.join(' ').toLowerCase();
  const label = `${name} ${node} ${pathStr}`;
  const isLeft = /\b(left|\.l$|_l$)\b/i.test(`${organ.name_en} ${organ.node}`);
  const isRight = /\b(right|\.r$|_r$)\b/i.test(`${organ.name_en} ${organ.node}`);
  const sideX = isLeft ? 0.32 : isRight ? -0.32 : 0;

  // 1. FEMALE DATASET (NIH HRA Visible Human Female)
  if (isFemaleDataset) {
    if (mf === 'reproductive_female.glb') {
      if (/\bovary\b/i.test(label) && !/ligament|mesovarium|suspensory/i.test(label)) {
        return {
          partId: 'ovaries',
          targetSystem: 'internal',
          explodeDir: new THREE.Vector3(sideX * 0.45, -0.10, 0.48),
          partGender: 'female',
        };
      }
      return {
        partId: 'uterus',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(sideX * 0.35, -0.12, 0.42),
        partGender: 'female',
      };
    }
    if (mf === 'integumentary_female.glb') {
      // Skip outer fat/nipple/areola skin shells because skin_female.glb provides the seamless real female breast surface!
      // Keep the internal mammary gland lobes, lactiferous ducts, sinuses & Cooper's suspensory ligaments!
      if (/\b(fat_l|fat_r|body of breast|areola|nipple|tubercles)\b/i.test(label)) {
        return { partId: 'mammary', targetSystem: 'integumentary', explodeDir: new THREE.Vector3(), skip: true };
      }
      return {
        partId: 'mammary',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(sideX * 0.45, 0.08, 0.55),
        partGender: 'female',
      };
    }
    if (mf === 'skeletal_female.glb') {
      if (/\b(ilium|ischium|pubis|sacrum|coccyx)\b/i.test(label)) {
        return {
          partId: 'pelvis',
          targetSystem: 'skeletal',
          explodeDir: new THREE.Vector3(sideX * 0.3, -0.18, 0),
          partGender: 'female',
        };
      }
      return { partId: 'spine', targetSystem: 'skeletal', explodeDir: new THREE.Vector3(), skip: true };
    }
    if (mf === 'cardiovascular_female.glb') {
      if (/\b(uterine|ovarian|vaginal|internal iliac|internal_iliac|pudendal|vesical|obturator)\b/i.test(label)) {
        const isVein = /\b(vein|vena)\b/i.test(label);
        return {
          partId: isVein ? 'vena-cava' : 'aorta',
          targetSystem: 'circulatory',
          explodeDir: new THREE.Vector3(sideX * 0.3, -0.1, 0.3),
          partGender: 'female',
        };
      }
      return { partId: 'aorta', targetSystem: 'circulatory', explodeDir: new THREE.Vector3(), skip: true };
    }
    return { partId: 'internal', targetSystem: 'internal', explodeDir: new THREE.Vector3(), skip: true };
  }

  // 2. Z-ANATOMY FULL BODY DATASET
  if (mf === 'skeletal_male.glb') {
    if (/\bpatella\b/i.test(label)) {
      return {
        partId: 'patella',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 0.45, -0.15, 0.45),
      };
    }
    if (/\b(hip bone|sacrum|coccyx)\b/i.test(label)) {
      return {
        partId: 'pelvis',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 0.3, -0.18, 0),
        partGender: 'male',
      };
    }
    if (/\b(cranium|skull|frontal|parietal|occipital|temporal|sphenoid|ethmoid|mandible|maxilla|zygomatic|nasal|lacrimal|palatine|vomer|hyoid|malleus|incus|stapes|tooth|incisor|canine|premolar|molar)\b/i.test(label)) {
      return {
        partId: 'cranium',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(0, 0.5, 0),
      };
    }
    if (/\b(rib|sternum|manubrium|xiphoid|costal cartilage|thoracic skeleton)\b/i.test(label)) {
      return {
        partId: 'ribcage',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 0.35, 0.05, 0.42),
      };
    }
    if (/\b(vertebra|atlas|axis|intervertebral disc|vertebral column)\b/i.test(label)) {
      return {
        partId: 'spine',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(0, 0, -0.42),
      };
    }
    if (/\bclavicle\b/i.test(label)) {
      return {
        partId: 'clavicle',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 0.5, 0.25, 0.35),
      };
    }
    if (/\bscapula\b/i.test(label)) {
      return {
        partId: 'scapula',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 0.65, 0.15, -0.45),
      };
    }
    if (/\bhumerus\b/i.test(label)) {
      return {
        partId: 'humerus',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 1.15, 0.1, 0),
      };
    }
    if (/\b(radius|ulna)\b/i.test(label)) {
      return {
        partId: 'radius-ulna',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 1.35, -0.05, 0),
      };
    }
    if (/\btibia\b/i.test(label)) {
      return {
        partId: 'tibia',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 0.55, -0.45, 0),
      };
    }
    if (/\b(carpal|metacarpal|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|upper limb|hand)\b/i.test(label)) {
      return {
        partId: 'arms',
        targetSystem: 'skeletal',
        explodeDir: new THREE.Vector3(sideX * 1.35, 0.08, 0),
      };
    }
    return {
      partId: 'femur',
      targetSystem: 'skeletal',
      explodeDir: new THREE.Vector3(sideX * 0.65, -0.35, 0),
    };
  }

  if (mf === 'muscular_male.glb') {
    if (
      organ.path.includes('Muscular insertions') ||
      organ.path.includes('Bursae') ||
      organ.path.includes('Tendon sheaths') ||
      organ.path.includes('Fascia') ||
      (FASCIA_SLEEVE_KEYWORDS.test(label) && !label.includes('tensor fasciae latae'))
    ) {
      return { partId: 'muscular', targetSystem: 'muscular', explodeDir: new THREE.Vector3(), skip: true };
    }

    if (/\b(pectoralis|serratus|intercostal|subclavius|transversus thoracis)\b/i.test(label)) {
      return {
        partId: 'pectoralis',
        targetSystem: 'muscular',
        explodeDir: new THREE.Vector3(sideX * 0.5, 0.06, 0.55),
      };
    }
    if (/\bdiaphragm\b/i.test(label)) {
      return {
        partId: 'diaphragm',
        targetSystem: 'muscular',
        explodeDir: new THREE.Vector3(0, -0.04, 0.48),
      };
    }
    if (/\b(abdominis|oblique|pyramidalis|quadratus lumborum|iliopsoas|psoas|iliacus)\b/i.test(label)) {
      return {
        partId: 'abdominals',
        targetSystem: 'muscular',
        explodeDir: new THREE.Vector3(sideX * 0.4, -0.04, 0.55),
      };
    }
    if (/\b(deltoid|biceps brachii|triceps brachii|brachialis|brachioradialis|coracobrachialis|supraspinatus|infraspinatus|teres|subscapularis|pronator|supinator|flexor carpi|extensor carpi|flexor digitorum|extensor digitorum|palmaris|thenar|hypothenar|lumbrical|interossei|upper limb|arm|forearm|hand)\b/i.test(label)) {
      return {
        partId: 'biceps',
        targetSystem: 'muscular',
        explodeDir: new THREE.Vector3(sideX * 1.45, 0.08, 0.25),
      };
    }
    if (/\b(rectus femoris|vastus|sartorius|gracilis|adductor|pectineus|biceps femoris|semitendinosus|semimembranosus|gluteus|piriformis|obturator|gemellus|tensor fasciae latae|tibialis|gastrocnemius|soleus|plantaris|fibularis|peroneus|popliteus|lower limb|thigh|leg|foot)\b/i.test(label)) {
      return {
        partId: 'quadriceps',
        targetSystem: 'muscular',
        explodeDir: new THREE.Vector3(sideX * 0.75, -0.3, 0.38),
      };
    }
    return {
      partId: 'muscular',
      targetSystem: 'muscular',
      explodeDir: new THREE.Vector3(sideX * 0.5, 0.05, 0.45),
    };
  }

  if (mf === 'reproductive_male.glb') {
    if (/\btestis\b/i.test(label)) {
      return {
        partId: 'testes',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(sideX * 0.35, -0.26, 0.48),
        partGender: 'male',
      };
    }
    return {
      partId: 'prostate',
      targetSystem: 'internal',
      explodeDir: new THREE.Vector3(sideX * 0.25, -0.22, 0.45),
      partGender: 'male',
    };
  }

  if (mf === 'digestive_male.glb') {
    if (/\b(segment of liver|mucosa of stomach)\b/i.test(label)) {
      return { partId: 'liver', targetSystem: 'internal', explodeDir: new THREE.Vector3(), skip: true };
    }
    if (/\b(liver|gallbladder|bile duct|cystic|hepatic)\b/i.test(label)) {
      return {
        partId: 'liver',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(-0.32, 0.02, 0.42),
      };
    }
    if (/\b(oesophagus|esophagus)\b/i.test(label)) {
      return {
        partId: 'esophagus',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0, 0.14, 0.36),
      };
    }
    if (/\bstomach\b/i.test(label)) {
      return {
        partId: 'stomach',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0.28, 0.02, 0.42),
      };
    }
    if (/\b(pancreas|pancreatic)\b/i.test(label)) {
      return {
        partId: 'pancreas',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0.08, 0, 0.36),
      };
    }
    if (/\bvermiform appendix\b|\bappendix\b/i.test(label)) {
      return {
        partId: 'appendix',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(-0.22, -0.06, 0.52),
      };
    }
    if (/\b(duodenum|jejunum|ileum|colon|caecum|rectum|taenia)\b/i.test(label)) {
      return {
        partId: 'intestines',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0, -0.06, 0.42),
      };
    }
    return {
      partId: 'trachea',
      targetSystem: 'internal',
      explodeDir: new THREE.Vector3(0, 0.16, 0.35),
    };
  }

  if (mf === 'respiratory_male.glb') {
    if (/\b(pleura)\b/i.test(label)) {
      return { partId: 'lungs', targetSystem: 'internal', explodeDir: new THREE.Vector3(), skip: true };
    }
    if (/\b(lobe of .* lung)\b/i.test(label)) {
      const lungSide = label.includes('left') ? 0.28 : -0.28;
      return {
        partId: 'lungs',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(lungSide, 0.05, 0.32),
      };
    }
    return {
      partId: 'trachea',
      targetSystem: 'internal',
      explodeDir: new THREE.Vector3(0, 0.14, 0.34),
    };
  }

  if (mf === 'renal_male.glb') {
    if (/\b(urethra)\b/i.test(label)) {
      return {
        partId: 'prostate',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0, -0.2, 0.4),
        partGender: 'male',
      };
    }
    if (/\b(bladder)\b/i.test(label)) {
      return {
        partId: 'bladder',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0, -0.18, 0.38),
      };
    }
    return {
      partId: 'kidneys',
      targetSystem: 'internal',
      explodeDir: new THREE.Vector3(sideX * 0.7, 0, -0.28),
    };
  }

  if (mf === 'endocrine_male.glb') {
    if (/\b(suprarenal|adrenal)\b/i.test(label)) {
      return {
        partId: 'kidneys',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(sideX * 0.7, 0.04, -0.28),
      };
    }
    if (/\b(hypophysis|pineal)\b/i.test(label)) {
      return {
        partId: 'brain',
        targetSystem: 'nervous',
        explodeDir: new THREE.Vector3(0, 0.45, 0.15),
      };
    }
    if (/\bthyroid gland\b/i.test(label)) {
      return {
        partId: 'thyroid',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0, 0.22, 0.46),
      };
    }
    return {
      partId: 'trachea',
      targetSystem: 'internal',
      explodeDir: new THREE.Vector3(0, 0.18, 0.36),
    };
  }

  if (mf === 'lymphatic_male.glb') {
    if (/\b(spleen|thymus)\b/i.test(label)) {
      return {
        partId: 'spleen',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0.35, 0.05, 0.25),
      };
    }
    return { partId: 'spleen', targetSystem: 'internal', explodeDir: new THREE.Vector3(), skip: true };
  }

  if (mf === 'visceral_male.glb') {
    if (/\b(omentum|mesocolon|meso-appendix)\b/i.test(label)) {
      return { partId: 'intestines', targetSystem: 'internal', explodeDir: new THREE.Vector3(), skip: true };
    }
    return {
      partId: 'trachea',
      targetSystem: 'internal',
      explodeDir: new THREE.Vector3(0, 0.16, 0.32),
    };
  }

  if (mf === 'cardiovascular_male.glb') {
    const partGender: Gender | undefined = MALE_VESSEL_KEYWORDS.test(label) ? 'male' : undefined;
    if (
      organ.path.includes('Heart') ||
      organ.path.some((p) => p.toLowerCase().includes('cardiac vessels')) ||
      /\b(atrium|ventricle|atrioventricular valve|semilunar|coronary leaflet|papillary muscle)\b/i.test(label)
    ) {
      return {
        partId: 'heart',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(0.16, 0.05, 0.48),
      };
    }
    const isVein = /\b(vein|veins|vena|venae|sinus|jugular|cava|azygos|hemiazygos|saphenous|cephalic|basilic|portal)\b/i.test(label);
    return {
      partId: isVein ? 'vena-cava' : 'aorta',
      targetSystem: 'circulatory',
      explodeDir: new THREE.Vector3(sideX * 0.4, 0, isVein ? 0.28 : 0.22),
      partGender,
    };
  }

  if (mf === 'nervous_male.glb') {
    if (/\b(spinal dura|falx cerebri|anterior segment of eyeball|posterior segment of eyeball|anterior chamber of eyeball|vitreous body)\b/i.test(label)) {
      return { partId: 'brain', targetSystem: 'nervous', explodeDir: new THREE.Vector3(), skip: true };
    }
    if (organ.path.includes('Brain') || organ.path.includes('Eyeball') || organ.path.includes('Eye*') || /\b(cerebr|cerebell|thalam|hypothalam|hippocamp|amygdal|putamen|caudate|globus|ventricle|pons|medulla|midbrain|colliculus|fornix|callosum|gyrus|sulcus|lobule|olfactory|optic|eyeball|sclera|cornea|iris|lens|retina)\b/i.test(label)) {
      return {
        partId: 'brain',
        targetSystem: 'nervous',
        explodeDir: new THREE.Vector3(0, 0.48, 0.15),
      };
    }
    return {
      partId: 'spinal-cord',
      targetSystem: 'nervous',
      explodeDir: new THREE.Vector3(sideX * 0.45, 0, -0.35),
    };
  }

  return { partId: 'internal', targetSystem: 'internal', explodeDir: new THREE.Vector3(), skip: true };
}

type LoadGroup = 'core' | 'female' | 'muscular' | 'nervous';

interface ModelFileSpec {
  file: string;
  label: string;
  isFemale: boolean;
  isSkinShell?: boolean;
  isHairShell?: boolean;
  loadGroup: LoadGroup;
  scaleFactor?: number;
  metricOffset: [number, number, number];
}

// Unified Z-Anatomy Metric Space -> Three.js Scene Space (Height = 1.72m * 2.90 = 4.988 units)
const SCENE_SCALE = 2.9;
const CENTER_Y_METERS = 0.86;

// Priority order + Lazy Loading:
// Only 'core' (~6.8 MB after decimation!) loads at boot! Heavy 'muscular', 'nervous', and 'female' load on demand!
const MODEL_FILES: ModelFileSpec[] = [
  { file: 'skin_male.glb', label: 'ผิวหนังเพศชาย (NIH HRA)', isFemale: false, isSkinShell: true, loadGroup: 'core', scaleFactor: 1.0, metricOffset: [0, 0, 0] },
  { file: 'hair_male.glb', label: 'ทรงผมเพศชาย', isFemale: false, isHairShell: true, loadGroup: 'core', scaleFactor: 1.0, metricOffset: [0, 0, 0] },
  { file: 'skeletal_male.glb', label: 'โครงกระดูกแกนและรยางค์', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  { file: 'reproductive_male.glb', label: 'ระบบสืบพันธุ์เพศชาย', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  { file: 'digestive_male.glb', label: 'ระบบทางเดินอาหาร', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  { file: 'respiratory_male.glb', label: 'ปอดและทางเดินหายใจ', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  { file: 'renal_male.glb', label: 'ไตและกระเพาะปัสสาวะ', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  { file: 'endocrine_male.glb', label: 'ต่อมไร้ท่อ', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  { file: 'lymphatic_male.glb', label: 'ม้ามและระบบน้ำเหลือง', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  { file: 'visceral_male.glb', label: 'อวัยวะภายในส่วนคอหอย', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  { file: 'cardiovascular_male.glb', label: 'หัวใจและหลอดเลือด', isFemale: false, loadGroup: 'core', metricOffset: [0, 0, 0] },
  // On-demand Female Bundle
  { file: 'skin_female.glb', label: 'ผิวหนังเพศหญิง (NIH HRA)', isFemale: true, isSkinShell: true, loadGroup: 'female', scaleFactor: 1.0, metricOffset: [0, 0, 0] },
  { file: 'hair_female.glb', label: 'ทรงผมเพศหญิง', isFemale: true, isHairShell: true, loadGroup: 'female', scaleFactor: 1.0, metricOffset: [0, 0, 0] },
  { file: 'skeletal_female.glb', label: 'กระดูกเชิงกรานเพศหญิง', isFemale: true, loadGroup: 'female', scaleFactor: 1.0, metricOffset: [0.006, 0.810, 0.060] },
  { file: 'reproductive_female.glb', label: 'ระบบสืบพันธุ์เพศหญิง', isFemale: true, loadGroup: 'female', scaleFactor: 1.0, metricOffset: [0.006, 0.810, 0.060] },
  { file: 'integumentary_female.glb', label: 'ต่อมน้ำนมและท่อน้ำนม', isFemale: true, loadGroup: 'female', scaleFactor: 1.0, metricOffset: [0.006, 0.810, 0.060] },
  { file: 'cardiovascular_female.glb', label: 'หลอดเลือดอุ้งเชิงกรานหญิง', isFemale: true, loadGroup: 'female', scaleFactor: 1.0, metricOffset: [0.006, 0.810, 0.060] },
  // On-demand Heavy Systems
  { file: 'nervous_male.glb', label: 'สมองและระบบประสาท', isFemale: false, loadGroup: 'nervous', metricOffset: [0, 0, 0] },
  { file: 'muscular_male.glb', label: 'กล้ามเนื้อลายและเส้นเอ็น', isFemale: false, loadGroup: 'muscular', metricOffset: [0, 0, 0] },
];

export function buildAnatomyScene(
  scene: THREE.Scene,
  callbacks?: AnatomyLoadCallbacks
): AnatomyModelSystem {
  const systemGroups: Record<BodySystem, THREE.Group> = {
    integumentary: new THREE.Group(),
    muscular: new THREE.Group(),
    skeletal: new THREE.Group(),
    internal: new THREE.Group(),
    circulatory: new THREE.Group(),
    nervous: new THREE.Group(),
  };

  (Object.keys(systemGroups) as BodySystem[]).forEach((k) => {
    systemGroups[k].name = k;
  });

  const anatomyRoot = new THREE.Group();
  anatomyRoot.name = 'anatomyRoot';
  Object.values(systemGroups).forEach((group) => anatomyRoot.add(group));
  scene.add(anatomyRoot);
  anatomyRoot.updateMatrixWorld(true);

  const clickableObjects: THREE.Object3D[] = [];
  const clickableBySystem: Record<BodySystem, THREE.Object3D[]> = {
    integumentary: [],
    muscular: [],
    skeletal: [],
    internal: [],
    circulatory: [],
    nervous: [],
  };
  const partObjectsMap = new Map<string, THREE.Object3D>();
  const nodeMeshesMap = new Map<string, THREE.Mesh[]>();
  const explodeDataMap = new Map<THREE.Object3D, { basePos: THREE.Vector3; offset: THREE.Vector3 }>();
  const heartMeshes: {
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    baseScale: THREE.Vector3;
    explodeOffset: THREE.Vector3;
  }[] = [];
  const heartCenterLocal = new THREE.Vector3();
  const heartChamberBox = new THREE.Box3();
  let hasHeartBounds = false;
  let isHeartBeating = true;
  let heartBeatBlend = 1.0;
  let heartBeatPhase = 0;
  let lastTickTime: number | null = null;
  const heartClipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 100);
  const myocardiumBump = createMyocardiumBumpTexture();
  const valveBump = createFibrousValveBumpTexture();
  const heartCustomMats: THREE.Material[] = [];
  const loadedFilesSet = new Set<string>();
  const inFlightFilesSet = new Set<string>();
  const failedFilesSet = new Set<string>();
  const materialPool = new Map<string, THREE.MeshStandardMaterial>();
  let focusedHighlight: {
    meshes: THREE.Mesh[];
    origMats: (THREE.Material | THREE.Material[])[];
    highlightMat: THREE.MeshStandardMaterial;
  } | null = null;
  let heartModeActive: HeartViewMode = 'off';
  let heartModeColorTheme: HeartColorTheme = 'realistic';
  let heartModeSliceAxis: HeartSliceAxis = 'coronal';
  let heartModeSliceProgress = 0.44;
  let heartModeSliceVessels = false;
  let heartModeSavedMats = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  let heartModeTempMats: THREE.Material[] = [];
  const chamberSet = new Set(HEART_CHAMBER_NODES);
  const valveSet = new Set(HEART_VALVE_NODES);
  const papillarySet = new Set(HEART_PAPILLARY_NODES);
  const inflowSet = new Set(HEART_INFLOW_NODES);
  const outflowSet = new Set(HEART_OUTFLOW_NODES);
  const coronarySet = new Set(HEART_CORONARY_NODES);

  const createRealisticHeartMaterial = (
    nodeName: string,
    hasVertexColors: boolean
  ): THREE.MeshPhysicalMaterial => {
    const isChamber = chamberSet.has(nodeName);
    const isValve = valveSet.has(nodeName);
    const isPapillary = papillarySet.has(nodeName);
    const isVessel = inflowSet.has(nodeName) || outflowSet.has(nodeName) || coronarySet.has(nodeName);

    let mat: THREE.MeshPhysicalMaterial;
    if (isChamber) {
      mat = new THREE.MeshPhysicalMaterial({
        color: hasVertexColors
          ? new THREE.Color('#ffffff')
          : new THREE.Color(HEART_ANATOMICAL_COLORS[nodeName] || '#8c2824'),
        vertexColors: hasVertexColors,
        roughness: 0.34,
        metalness: 0.02,
        clearcoat: 0.34,
        clearcoatRoughness: 0.24,
        sheen: 0.18,
        sheenRoughness: 0.65,
        sheenColor: new THREE.Color('#d8766f'),
        bumpMap: myocardiumBump,
        bumpScale: 0.0014,
        envMapIntensity: 0.62,
        side: THREE.DoubleSide,
      });
    } else if (isValve) {
      mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(HEART_ANATOMICAL_COLORS[nodeName] || '#f3e9d3'),
        roughness: 0.26,
        metalness: 0.02,
        clearcoat: 0.38,
        clearcoatRoughness: 0.20,
        sheen: 0.26,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color('#fff8eb'),
        bumpMap: valveBump,
        bumpScale: 0.0008,
        envMapIntensity: 0.72,
        side: THREE.DoubleSide,
      });
    } else if (isPapillary) {
      mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(HEART_ANATOMICAL_COLORS[nodeName] || '#bc5452'),
        roughness: 0.36,
        metalness: 0.02,
        clearcoat: 0.26,
        clearcoatRoughness: 0.28,
        bumpMap: myocardiumBump,
        bumpScale: 0.0012,
        envMapIntensity: 0.58,
        side: THREE.DoubleSide,
      });
    } else {
      mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(HEART_ANATOMICAL_COLORS[nodeName] || (isVessel ? '#a9342f' : '#8c2824')),
        roughness: 0.29,
        metalness: 0.03,
        clearcoat: 0.32,
        clearcoatRoughness: 0.22,
        envMapIntensity: 0.66,
        side: THREE.DoubleSide,
      });
    }
    heartCustomMats.push(mat);
    return mat;
  };
  let activeLoadTotal = MODEL_FILES.filter((s) => s.loadGroup === 'core').length;
  let activeLoadCompleted = 0;

  let currentLayers: SystemLayerMap = initialSystemLayers;
  let currentIsXray = false;
  let currentSelectedPartId: string | null = null;
  let currentExplodeProgress = 0;
  let currentGender: Gender = 'male';
  let disposed = false;
  let cachedMaleOrgans: Map<string, ManifestOrganInfo[]> | null = null;
  let cachedFemaleOrgans: Map<string, ManifestOrganInfo[]> | null = null;

  const registerMeshPart = (
    mesh: THREE.Mesh,
    organ: ManifestOrganInfo,
    partId: string,
    system: BodySystem,
    explodeOffset: THREE.Vector3,
    partGender?: Gender
  ) => {
    mesh.userData = {
      ...mesh.userData,
      partId,
      system,
      gender: partGender,
      rawLabel: organ.name_en,
      meshFile: organ.mesh_file,
      nodeName: organ.node,
      manifestOrgan: organ,
      isAnatomyPart: true,
    };
    const nodeKey = `${organ.mesh_file}|${organ.node}`;
    const existingList = nodeMeshesMap.get(nodeKey);
    if (existingList) existingList.push(mesh);
    else nodeMeshesMap.set(nodeKey, [mesh]);
    clickableObjects.push(mesh);
    clickableBySystem[system].push(mesh);
    if (!partObjectsMap.has(partId)) {
      partObjectsMap.set(partId, mesh);
    }

    explodeDataMap.set(mesh, {
      basePos: mesh.position.clone(),
      offset: explodeOffset,
    });
  };

  const applyGenderDimorphism = (gender: Gender) => {
    currentGender = gender;
    updateMaterials(currentLayers, currentIsXray, currentSelectedPartId);
  };

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');

  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  gltfLoader.setDRACOLoader(dracoLoader);

  const loadWithRetry = async (url: string, retries = 2): Promise<any> => {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (disposed) throw new Error('Disposed');
      try {
        return await gltfLoader.loadAsync(url);
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await new Promise((res) => setTimeout(res, 600 * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  };

  const fetchJsonWithRetry = async (url: string, retries = 2): Promise<any> => {
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (disposed) throw new Error('Disposed');
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        return await res.json();
      } catch (err) {
        lastErr = err;
        if (attempt < retries) {
          await new Promise((res) => setTimeout(res, 500 * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  };

  const loadSingleSpec = async (spec: ModelFileSpec) => {
    if (disposed || loadedFilesSet.has(spec.file) || inFlightFilesSet.has(spec.file)) return;
    inFlightFilesSet.add(spec.file);
    try {
      const { file, isFemale, isSkinShell, isHairShell, scaleFactor = 1.0, metricOffset } = spec;
      const gltf = await loadWithRetry(`/models/${file}`);
      if (disposed) return;

      const model = gltf.scene;
      const [dx, dy, dz] = metricOffset;
      const effectiveScale = SCENE_SCALE * scaleFactor;
      model.scale.set(effectiveScale, effectiveScale, effectiveScale);
      model.position.set(
        dx * SCENE_SCALE,
        (dy - CENTER_Y_METERS) * SCENE_SCALE,
        dz * SCENE_SCALE
      );
      model.updateMatrixWorld(true);
      anatomyRoot.updateMatrixWorld(true);

      // Special path for fitted sculpted 3D Male/Female hair shells
      if (isHairShell) {
        const meshes: THREE.Mesh[] = [];
        model.traverse((child: THREE.Object3D) => {
          if (child instanceof THREE.Mesh) meshes.push(child);
        });
        const hairOrgan: ManifestOrganInfo = {
          organ_id: isFemale ? 'vh_f_hair' : 'vh_m_hair',
          name_en: isFemale ? 'Scalp Hair (Female)' : 'Scalp Hair (Male)',
          ta2_latin: 'Capilli',
          system: 'integumentary',
          mesh_file: file,
          node: isFemale ? 'Hair_FEMALE' : 'Hair_MALE',
          path: ['Integumentary System', isFemale ? 'Female Reference Body' : 'Male Reference Body'],
        };
        for (const mesh of meshes) {
          if (mesh.geometry && !mesh.geometry.attributes.normal) {
            mesh.geometry.computeVertexNormals();
          }
          mesh.material = new THREE.MeshStandardMaterial({
            color: new THREE.Color('#ffffff'),
            vertexColors: Boolean(mesh.geometry?.attributes.color),
            roughness: 0.44,
            metalness: 0.08,
            envMapIntensity: 0.42,
            side: THREE.DoubleSide,
          });
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          systemGroups.integumentary.attach(mesh);
          registerMeshPart(
            mesh,
            hairOrgan,
            'integumentary',
            'integumentary',
            new THREE.Vector3(0, 0.25, 0.65),
            isFemale ? 'female' : 'male'
          );
        }
        loadedFilesSet.add(file);
        failedFilesSet.delete(file);
        return;
      }

      // Special path for seamless continuous NIH Visible Human Male/Female skin shells
      if (isSkinShell) {
        const meshes: THREE.Mesh[] = [];
        model.traverse((child: THREE.Object3D) => {
          if (child instanceof THREE.Mesh) meshes.push(child);
        });
        const skinOrgan: ManifestOrganInfo = {
          organ_id: isFemale ? 'vh_f_skin' : 'vh_m_skin',
          name_en: isFemale
            ? 'Human Body Surface & Skin (Female — Visible Human Project)'
            : 'Human Body Surface & Skin (Male — Visible Human Project)',
          ta2_latin: isFemale ? 'Cutis feminina (Integumentum)' : 'Cutis masculina (Integumentum)',
          system: 'integumentary',
          mesh_file: file,
          node: isFemale ? 'VH_F_skin' : 'VH_M_skin',
          path: ['Integumentary System', isFemale ? 'Female Reference Body' : 'Male Reference Body'],
        };
        for (const mesh of meshes) {
          if (mesh.geometry) {
            if (!mesh.geometry.attributes.normal) {
              mesh.geometry.computeVertexNormals();
            }
            applyLivingSkinVertexColors(mesh.geometry, isFemale);
          }
          mesh.material = createLivingSkinMaterial(null);
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          systemGroups.integumentary.attach(mesh);
          registerMeshPart(
            mesh,
            skinOrgan,
            'integumentary',
            'integumentary',
            new THREE.Vector3(0, 0, 0.72),
            isFemale ? 'female' : 'male'
          );
        }
        loadedFilesSet.add(file);
        failedFilesSet.delete(file);
        return;
      }

      // Index all nodes by BOTH raw GLTF name (`userData.name`) and sanitized name (`obj.name`)
      const nodeMap = new Map<string, THREE.Object3D>();
      model.traverse((obj: THREE.Object3D) => {
        const rawName = obj.userData?.name as string | undefined;
        if (rawName && !nodeMap.has(rawName)) {
          nodeMap.set(rawName, obj);
        }
        if (obj.name && !nodeMap.has(obj.name)) {
          nodeMap.set(obj.name, obj);
        }
      });

      const sourceMap = isFemale ? cachedFemaleOrgans : cachedMaleOrgans;
      const manifestOrgans = sourceMap?.get(file) || [];

      for (const organ of manifestOrgans) {
        const classified = classifyOrganToPart(organ, isFemale);
        if (classified.skip) continue;

        const targetNode =
          nodeMap.get(organ.node) ||
          nodeMap.get(THREE.PropertyBinding.sanitizeNodeName(organ.node));
        if (!targetNode) continue;

        const meshes: THREE.Mesh[] = [];
        targetNode.traverse((child: THREE.Object3D) => {
          if (child instanceof THREE.Mesh) meshes.push(child);
        });

        for (const mesh of meshes) {
          const isHeartDeepNode =
            file === HEART_MESH_FILE && ALL_HEART_DEEP_NODES.has(organ.node);
          mesh.material = isHeartDeepNode
            ? createRealisticHeartMaterial(
                organ.node,
                Boolean(mesh.geometry?.attributes.color)
              )
            : getOrCreateSharedMaterial(
                materialPool,
                organ,
                classified.partId,
                classified.targetSystem,
                classified.partGender
              );
          mesh.castShadow = false;
          mesh.receiveShadow = false;

          systemGroups[classified.targetSystem].attach(mesh);
          registerMeshPart(
            mesh,
            organ,
            classified.partId,
            classified.targetSystem,
            classified.explodeDir,
            classified.partGender
          );

          if (classified.partId === 'heart') {
            heartMeshes.push({
              mesh,
              basePos: mesh.position.clone(),
              baseScale: mesh.scale.clone(),
              explodeOffset: classified.explodeDir.clone(),
            });
          }
        }
      }

      if (file === HEART_MESH_FILE) {
        anatomyRoot.updateMatrixWorld(true);
        heartChamberBox.makeEmpty();
        for (const chName of HEART_CHAMBER_NODES) {
          const list = nodeMeshesMap.get(`${HEART_MESH_FILE}|${chName}`);
          if (list) {
            for (const m of list) heartChamberBox.expandByObject(m);
          }
        }
        if (!heartChamberBox.isEmpty()) {
          hasHeartBounds = true;
          heartChamberBox.getCenter(heartCenterLocal);
        }
      }

      loadedFilesSet.add(file);
      failedFilesSet.delete(file);
    } finally {
      inFlightFilesSet.delete(spec.file);
    }
  };

  let activeBatchPromise: Promise<void> | null = null;
  const runStagedLoad = async (specs: ModelFileSpec[]) => {
    const pending = specs.filter(
      (s) => !loadedFilesSet.has(s.file) && !inFlightFilesSet.has(s.file)
    );
    if (pending.length === 0) return;

    activeLoadTotal = pending.length;
    activeLoadCompleted = 0;
    callbacks?.onProgress?.(0, activeLoadTotal, pending[0].label);

    const exec = async () => {
      try {
        const needsMale = pending.some((s) => !s.isFemale && !s.isSkinShell && !s.isHairShell);
        const needsFemale = pending.some((s) => s.isFemale && !s.isSkinShell && !s.isHairShell);
        const manifestJobs: Promise<void>[] = [];

        if (needsMale && !cachedMaleOrgans) {
          manifestJobs.push(
            fetchJsonWithRetry('/models/manifest.json').then((maleManifest) => {
              if (disposed) return;
              cachedMaleOrgans = new Map();
              for (const organ of (maleManifest.organs || []) as ManifestOrganInfo[]) {
                const list = cachedMaleOrgans.get(organ.mesh_file) || [];
                list.push(organ);
                cachedMaleOrgans.set(organ.mesh_file, list);
              }
            })
          );
        }

        if (needsFemale && !cachedFemaleOrgans) {
          manifestJobs.push(
            fetchJsonWithRetry('/models/manifest_female.json').then((femaleManifest) => {
              if (disposed) return;
              cachedFemaleOrgans = new Map();
              for (const organ of (femaleManifest.organs || []) as ManifestOrganInfo[]) {
                const list = cachedFemaleOrgans.get(organ.mesh_file) || [];
                list.push(organ);
                cachedFemaleOrgans.set(organ.mesh_file, list);
              }
            })
          );
        }

        if (manifestJobs.length > 0) {
          await Promise.all(manifestJobs);
          if (disposed) return;
        }

        // Concurrency-limited worker pool (max 3 simultaneous GLB downloads/decodes)
        const CONCURRENCY = 3;
        let cursor = 0;

        const worker = async () => {
          while (cursor < pending.length && !disposed) {
            const spec = pending[cursor++];
            callbacks?.onProgress?.(activeLoadCompleted, activeLoadTotal, spec.label);
            try {
              await loadSingleSpec(spec);
            } catch (err) {
              if (!disposed) {
                console.error(`Failed to load ${spec.file}:`, err);
                failedFilesSet.add(spec.file);
              }
            } finally {
              activeLoadCompleted += 1;
              if (!disposed) {
                applyGenderDimorphism(currentGender);
                updateExplode(currentExplodeProgress);
                callbacks?.onProgress?.(activeLoadCompleted, activeLoadTotal, spec.label);
              }
            }
          }
        };

        await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pending.length) }, () => worker()));

        if (!disposed) {
          if (failedFilesSet.size > 0) {
            callbacks?.onError?.(Array.from(failedFilesSet));
          }
          callbacks?.onLoaded?.(failedFilesSet.size);
        }
      } catch (err) {
        console.error('Failed to load anatomy manifests:', err);
        if (!disposed) {
          callbacks?.onError?.(['manifest.json']);
          callbacks?.onLoaded?.(1);
        }
      }
    };

    const p = activeBatchPromise ? activeBatchPromise.then(exec) : exec();
    activeBatchPromise = p.finally(() => {
      if (activeBatchPromise === p) activeBatchPromise = null;
    });
    await p;
  };

  function getNeededSpecs(layers: SystemLayerMap, gender: Gender): ModelFileSpec[] {
    const groups = new Set<LoadGroup>(['core']);
    if (gender === 'female') groups.add('female');
    if (layers.muscular.visible && layers.muscular.opacity > 0.01) groups.add('muscular');
    if (layers.nervous.visible && layers.nervous.opacity > 0.01) groups.add('nervous');
    return MODEL_FILES.filter((spec) => groups.has(spec.loadGroup));
  }

  function ensureLoaded(layers: SystemLayerMap, gender: Gender) {
    if (disposed) return;
    const needed = getNeededSpecs(layers, gender).filter(
      (s) => !loadedFilesSet.has(s.file) && !inFlightFilesSet.has(s.file)
    );
    if (needed.length > 0) {
      void runStagedLoad(needed);
    }
  }

  // Start initial fast load: ONLY core male organs + skeleton + vessels + skin (~12.7 MB vs 40.3 MB!)
  void runStagedLoad(MODEL_FILES.filter((spec) => spec.loadGroup === 'core'));

  function retryFailed() {
    if (disposed) return;
    const toRetry = getNeededSpecs(currentLayers, currentGender).filter(
      (spec) => failedFilesSet.has(spec.file) || !loadedFilesSet.has(spec.file)
    );
    if (toRetry.length > 0) {
      void runStagedLoad(toRetry);
    }
  }

  function getVisibleClickableObjects(layers: SystemLayerMap, gender: Gender): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    (Object.keys(clickableBySystem) as BodySystem[]).forEach((sysKey) => {
      if (!systemGroups[sysKey].visible) return;
      const layer = layers[sysKey];
      const sysActive =
        (layer.visible && layer.opacity > 0.05) ||
        (sysKey === 'internal' &&
          ((layers.circulatory.visible && layers.circulatory.opacity > 0.05) ||
            (layers.nervous.visible && layers.nervous.opacity > 0.05)));
      if (!sysActive) return;

      const list = clickableBySystem[sysKey];
      for (let i = 0; i < list.length; i++) {
        const obj = list[i];
        if (!obj.visible) continue;
        const pg = obj.userData?.gender as Gender | undefined;
        if (pg && pg !== gender) continue;
        out.push(obj);
      }
    });
    return out;
  }

  function clearSubOrganHighlight() {
    if (!focusedHighlight) return;
    const { meshes, origMats, highlightMat } = focusedHighlight;
    for (let i = 0; i < meshes.length; i++) {
      meshes[i].material = origMats[i];
    }
    highlightMat.dispose();
    focusedHighlight = null;
  }

  function setHighlightedSubOrgan(meshFile: string | null, nodeName: string | null) {
    clearSubOrganHighlight();
    if (!meshFile || !nodeName) return;
    const meshes = nodeMeshesMap.get(`${meshFile}|${nodeName}`);
    if (!meshes || meshes.length === 0) return;

    const highlightMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#22d3ee'),
      emissive: new THREE.Color('#00f5d4'),
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.05,
      transparent: false,
      opacity: 1.0,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    const origMats = meshes.map((m) => m.material);
    for (const m of meshes) {
      m.material = highlightMat;
      m.visible = true;
    }
    focusedHighlight = { meshes, origMats, highlightMat };
  }

  function getOrganFocusTarget(
    meshFile: string,
    nodeName: string
  ): { target: [number, number, number]; distance: number } | null {
    const meshes = nodeMeshesMap.get(`${meshFile}|${nodeName}`);
    if (!meshes || meshes.length === 0) return null;
    anatomyRoot.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of meshes) {
      box.expandByObject(m);
    }
    if (box.isEmpty()) return null;
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.08);
    const distance = Math.max(0.65, Math.min(3.2, maxDim * 4.0));
    return {
      target: [center.x, center.y, center.z],
      distance,
    };
  }

  function restoreHeartModeMaterials() {
    if (heartModeSavedMats.size > 0) {
      heartModeSavedMats.forEach((origMat, mesh) => {
        mesh.material = origMat;
      });
      heartModeSavedMats.clear();
    }
    for (const m of heartModeTempMats) m.dispose();
    heartModeTempMats = [];
  }

  function updateHeartSlicePlane(axis: HeartSliceAxis, progress: number) {
    heartModeSliceAxis = axis;
    heartModeSliceProgress = Math.max(0, Math.min(1, progress));
    if (!hasHeartBounds || heartChamberBox.isEmpty()) {
      heartClipPlane.set(new THREE.Vector3(0, 0, -1), 100);
      return;
    }
    if (heartModeSliceProgress <= 0.01) {
      // Fully closed intact exterior
      heartClipPlane.set(new THREE.Vector3(0, 0, -1), 100);
      return;
    }
    const min = heartChamberBox.min;
    const max = heartChamberBox.max;
    const pad = 0.02 + heartModeSliceProgress * 0.88;
    if (axis === 'coronal') {
      const cutZ = max.z - (max.z - min.z) * pad;
      heartClipPlane.set(new THREE.Vector3(0, 0, -1), cutZ);
    } else if (axis === 'sagittal') {
      const cutX = min.x + (max.x - min.x) * pad;
      heartClipPlane.set(new THREE.Vector3(1, 0, 0), -cutX);
    } else {
      const cutY = max.y - (max.y - min.y) * pad;
      heartClipPlane.set(new THREE.Vector3(0, -1, 0), cutY);
    }
  }

  function applyHeartPose(beat: number) {
    const exp = currentExplodeProgress;
    const cx = heartCenterLocal.x;
    const cy = heartCenterLocal.y;
    const cz = heartCenterLocal.z;
    const dm = beat - 1;
    for (let i = 0; i < heartMeshes.length; i++) {
      const item = heartMeshes[i];
      const { mesh, basePos, baseScale, explodeOffset } = item;
      mesh.scale.set(baseScale.x * beat, baseScale.y * beat, baseScale.z * beat);
      if (hasHeartBounds) {
        mesh.position.set(
          basePos.x + explodeOffset.x * exp + (basePos.x - cx) * dm,
          basePos.y + explodeOffset.y * exp + (basePos.y - cy) * dm,
          basePos.z + explodeOffset.z * exp + (basePos.z - cz) * dm
        );
      }
    }
  }

  function setHeartBeating(beating: boolean) {
    isHeartBeating = beating;
    if (!beating) {
      heartBeatBlend = 0;
      applyHeartPose(1.0);
    }
  }

  function setHeartFocusMode(
    mode: HeartViewMode,
    highlightNodes: string[] = [],
    colorTheme: HeartColorTheme = heartModeColorTheme,
    sliceAxis: HeartSliceAxis = heartModeSliceAxis,
    sliceProgress: number = heartModeSliceProgress,
    sliceVessels: boolean = heartModeSliceVessels
  ) {
    clearSubOrganHighlight();
    restoreHeartModeMaterials();
    heartModeActive = mode;
    heartModeColorTheme = colorTheme;
    heartModeSliceAxis = sliceAxis;
    heartModeSliceProgress = sliceProgress;
    heartModeSliceVessels = sliceVessels;

    if (mode === 'off') {
      updateMaterials(currentLayers, currentIsXray, currentSelectedPartId);
      return;
    }

    updateHeartSlicePlane(sliceAxis, sliceProgress);

    const hiSet = new Set(highlightNodes);
    const hasHighlight = hiSet.size > 0;
    const isRealistic = colorTheme === 'realistic';
    const isCutaway = mode === 'cutaway';

    // Show ONLY internal & circulatory groups (hide skin, muscles, skeleton, nerves!)
    (Object.keys(systemGroups) as BodySystem[]).forEach((sysKey) => {
      const group = systemGroups[sysKey];
      if (sysKey !== 'internal' && sysKey !== 'circulatory') {
        group.visible = false;
        return;
      }
      group.visible = true;

      group.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const mf = child.userData?.meshFile as string | undefined;
        const node = child.userData?.nodeName as string | undefined;
        if (mf !== HEART_MESH_FILE || !node || !ALL_HEART_DEEP_NODES.has(node)) {
          child.visible = false;
          return;
        }

        const isChamber = chamberSet.has(node);
        const isValve = valveSet.has(node);
        const isPapillary = papillarySet.has(node);
        const isVessel = inflowSet.has(node) || outflowSet.has(node);
        const isCoronary = coronarySet.has(node);
        const isHighlighted = hiSet.has(node);

        let visible = true;
        let opacity = 1.0;

        if (mode === 'vessels') {
          if (isChamber && !isHighlighted) {
            visible = false;
          } else if (isChamber && isHighlighted) {
            opacity = 0.72;
          } else if (isCoronary && !isHighlighted) {
            visible = false;
          }
        } else if (mode === 'valves') {
          if (!isValve && !isPapillary && !isHighlighted) {
            visible = false;
          }
        }

        // In cutaway mode, use a REAL 3D clipping plane on solid double-walled chambers so thick
        // ventricular walls, pale endocardium, ivory valves & sculpted chordae read with 100% clarity!
        if (hasHighlight && !isHighlighted && visible) {
          if (mode === 'full') opacity = Math.min(opacity, isChamber ? 0.36 : 0.44);
          else if (isCutaway) opacity = Math.min(opacity, isChamber ? 0.85 : isCoronary ? 0.42 : 0.50);
          else if (mode === 'vessels') opacity = Math.min(opacity, 0.35);
          else if (mode === 'valves') opacity = Math.min(opacity, 0.35);
        }

        if (!visible) {
          child.visible = false;
          return;
        }

        heartModeSavedMats.set(child, child.material);
        const hasVCols = Boolean(child.geometry?.attributes.color);
        const useBakedVertexColors = isRealistic && isChamber && hasVCols;
        const baseHex = isRealistic
          ? HEART_ANATOMICAL_COLORS[node] || (isValve ? '#f3e9d3' : '#8c2824')
          : HEART_NODE_COLORS[node] || (isValve ? '#f5ebd6' : '#c0394b');

        const shouldClip = isCutaway && (isChamber || (sliceVessels && (isVessel || isCoronary)));
        const mat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(useBakedVertexColors ? '#ffffff' : baseHex),
          vertexColors: useBakedVertexColors,
          roughness: isValve ? 0.26 : isVessel ? 0.29 : isPapillary ? 0.36 : 0.34,
          metalness: isValve ? 0.02 : 0.03,
          clearcoat: isRealistic ? (isValve ? 0.38 : isChamber ? 0.34 : 0.30) : 0.18,
          clearcoatRoughness: isValve ? 0.20 : 0.24,
          sheen: isValve ? 0.24 : isChamber ? 0.18 : 0.0,
          sheenRoughness: 0.6,
          sheenColor: new THREE.Color(isValve ? '#fff8eb' : '#d8766f'),
          bumpMap: isChamber || isPapillary ? myocardiumBump : isValve ? valveBump : null,
          bumpScale: isChamber ? 0.0014 : isPapillary ? 0.0012 : isValve ? 0.0008 : 0,
          envMapIntensity: isValve ? 0.72 : 0.65,
          transparent: opacity < 0.98,
          opacity,
          depthWrite: opacity >= 0.98,
          side: THREE.DoubleSide,
          clippingPlanes: shouldClip ? [heartClipPlane] : [],
          emissive: isHighlighted
            ? new THREE.Color(isValve ? '#fde047' : '#38bdf8')
            : new THREE.Color('#000000'),
          emissiveIntensity: isHighlighted ? 0.52 : 0,
        });
        heartModeTempMats.push(mat);
        child.material = mat;
        child.visible = true;
      });
    });
  }

  function getHeartFocusTarget(
    nodes?: string[]
  ): { target: [number, number, number]; distance: number } | null {
    const targetNodes =
      nodes && nodes.length > 0
        ? nodes
        : [
            ...HEART_CHAMBER_NODES,
            'Ascending aorta',
            'Aortic arch',
            'Brachiocephalic trunk',
            'Pulmonary trunk',
            'Superior vena cava',
            'Inferior vena cava (thoracic part)',
          ];
    anatomyRoot.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const nodeName of targetNodes) {
      const list = nodeMeshesMap.get(`${HEART_MESH_FILE}|${nodeName}`);
      if (list) {
        for (const m of list) box.expandByObject(m);
      }
    }
    if (box.isEmpty()) return null;
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.14);
    const isWhole = !nodes || nodes.length === 0;
    const distance = isWhole
      ? Math.max(1.05, Math.min(2.1, maxDim * 2.45))
      : Math.max(0.45, Math.min(1.4, maxDim * 2.8));
    return {
      target: [center.x, center.y, center.z],
      distance,
    };
  }

  function updateMaterials(
    layers: SystemLayerMap,
    isXray: boolean,
    selectedPartId: string | null
  ) {
    currentLayers = layers;
    currentIsXray = isXray;
    currentSelectedPartId = selectedPartId;
    if (heartModeActive !== 'off' || organDeepActive) return;

    // When Skin is toggled on 100% solid opaque (not X-Ray, not inspecting a specific inner organ),
    // cleanly cull underlying systems so zero micro-clipping or double-body artifacts ever appear.
    const hideInnerUnderSolidSkin =
      !isXray &&
      !selectedPartId &&
      layers.integumentary.visible &&
      layers.integumentary.opacity >= 0.98 &&
      currentExplodeProgress < 0.02;

    (Object.keys(systemGroups) as BodySystem[]).forEach((sysKey) => {
      const group = systemGroups[sysKey];
      const layerState = layers[sysKey];

      if (hideInnerUnderSolidSkin && sysKey !== 'integumentary') {
        group.visible = false;
        return;
      }

      group.visible =
        layerState.visible ||
        (sysKey === 'internal' && (layers.circulatory.visible || layers.nervous.visible));

      group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material) {
          // Strict Sex-Specific Filtering
          const partGender = child.userData?.gender as Gender | undefined;
          if (partGender && partGender !== currentGender) {
            child.visible = false;
            return;
          }

          const partId = child.userData?.partId as string | undefined;

          let isLayerVisible = layerState.visible && layerState.opacity > 0.01;
          let targetOpacity = layerState.opacity;

          if (partId === 'heart') {
            const intOp = layers.internal.visible ? layers.internal.opacity : 0;
            const cirOp = layers.circulatory.visible ? layers.circulatory.opacity : 0;
            targetOpacity = Math.max(intOp, cirOp);
            isLayerVisible = targetOpacity > 0.01;
          } else if (partId === 'brain') {
            const nrvOp = layers.nervous.visible ? layers.nervous.opacity : 0;
            targetOpacity = nrvOp;
            isLayerVisible = targetOpacity > 0.01;
          } else if (partId === 'mammary' && selectedPartId === 'mammary' && currentGender === 'female') {
            isLayerVisible = true;
            targetOpacity = 1.0;
          }

          if (!isLayerVisible) {
            child.visible = false;
            return;
          }

          const isSelected = Boolean(selectedPartId && partId === selectedPartId);
          const hasSelection = Boolean(selectedPartId);
          const mat = child.material as THREE.MeshStandardMaterial;
          const prevTransparent = mat.transparent;

          if (isXray) {
            mat.transparent = true;
            mat.depthWrite = false;
            if (isSelected) {
              mat.opacity = 0.96;
              mat.emissive.setHex(0x00f5d4);
              mat.emissiveIntensity = 0.65;
            } else {
              mat.opacity =
                sysKey === 'skeletal'
                  ? 0.34 * targetOpacity
                  : sysKey === 'integumentary'
                  ? 0.14 * targetOpacity
                  : 0.18 * targetOpacity;
              mat.emissive.setHex(0x0284c7);
              mat.emissiveIntensity = 0.22;
            }
          } else {
            let finalOpacity = targetOpacity;
            if (hasSelection) {
              if (isSelected) {
                finalOpacity = Math.max(targetOpacity, 0.98);
                mat.emissive.setHex(0x0ea5e9);
                mat.emissiveIntensity = 0.32;
              } else {
                finalOpacity = targetOpacity * (sysKey === 'integumentary' ? 0.22 : 0.42);
                mat.emissive.setHex(0x000000);
                mat.emissiveIntensity = 0;
              }
            } else {
              mat.emissive.setHex(0x000000);
              mat.emissiveIntensity = 0;
            }

            if (finalOpacity >= 0.98) {
              mat.transparent = false;
              mat.opacity = 1.0;
              mat.depthWrite = true;
            } else {
              mat.transparent = true;
              mat.opacity = finalOpacity;
              mat.depthWrite = false;
            }
          }

          child.visible = mat.opacity > 0.01;
          // CRITICAL PERF FIX: ONLY recompile shader when transparency mode actually flips!
          if (prevTransparent !== mat.transparent) {
            mat.needsUpdate = true;
          }
        }
      });
    });
  }

  function updateExplode(progress: number) {
    const wasZero = currentExplodeProgress < 0.02;
    currentExplodeProgress = progress;
    const isNowZero = progress < 0.02;
    explodeDataMap.forEach((data, obj) => {
      obj.position.set(
        data.basePos.x + data.offset.x * progress,
        data.basePos.y + data.offset.y * progress,
        data.basePos.z + data.offset.z * progress
      );
    });
    if (wasZero !== isNowZero && layersHasSolidSkin()) {
      updateMaterials(currentLayers, currentIsXray, currentSelectedPartId);
    }
  }

  function layersHasSolidSkin(): boolean {
    return (
      !currentIsXray &&
      !currentSelectedPartId &&
      currentLayers.integumentary.visible &&
      currentLayers.integumentary.opacity >= 0.98
    );
  }

  function tick(time: number) {
    const dt = lastTickTime === null ? 0.016 : Math.min(0.05, Math.max(0, time - lastTickTime));
    lastTickTime = time;
    if (heartMeshes.length === 0) return;

    if (isHeartBeating) {
      heartBeatBlend = Math.min(1, heartBeatBlend + dt * 5.0);
      heartBeatPhase += dt;
    } else {
      if (heartBeatBlend > 0) {
        heartBeatBlend = 0;
        applyHeartPose(1.0);
      }
      return;
    }

    // Authentic ~72 BPM double-beat "Lub-Dub" cardiac cycle pivoted around heart centroid
    const cycle = (heartBeatPhase * 1.2) % 1.0;
    const lub = Math.exp(-Math.pow((cycle - 0.14) / 0.045, 2));
    const dub = 0.52 * Math.exp(-Math.pow((cycle - 0.34) / 0.055, 2));
    const beat = 1 + 0.022 * (lub + dub) * heartBeatBlend;
    applyHeartPose(beat);
  }

  let organDeepActive = false;
  const organDeepSavedMats = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  let organDeepTempMats: THREE.Material[] = [];
  const organClipPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 100);
  const organDeepBox = new THREE.Box3();
  const pinCenterCache = new Map<string, THREE.Vector3>();

  function restoreOrganDeepMaterials() {
    if (organDeepSavedMats.size > 0) {
      organDeepSavedMats.forEach((origMat, mesh) => {
        mesh.material = origMat;
      });
      organDeepSavedMats.clear();
    }
    for (const m of organDeepTempMats) m.dispose();
    organDeepTempMats = [];
  }

  function updateOrganSlicePlane(axis: HeartSliceAxis, progress: number) {
    const p = Math.max(0, Math.min(1, progress));
    if (organDeepBox.isEmpty() || p <= 0.01) {
      organClipPlane.set(new THREE.Vector3(0, 0, -1), 100);
      return;
    }
    const min = organDeepBox.min;
    const max = organDeepBox.max;
    const pad = 0.04 + p * 0.86;
    if (axis === 'coronal') {
      const cutZ = max.z - (max.z - min.z) * pad;
      organClipPlane.set(new THREE.Vector3(0, 0, -1), cutZ);
    } else if (axis === 'sagittal') {
      const cutX = min.x + (max.x - min.x) * pad;
      organClipPlane.set(new THREE.Vector3(1, 0, 0), -cutX);
    } else {
      const cutY = max.y - (max.y - min.y) * pad;
      organClipPlane.set(new THREE.Vector3(0, -1, 0), cutY);
    }
  }

  function setOrganDeepMode(
    guide: OrganDeepGuide | null,
    mode: 'full' | 'slice',
    highlightNodes: Array<{ meshFile: string; node: string }>,
    sliceAxis: HeartSliceAxis,
    sliceProgress: number
  ) {
    clearSubOrganHighlight();
    restoreOrganDeepMaterials();

    if (!guide) {
      organDeepActive = false;
      updateMaterials(currentLayers, currentIsXray, currentSelectedPartId);
      return;
    }

    organDeepActive = true;
    const allowedFiles = new Set(guide.meshFiles);
    const guideItemsByKey = new Map<string, string>();
    for (const it of guide.items) {
      for (const n of it.nodes) guideItemsByKey.set(`${it.meshFile}|${n}`, it.colorHex);
    }
    const hiKeys = new Set(highlightNodes.map((h) => `${h.meshFile}|${h.node}`));
    const hasHi = hiKeys.size > 0;

    anatomyRoot.updateMatrixWorld(true);
    organDeepBox.makeEmpty();
    const candidateMeshes: THREE.Mesh[] = [];

    (Object.keys(systemGroups) as BodySystem[]).forEach((sysKey) => {
      const group = systemGroups[sysKey];
      const showGroup = guide.visibleSystems.includes(sysKey);
      group.visible = showGroup;
      if (!showGroup) return;

      group.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const mf = child.userData?.meshFile as string | undefined;
        const node = child.userData?.nodeName as string | undefined;
        const partId = child.userData?.partId as string | undefined;
        if (!mf || !node || !allowedFiles.has(mf)) {
          child.visible = false;
          return;
        }
        // Keep only relevant organ system structures visible
        if (guide.id === 'brain' && partId !== 'brain') {
          child.visible = false;
          return;
        }
        if (guide.id === 'respiratory' && partId !== 'lungs' && partId !== 'trachea' && partId !== 'diaphragm') {
          child.visible = false;
          return;
        }
        if (guide.id === 'digestive' && mf === 'digestive_male.glb' && !guideItemsByKey.has(`${mf}|${node}`)) {
          // Keep minor salivary glands hidden so main GI tract reads crisply
          if (!/colon|stomach|liver|gallbladder|bile|pancreas|duodenum|jejunum|appendix|oesophagus/i.test(node)) {
            child.visible = false;
            return;
          }
        }
        child.visible = true;
        candidateMeshes.push(child);
        organDeepBox.expandByObject(child);
      });
    });

    if (mode === 'slice' && guide.supportsSlice) {
      updateOrganSlicePlane(sliceAxis, sliceProgress);
    } else {
      organClipPlane.set(new THREE.Vector3(0, 0, -1), 100);
    }

    for (const mesh of candidateMeshes) {
      const mf = String(mesh.userData?.meshFile || '');
      const node = String(mesh.userData?.nodeName || '');
      const key = `${mf}|${node}`;
      const isHi = hiKeys.has(key);
      const isGuideItem = guideItemsByKey.has(key);
      const customHex = guideItemsByKey.get(key);
      const origMat = mesh.material as THREE.MeshStandardMaterial;

      organDeepSavedMats.set(mesh, mesh.material);
      const baseColor = customHex
        ? new THREE.Color(customHex)
        : origMat?.color
        ? origMat.color.clone()
        : new THREE.Color('#d8cfc0');

      const shouldSlice = mode === 'slice' && guide.supportsSlice && !isHi && !isGuideItem;
      let opacity = 1.0;
      if (hasHi && !isHi) {
        opacity = isGuideItem ? 0.42 : 0.20;
      } else if (mode === 'slice' && guide.id === 'brain' && !isGuideItem && !isHi) {
        opacity = 0.88;
      }

      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.36,
        metalness: 0.02,
        envMapIntensity: 0.56,
        transparent: opacity < 0.98,
        opacity,
        depthWrite: opacity >= 0.98,
        side: THREE.DoubleSide,
        clippingPlanes: shouldSlice ? [organClipPlane] : [],
        emissive: isHi ? new THREE.Color('#38bdf8') : new THREE.Color('#000000'),
        emissiveIntensity: isHi ? 0.52 : 0,
      });
      organDeepTempMats.push(mat);
      mesh.material = mat;
    }
  }

  function getOrganDeepFocusTarget(
    guide: OrganDeepGuide,
    highlightNodes: Array<{ meshFile: string; node: string }>
  ): { target: [number, number, number]; distance: number } | null {
    anatomyRoot.updateMatrixWorld(true);
    const box = new THREE.Box3();
    if (highlightNodes.length > 0) {
      for (const h of highlightNodes) {
        const list = nodeMeshesMap.get(`${h.meshFile}|${h.node}`);
        if (list) for (const m of list) box.expandByObject(m);
      }
    } else {
      for (const it of guide.items) {
        for (const n of it.nodes) {
          const list = nodeMeshesMap.get(`${it.meshFile}|${n}`);
          if (list) for (const m of list) box.expandByObject(m);
        }
      }
    }
    if (box.isEmpty()) return null;
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.14);
    const isWhole = highlightNodes.length === 0;
    const distance = isWhole
      ? Math.max(0.95, Math.min(2.6, maxDim * 2.55))
      : Math.max(0.55, Math.min(1.7, maxDim * 2.9));
    return { target: [center.x, center.y, center.z], distance };
  }

  function getProjectedPinWorldPos(partId: string, gender: Gender): THREE.Vector3 | null {
    const cacheKey = `${gender}|${partId}`;
    const cached = pinCenterCache.get(cacheKey);
    if (cached) return cached;

    anatomyRoot.updateMatrixWorld(true);
    const box = new THREE.Box3();
    let count = 0;
    for (const obj of clickableObjects) {
      if (!(obj instanceof THREE.Mesh)) continue;
      if (obj.userData?.partId !== partId) continue;
      const pg = obj.userData?.gender as Gender | undefined;
      if (pg && pg !== gender) continue;
      if (!obj.visible) continue;
      box.expandByObject(obj);
      count++;
      if (count >= 25) break;
    }
    if (box.isEmpty()) return null;
    const ctr = new THREE.Vector3();
    box.getCenter(ctr);
    pinCenterCache.set(cacheKey, ctr);
    return ctr;
  }

  function dispose() {
    disposed = true;
    clearSubOrganHighlight();
    restoreHeartModeMaterials();
    restoreOrganDeepMaterials();
    // Free all geometries, procedural textures & materials cleanly to prevent GPU/RAM leaks
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    anatomyRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          obj.geometry.dispose();
          disposedGeos.add(obj.geometry);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        }
      }
    });
    for (const m of heartCustomMats) {
      if (!disposedMats.has(m)) {
        m.dispose();
        disposedMats.add(m);
      }
    }
    myocardiumBump.dispose();
    valveBump.dispose();

    scene.remove(anatomyRoot);
    dracoLoader.dispose();
  }

  return {
    systemGroups,
    clickableObjects,
    getVisibleClickableObjects,
    partObjectsMap,
    getOrganFocusTarget,
    setHighlightedSubOrgan,
    setHeartFocusMode,
    updateHeartSlicePlane,
    setHeartBeating,
    getHeartFocusTarget,
    setOrganDeepMode,
    updateOrganSlicePlane,
    getOrganDeepFocusTarget,
    getProjectedPinWorldPos,
    updateMaterials,
    updateExplode,
    setGender: applyGenderDimorphism,
    ensureLoaded,
    retryFailed,
    tick,
    dispose,
  };
}
