export type HeartViewMode = 'off' | 'full' | 'cutaway' | 'vessels' | 'valves';

export type HeartColorTheme = 'realistic' | 'diagram';

export type HeartSliceAxis = 'coronal' | 'sagittal' | 'transverse';

export type HeartPartCategory = 'chambers' | 'valves' | 'inflow' | 'outflow' | 'coronary';

export type HeartBloodType = 'deoxygenated' | 'oxygenated' | 'valve' | 'mixed';

export interface HeartStructureItem {
  id: string;
  labelTh: string;
  nameEn: string;
  ta2Latin: string;
  category: HeartPartCategory;
  bloodType: HeartBloodType;
  nodes: string[]; // Exact verified node names inside cardiovascular_male.glb
  descriptionTh: string;
}

export interface HeartFlowStep {
  step: number;
  titleTh: string;
  subtitleTh: string;
  bloodType: HeartBloodType;
  highlightNodes: string[];
  recommendedMode: Exclude<HeartViewMode, 'off'>;
  descriptionTh: string;
}

export const HEART_MESH_FILE = 'cardiovascular_male.glb';

// Exact verified node names from public/models/manifest.json (cardiovascular_male.glb)
export const HEART_CHAMBER_NODES = [
  'Right atrium',
  'Right ventricle',
  'Left atrium',
  'Left ventricle',
];

export const HEART_VALVE_NODES = [
  'Inferior leaflet of right atrioventricular valve',
  'Septal leaflet of right atrioventricular valve',
  'Posterior leaflet of left atrioventricular valve',
  'Anterior semilunar leaflet of pulmonary valve',
  'Right semilunar leaflet of pulmonary valve',
  'Left semilunar leaflet of pulmonary valve',
  'Right coronary leaflet',
  'Left coronary leaflet',
  'Non-coronary leaflet',
];

export const HEART_PAPILLARY_NODES = [
  'Anterior papillary muscle of right ventricle',
  'Inferior papillary muscle of right ventricle',
  'Septal papillary muscle of right ventricle',
  'Inferior papillary muscle of left ventricle',
];

export const HEART_INFLOW_NODES = [
  'Superior vena cava',
  'Inferior vena cava (thoracic part)',
  'Right superior pulmonary vein',
  'Right inferior pulmonary vein',
  'Left superior pulmonary vein',
  'Left inferior pulmonary vein',
  'Coronary sinus',
];

export const HEART_OUTFLOW_NODES = [
  'Pulmonary trunk',
  'Bifurcation of pulmonary trunk',
  'Right pulmonary artery',
  'Left pulmonary artery',
  'Ascending aorta',
  'Aortic arch',
  'Brachiocephalic trunk',
  'Thoracic aorta',
];

export const HEART_CORONARY_NODES = [
  'Right coronary artery',
  'Left coronary artery',
  'Anterior interventricular artery',
  'Circumflex artery of heart',
  'Right inferolateral branch of right coronary artery',
  'Septal branches of anterior interventricular artery',
  'Great cardiac vein',
  'Middle cardiac vein',
  'Inferior vein of left ventricle',
];

export const ALL_HEART_DEEP_NODES = new Set<string>([
  ...HEART_CHAMBER_NODES,
  ...HEART_VALVE_NODES,
  ...HEART_PAPILLARY_NODES,
  ...HEART_INFLOW_NODES,
  ...HEART_OUTFLOW_NODES,
  ...HEART_CORONARY_NODES,
]);

