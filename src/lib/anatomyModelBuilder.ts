import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { BodySystem, Gender, SystemLayerMap } from '../types/anatomy';
import { initialSystemLayers } from '../data/anatomyData';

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
  partObjectsMap: Map<string, THREE.Object3D>;
  updateMaterials: (layers: SystemLayerMap, isXray: boolean, selectedPartId: string | null) => void;
  updateExplode: (progress: number) => void;
  setGender: (gender: Gender) => void;
  tick: (time: number) => void;
  dispose: () => void;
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
  const u1 = ((h & 0xffff) / 0xffff) * 2 - 1; // [-1, 1]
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
): THREE.MeshStandardMaterial {
  const label = `${organ.name_en} ${organ.node} ${organ.path.join(' ')}`.toLowerCase();
  const seed = organ.organ_id || organ.node;

  let color = new THREE.Color('#d8cfc0');
  let roughness = 0.48;
  let metalness = 0.04;
  let polygonOffset = false;
  let polygonOffsetFactor = 0;
  let polygonOffsetUnits = 0;

  if (targetSystem === 'integumentary') {
    polygonOffset = true;
    polygonOffsetFactor = -2;
    polygonOffsetUnits = -2;

    if (/\b(areola|nipple|areolar)\b/i.test(label)) {
      color = new THREE.Color('#b9766c');
      roughness = 0.5;
    } else if (/\b(hairs of head|eyebrow|eyelashes)\b/i.test(label)) {
      color = new THREE.Color('#2c1e18');
      roughness = 0.72;
    } else if (/\b(nail plate|perionyx)\b/i.test(label)) {
      color = new THREE.Color('#eed9cf');
      roughness = 0.32;
    } else {
      // Smooth continuous human skin tone without patchwork noise
      color = new THREE.Color('#e2b49a');
      roughness = 0.56;
      metalness = 0.02;
    }
  } else if (targetSystem === 'skeletal') {
    if (/\b(tooth|incisor|canine|premolar|molar|dentis|enamel)\b/i.test(label)) {
      color = varyColor('#f4efe4', seed, 0.015, 0.01);
      roughness = 0.24;
    } else if (/\b(cartilage|cartilago|chondr)\b/i.test(label)) {
      color = varyColor('#bfd2dc', seed, 0.025, 0.02);
      roughness = 0.38;
    } else if (/\b(disc|discus|meniscus|symphysis)\b/i.test(label)) {
      color = varyColor('#cfc4ae', seed, 0.025, 0.02);
      roughness = 0.58;
    } else if (/\b(spongy bone|trabecular)\b/i.test(label)) {
      color = varyColor('#cbb799', seed, 0.03, 0.02);
      roughness = 0.65;
    } else {
      color = varyColor('#e6ddc8', seed, 0.03, 0.02);
      roughness = 0.5;
      metalness = 0.05;
    }
  } else if (targetSystem === 'muscular') {
    if (TENDON_KEYWORDS.test(label)) {
      color = varyColor('#dfd4be', seed, 0.025, 0.02);
      roughness = 0.42;
      polygonOffset = true;
      polygonOffsetFactor = -1;
      polygonOffsetUnits = -1;
    } else {
      color = varyColor('#9e3b42', seed, 0.048, 0.035);
      roughness = 0.54;
      metalness = 0.06;
    }
  } else if (targetSystem === 'circulatory' && partId !== 'heart') {
    if (/\b(vein|veins|vena|venae|venous|sinus|jugular|cava|azygos|hemiazygos|saphenous|cephalic|basilic|portal)\b/i.test(label)) {
      color = varyColor('#3867b4', seed, 0.035, 0.025);
      roughness = 0.34;
      metalness = 0.1;
    } else {
      color = varyColor('#cc292b', seed, 0.035, 0.025);
      roughness = 0.32;
      metalness = 0.1;
    }
  } else if (targetSystem === 'nervous' || partId === 'brain') {
    if (/\b(sclera)\b/i.test(label)) {
      color = new THREE.Color('#f4f1ea');
      roughness = 0.2;
    } else if (/\b(iris)\b/i.test(label)) {
      color = new THREE.Color('#4a708b');
      roughness = 0.25;
    } else if (/\b(cornea|lens)\b/i.test(label)) {
      color = new THREE.Color('#d8ecf8');
      roughness = 0.12;
    } else if (partId === 'brain') {
      if (/\b(white matter|corpus callosum|fornix|internal capsule|peduncle|tract|fasciculus|commissure|pons|medulla)\b/i.test(label)) {
        color = varyColor('#e8ddd0', seed, 0.025, 0.02);
      } else if (/\b(ventricle|choroid)\b/i.test(label)) {
        color = varyColor('#8fb8d8', seed, 0.03, 0.02);
      } else if (/\b(cerebellum|cerebellar)\b/i.test(label)) {
        color = varyColor('#c7928e', seed, 0.03, 0.02);
      } else {
        color = varyColor('#dba5a2', seed, 0.035, 0.025);
      }
      roughness = 0.45;
    } else {
      color = varyColor('#e5c858', seed, 0.035, 0.02);
      roughness = 0.36;
    }
  } else {
    // Internal & Reproductive Organs
    if (partId === 'heart') {
      if (/\b(valve|leaflet)\b/i.test(label)) {
        color = varyColor('#e3d9c6', seed, 0.02, 0.01);
        roughness = 0.4;
      } else {
        color = varyColor('#a82830', seed, 0.03, 0.02);
        roughness = 0.34;
        metalness = 0.1;
      }
    } else if (partId === 'lungs') {
      color = varyColor('#d6929a', seed, 0.04, 0.025);
      roughness = 0.55;
    } else if (partId === 'trachea') {
      if (/\b(thyroid gland|suprarenal|parathyroid)\b/i.test(label)) {
        color = varyColor('#c46d5e', seed, 0.03, 0.02);
        roughness = 0.42;
      } else {
        color = varyColor('#bdd4e4', seed, 0.03, 0.02);
        roughness = 0.38;
      }
    } else if (partId === 'liver') {
      if (/\b(gallbladder|bile|cystic|hepatic duct|hepatopancreatic)\b/i.test(label)) {
        color = varyColor('#4a7c3f', seed, 0.03, 0.02);
        roughness = 0.32;
      } else {
        color = varyColor('#7c3a2d', seed, 0.025, 0.02);
        roughness = 0.34;
        metalness = 0.08;
      }
    } else if (partId === 'stomach') {
      color = varyColor('#cc826e', seed, 0.03, 0.02);
      roughness = 0.4;
    } else if (partId === 'pancreas') {
      color = varyColor('#dfc180', seed, 0.03, 0.02);
      roughness = 0.46;
    } else if (partId === 'spleen') {
      if (/\b(spleen)\b/i.test(label)) {
        color = varyColor('#6e304e', seed, 0.025, 0.02);
        roughness = 0.36;
      } else if (/\b(thymus)\b/i.test(label)) {
        color = varyColor('#d8b48e', seed, 0.03, 0.02);
        roughness = 0.46;
      } else {
        color = varyColor('#7aa674', seed, 0.04, 0.02);
        roughness = 0.45;
      }
    } else if (partId === 'intestines') {
      if (/\b(colon|caecum|appendix|rectum|anal|taenia)\b/i.test(label)) {
        color = varyColor('#b8785e', seed, 0.035, 0.02);
        roughness = 0.46;
      } else {
        color = varyColor('#d68f78', seed, 0.035, 0.02);
        roughness = 0.42;
      }
    } else if (partId === 'kidneys') {
      if (/\b(ureter|pelvis)\b/i.test(label)) {
        color = varyColor('#d8b692', seed, 0.03, 0.02);
        roughness = 0.42;
      } else if (/\b(suprarenal|adrenal)\b/i.test(label)) {
        color = varyColor('#d8a45c', seed, 0.03, 0.02);
        roughness = 0.44;
      } else {
        color = varyColor('#8c4134', seed, 0.03, 0.02);
        roughness = 0.36;
      }
    } else if (partId === 'bladder') {
      color = varyColor('#d4886c', seed, 0.03, 0.02);
      roughness = 0.4;
    } else if (partId === 'uterus') {
      if (/\b(ovary)\b/i.test(label)) {
        color = varyColor('#efd6ba', seed, 0.025, 0.02);
        roughness = 0.42;
      } else if (/\b(ligament|mesosalpinx|mesovarium|pouch)\b/i.test(label)) {
        color = varyColor('#dfc6ca', seed, 0.025, 0.02);
        roughness = 0.48;
      } else if (/\b(tube|fallopian|fibria|fimbria|infundibulum|ampulla)\b/i.test(label)) {
        color = varyColor('#dc7888', seed, 0.025, 0.02);
        roughness = 0.4;
      } else if (/\b(vagina)\b/i.test(label)) {
        color = varyColor('#bf6678', seed, 0.025, 0.02);
        roughness = 0.44;
      } else {
        color = varyColor('#ca5b72', seed, 0.025, 0.02);
        roughness = 0.38;
      }
    } else if (partId === 'mammary') {
      if (/\b(duct|sinus)\b/i.test(label)) {
        color = varyColor('#f2e2ca', seed, 0.02, 0.015);
        roughness = 0.35;
      } else if (/\b(ligament)\b/i.test(label)) {
        color = varyColor('#e4d8c8', seed, 0.02, 0.015);
        roughness = 0.45;
      } else {
        color = varyColor('#d97a88', seed, 0.03, 0.02);
        roughness = 0.42;
      }
    } else if (partId === 'prostate') {
      if (/\b(testis|epididymis)\b/i.test(label)) {
        color = varyColor('#d89c95', seed, 0.025, 0.02);
        roughness = 0.4;
      } else if (/\b(ductus deferens|seminal)\b/i.test(label)) {
        color = varyColor('#d6a48e', seed, 0.025, 0.02);
        roughness = 0.42;
      } else {
        color = varyColor('#b85c62', seed, 0.03, 0.02);
        roughness = 0.4;
      }
    }
  }

  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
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
  const isLeft = /\b(left|\.l$|_l$)\b/i.test( `${organ.name_en} ${organ.node}` );
  const isRight = /\b(right|\.r$|_r$)\b/i.test( `${organ.name_en} ${organ.node}` );
  const sideX = isLeft ? 0.32 : isRight ? -0.32 : 0;

  // 1. FEMALE DATASET (NIH HRA)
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
      // Separate outer breast skin/nipple/areola (integumentary) from inner mammary gland lobes/ducts/Cooper's ligaments (internal)
      if (/\b(fat_l|fat_r|body of breast|areola|nipple|tubercles)\b/i.test(label)) {
        return {
          partId: 'mammary',
          targetSystem: 'integumentary',
          explodeDir: new THREE.Vector3(sideX * 0.45, 0.08, 0.65),
          partGender: 'female',
        };
      }
      return {
        partId: 'mammary',
        targetSystem: 'internal',
        explodeDir: new THREE.Vector3(sideX * 0.45, 0.08, 0.55),
        partGender: 'female',
      };
    }
    if (mf === 'skeletal_female.glb') {
      // Only use the female pelvic girdle bones (Ilium, Ischium, Pubis, Sacrum, Coccyx) to swap with male pelvis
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
      // Include female pelvic/uterine/ovarian/internal iliac vessels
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

  // 2. MALE / FULL-BODY Z-ANATOMY DATASET
  if (mf === 'regional_male.glb') {
    if (/\b(pubic hairs)\b/i.test(label)) {
      return { partId: 'integumentary', targetSystem: 'integumentary', explodeDir: new THREE.Vector3(), skip: true };
    }
    // Urogenital region in regional_male.glb forms the male external genital pouch -> only show in male mode!
    if (/\b(urogenital region)\b/i.test(label)) {
      return {
        partId: 'integumentary',
        targetSystem: 'integumentary',
        explodeDir: new THREE.Vector3(0, -0.1, 0.55),
        partGender: 'male',
      };
    }
    return {
      partId: 'integumentary',
      targetSystem: 'integumentary',
      explodeDir: new THREE.Vector3(sideX * 0.4, 0, 0.55),
    };
  }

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
    // Filter out bone origin/insertion decals, synovial bursae, tendon sheaths, and outer fascia stockings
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
    // Skip liver Couinaud sub-segments and stomach inner mucosa to prevent co-planar z-fighting with whole Liver & Stomach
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
    // Skip ratusan tiny lymph nodes so they don't clutter visceral/vascular clarity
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

export function buildAnatomyScene(
  scene: THREE.Scene,
  onProgressCallback?: (loaded: number, total: number) => void,
  onLoadedCallback?: () => void
): AnatomyModelSystem {
  const systemGroups: Record<BodySystem, THREE.Group> = {
    integumentary: new THREE.Group(),
    muscular: new THREE.Group(),
    skeletal: new THREE.Group(),
    internal: new THREE.Group(),
    circulatory: new THREE.Group(),
    nervous: new THREE.Group(),
  };

  systemGroups.integumentary.name = 'integumentary';
  systemGroups.muscular.name = 'muscular';
  systemGroups.skeletal.name = 'skeletal';
  systemGroups.internal.name = 'internal';
  systemGroups.circulatory.name = 'circulatory';
  systemGroups.nervous.name = 'nervous';

  const anatomyRoot = new THREE.Group();
  anatomyRoot.name = 'anatomyRoot';
  Object.values(systemGroups).forEach((group) => anatomyRoot.add(group));
  scene.add(anatomyRoot);
  anatomyRoot.updateMatrixWorld(true);

  const clickableObjects: THREE.Object3D[] = [];
  const partObjectsMap = new Map<string, THREE.Object3D>();
  const explodeDataMap = new Map<THREE.Object3D, { basePos: THREE.Vector3; offset: THREE.Vector3 }>();
  const heartMeshes: { mesh: THREE.Mesh; baseScale: THREE.Vector3 }[] = [];

  // Skin meshes in regional_male.glb for subtle female waist/hip/shoulder contouring
  const regionalSkinMeshes: {
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    baseScale: THREE.Vector3;
    isMammaryPatch: boolean;
    isWaistPatch: boolean;
    isHipPatch: boolean;
    isShoulderPatch: boolean;
  }[] = [];

  let currentLayers: SystemLayerMap = initialSystemLayers;
  let currentIsXray = false;
  let currentSelectedPartId: string | null = null;
  let currentExplodeProgress = 0;
  let currentGender: Gender = 'male';
  let disposed = false;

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

    // Smoothly adjust regional skin patches & shoulder/waist/hip proportions for Female vs Male
    regionalSkinMeshes.forEach(({ mesh, isMammaryPatch, isWaistPatch, isHipPatch, isShoulderPatch, baseScale }) => {
      if (isMammaryPatch) {
        // When Female is active, VH_F_fat_L/R, Areola & Nipple provide the 3D breast contour
        mesh.scale.copy(baseScale);
      } else if (gender === 'female') {
        if (isWaistPatch) {
          mesh.scale.set(baseScale.x * 0.9, baseScale.y, baseScale.z * 0.92);
        } else if (isHipPatch) {
          mesh.scale.set(baseScale.x * 1.08, baseScale.y, baseScale.z * 1.05);
        } else if (isShoulderPatch) {
          mesh.scale.set(baseScale.x * 0.93, baseScale.y, baseScale.z * 0.95);
        }
      } else {
        mesh.scale.copy(baseScale);
      }
    });

    updateMaterials(currentLayers, currentIsXray, currentSelectedPartId);
  };

  // Setup GLTF + Draco + Meshopt Loaders
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');

  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  gltfLoader.setDRACOLoader(dracoLoader);

  // Unified Z-Anatomy Metric Space -> Three.js Scene Space (Height = 1.72m * 2.90 = 4.988 units)
  const SCENE_SCALE = 2.9;
  const CENTER_Y_METERS = 0.86;

  // Files to load from our unified Z-Anatomy + NIH HRA medical dataset
  const MODEL_FILES: {
    file: string;
    isFemale: boolean;
    scaleFactor?: number;
    metricOffset: [number, number, number];
  }[] = [
    { file: 'skeletal_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'skeletal_female.glb', isFemale: true, scaleFactor: 0.88, metricOffset: [0.0079, 0.8461, 0.0641] },
    { file: 'digestive_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'respiratory_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'renal_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'endocrine_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'lymphatic_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'visceral_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'reproductive_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'reproductive_female.glb', isFemale: true, scaleFactor: 0.88, metricOffset: [0.0079, 0.8461, 0.0641] },
    { file: 'integumentary_female.glb', isFemale: true, scaleFactor: 0.92, metricOffset: [0.006, 0.885, 0.055] },
    { file: 'cardiovascular_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'cardiovascular_female.glb', isFemale: true, scaleFactor: 0.88, metricOffset: [0.0079, 0.8461, 0.0641] },
    { file: 'nervous_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'muscular_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
    { file: 'regional_male.glb', isFemale: false, metricOffset: [0, 0, 0] },
  ];

  const loadUnifiedMedicalDataset = async () => {
    try {
      const [maleRes, femaleRes] = await Promise.all([
        fetch('/models/manifest.json'),
        fetch('/models/manifest_female.json'),
      ]);
      const maleManifest = await maleRes.json();
      const femaleManifest = await femaleRes.json();

      const organsByFile = new Map<string, ManifestOrganInfo[]>();
      for (const organ of (maleManifest.organs || []) as ManifestOrganInfo[]) {
        const list = organsByFile.get(organ.mesh_file) || [];
        list.push(organ);
        organsByFile.set(organ.mesh_file, list);
      }
      for (const organ of (femaleManifest.organs || []) as ManifestOrganInfo[]) {
        const list = organsByFile.get(organ.mesh_file) || [];
        list.push(organ);
        organsByFile.set(organ.mesh_file, list);
      }

      let loadedCount = 0;
      const totalFiles = MODEL_FILES.length;
      if (onProgressCallback) {
        onProgressCallback(0, totalFiles);
      }

      // Load GLBs in parallel batches for fast startup and responsive progressive rendering
      await Promise.all(
        MODEL_FILES.map(async ({ file, isFemale, scaleFactor = 1.0, metricOffset }) => {
          try {
            const gltf = await gltfLoader.loadAsync(`/models/${file}`);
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

            // CRITICAL: Three.js GLTFLoader sanitizes `obj.name` via PropertyBinding.sanitizeNodeName
            // (replacing spaces with '_' and removing '.', '(', ')') while storing the raw GLTF node name
            // in `obj.userData.name`. We index BOTH so all 3,700+ organs match 100%!
            const nodeMap = new Map<string, THREE.Object3D>();
            model.traverse((obj) => {
              const rawName = obj.userData?.name as string | undefined;
              if (rawName && !nodeMap.has(rawName)) {
                nodeMap.set(rawName, obj);
              }
              if (obj.name && !nodeMap.has(obj.name)) {
                nodeMap.set(obj.name, obj);
              }
            });

            const manifestOrgans = organsByFile.get(file) || [];
            for (const organ of manifestOrgans) {
              const classified = classifyOrganToPart(organ, isFemale);
              if (classified.skip) continue;

              const targetNode =
                nodeMap.get(organ.node) ||
                nodeMap.get(THREE.PropertyBinding.sanitizeNodeName(organ.node));
              if (!targetNode) continue;

              const meshes: THREE.Mesh[] = [];
              targetNode.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                  meshes.push(child);
                }
              });

              for (const mesh of meshes) {
                mesh.material = createMedicalMaterial(
                  organ,
                  classified.partId,
                  classified.targetSystem
                );
                mesh.castShadow = classified.targetSystem !== 'integumentary';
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

                if (file === 'regional_male.glb') {
                  const lowerName = organ.name_en.toLowerCase();
                  regionalSkinMeshes.push({
                    mesh,
                    basePos: mesh.position.clone(),
                    baseScale: mesh.scale.clone(),
                    isMammaryPatch: /\b(mammary region)\b/i.test(lowerName),
                    isWaistPatch: /\b(umbilical|lumbar|lateral abdominal|epigastric|hypochondriac)\b/i.test(lowerName),
                    isHipPatch: /\b(gluteal|hip|inguinal|pubic|trochanteric)\b/i.test(lowerName),
                    isShoulderPatch: /\b(deltoid|acromial|scapular|infraclavicular|supraclavicular)\b/i.test(lowerName),
                  });
                }
              }
            }
          } catch (err) {
            console.error(`Failed to load ${file}:`, err);
          } finally {
            if (!disposed) {
              loadedCount++;
              applyGenderDimorphism(currentGender);
              updateMaterials(currentLayers, currentIsXray, currentSelectedPartId);
              updateExplode(currentExplodeProgress);
              if (onProgressCallback) {
                onProgressCallback(loadedCount, totalFiles);
              }
              if (loadedCount >= totalFiles && onLoadedCallback) {
                onLoadedCallback();
              }
            }
          }
        })
      );
    } catch (err) {
      console.error('Failed to load anatomy manifests:', err);
      if (onLoadedCallback) onLoadedCallback();
    }
  };

  loadUnifiedMedicalDataset();

  /* =========================================================================
     DYNAMIC MATERIAL, DEPTH-OCCLUSION & X-RAY UPDATER
     ========================================================================= */
  function updateMaterials(
    layers: SystemLayerMap,
    isXray: boolean,
    selectedPartId: string | null
  ) {
    currentLayers = layers;
    currentIsXray = isXray;
    currentSelectedPartId = selectedPartId;

    (Object.keys(systemGroups) as BodySystem[]).forEach((sysKey) => {
      const group = systemGroups[sysKey];
      const layerState = layers[sysKey];

      // Group is visible if its own layer is visible, OR if it contains shared organs (heart/brain/mammary)
      group.visible =
        layerState.visible ||
        (sysKey === 'internal' && (layers.circulatory.visible || layers.nervous.visible)) ||
        (sysKey === 'integumentary' &&
          (selectedPartId === 'mammary' ||
            (currentGender === 'female' && (layers.internal.visible || layers.muscular.visible))));

      group.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material) {
          // 1. Strict Sex-Specific Filtering (Zero male organs in Female mode, zero female organs in Male mode)
          const partGender = child.userData?.gender as Gender | undefined;
          if (partGender && partGender !== currentGender) {
            child.visible = false;
            return;
          }

          const partId = child.userData?.partId as string | undefined;

          // 2. Determine Effective Layer Opacity & Visibility
          let isLayerVisible = layerState.visible && layerState.opacity > 0.01;
          let targetOpacity = layerState.opacity;

          // Heart is visible in both Internal and Cardiovascular views
          if (partId === 'heart') {
            const intOp = layers.internal.visible ? layers.internal.opacity : 0;
            const cirOp = layers.circulatory.visible ? layers.circulatory.opacity : 0;
            targetOpacity = Math.max(intOp, cirOp);
            isLayerVisible = targetOpacity > 0.01;
          }
          // Brain & Eyeballs are visible when Nervous system is active
          else if (partId === 'brain') {
            const nrvOp = layers.nervous.visible ? layers.nervous.opacity : 0;
            targetOpacity = nrvOp;
            isLayerVisible = targetOpacity > 0.01;
          }
          // In Female mode, keep the 3D breast envelope softly translucent (0.38) and nipple/areola visible (0.9)
          // when Internal or Muscular layers are active so the mammary gland lobes sit inside a real breast contour!
          else if (partId === 'mammary' && sysKey === 'integumentary' && currentGender === 'female') {
            if (layers.integumentary.visible && layers.integumentary.opacity > 0.01) {
              isLayerVisible = true;
              targetOpacity = layers.integumentary.opacity;
            } else if (layers.internal.visible || layers.muscular.visible || selectedPartId === 'mammary') {
              const rawLabel = String(child.userData?.rawLabel || '').toLowerCase();
              const isNippleOrAreola = /\b(areola|nipple|tubercles)\b/i.test(rawLabel);
              const baseRefOp = Math.max(
                layers.internal.visible ? layers.internal.opacity : 0,
                layers.muscular.visible ? layers.muscular.opacity : 0,
                selectedPartId === 'mammary' ? 1.0 : 0
              );
              isLayerVisible = baseRefOp > 0.01;
              targetOpacity = (isNippleOrAreola ? 0.92 : 0.36) * baseRefOp;
            }
          }
          // If user explicitly clicks "ดูต่อมน้ำนม" ('mammary'), show the internal mammary gland lobes & ducts
          else if (partId === 'mammary' && selectedPartId === 'mammary') {
            isLayerVisible = true;
            targetOpacity = 1.0;
          }

          if (!isLayerVisible) {
            child.visible = false;
            return;
          }

          const isSelected = selectedPartId && partId === selectedPartId;
          const hasSelection = Boolean(selectedPartId);
          const mat = child.material as THREE.MeshStandardMaterial;

          if (isXray) {
            mat.transparent = true;
            mat.depthWrite = false;
            if (isSelected) {
              mat.opacity = 0.96;
              mat.emissive = new THREE.Color(0x00f5d4);
              mat.emissiveIntensity = 0.65;
            } else {
              mat.opacity = sysKey === 'skeletal' ? 0.32 * targetOpacity : 0.16 * targetOpacity;
              mat.emissive = new THREE.Color(0x0284c7);
              mat.emissiveIntensity = 0.2;
            }
          } else {
            let finalOpacity = targetOpacity;
            if (hasSelection) {
              if (isSelected) {
                finalOpacity = Math.max(targetOpacity, 0.98);
                mat.emissive = new THREE.Color(0x0ea5e9);
                mat.emissiveIntensity = 0.38;
              } else {
                // Keep non-selected structures softly dimmed for focus without breaking depth occlusion on bones
                finalOpacity = targetOpacity * (sysKey === 'integumentary' ? 0.25 : 0.45);
                mat.emissive = new THREE.Color(0x000000);
                mat.emissiveIntensity = 0;
              }
            } else {
              mat.emissive = new THREE.Color(0x000000);
              mat.emissiveIntensity = 0;
            }

            // CRITICAL FOR MEDICAL-GRADE RENDERING:
            // Opaque meshes (>= 0.98) MUST use transparent=false and depthWrite=true so they never overlap or ghost!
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

  /* =========================================================================
     EXPLODED VIEW CONTROLLER
     ========================================================================= */
  function updateExplode(progress: number) {
    currentExplodeProgress = progress;
    explodeDataMap.forEach((data, obj) => {
      obj.position.set(
        data.basePos.x + data.offset.x * progress,
        data.basePos.y + data.offset.y * progress,
        data.basePos.z + data.offset.z * progress
      );
    });
  }

  /* =========================================================================
     HEARTBEAT PHYSIOLOGICAL ANIMATION LOOP
     ========================================================================= */
  function tick(time: number) {
    if (heartMeshes.length > 0) {
      const beat =
        1 +
        0.028 * Math.pow(Math.sin(time * 3.8), 6) +
        0.014 * Math.pow(Math.sin(time * 3.8 + 0.45), 4);
      for (const { mesh, baseScale } of heartMeshes) {
        if (mesh.visible) {
          mesh.scale.set(baseScale.x * beat, baseScale.y * beat, baseScale.z * beat);
        }
      }
    }
  }

  function dispose() {
    disposed = true;
    scene.remove(anatomyRoot);
    dracoLoader.dispose();
  }

  return {
    systemGroups,
    clickableObjects,
    partObjectsMap,
    updateMaterials,
    updateExplode,
    setGender: applyGenderDimorphism,
    tick,
    dispose,
  };
}
