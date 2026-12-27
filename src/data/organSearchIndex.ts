import { BodySystem, Gender } from '../types/anatomy';

export interface SearchableOrganEntry {
  id: string;
  nameEn: string;
  ta2Latin: string;
  node: string;
  meshFile: string;
  path: string[];
  system: BodySystem;
  partId: string;
  gender?: Gender;
  thaiHint?: string;
  searchText: string;
}

const ACTIVE_MESH_FILES = new Set([
  'skeletal_male.glb',
  'muscular_male.glb',
  'digestive_male.glb',
  'respiratory_male.glb',
  'renal_male.glb',
  'endocrine_male.glb',
  'lymphatic_male.glb',
  'visceral_male.glb',
  'cardiovascular_male.glb',
  'nervous_male.glb',
  'reproductive_male.glb',
  'skeletal_female.glb',
  'reproductive_female.glb',
  'integumentary_female.glb',
  'cardiovascular_female.glb',
]);

// Thai-to-English medical keyword aliases for instant intuitive classroom search
const THAI_ALIASES: Array<[RegExp, string, string]> = [
  [/ไส้ติ่ง/, 'appendix vermiform', 'ไส้ติ่ง'],
  [/สะบ้า|ลูกสะบ้า/, 'patella', 'กระดูกสะบ้า'],
  [/ไหปลาร้า/, 'clavicle', 'กระดูกไหปลาร้า'],
  [/สะบัก/, 'scapula', 'กระดูกสะบัก'],
  [/ซี่โครง/, 'rib costal', 'กระดูกซี่โครง'],
  [/กระดูกอก|สันอก/, 'sternum manubrium xiphoid', 'กระดูกอก'],
  [/กะโหลก/, 'cranium skull frontal parietal occipital temporal', 'กะโหลกศีรษะ'],
  [/ขากรรไกร|กราม/, 'mandible maxilla', 'ขากรรไกร'],
  [/ฟัน/, 'tooth incisor canine premolar molar', 'ฟัน'],
  [/สันหลัง/, 'vertebra atlas axis spine', 'กระดูกสันหลัง'],
  [/ก้นกบ/, 'coccyx', 'กระดูกก้นกบ'],
  [/กระเบนเหน็บ/, 'sacrum', 'กระดูกกระเบนเหน็บ'],
  [/เชิงกราน|สะโพก/, 'hip bone ilium ischium pubis pelvis', 'กระดูกเชิงกราน'],
  [/ต้นขา/, 'femur', 'กระดูก/ต้นขา'],
  [/หน้าแข้ง/, 'tibia', 'กระดูกหน้าแข้ง'],
  [/น่อง/, 'fibula gastrocnemius soleus', 'น่อง'],
  [/ต้นแขน/, 'humerus biceps triceps', 'ต้นแขน'],
  [/ปลายแขน/, 'radius ulna', 'ปลายแขน'],
  [/ข้อมือ/, 'carpal scaphoid lunate', 'กระดูกข้อมือ'],
  [/ฝ่ามือ/, 'metacarpal', 'กระดูกฝ่ามือ'],
  [/นิ้ว|ข้อนิ้ว/, 'phalanx finger toe', 'กระดูกนิ้ว'],
  [/ข้อเท้า|ส้นเท้า/, 'talus calcaneus tarsal', 'ข้อเท้า/ส้นเท้า'],
  [/ฝ่าเท้า/, 'metatarsal', 'กระดูกฝ่าเท้า'],
  [/หัวใจ/, 'heart atrium ventricle valve', 'หัวใจ'],
  [/ปอด/, 'lung lobe', 'ปอด'],
  [/หลอดลม/, 'trachea bronchus larynx', 'หลอดลม/กล่องเสียง'],
  [/ไทรอยด์/, 'thyroid', 'ต่อมไทรอยด์'],
  [/ตับอ่อน/, 'pancreas', 'ตับอ่อน'],
  [/ตับ/, 'liver hepatic', 'ตับ'],
  [/ถุงน้ำดี/, 'gallbladder cystic bile', 'ถุงน้ำดี'],
  [/กระเพาะอาหาร|กระเพาะ/, 'stomach', 'กระเพาะอาหาร'],
  [/หลอดอาหาร/, 'oesophagus esophagus', 'หลอดอาหาร'],
  [/ลำไส้เล็ก/, 'duodenum jejunum ileum', 'ลำไส้เล็ก'],
  [/ลำไส้ใหญ่/, 'colon caecum cecum rectum', 'ลำไส้ใหญ่'],
  [/ไส้ตรง/, 'rectum', 'ลำไส้ตรง'],
  [/ม้าม/, 'spleen', 'ม้าม'],
  [/ไต/, 'kidney renal', 'ไต'],
  [/หมวกไต/, 'suprarenal adrenal', 'ต่อมหมวกไต'],
  [/ท่อไต/, 'ureter', 'ท่อไต'],
  [/กระเพาะปัสสาวะ/, 'bladder', 'กระเพาะปัสสาวะ'],
  [/มดลูก/, 'uterus cervix', 'มดลูก'],
  [/รังไข่/, 'ovary', 'รังไข่'],
  [/ท่อนำไข่/, 'uterine tube fallopian ampulla', 'ท่อนำไข่'],
  [/ช่องคลอด/, 'vagina', 'ช่องคลอด'],
  [/เต้านม|ต่อมน้ำนม|นม/, 'mammary breast lactiferous', 'ต่อมน้ำนม'],
  [/ต่อมลูกหมาก/, 'prostate', 'ต่อมลูกหมาก'],
  [/อัณฑะ/, 'testis epididymis', 'อัณฑะ'],
  [/สมองน้อย/, 'cerebellum', 'สมองน้อย'],
  [/สมอง/, 'cerebr cerebrum brain cortex gyrus lobe', 'สมอง'],
  [/ไขสันหลัง/, 'spinal cord', 'ไขสันหลัง'],
  [/ตา|ลูกตา/, 'eyeball cornea iris sclera lens retina optic', 'ดวงตา'],
  [/กะบังลม/, 'diaphragm', 'กะบังลม'],
  [/กล้ามเนื้อ/, 'muscle pectoralis deltoid biceps triceps gluteus vastus rectus', 'กล้ามเนื้อ'],
  [/ไบเซป/, 'biceps brachii', 'กล้ามเนื้อไบเซปส์'],
  [/ไตรเซป/, 'triceps brachii', 'กล้ามเนื้อไตรเซปส์'],
  [/เอ็น/, 'tendon ligament aponeurosis retinaculum', 'เส้นเอ็น'],
  [/หลอดเลือดแดง/, 'artery aorta', 'หลอดเลือดแดง'],
  [/หลอดเลือดดำ/, 'vein vena', 'หลอดเลือดดำ'],
  [/เส้นประสาท/, 'nerve plexus', 'เส้นประสาท'],
  [/เอออร์ตา/, 'aorta', 'เอออร์ตา'],
  [/คอ|ลำคอ/, 'cervical larynx pharynx hyoid', 'บริเวณลำคอ'],
  [/โคนขา/, 'iliopsoas psoas femoral', 'บริเวณโคนขา'],
];