// Accurate physiological color overrides for Heart Deep Mode
export const HEART_NODE_COLORS: Record<string, string> = {
  // Right chambers (deoxygenated venous blood — rich burgundy-violet)
  'Right atrium': '#6d2f5d',
  'Right ventricle': '#7c2e56',
  // Left chambers (oxygenated arterial blood — rich crimson)
  'Left atrium': '#b42336',
  'Left ventricle': '#a81e30',
  // Papillary muscles
  'Anterior papillary muscle of right ventricle': '#d66876',
  'Inferior papillary muscle of right ventricle': '#d66876',
  'Septal papillary muscle of right ventricle': '#d66876',
  'Inferior papillary muscle of left ventricle': '#e05a68',
  // Valves (ivory-pearl fibrous cusps — crystal clear contrast inside cutaway!)
  'Inferior leaflet of right atrioventricular valve': '#f6ecd4',
  'Septal leaflet of right atrioventricular valve': '#f6ecd4',
  'Posterior leaflet of left atrioventricular valve': '#fff6e0',
  'Anterior semilunar leaflet of pulmonary valve': '#e6f4ff',
  'Right semilunar leaflet of pulmonary valve': '#e6f4ff',
  'Left semilunar leaflet of pulmonary valve': '#e6f4ff',
  'Right coronary leaflet': '#ffece6',
  'Left coronary leaflet': '#ffece6',
  'Non-coronary leaflet': '#ffece6',
  // Deoxygenated great vessels (vivid medical blue)
  'Superior vena cava': '#2563eb',
  'Inferior vena cava (thoracic part)': '#1d4ed8',
  'Coronary sinus': '#3b82f6',
  'Pulmonary trunk': '#2e6de0',
  'Bifurcation of pulmonary trunk': '#2e6de0',
  'Right pulmonary artery': '#3b82f6',
  'Left pulmonary artery': '#3b82f6',
  'Great cardiac vein': '#3b82f6',
  'Middle cardiac vein': '#3b82f6',
  'Inferior vein of left ventricle': '#3b82f6',
  // Oxygenated great vessels & pulmonary veins (vivid medical red)
  'Ascending aorta': '#dc2626',
  'Aortic arch': '#ef4444',
  'Brachiocephalic trunk': '#dc2626',
  'Thoracic aorta': '#b91c1c',
  'Right superior pulmonary vein': '#e11d48',
  'Right inferior pulmonary vein': '#e11d48',
  'Left superior pulmonary vein': '#e11d48',
  'Left inferior pulmonary vein': '#e11d48',
  'Right coronary artery': '#f43f5e',
  'Left coronary artery': '#f43f5e',
  'Anterior interventricular artery': '#fb7185',
  'Circumflex artery of heart': '#f43f5e',
  'Right inferolateral branch of right coronary artery': '#fb7185',
  'Septal branches of anterior interventricular artery': '#fb7185',
};

// Lifelike wet anatomical specimen colors (used with baked myocardium vertex colors & clearcoat)
export const HEART_ANATOMICAL_COLORS: Record<string, string> = {
  // Right chambers (fallback if vertexColors absent — real GLB uses baked epicardium + sulcus fat + endocardium)
  'Right atrium': '#732736',
  'Right ventricle': '#962e29',
  'Left atrium': '#7a2830',
  'Left ventricle': '#8c2824',
  // Papillary muscles (rich reddish cardiac muscle tissue)
  'Anterior papillary muscle of right ventricle': '#bc5452',
  'Inferior papillary muscle of right ventricle': '#bc5452',
  'Septal papillary muscle of right ventricle': '#bc5452',
  'Inferior papillary muscle of left ventricle': '#b94b49',
  // Valves (glistening ivory-pearl fibrous collagen cusps with built-in sculpted chordae tendineae)
  'Inferior leaflet of right atrioventricular valve': '#f3e9d3',
  'Septal leaflet of right atrioventricular valve': '#f3e9d3',
  'Posterior leaflet of left atrioventricular valve': '#f6edda',
  'Anterior semilunar leaflet of pulmonary valve': '#efe9dc',
  'Right semilunar leaflet of pulmonary valve': '#efe9dc',
  'Left semilunar leaflet of pulmonary valve': '#efe9dc',
  'Right coronary leaflet': '#f4ead6',
  'Left coronary leaflet': '#f4ead6',
  'Non-coronary leaflet': '#f4ead6',
  // Deoxygenated great veins & pulmonary trunk (natural dusky slate-blue vascular wall)
  'Superior vena cava': '#3f567d',
  'Inferior vena cava (thoracic part)': '#3a5076',
  'Coronary sinus': '#46618b',
  'Pulmonary trunk': '#4b5f86',
  'Bifurcation of pulmonary trunk': '#4b5f86',
  'Right pulmonary artery': '#485d83',
  'Left pulmonary artery': '#485d83',
  'Great cardiac vein': '#3d5886',
  'Middle cardiac vein': '#3d5886',
  'Inferior vein of left ventricle': '#3d5886',
  // Oxygenated great arteries & pulmonary veins (natural muscular crimson-coral)
  'Ascending aorta': '#a9342f',
  'Aortic arch': '#ac3731',
  'Brachiocephalic trunk': '#a8332e',
  'Thoracic aorta': '#9c2d29',
  'Right superior pulmonary vein': '#a93d44',
  'Right inferior pulmonary vein': '#a93d44',
  'Left superior pulmonary vein': '#a93d44',
  'Left inferior pulmonary vein': '#a93d44',
  'Right coronary artery': '#b82e2b',
  'Left coronary artery': '#b82e2b',
  'Anterior interventricular artery': '#c43531',
  'Circumflex artery of heart': '#b82e2b',
  'Right inferolateral branch of right coronary artery': '#c43531',
  'Septal branches of anterior interventricular artery': '#c43531',
};

