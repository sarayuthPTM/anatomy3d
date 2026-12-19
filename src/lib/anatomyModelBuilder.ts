import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { BodySystem, Gender, SystemLayerMap } from '../types/anatomy';
import { initialSystemLayers } from '../data/anatomyData';
import {
  applyLivingSkinVertexColors,
  createLivingSkinMaterial,
} from './anatomyMaterials';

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
  updateMaterials: (layers: SystemLayerMap, isXray: boolean, selectedPartId: string | null) => void;
  updateExplode: (progress: number) => void;
  setGender: (gender: Gender) => void;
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

function createMedicalMaterial(
  organ: ManifestOrganInfo,
  partId: string,
  targetSystem: BodySystem
): THREE.MeshPhysicalMaterial {
  const label = `${organ.name_en} ${organ.node} ${organ.path.join(' ')}`.toLowerCase();
  const seed = organ.organ_id || organ.node;

  let color = new THREE.Color('#d8cfc0');
  let roughness = 0.48;
  let metalness = 0.02;
  let clearcoat = 0.0;
  let clearcoatRoughness = 0.5;
  let sheen = 0.0;
  let sheenColor = new THREE.Color('#000000');
  let envMapIntensity = 0.6;
  let polygonOffset = false;
  let polygonOffsetFactor = 0;
  let polygonOffsetUnits = 0;

  if (targetSystem === 'skeletal') {
    if (/\b(tooth|incisor|canine|premolar|molar|dentis|enamel)\b/i.test(label)) {
      color = varyColor('#f5f0e6', seed, 0.015, 0.01);
      roughness = 0.2;
      clearcoat = 0.45;
      clearcoatRoughness = 0.18;
    } else if (/\b(cartilage|cartilago|chondr)\b/i.test(label)) {
      color = varyColor('#c3d6df', seed, 0.025, 0.02);
      roughness = 0.34;
      clearcoat = 0.18;
      clearcoatRoughness = 0.42;
    } else if (/\b(disc|discus|meniscus|symphysis)\b/i.test(label)) {
      color = varyColor('#cfc4ae', seed, 0.025, 0.02);
      roughness = 0.56;
    } else if (/\b(spongy bone|trabecular)\b/i.test(label)) {
      color = varyColor('#cbb799', seed, 0.03, 0.02);
      roughness = 0.68;
    } else {
      color = varyColor('#e7dec9', seed, 0.03, 0.02);
      roughness = 0.46;
      clearcoat = 0.06;
      clearcoatRoughness = 0.65;
      envMapIntensity = 0.55;
    }
  } else if (targetSystem === 'muscular') {
    if (TENDON_KEYWORDS.test(label)) {
      color = varyColor('#e3d9c6', seed, 0.025, 0.02);
      roughness = 0.38;
      sheen = 0.25;
      sheenColor = new THREE.Color('#fff5e6');
      polygonOffset = true;
      polygonOffsetFactor = -1;
      polygonOffsetUnits = -1;
    } else {
      color = varyColor('#a03840', seed, 0.048, 0.035);
      roughness = 0.48;
      clearcoat = 0.14;
      clearcoatRoughness = 0.55;
      sheen = 0.3;
      sheenColor = new THREE.Color('#d87c7e');
    }
  } else if (targetSystem === 'circulatory' && partId !== 'heart') {
    if (/\b(vein|veins|vena|venae|venous|sinus|jugular|cava|azygos|hemiazygos|saphenous|cephalic|basilic|portal)\b/i.test(label)) {
      color = varyColor('#3262b5', seed, 0.035, 0.025);
    } else {
      color = varyColor('#cf2629', seed, 0.035, 0.025);
    }
    roughness = 0.28;
    clearcoat = 0.35;
    clearcoatRoughness = 0.3;
  } else if (targetSystem === 'nervous' || partId === 'brain') {
    if (/\b(sclera)\b/i.test(label)) {
      color = new THREE.Color('#f4f1ea');
      roughness = 0.12;
      clearcoat = 0.8;
      clearcoatRoughness = 0.08;
    } else if (/\b(iris)\b/i.test(label)) {
      color = new THREE.Color('#3f6885');
      roughness = 0.16;
      clearcoat = 0.85;
      clearcoatRoughness = 0.06;
    } else if (/\b(cornea|lens)\b/i.test(label)) {
      color = new THREE.Color('#d8ecf8');
      roughness = 0.08;
      clearcoat = 1.0;
      clearcoatRoughness = 0.05;
    } else if (partId === 'brain') {
      if (/\b(white matter|corpus callosum|fornix|internal capsule|peduncle|tract|fasciculus|commissure|pons|medulla)\b/i.test(label)) {
        color = varyColor('#ebe0d3', seed, 0.025, 0.02);
      } else if (/\b(ventricle|choroid)\b/i.test(label)) {
        color = varyColor('#8fb8d8', seed, 0.03, 0.02);
      } else if (/\b(cerebellum|cerebellar)\b/i.test(label)) {
        color = varyColor('#c7908c', seed, 0.03, 0.02);
      } else {
        color = varyColor('#dca4a1', seed, 0.035, 0.025);
      }
      roughness = 0.38;
      clearcoat = 0.28;
      clearcoatRoughness = 0.35;
    } else {
      color = varyColor('#e7ca56', seed, 0.035, 0.02);
      roughness = 0.32;
      clearcoat = 0.18;
      clearcoatRoughness = 0.4;
    }
  } else {
    // Internal & Reproductive Organs — rich moist visceral tissue sheen
    clearcoat = 0.34;
    clearcoatRoughness = 0.32;
    if (partId === 'heart') {
      if (/\b(valve|leaflet)\b/i.test(label)) {
        color = varyColor('#e5dac7', seed, 0.02, 0.01);
        roughness = 0.36;
        clearcoat = 0.18;
      } else {
        color = varyColor('#ad242c', seed, 0.03, 0.02);
        roughness = 0.28;
        clearcoat = 0.48;
        clearcoatRoughness = 0.26;
      }
    } else if (partId === 'lungs') {
      color = varyColor('#d88f98', seed, 0.04, 0.025);
      roughness = 0.46;
      clearcoat = 0.2;
      sheen = 0.22;
      sheenColor = new THREE.Color('#f4c2c7');
    } else if (partId === 'trachea') {
      if (/\b(thyroid gland|suprarenal|parathyroid)\b/i.test(label)) {
        color = varyColor('#c6695a', seed, 0.03, 0.02);
        roughness = 0.38;
      } else {
        color = varyColor('#bfd6e6', seed, 0.03, 0.02);
        roughness = 0.34;
      }
    } else if (partId === 'liver') {
      if (/\b(gallbladder|bile|cystic|hepatic duct|hepatopancreatic)\b/i.test(label)) {
        color = varyColor('#497d3e', seed, 0.03, 0.02);
        roughness = 0.26;
        clearcoat = 0.45;
      } else {
        color = varyColor('#7d3427', seed, 0.025, 0.02);
        roughness = 0.28;
        clearcoat = 0.46;
        clearcoatRoughness = 0.24;
      }
    } else if (partId === 'stomach') {
      color = varyColor('#ce7f6b', seed, 0.03, 0.02);
      roughness = 0.34;
    } else if (partId === 'pancreas') {
      color = varyColor('#e2c37e', seed, 0.03, 0.02);
      roughness = 0.42;
      clearcoat = 0.16;
    } else if (partId === 'spleen') {
      if (/\b(spleen)\b/i.test(label)) {
        color = varyColor('#6f2c4c', seed, 0.025, 0.02);
        roughness = 0.3;
        clearcoat = 0.42;
      } else if (/\b(thymus)\b/i.test(label)) {
        color = varyColor('#dbb68f', seed, 0.03, 0.02);
        roughness = 0.44;
      } else {
        color = varyColor('#7aa674', seed, 0.04, 0.02);
        roughness = 0.42;
      }
    } else if (partId === 'intestines') {
      if (/\b(colon|caecum|appendix|rectum|anal|taenia)\b/i.test(label)) {
        color = varyColor('#b9755a', seed, 0.035, 0.02);
        roughness = 0.38;
      } else {
        color = varyColor('#d98f76', seed, 0.035, 0.02);
        roughness = 0.34;
      }
    } else if (partId === 'kidneys') {
      if (/\b(ureter|pelvis)\b/i.test(label)) {
        color = varyColor('#dab892', seed, 0.03, 0.02);
        roughness = 0.38;
      } else if (/\b(suprarenal|adrenal)\b/i.test(label)) {
        color = varyColor('#dba55a', seed, 0.03, 0.02);
        roughness = 0.4;
      } else {
        color = varyColor('#8f3c2f', seed, 0.03, 0.02);
        roughness = 0.3;
        clearcoat = 0.44;
      }
    } else if (partId === 'bladder') {
      color = varyColor('#d6866a', seed, 0.03, 0.02);
      roughness = 0.34;
    } else if (partId === 'uterus') {
      if (/\b(ovary)\b/i.test(label)) {
        color = varyColor('#f2d8bc', seed, 0.025, 0.02);
        roughness = 0.38;
      } else if (/\b(ligament|mesosalpinx|mesovarium|pouch)\b/i.test(label)) {
        color = varyColor('#e2c8cc', seed, 0.025, 0.02);
        roughness = 0.46;
        clearcoat = 0.1;
      } else if (/\b(tube|fallopian|fibria|fimbria|infundibulum|ampulla)\b/i.test(label)) {
        color = varyColor('#de7586', seed, 0.025, 0.02);
        roughness = 0.34;
      } else if (/\b(vagina)\b/i.test(label)) {
        color = varyColor('#c06275', seed, 0.025, 0.02);
        roughness = 0.4;
      } else {
        color = varyColor('#cd5770', seed, 0.025, 0.02);
        roughness = 0.32;
      }
    } else if (partId === 'mammary') {
      if (/\b(duct|sinus)\b/i.test(label)) {
        color = varyColor('#f5e5cc', seed, 0.02, 0.015);
        roughness = 0.3;
      } else if (/\b(ligament)\b/i.test(label)) {
        color = varyColor('#e6daca', seed, 0.02, 0.015);
        roughness = 0.42;
      } else {
        color = varyColor('#dc7886', seed, 0.03, 0.02);
        roughness = 0.36;
      }
    } else if (partId === 'prostate') {
      if (/\b(testis|epididymis)\b/i.test(label)) {
        color = varyColor('#da9b93', seed, 0.025, 0.02);
        roughness = 0.36;
      } else if (/\b(ductus deferens|seminal)\b/i.test(label)) {
        color = varyColor('#d8a38c', seed, 0.025, 0.02);
        roughness = 0.38;
      } else {
        color = varyColor('#ba585e', seed, 0.03, 0.02);
        roughness = 0.34;
      }
    }
  }

  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat,
    clearcoatRoughness,
    sheen,
    sheenColor,
    envMapIntensity,
    side: THREE.DoubleSide,
    polygonOffset,
    polygonOffsetFactor,
    polygonOffsetUnits,
  });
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
    if (/\b(clavicle|scapula|humerus|radius|ulna|carpal|metacarpal|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|upper limb|hand)\b/i.test(label)) {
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
    if (/\b(abdominis|oblique|pyramidalis|quadratus lumborum|iliopsoas|psoas|iliacus|diaphragm)\b/i.test(label)) {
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
    if (/\b(stomach|oesophagus|esophagus)\b/i.test(label)) {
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
    if (/\b(duodenum|jejunum|ileum|colon|appendix|caecum|rectum|taenia)\b/i.test(label)) {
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
    if (organ.path.includes('Heart') || /\b(atrium|ventricle|atrioventricular valve|semilunar|coronary leaflet|papillary muscle)\b/i.test(label)) {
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

interface ModelFileSpec {
  file: string;
  label: string;
  isFemale: boolean;
  isSkinShell?: boolean;
  scaleFactor?: number;
  metricOffset: [number, number, number];
}

// Unified Z-Anatomy Metric Space -> Three.js Scene Space (Height = 1.72m * 2.90 = 4.988 units)
const SCENE_SCALE = 2.9;
const CENTER_Y_METERS = 0.86;

// Priority order: Seamless Male/Female Skins (already pose-fitted to Z-Anatomy metric space!) load FIRST!
const MODEL_FILES: ModelFileSpec[] = [
  { file: 'skin_male.glb', label: 'ผิวหนังเพศชาย (NIH HRA)', isFemale: false, isSkinShell: true, scaleFactor: 1.0, metricOffset: [0, 0, 0] },
  { file: 'skin_female.glb', label: 'ผิวหนังเพศหญิง (NIH HRA)', isFemale: true, isSkinShell: true, scaleFactor: 1.0, metricOffset: [0, 0, 0] },
  { file: 'skeletal_male.glb', label: 'โครงกระดูกแกนและรยางค์', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'skeletal_female.glb', label: 'กระดูกเชิงกรานเพศหญิง', isFemale: true, scaleFactor: 1.0, metricOffset: [0.006, 0.810, 0.060] },
  { file: 'reproductive_female.glb', label: 'ระบบสืบพันธุ์เพศหญิง', isFemale: true, scaleFactor: 1.0, metricOffset: [0.006, 0.810, 0.060] },
  { file: 'reproductive_male.glb', label: 'ระบบสืบพันธุ์เพศชาย', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'integumentary_female.glb', label: 'ต่อมน้ำนมและท่อน้ำนม', isFemale: true, scaleFactor: 1.0, metricOffset: [0.006, 0.810, 0.060] },
  { file: 'digestive_male.glb', label: 'ระบบทางเดินอาหาร', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'respiratory_male.glb', label: 'ปอดและทางเดินหายใจ', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'renal_male.glb', label: 'ไตและกระเพาะปัสสาวะ', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'endocrine_male.glb', label: 'ต่อมไร้ท่อ', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'lymphatic_male.glb', label: 'ม้ามและระบบน้ำเหลือง', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'visceral_male.glb', label: 'อวัยวะภายในส่วนคอหอย', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'cardiovascular_male.glb', label: 'หัวใจและหลอดเลือด', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'cardiovascular_female.glb', label: 'หลอดเลือดอุ้งเชิงกรานหญิง', isFemale: true, scaleFactor: 1.0, metricOffset: [0.006, 0.810, 0.060] },
  { file: 'nervous_male.glb', label: 'สมองและระบบประสาท', isFemale: false, metricOffset: [0, 0, 0] },
  { file: 'muscular_male.glb', label: 'กล้ามเนื้อลายและเส้นเอ็น', isFemale: false, metricOffset: [0, 0, 0] },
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
  const explodeDataMap = new Map<THREE.Object3D, { basePos: THREE.Vector3; offset: THREE.Vector3 }>();
  const heartMeshes: { mesh: THREE.Mesh; baseScale: THREE.Vector3 }[] = [];
  const loadedFilesSet = new Set<string>();
  const failedFilesSet = new Set<string>();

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
      manifestOrgan: organ,
      isAnatomyPart: true,
    };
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
    if (disposed || loadedFilesSet.has(spec.file)) return;
    const { file, isFemale, isSkinShell, scaleFactor = 1.0, metricOffset } = spec;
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
        mesh.castShadow = true;
        mesh.receiveShadow = true;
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
        mesh.material = createMedicalMaterial(
          organ,
          classified.partId,
          classified.targetSystem
        );
        mesh.castShadow = true;
        mesh.receiveShadow = true;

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
          heartMeshes.push({ mesh, baseScale: mesh.scale.clone() });
        }
      }
    }

    loadedFilesSet.add(file);
    failedFilesSet.delete(file);
  };

  const runStagedLoad = async (specs: ModelFileSpec[]) => {
    const totalFiles = MODEL_FILES.length;
    callbacks?.onProgress?.(loadedFilesSet.size, totalFiles, 'กำลังเตรียมฐานข้อมูลกายวิภาคศาสตร์...');

    try {
      if (!cachedMaleOrgans || !cachedFemaleOrgans) {
        const [maleManifest, femaleManifest] = await Promise.all([
          fetchJsonWithRetry('/models/manifest.json'),
          fetchJsonWithRetry('/models/manifest_female.json'),
        ]);
        if (disposed) return;

        cachedMaleOrgans = new Map();
        for (const organ of (maleManifest.organs || []) as ManifestOrganInfo[]) {
          const list = cachedMaleOrgans.get(organ.mesh_file) || [];
          list.push(organ);
          cachedMaleOrgans.set(organ.mesh_file, list);
        }

        cachedFemaleOrgans = new Map();
        for (const organ of (femaleManifest.organs || []) as ManifestOrganInfo[]) {
          const list = cachedFemaleOrgans.get(organ.mesh_file) || [];
          list.push(organ);
          cachedFemaleOrgans.set(organ.mesh_file, list);
        }
      }

      // Concurrency-limited worker pool (max 3 simultaneous GLB downloads/decodes)
      // Prevents RAM spikes and WebGL stalls on mobile/iPad/laptops!
      const CONCURRENCY = 3;
      let cursor = 0;

      const worker = async () => {
        while (cursor < specs.length && !disposed) {
          const spec = specs[cursor++];
          callbacks?.onProgress?.(loadedFilesSet.size, totalFiles, spec.label);
          try {
            await loadSingleSpec(spec);
          } catch (err) {
            if (!disposed) {
              console.error(`Failed to load ${spec.file}:`, err);
              failedFilesSet.add(spec.file);
            }
          } finally {
            if (!disposed) {
              applyGenderDimorphism(currentGender);
              updateExplode(currentExplodeProgress);
              callbacks?.onProgress?.(loadedFilesSet.size + failedFilesSet.size, totalFiles, spec.label);
            }
          }
        }
      };

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, specs.length) }, () => worker()));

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

  // Start initial staged load
  runStagedLoad(MODEL_FILES);

  function retryFailed() {
    if (disposed) return;
    const toRetry = MODEL_FILES.filter(
      (spec) => failedFilesSet.has(spec.file) || !loadedFilesSet.has(spec.file)
    );
    if (toRetry.length > 0) {
      runStagedLoad(toRetry);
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

  function updateMaterials(
    layers: SystemLayerMap,
    isXray: boolean,
    selectedPartId: string | null
  ) {
    currentLayers = layers;
    currentIsXray = isXray;
    currentSelectedPartId = selectedPartId;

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
          const mat = child.material as THREE.MeshPhysicalMaterial;

          if (isXray) {
            mat.transparent = true;
            mat.depthWrite = false;
            if (isSelected) {
              mat.opacity = 0.96;
              mat.emissive = new THREE.Color(0x00f5d4);
              mat.emissiveIntensity = 0.65;
            } else {
              mat.opacity =
                sysKey === 'skeletal'
                  ? 0.34 * targetOpacity
                  : sysKey === 'integumentary'
                  ? 0.14 * targetOpacity
                  : 0.18 * targetOpacity;
              mat.emissive = new THREE.Color(0x0284c7);
              mat.emissiveIntensity = 0.22;
            }
          } else {
            let finalOpacity = targetOpacity;
            if (hasSelection) {
              if (isSelected) {
                finalOpacity = Math.max(targetOpacity, 0.98);
                mat.emissive = new THREE.Color(0x0ea5e9);
                mat.emissiveIntensity = 0.32;
              } else {
                finalOpacity = targetOpacity * (sysKey === 'integumentary' ? 0.22 : 0.42);
                mat.emissive = new THREE.Color(0x000000);
                mat.emissiveIntensity = 0;
              }
            } else {
              mat.emissive = new THREE.Color(0x000000);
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
          mat.needsUpdate = true;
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
    if (heartMeshes.length > 0) {
      const beat =
        1 +
        0.028 * Math.pow(Math.sin(time * 3.8), 6) +
        0.014 * Math.pow(Math.sin(time * 3.8 + 0.45), 4);
      for (let i = 0; i < heartMeshes.length; i++) {
        const { mesh, baseScale } = heartMeshes[i];
        if (mesh.visible) {
          mesh.scale.set(baseScale.x * beat, baseScale.y * beat, baseScale.z * beat);
        }
      }
    }
  }

  function dispose() {
    disposed = true;
    // Free all geometries & materials cleanly to prevent GPU/RAM leaks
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

    scene.remove(anatomyRoot);
    dracoLoader.dispose();
  }

  return {
    systemGroups,
    clickableObjects,
    getVisibleClickableObjects,
    partObjectsMap,
    updateMaterials,
    updateExplode,
    setGender: applyGenderDimorphism,
    retryFailed,
    tick,
    dispose,
  };
}