const KEYWORD_THAI_LABELS: Array<[RegExp, string]> = [
  [/\bappendix\b/i, 'ไส้ติ่ง'],
  [/\bpatella\b/i, 'กระดูกสะบ้า'],
  [/\bclavicle\b/i, 'กระดูกไหปลาร้า'],
  [/\bscapula\b/i, 'กระดูกสะบัก'],
  [/\brib\b/i, 'กระดูกซี่โครง'],
  [/\bsternum|manubrium|xiphoid\b/i, 'กระดูกอก'],
  [/\bmandible\b/i, 'กระดูกขากรรไกรล่าง'],
  [/\bmaxilla\b/i, 'กระดูกขากรรไกรบน'],
  [/\bfrontal bone\b/i, 'กระดูกหน้าผาก'],
  [/\bhumerus\b/i, 'กระดูกต้นแขน'],
  [/\bradius\b/i, 'กระดูกปลายแขนนอก'],
  [/\bulna\b/i, 'กระดูกปลายแขนใน'],
  [/\bfemur\b/i, 'กระดูกต้นขา'],
  [/\btibia\b/i, 'กระดูกหน้าแข้ง'],
  [/\bfibula\b/i, 'กระดูกน่อง'],
  [/\bcalcaneus\b/i, 'กระดูกส้นเท้า'],
  [/\btalus\b/i, 'กระดูกข้อเท้า'],
  [/\bvertebra\b/i, 'กระดูกสันหลัง'],
  [/\bsacrum\b/i, 'กระดูกกระเบนเหน็บ'],
  [/\bcoccyx\b/i, 'กระดูกก้นกบ'],
  [/\bthyroid gland\b/i, 'ต่อมไทรอยด์'],
  [/\bgallbladder\b/i, 'ถุงน้ำดี'],
  [/\bliver\b/i, 'ตับ'],
  [/\bpancreas\b/i, 'ตับอ่อน'],
  [/\bspleen\b/i, 'ม้าม'],
  [/\bstomach\b/i, 'กระเพาะอาหาร'],
  [/\bkidney\b/i, 'ไต'],
  [/\burinary bladder\b/i, 'กระเพาะปัสสาวะ'],
  [/\btrachea\b/i, 'หลอดลม'],
  [/\blung\b/i, 'ปอด'],
  [/\buterus\b/i, 'มดลูก'],
  [/\bovary\b/i, 'รังไข่'],
  [/\bprostate\b/i, 'ต่อมลูกหมาก'],
  [/\btestis\b/i, 'อัณฑะ'],
  [/\bbiceps brachii\b/i, 'กล้ามเนื้อหน้าแขน (ไบเซปส์)'],
  [/\btriceps brachii\b/i, 'กล้ามเนื้อหลังแขน (ไตรเซปส์)'],
  [/\bdeltoid\b/i, 'กล้ามเนื้อหัวไหล่'],
  [/\bpectoralis major\b/i, 'กล้ามเนื้อหน้าอกใหญ่'],
  [/\bdiaphragm\b/i, 'กล้ามเนื้อกะบังลม'],
  [/\bgluteus maximus\b/i, 'กล้ามเนื้อสะโพกใหญ่'],
  [/\bsartorius\b/i, 'กล้ามเนื้อต้นขาเฉียง'],
  [/\bgastrocnemius\b/i, 'กล้ามเนื้อน่อง'],
];