export const HEART_STRUCTURES: HeartStructureItem[] = [
  // 1. Chambers (4)
  {
    id: 'ra',
    labelTh: 'ห้องบนขวา (Right Atrium)',
    nameEn: 'Right Atrium',
    ta2Latin: 'Atrium dextrum',
    category: 'chambers',
    bloodType: 'deoxygenated',
    nodes: ['Right atrium'],
    descriptionTh: 'รับเลือดดำ (O₂ ต่ำ) จากทั่วร่างกายผ่านหลอดเลือดดำใหญ่ส่วนบน (SVC), ส่วนล่าง (IVC) และแอ่งเลือดดำหัวใจ (Coronary sinus) แล้วส่งลงสู่ห้องล่างขวา',
  },
  {
    id: 'rv',
    labelTh: 'ห้องล่างขวา (Right Ventricle)',
    nameEn: 'Right Ventricle',
    ta2Latin: 'Ventriculus dexter',
    category: 'chambers',
    bloodType: 'deoxygenated',
    nodes: ['Right ventricle'],
    descriptionTh: 'รับเลือดดำจากห้องบนขวาผ่านลิ้นไตรคัสปิด แล้วสูบฉีดออกไปฟอกที่ปอดทั้ง 2 ข้างผ่านลิ้นพัลโมนารีและหลอดเลือดแดงปอด (Pulmonary trunk)',
  },
  {
    id: 'la',
    labelTh: 'ห้องบนซ้าย (Left Atrium)',
    nameEn: 'Left Atrium',
    ta2Latin: 'Atrium sinistrum',
    category: 'chambers',
    bloodType: 'oxygenated',
    nodes: ['Left atrium'],
    descriptionTh: 'รับเลือดแดง (O₂ สูง) ที่ฟอกแล้วจากปอดทั้ง 2 ข้างผ่านหลอดเลือดดำปอดทั้ง 4 เส้น (Pulmonary veins) แล้วส่งลงสู่ห้องล่างซ้าย',
  },
  {
    id: 'lv',
    labelTh: 'ห้องล่างซ้าย (Left Ventricle)',
    nameEn: 'Left Ventricle',
    ta2Latin: 'Ventriculus sinister',
    category: 'chambers',
    bloodType: 'oxygenated',
    nodes: ['Left ventricle'],
    descriptionTh: 'ห้องหัวใจที่ผนังกล้ามเนื้อหนาที่สุด! รับเลือดแดงจากห้องบนซ้ายผ่านลิ้นไมทรัล แล้วสูบฉีดแรงสูงผ่านลิ้นเอออร์ติกสู่เอออร์ตาไปเลี้ยงทั่วร่างกาย',
  },

  // 2. Valves (4)
  {
    id: 'tricuspid',
    labelTh: 'ลิ้นไตรคัสปิด (Tricuspid Valve)',
    nameEn: 'Right Atrioventricular (Tricuspid) Valve',
    ta2Latin: 'Valva atrioventricularis dextra',
    category: 'valves',
    bloodType: 'valve',
    nodes: [
      'Inferior leaflet of right atrioventricular valve',
      'Septal leaflet of right atrioventricular valve',
      'Anterior papillary muscle of right ventricle',
      'Inferior papillary muscle of right ventricle',
      'Septal papillary muscle of right ventricle',
    ],
    descriptionTh: 'ลิ้น 3 แฉกกั้นระหว่างห้องบนขวา–ล่างขวา ป้องกันเลือดดำไหลย้อนกลับขณะห้องล่างขวาบีบตัว (ยึดด้วยกล้ามเนื้อ Papillary muscles)',
  },
  {
    id: 'pulmonary_valve',
    labelTh: 'ลิ้นพัลโมนารี (Pulmonary Valve)',
    nameEn: 'Pulmonary Semilunar Valve',
    ta2Latin: 'Valva trunci pulmonalis',
    category: 'valves',
    bloodType: 'valve',
    nodes: [
      'Anterior semilunar leaflet of pulmonary valve',
      'Right semilunar leaflet of pulmonary valve',
      'Left semilunar leaflet of pulmonary valve',
    ],
    descriptionTh: 'ลิ้นพระจันทร์ครึ่งเสี้ยว 3 กลีบกั้นระหว่างห้องล่างขวากับหลอดเลือดแดงปอด (Pulmonary trunk) ป้องกันเลือดไหลย้อนกลับเข้าสู่หัวใจ',
  },
  {
    id: 'mitral',
    labelTh: 'ลิ้นไมทรัล / ไบคัสปิด (Mitral Valve)',
    nameEn: 'Left Atrioventricular (Mitral) Valve',
    ta2Latin: 'Valva atrioventricularis sinistra',
    category: 'valves',
    bloodType: 'valve',
    nodes: [
      'Posterior leaflet of left atrioventricular valve',
      'Inferior papillary muscle of left ventricle',
    ],
    descriptionTh: 'ลิ้น 2 แฉกกั้นระหว่างห้องบนซ้าย–ล่างซ้าย ป้องกันเลือดแดงแรงดันสูงไหลย้อนกลับขึ้นสู่ห้องบนซ้ายขณะบีบตัว',
  },
  {
    id: 'aortic_valve',
    labelTh: 'ลิ้นเอออร์ติก (Aortic Valve)',
    nameEn: 'Aortic Semilunar Valve',
    ta2Latin: 'Valva aortae',
    category: 'valves',
    bloodType: 'valve',
    nodes: [
      'Right coronary leaflet',
      'Left coronary leaflet',
      'Non-coronary leaflet',
    ],
    descriptionTh: 'ลิ้นพระจันทร์ครึ่งเสี้ยว 3 กลีบกั้นระหว่างห้องล่างซ้ายกับเอออร์ตา (Ascending aorta) ทนแรงดันเลือดสูงที่สุดในร่างกาย',
  },

  // 3. Inflow vessels (Enter the heart)
  {
    id: 'svc',
    labelTh: 'หลอดเลือดดำใหญ่บน (SVC)',
    nameEn: 'Superior Vena Cava',
    ta2Latin: 'Vena cava superior',
    category: 'inflow',
    bloodType: 'deoxygenated',
    nodes: ['Superior vena cava'],
    descriptionTh: 'นำเลือดดำจากศีรษะ คอ แขนทั้งสองข้าง และทรวงอกส่วนบน เข้าสู่หัวใจห้องบนขวา',
  },
  {
    id: 'ivc',
    labelTh: 'หลอดเลือดดำใหญ่ล่าง (IVC)',
    nameEn: 'Inferior Vena Cava (Thoracic part)',
    ta2Latin: 'Vena cava inferior',
    category: 'inflow',
    bloodType: 'deoxygenated',
    nodes: ['Inferior vena cava (thoracic part)'],
    descriptionTh: 'นำเลือดดำจากช่องท้อง อุ้งเชิงกราน และขาทั้งสองข้าง ไหลขึ้นเข้าสู่หัวใจห้องบนขวา',
  },
  {
    id: 'pulm_veins',
    labelTh: 'หลอดเลือดดำปอดทั้ง 4 เส้น',
    nameEn: 'Pulmonary Veins (4)',
    ta2Latin: 'Venae pulmonales',
    category: 'inflow',
    bloodType: 'oxygenated',
    nodes: [
      'Right superior pulmonary vein',
      'Right inferior pulmonary vein',
      'Left superior pulmonary vein',
      'Left inferior pulmonary vein',
    ],
    descriptionTh: 'ข้อยกเว้นพิเศษ! เป็น "หลอดเลือดดำ" แต่นำ "เลือดแดง (O₂ สูง)" จากปอดซ้าย-ขวา (ข้างละ 2 เส้น) กลับเข้าสู่หัวใจห้องบนซ้าย',
  },
  {
    id: 'coronary_sinus',
    labelTh: 'แอ่งเลือดดำหัวใจ (Coronary Sinus)',
    nameEn: 'Coronary Sinus',
    ta2Latin: 'Sinus coronarius',
    category: 'inflow',
    bloodType: 'deoxygenated',
    nodes: ['Coronary sinus'],
    descriptionTh: 'รวมเลือดดำที่ใช้แล้วจากกล้ามเนื้อหัวใจเอง แล้วเทเข้าสู่หัวใจห้องบนขวาด้านหลัง',
  },

  // 4. Outflow vessels (Exit the heart)
  {
    id: 'pulm_arteries',
    labelTh: 'หลอดเลือดแดงปอด (Pulmonary Trunk)',
    nameEn: 'Pulmonary Trunk & Arteries',
    ta2Latin: 'Truncus pulmonalis',
    category: 'outflow',
    bloodType: 'deoxygenated',
    nodes: [
      'Pulmonary trunk',
      'Bifurcation of pulmonary trunk',
      'Right pulmonary artery',
      'Left pulmonary artery',
    ],
    descriptionTh: 'ข้อยกเว้นพิเศษ! เป็น "หลอดเลือดแดง" แต่นำ "เลือดดำ (O₂ ต่ำ)" ออกจากห้องล่างขวา แยกซ้าย-ขวาไปฟอกแลกเปลี่ยนก๊าซที่ปอด',
  },
  {
    id: 'aorta_out',
    labelTh: 'เอออร์ตาขาขึ้น & ส่วนโค้งเอออร์ตา',
    nameEn: 'Ascending Aorta & Aortic Arch',
    ta2Latin: 'Aorta ascendens / Arcus aortae',
    category: 'outflow',
    bloodType: 'oxygenated',
    nodes: ['Ascending aorta', 'Aortic arch', 'Brachiocephalic trunk'],
    descriptionTh: 'หลอดเลือดแดงใหญ่ที่สุดของร่างกาย รับเลือดแดงออกจากห้องล่างซ้ายผ่านโคนเอออร์ตา แล้วโค้งส่งแขนง Brachiocephalic trunk ขึ้นไปเลี้ยงศีรษะ แขน และลำตัวส่วนบน',
  },
  {
    id: 'thoracic_aorta',
    labelTh: 'เอออร์ตาส่วนอก (Descending Aorta)',
    nameEn: 'Thoracic (Descending) Aorta',
    ta2Latin: 'Pars thoracica aortae',
    category: 'outflow',
    bloodType: 'oxygenated',
    nodes: ['Thoracic aorta'],
    descriptionTh: 'ต่อลงมาจากส่วนโค้งเอออร์ตา วิ่งทอดลงด้านหลังหัวใจเพื่อนำเลือดแดงลงไปเลี้ยงอวัยวะในทรวงอก ช่องท้อง และขาทั้งสองข้าง',
  },

  // 5. Coronary supply
  {
    id: 'coronary_art',
    labelTh: 'หลอดเลือดแดงเลี้ยงหัวใจ (Coronary)',
    nameEn: 'Left & Right Coronary Arteries',
    ta2Latin: 'Arteriae coronariae',
    category: 'coronary',
    bloodType: 'oxygenated',
    nodes: [
      'Right coronary artery',
      'Left coronary artery',
      'Anterior interventricular artery',
      'Circumflex artery of heart',
    ],
    descriptionTh: 'แตกแขนงจากโคนเอออร์ตาเหนือลิ้นเอออร์ติก เพื่อนำเลือดแดงไปเลี้ยงกล้ามเนื้อหัวใจโดยตรง (ถ้าตีบตันจะเกิดกล้ามเนื้อหัวใจขาดเลือด)',
  },
  {
    id: 'cardiac_veins',
    labelTh: 'หลอดเลือดดำผิวหัวใจ',
    nameEn: 'Great & Middle Cardiac Veins',
    ta2Latin: 'Venae cordis',
    category: 'coronary',
    bloodType: 'deoxygenated',
    nodes: ['Great cardiac vein', 'Middle cardiac vein', 'Inferior vein of left ventricle'],
    descriptionTh: 'ระบายเลือดดำจากกล้ามเนื้อหัวใจกลับเข้าสู่แอ่งเลือดดำหัวใจ (Coronary sinus)',
  },
];