function guessSystemAndPartId(
  mf: string,
  nameEn: string,
  node: string,
  path: string[]
): { system: BodySystem; partId: string; gender?: Gender } {
  const label = `${nameEn} ${node} ${path.join(' ')}`.toLowerCase();

  if (mf === 'reproductive_female.glb') {
    if (/\bovary\b/i.test(label) && !/ligament|mesovarium|suspensory/i.test(label)) {
      return { system: 'internal', partId: 'ovaries', gender: 'female' };
    }
    return { system: 'internal', partId: 'uterus', gender: 'female' };
  }
  if (mf === 'integumentary_female.glb') return { system: 'internal', partId: 'mammary', gender: 'female' };
  if (mf === 'skeletal_female.glb') return { system: 'skeletal', partId: 'pelvis', gender: 'female' };
  if (mf === 'cardiovascular_female.glb') {
    return { system: 'circulatory', partId: /\b(vein|vena)\b/i.test(label) ? 'vena-cava' : 'aorta', gender: 'female' };
  }
  if (mf === 'reproductive_male.glb') {
    if (/\btestis\b/i.test(label)) return { system: 'internal', partId: 'testes', gender: 'male' };
    return { system: 'internal', partId: 'prostate', gender: 'male' };
  }

  if (mf === 'skeletal_male.glb') {
    if (/\bpatella\b/i.test(label)) return { system: 'skeletal', partId: 'patella' };
    if (/\bclavicle\b/i.test(label)) return { system: 'skeletal', partId: 'clavicle' };
    if (/\bscapula\b/i.test(label)) return { system: 'skeletal', partId: 'scapula' };
    if (/\bhumerus\b/i.test(label)) return { system: 'skeletal', partId: 'humerus' };
    if (/\b(radius|ulna)\b/i.test(label)) return { system: 'skeletal', partId: 'radius-ulna' };
    if (/\btibia\b/i.test(label)) return { system: 'skeletal', partId: 'tibia' };
    if (/\b(hip bone|sacrum|coccyx)\b/i.test(label)) return { system: 'skeletal', partId: 'pelvis', gender: 'male' };
    if (/\b(cranium|skull|frontal|parietal|occipital|temporal|sphenoid|ethmoid|mandible|maxilla|zygomatic|nasal|lacrimal|palatine|vomer|hyoid|malleus|incus|stapes|tooth|incisor|canine|premolar|molar)\b/i.test(label)) {
      return { system: 'skeletal', partId: 'cranium' };
    }
    if (/\b(rib|sternum|manubrium|xiphoid|costal cartilage)\b/i.test(label)) return { system: 'skeletal', partId: 'ribcage' };
    if (/\b(vertebra|atlas|axis|intervertebral disc)\b/i.test(label)) return { system: 'skeletal', partId: 'spine' };
    if (/\b(carpal|metacarpal|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|upper limb|hand)\b/i.test(label)) {
      return { system: 'skeletal', partId: 'arms' };
    }
    return { system: 'skeletal', partId: 'femur' };
  }
  if (mf === 'muscular_male.glb') {
    if (/\bdiaphragm\b/i.test(label)) return { system: 'muscular', partId: 'diaphragm' };
    if (/\b(pectoralis|serratus|intercostal|subclavius|transversus thoracis)\b/i.test(label)) return { system: 'muscular', partId: 'pectoralis' };
    if (/\b(abdominis|oblique|pyramidalis|quadratus lumborum|iliopsoas|psoas|iliacus)\b/i.test(label)) return { system: 'muscular', partId: 'abdominals' };
    if (/\b(deltoid|biceps brachii|triceps brachii|brachialis|brachioradialis|coracobrachialis|supraspinatus|infraspinatus|teres|subscapularis|pronator|supinator|flexor carpi|extensor carpi|flexor digitorum|extensor digitorum|palmaris|thenar|hypothenar|lumbrical|interossei|upper limb|arm|forearm|hand)\b/i.test(label)) {
      return { system: 'muscular', partId: 'biceps' };
    }
    return { system: 'muscular', partId: 'quadriceps' };
  }
  if (mf === 'digestive_male.glb') {
    if (/\bvermiform appendix\b|\bappendix\b/i.test(label)) return { system: 'internal', partId: 'appendix' };
    if (/\b(oesophagus|esophagus)\b/i.test(label)) return { system: 'internal', partId: 'esophagus' };
    if (/\b(liver|gallbladder|bile duct|cystic|hepatic)\b/i.test(label)) return { system: 'internal', partId: 'liver' };
    if (/\bstomach\b/i.test(label)) return { system: 'internal', partId: 'stomach' };
    if (/\b(pancreas|pancreatic)\b/i.test(label)) return { system: 'internal', partId: 'pancreas' };
    if (/\b(duodenum|jejunum|ileum|colon|caecum|rectum|taenia)\b/i.test(label)) return { system: 'internal', partId: 'intestines' };
    return { system: 'internal', partId: 'trachea' };
  }
  if (mf === 'respiratory_male.glb') {
    return { system: 'internal', partId: /\b(lobe of .* lung)\b/i.test(label) ? 'lungs' : 'trachea' };
  }
  if (mf === 'renal_male.glb') {
    if (/\burethra\b/i.test(label)) return { system: 'internal', partId: 'prostate', gender: 'male' };
    if (/\bbladder\b/i.test(label)) return { system: 'internal', partId: 'bladder' };
    return { system: 'internal', partId: 'kidneys' };
  }
  if (mf === 'endocrine_male.glb') {
    if (/\bthyroid gland\b/i.test(label)) return { system: 'internal', partId: 'thyroid' };
    if (/\b(suprarenal|adrenal)\b/i.test(label)) return { system: 'internal', partId: 'kidneys' };
    if (/\b(hypophysis|pineal)\b/i.test(label)) return { system: 'nervous', partId: 'brain' };
    return { system: 'internal', partId: 'trachea' };
  }
  if (mf === 'lymphatic_male.glb') return { system: 'internal', partId: 'spleen' };
  if (mf === 'visceral_male.glb') return { system: 'internal', partId: 'trachea' };
  if (mf === 'cardiovascular_male.glb') {
    if (
      path.includes('Heart') ||
      path.some((p) => p.toLowerCase().includes('cardiac vessels')) ||
      /\b(atrium|ventricle|atrioventricular valve|semilunar|coronary leaflet|papillary muscle)\b/i.test(label)
    ) {
      return { system: 'internal', partId: 'heart' };
    }
    return { system: 'circulatory', partId: /\b(vein|veins|vena|venae|sinus|jugular|cava|azygos|hemiazygos|saphenous|cephalic|basilic|portal)\b/i.test(label) ? 'vena-cava' : 'aorta' };
  }
  if (mf === 'nervous_male.glb') {
    if (path.includes('Brain') || path.includes('Eyeball') || /\b(cerebr|cerebell|thalam|hypothalam|hippocamp|amygdal|ventricle|pons|medulla|midbrain|fornix|callosum|gyrus|sulcus|eyeball|sclera|cornea|iris|lens|retina|optic)\b/i.test(label)) {
      return { system: 'nervous', partId: 'brain' };
    }
    return { system: 'nervous', partId: 'spinal-cord' };
  }
  return { system: 'internal', partId: 'intestines' };
}

function getThaiHint(nameEn: string): string | undefined {
  for (const [rx, label] of KEYWORD_THAI_LABELS) {
    if (rx.test(nameEn)) {
      if (/\(left\)/i.test(nameEn)) return `${label} (ซ้าย)`;
      if (/\(right\)/i.test(nameEn)) return `${label} (ขวา)`;
      return label;
    }
  }
  return undefined;
}

let cachedIndex: SearchableOrganEntry[] | null = null;
let loadingPromise: Promise<SearchableOrganEntry[]> | null = null;

export async function loadOrganSearchIndex(): Promise<SearchableOrganEntry[]> {
  if (cachedIndex) return cachedIndex;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const [maleRes, femaleRes] = await Promise.all([
      fetch('/models/manifest.json').then((r) => r.json()).catch(() => ({ organs: [] })),
      fetch('/models/manifest_female.json').then((r) => r.json()).catch(() => ({ organs: [] })),
    ]);

    const entries: SearchableOrganEntry[] = [];
    const seen = new Set<string>();
    const allOrgans = [...(maleRes.organs || []), ...(femaleRes.organs || [])];

    for (const o of allOrgans) {
      const mf = String(o.mesh_file || '');
      if (!ACTIVE_MESH_FILES.has(mf)) continue;
      const nameEn = String(o.name_en || o.node || '');
      const path: string[] = Array.isArray(o.path) ? o.path : [];
      // Skip non-renderable helper groups that anatomyModelBuilder intentionally skips
      if (
        mf === 'muscular_male.glb' &&
        (path.includes('Muscular insertions') ||
          path.includes('Bursae') ||
          path.includes('Tendon sheaths') ||
          path.includes('Fascia'))
      ) {
        continue;
      }
      if (mf === 'visceral_male.glb' && /\b(omentum|mesocolon|meso-appendix)\b/i.test(nameEn)) continue;
      if (mf === 'digestive_male.glb' && /\b(segment of liver|mucosa of stomach)\b/i.test(nameEn)) continue;
      if (mf === 'respiratory_male.glb' && /\bpleura\b/i.test(nameEn)) continue;
      if (mf === 'lymphatic_male.glb' && !/\b(spleen|thymus)\b/i.test(nameEn)) continue;
      if (mf === 'skeletal_female.glb' && !/\b(ilium|ischium|pubis|sacrum|coccyx)\b/i.test(nameEn)) continue;
      if (mf === 'integumentary_female.glb' && /\b(fat_l|fat_r|body of breast|areola|nipple|tubercles)\b/i.test(nameEn)) continue;

      const key = `${mf}|${o.node}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const { system, partId, gender } = guessSystemAndPartId(mf, nameEn, String(o.node || ''), path);
      const ta2Latin = String(o.ta2_latin || '');
      const thaiHint = getThaiHint(nameEn);

      entries.push({
        id: String(o.organ_id || key),
        nameEn,
        ta2Latin,
        node: String(o.node || ''),
        meshFile: mf,
        path,
        system,
        partId,
        gender,
        thaiHint,
        searchText: `${nameEn} ${ta2Latin} ${o.node || ''} ${thaiHint || ''}`.toLowerCase(),
      });
    }

    cachedIndex = entries;
    return entries;
  })();

  return loadingPromise;
}

export function searchOrganEntries(
  index: SearchableOrganEntry[],
  rawQuery: string,
  maxResults = 40
): SearchableOrganEntry[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  // Expand Thai keywords to English anatomical tokens
  const expandedTerms: string[] = [];
  for (const [rx, enTokens] of THAI_ALIASES) {
    if (rx.test(q)) {
      expandedTerms.push(...enTokens.split(/\s+/));
    }
  }

  const scored: Array<{ entry: SearchableOrganEntry; score: number }> = [];
  for (let i = 0; i < index.length; i++) {
    const e = index[i];
    const nameLower = e.nameEn.toLowerCase();
    let score = 0;

    if (nameLower === q) score = 100;
    else if (nameLower.startsWith(q)) score = 80;
    else if (e.searchText.includes(q)) score = 60;
    else if (expandedTerms.length > 0) {
      let matched = 0;
      for (const term of expandedTerms) {
        if (e.searchText.includes(term)) matched++;
      }
      if (matched > 0) score = 40 + matched * 6;
    }

    // Also allow matching multi-word English queries like "5th rib" or "left clavicle"
    if (score === 0 && q.includes(' ')) {
      const words = q.split(/\s+/).filter(Boolean);
      if (words.every((w) => e.searchText.includes(w))) {
        score = 50;
      }
    }

    if (score > 0) {
      // Slight bonus for shorter exact anatomical names & Thai-labeled structures
      score += Math.max(0, 10 - nameLower.length / 8);
      if (e.thaiHint) score += 4;
      scored.push({ entry: e, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults).map((s) => s.entry);
}