export const HEART_FLOW_STEPS: HeartFlowStep[] = [
  {
    step: 1,
    titleTh: 'เลือดดำเข้าสู่หัวใจ (SVC & IVC)',
    subtitleTh: 'Inflow • เลือดดำ (O₂ ต่ำ)',
    bloodType: 'deoxygenated',
    highlightNodes: ['Superior vena cava', 'Inferior vena cava (thoracic part)', 'Coronary sinus'],
    recommendedMode: 'full',
    descriptionTh: 'เลือดดำจากส่วนบน (SVC), ส่วนล่าง (IVC) และจากกล้ามเนื้อหัวใจ (Coronary sinus) ไหลกลับเข้าสู่หัวใจด้านขวา',
  },
  {
    step: 2,
    titleTh: 'หัวใจห้องบนขวา (Right Atrium)',
    subtitleTh: 'Chamber 1 • เลือดดำ',
    bloodType: 'deoxygenated',
    highlightNodes: ['Right atrium'],
    recommendedMode: 'full',
    descriptionTh: 'ห้องบนขวาเป็นจุดรับเลือดดำทั้งหมด ก่อนบีบส่งลงไปทางลิ้นไตรคัสปิด',
  },
  {
    step: 3,
    titleTh: 'ผ่านลิ้นไตรคัสปิด (Tricuspid Valve)',
    subtitleTh: 'Valve 1 • กั้นบนขวา–ล่างขวา',
    bloodType: 'valve',
    highlightNodes: [
      'Inferior leaflet of right atrioventricular valve',
      'Septal leaflet of right atrioventricular valve',
    ],
    recommendedMode: 'cutaway',
    descriptionTh: 'ลิ้นไตรคัสปิดเปิดให้เลือดดำไหลลงสู่ห้องล่างขวา และปิดสนิทกันไหลย้อนขณะบีบตัว',
  },
  {
    step: 4,
    titleTh: 'หัวใจห้องล่างขวา (Right Ventricle)',
    subtitleTh: 'Chamber 2 • เลือดดำ',
    bloodType: 'deoxygenated',
    highlightNodes: ['Right ventricle'],
    recommendedMode: 'full',
    descriptionTh: 'บีบตัวส่งเลือดดำออกจากหัวใจขึ้นสู่หลอดเลือดแดงปอด (Pulmonary trunk)',
  },
  {
    step: 5,
    titleTh: 'ผ่านลิ้นพัลโมนารี → หลอดเลือดแดงปอด',
    subtitleTh: 'Valve 2 + Outflow • ส่งไปฟอกที่ปอด',
    bloodType: 'deoxygenated',
    highlightNodes: [
      'Anterior semilunar leaflet of pulmonary valve',
      'Right semilunar leaflet of pulmonary valve',
      'Left semilunar leaflet of pulmonary valve',
      'Pulmonary trunk',
      'Right pulmonary artery',
      'Left pulmonary artery',
    ],
    recommendedMode: 'cutaway',
    descriptionTh: 'เลือดดำผ่านลิ้นพัลโมนารีเข้าสู่ Pulmonary trunk แยกซ้าย-ขวาไปแลกเปลี่ยนก๊าซ CO₂/O₂ ที่ปอดทั้งสองข้าง',
  },
  {
    step: 6,
    titleTh: 'เลือดแดงกลับทางหลอดเลือดดำปอดทั้ง 4 เส้น',
    subtitleTh: 'Inflow • เลือดแดง (O₂ สูง)',
    bloodType: 'oxygenated',
    highlightNodes: [
      'Right superior pulmonary vein',
      'Right inferior pulmonary vein',
      'Left superior pulmonary vein',
      'Left inferior pulmonary vein',
    ],
    recommendedMode: 'vessels',
    descriptionTh: 'หลังฟอกที่ปอด เลือดแดง (O₂ สูง) ไหลกลับเข้าสู่หัวใจห้องบนซ้ายผ่านหลอดเลือดดำปอดข้างละ 2 เส้น',
  },
  {
    step: 7,
    titleTh: 'หัวใจห้องบนซ้าย (Left Atrium)',
    subtitleTh: 'Chamber 3 • เลือดแดง',
    bloodType: 'oxygenated',
    highlightNodes: ['Left atrium'],
    recommendedMode: 'full',
    descriptionTh: 'รับเลือดแดงจากปอดทั้ง 2 ข้าง แล้วส่งต่อลงสู่ห้องล่างซ้ายผ่านลิ้นไมทรัล',
  },
  {
    step: 8,
    titleTh: 'ผ่านลิ้นไมทรัล (Mitral Valve)',
    subtitleTh: 'Valve 3 • กั้นบนซ้าย–ล่างซ้าย',
    bloodType: 'valve',
    highlightNodes: [
      'Posterior leaflet of left atrioventricular valve',
      'Inferior papillary muscle of left ventricle',
    ],
    recommendedMode: 'cutaway',
    descriptionTh: 'ลิ้นไมทรัล (ไบคัสปิด) เปิดรับเลือดแดงลงสู่ห้องล่างซ้าย และปิดแน่นเพื่อกันเลือดแรงดันสูงไหลย้อน',
  },
  {
    step: 9,
    titleTh: 'หัวใจห้องล่างซ้าย (Left Ventricle)',
    subtitleTh: 'Chamber 4 • ผนังหนาที่สุด',
    bloodType: 'oxygenated',
    highlightNodes: ['Left ventricle'],
    recommendedMode: 'full',
    descriptionTh: 'ห้องที่มีกล้ามเนื้อหนาและแรงบีบสูงที่สุด เพื่อสูบฉีดเลือดแดงไปเลี้ยงทุกส่วนทั่วร่างกาย',
  },
  {
    step: 10,
    titleTh: 'ผ่านลิ้นเอออร์ติก → เอออร์ตา (Aorta)',
    subtitleTh: 'Valve 4 + Outflow • ส่งเลี้ยงทั่วร่างกาย',
    bloodType: 'oxygenated',
    highlightNodes: [
      'Right coronary leaflet',
      'Left coronary leaflet',
      'Non-coronary leaflet',
      'Ascending aorta',
      'Aortic arch',
    ],
    recommendedMode: 'cutaway',
    descriptionTh: 'เลือดแดงพุ่งผ่านลิ้นเอออร์ติกเข้าสู่ Ascending aorta และ Aortic arch ไปเลี้ยงสมอง อวัยวะภายใน แขน และขาครบวงจร!',
  },
];
