import { BodySystem } from '../types/anatomy';
import { HeartSliceAxis } from './heartGuideData';

export type DeepGuideId = 'off' | 'brain' | 'respiratory' | 'digestive';

export interface OrganGuideItem {
  id: string;
  labelTh: string;
  ta2Latin: string;
  meshFile: string;
  nodes: string[];
  colorHex: string;
  descriptionTh: string;
}

export interface OrganGuideStep {
  step: number;
  titleTh: string;
  descriptionTh: string;
  highlightNodes: Array<{ meshFile: string; node: string }>;
}

export interface OrganDeepGuide {
  id: Exclude<DeepGuideId, 'off'>;
  titleTh: string;
  subtitleTh: string;
  accentColor: string;
  visibleSystems: BodySystem[];
  // Mesh files and path/node filter defining all structures kept visible inside this explorer
  meshFiles: string[];
  supportsSlice: boolean;
  defaultSliceAxis: HeartSliceAxis;
  defaultSliceProgress: number;
  items: OrganGuideItem[];
  tourSteps: OrganGuideStep[];
}

export const ORGAN_DEEP_GUIDES: Record<Exclude<DeepGuideId, 'off'>, OrganDeepGuide> = {
  brain: {
    id: 'brain',
    titleTh: 'ผ่าสำรวจสมองเจาะลึก 3D',
    subtitleTh: 'เปลือกสมอง • ซีรีเบลลัม • ระบบโพรงสมอง • ก้านสมอง',
    accentColor: '#a855f7',
    visibleSystems: ['nervous', 'internal'],
    meshFiles: ['nervous_male.glb', 'endocrine_male.glb'],
    supportsSlice: true,
    defaultSliceAxis: 'sagittal',
    defaultSliceProgress: 0.48,
    items: [
      {
        id: 'corpus_callosum',
        labelTh: 'คอร์ปัสแคลโลซัม (Corpus Callosum)',
        ta2Latin: 'Corpus callosum',
        meshFile: 'nervous_male.glb',
        nodes: ['Corpus callosum'],
        colorHex: '#f5e6cf',
        descriptionTh: 'มัดใยประสาทสีขาวขนาดใหญ่ที่เชื่อมสมองซีกซ้ายและซีกขวาเข้าด้วยกัน ทำให้แลกเปลี่ยนข้อมูล ความจำ และคำสั่งเคลื่อนไหวประสานกันอย่างฉับไว',
      },
      {
        id: 'thalamus',
        labelTh: 'ทาลามัส (Thalamus)',
        ta2Latin: 'Thalamus',
        meshFile: 'nervous_male.glb',
        nodes: ['Thalamus.l', 'Thalamus.r'],
        colorHex: '#f59e0b',
        descriptionTh: 'สถานีถ่ายทอดสัญญาณประสาทรับความรู้สึก (Relay Station) ก่อนส่งไปยังเปลือกสมอง ยกเว้นกลิ่น ทำหน้าที่คัดกรองข้อมูลการมองเห็น การได้ยิน และสัมผัส',
      },
      {
        id: 'hypothalamus',
        labelTh: 'ไฮโปทาลามัส (Hypothalamus)',
        ta2Latin: 'Hypothalamus',
        meshFile: 'nervous_male.glb',
        nodes: ['Hypothalamus'],
        colorHex: '#ec4899',
        descriptionTh: 'ศูนย์ควบคุมภาวะสมดุลภายในร่างกาย (Homeostasis) ทั้งอุณหภูมิ ความหิว ความกระหาย วงจรการนอนหลับ และสั่งการต่อมใต้สมอง',
      },
      {
        id: 'hippocampus',
        labelTh: 'ฮิปโปแคมปัส (Hippocampus)',
        ta2Latin: 'Hippocampus',
        meshFile: 'nervous_male.glb',
        nodes: ['Hippocampus.l', 'Hippocampus.r', 'Hippocampal commissure'],
        colorHex: '#10b981',
        descriptionTh: 'ศูนย์กลางการแปลงความจำระยะสั้นเป็นความจำระยะยาวและการจดจำตำแหน่ง/ทิศทาง (เสียหายได้ง่ายในโรคอัลไซเมอร์)',
      },
      {
        id: 'ventricles',
        labelTh: 'โพรงสมองทั้ง 4 (Ventricular System)',
        ta2Latin: 'Ventriculi encephali',
        meshFile: 'nervous_male.glb',
        nodes: ['Lateral ventricle.l', 'Lateral ventricle.r', 'Third ventricle', 'Fourth ventricle', 'Aqueduct of midbrain'],
        colorHex: '#38bdf8',
        descriptionTh: 'โพรงที่บรรจุน้ำเลี้ยงสมองและไขสันหลัง (CSF) ช่วยลดแรงกระแทก ลำเลียงสารอาหาร และระบายของเสียออกจากเนื้อสมอง',
      },
      {
        id: 'brainstem',
        labelTh: 'ก้านสมอง (Midbrain • Pons • Medulla)',
        ta2Latin: 'Truncus encephali',
        meshFile: 'nervous_male.glb',
        nodes: ['Midbrain.l', 'Midbrain.r', 'Pons.l', 'Pons.r', 'Medulla oblongata.l', 'Medulla oblongata.r'],
        colorHex: '#fb7185',
        descriptionTh: 'ควบคุมสัญญาณชีพพื้นฐานที่สำคัญที่สุด ได้แก่ จังหวะการหายใจ การเต้นของหัวใจ ความดันโลหิต และการกลืน',
      },
      {
        id: 'pituitary_pineal',
        labelTh: 'ต่อมใต้สมอง & ต่อมไพเนียล',
        ta2Latin: 'Hypophysis / Glandula pinealis',
        meshFile: 'endocrine_male.glb',
        nodes: ['Adenohypophysis', 'Neurohypophysis', 'Pineal gland'],
        colorHex: '#facc15',
        descriptionTh: 'ต่อมไร้ท่อหลักใต้สมองและด้านหลังสมองส่วนกลาง ทำหน้าที่หลั่งฮอร์โมนควบคุมระบบต่อมไร้ท่อทั้งหมดและฮอร์โมนเมลาโทนินควบคุมการนอน',
      },
      {
        id: 'cerebellum_peduncle',
        labelTh: 'ก้านสมองน้อย (Cerebellum)',
        ta2Latin: 'Cerebellum',
        meshFile: 'nervous_male.glb',
        nodes: ['Lingula of cerebellum', 'Superior cerebellar peduncle.l', 'Superior cerebellar peduncle.r'],
        colorHex: '#c084fc',
        descriptionTh: 'ประสานการทรงตัว ความแม่นยำ และความคล่องแคล่วของกล้ามเนื้อขณะยืน เดิน วิ่ง หรือทำงานละเอียด',
      },
    ],
    tourSteps: [
      {
        step: 1,
        titleTh: 'คอร์ปัสแคลโลซัม: สะพานเชื่อมสองซีกสมอง',
        descriptionTh: 'ใยประสาทสีขาวเชื่อมสมองซ้าย-ขวาให้ทำงานร่วมกัน',
        highlightNodes: [{ meshFile: 'nervous_male.glb', node: 'Corpus callosum' }],
      },
      {
        step: 2,
        titleTh: 'ทาลามัส: ชุมสายรับความรู้สึก',
        descriptionTh: 'รับและคัดกรองข้อมูลประสาทสัมผัสก่อนส่งขึ้นสู่เปลือกสมอง',
        highlightNodes: [
          { meshFile: 'nervous_male.glb', node: 'Thalamus.l' },
          { meshFile: 'nervous_male.glb', node: 'Thalamus.r' },
        ],
      },
      {
        step: 3,
        titleTh: 'ไฮโปทาลามัส & ต่อมใต้สมอง',
        descriptionTh: 'ควบคุมอุณหภูมิ ความหิว การนอน และสั่งการฮอร์โมนทั่วร่างกาย',
        highlightNodes: [
          { meshFile: 'nervous_male.glb', node: 'Hypothalamus' },
          { meshFile: 'endocrine_male.glb', node: 'Adenohypophysis' },
          { meshFile: 'endocrine_male.glb', node: 'Neurohypophysis' },
        ],
      },
      {
        step: 4,
        titleTh: 'ฮิปโปแคมปัส: ศูนย์ความจำ',
        descriptionTh: 'บันทึกความจำระยะยาวและการจดจำพื้นที่รอบตัว',
        highlightNodes: [
          { meshFile: 'nervous_male.glb', node: 'Hippocampus.l' },
          { meshFile: 'nervous_male.glb', node: 'Hippocampus.r' },
        ],
      },
      {
        step: 5,
        titleTh: 'โพรงสมองและน้ำเลี้ยง CSF',
        descriptionTh: 'โพรงข้าง → โพรงที่ 3 → ท่อสมองกลาง → โพรงที่ 4',
        highlightNodes: [
          { meshFile: 'nervous_male.glb', node: 'Lateral ventricle.l' },
          { meshFile: 'nervous_male.glb', node: 'Lateral ventricle.r' },
          { meshFile: 'nervous_male.glb', node: 'Third ventricle' },
          { meshFile: 'nervous_male.glb', node: 'Fourth ventricle' },
        ],
      },
      {
        step: 6,
        titleTh: 'ก้านสมอง: ศูนย์ควบคุมสัญญาณชีพ',
        descriptionTh: 'ควบคุมการหายใจ อัตราการเต้นหัวใจ และรีเฟล็กซ์การกลืน',
        highlightNodes: [
          { meshFile: 'nervous_male.glb', node: 'Midbrain.l' },
          { meshFile: 'nervous_male.glb', node: 'Midbrain.r' },
          { meshFile: 'nervous_male.glb', node: 'Pons.l' },
          { meshFile: 'nervous_male.glb', node: 'Pons.r' },
          { meshFile: 'nervous_male.glb', node: 'Medulla oblongata.l' },
          { meshFile: 'nervous_male.glb', node: 'Medulla oblongata.r' },
        ],
      },
    ],
  },

  respiratory: {
    id: 'respiratory',
    titleTh: 'สำรวจปอดและทางเดินหายใจ 3D',
    subtitleTh: 'หลอดลม • แขนงหลอดลม • ปอดขวา 3 กลีบ • ปอดซ้าย 2 กลีบ',
    accentColor: '#06b6d4',
    visibleSystems: ['internal', 'muscular'],
    meshFiles: ['respiratory_male.glb', 'muscular_male.glb'],
    supportsSlice: true,
    defaultSliceAxis: 'coronal',
    defaultSliceProgress: 0.42,
    items: [
      {
        id: 'trachea',
        labelTh: 'หลอดลม (Trachea)',
        ta2Latin: 'Trachea',
        meshFile: 'respiratory_male.glb',
        nodes: ['Trachea'],
        colorHex: '#38bdf8',
        descriptionTh: 'ท่ออากาศที่มีวงกระดูกอ่อนรูปตัว C ป้องกันไม่ให้แฟบขณะหายใจเข้า นำอากาศจากกล่องเสียงลงสู่หลอดลมใหญ่ซ้าย-ขวา',
      },
      {
        id: 'main_bronchi',
        labelTh: 'หลอดลมใหญ่ซ้าย-ขวา (Main Bronchi)',
        ta2Latin: 'Bronchi principales',
        meshFile: 'respiratory_male.glb',
        nodes: ['Right main bronchus', 'Left main bronchus', 'Intermediate bronchus.r'],
        colorHex: '#0ea5e9',
        descriptionTh: 'หลอดลมใหญ่ข้างขวากว้าง สั้น และตั้งชันกว่าข้างซ้าย จึงเป็นตำแหน่งที่สิ่งแปลกปลอมสำลักตกลงไปได้บ่อยกว่า',
      },
      {
        id: 'right_lung',
        labelTh: 'ปอดขวา 3 กลีบ (Right Lung)',
        ta2Latin: 'Pulmo dexter',
        meshFile: 'respiratory_male.glb',
        nodes: ['Superior lobe of right lung', 'Middle lobe of right lung', 'Inferior lobe of right lung'],
        colorHex: '#f472b6',
        descriptionTh: 'ปอดขวาแบ่งเป็น 3 กลีบ (บน–กลาง–ล่าง) มีขนาดใหญ่และกว้างกว่าปอดซ้ายเล็กน้อย แต่อยู่สูงกว่าเล็กน้อยเนื่องจากตับอยู่ด้านล่าง',
      },
      {
        id: 'left_lung',
        labelTh: 'ปอดซ้าย 2 กลีบ (Left Lung)',
        ta2Latin: 'Pulmo sinister',
        meshFile: 'respiratory_male.glb',
        nodes: ['Superior lobe of left lung', 'Inferior lobe of left lung'],
        colorHex: '#fb7185',
        descriptionTh: 'ปอดซ้ายแบ่งเพียง 2 กลีบ (บน–ล่าง) และมีรอยเว้าหัวใจ (Cardiac notch) เพื่อให้พื้นที่สำหรับหัวใจที่เอียงมาทางซ้าย',
      },
      {
        id: 'lobar_bronchi',
        labelTh: 'แขนงหลอดลมกลีบ (Lobar Bronchi)',
        ta2Latin: 'Bronchi lobares',
        meshFile: 'respiratory_male.glb',
        nodes: [
          'Right superior lobar bronchus',
          'Middle lobar bronchus.r',
          'Right inferior lobar bronchus',
          'Left superior lobar bronchus',
          'Left inferior lobar bronchus',
        ],
        colorHex: '#22d3ee',
        descriptionTh: 'แตกแขนงจากหลอดลมใหญ่ไปยังแต่ละกลีบปอด (ขวา 3 แขนง ซ้าย 2 แขนง) ก่อนแยกเป็นหลอดลมย่อยระดับเซกเมนต์',
      },
      {
        id: 'diaphragm_resp',
        labelTh: 'กล้ามเนื้อกระบังลม (Diaphragm)',
        ta2Latin: 'Diaphragma',
        meshFile: 'muscular_male.glb',
        nodes: ['Diaphragm'],
        colorHex: '#d97706',
        descriptionTh: 'กล้ามเนื้อหายใจหลักรูปโดมกั้นช่องอกกับช่องท้อง หดตัวเคลื่อนลงล่างเมื่อหายใจเข้าเพื่อให้ปอดขยายตัวรับอากาศ',
      },
    ],
    tourSteps: [
      {
        step: 1,
        titleTh: 'อากาศไหลผ่านหลอดลม (Trachea)',
        descriptionTh: 'อากาศที่กรองและอุ่นแล้วเดินทางลงท่อหลอดลมรูปวงแหวนกระดูกอ่อน',
        highlightNodes: [{ meshFile: 'respiratory_male.glb', node: 'Trachea' }],
      },
      {
        step: 2,
        titleTh: 'แยกเข้าสู่หลอดลมใหญ่ซ้าย-ขวา',
        descriptionTh: 'สังเกตหลอดลมขวาที่ชันและกว้างกว่าหลอดลมซ้าย',
        highlightNodes: [
          { meshFile: 'respiratory_male.glb', node: 'Right main bronchus' },
          { meshFile: 'respiratory_male.glb', node: 'Left main bronchus' },
        ],
      },
      {
        step: 3,
        titleTh: 'กระจายสู่แขนงหลอดลมกลีบปอด',
        descriptionTh: 'ขวาแยก 3 กลีบ • ซ้ายแยก 2 กลีบ เพื่อแลกเปลี่ยนก๊าซที่ถุงลม',
        highlightNodes: [
          { meshFile: 'respiratory_male.glb', node: 'Right superior lobar bronchus' },
          { meshFile: 'respiratory_male.glb', node: 'Middle lobar bronchus.r' },
          { meshFile: 'respiratory_male.glb', node: 'Right inferior lobar bronchus' },
          { meshFile: 'respiratory_male.glb', node: 'Left superior lobar bronchus' },
          { meshFile: 'respiratory_male.glb', node: 'Left inferior lobar bronchus' },
        ],
      },
      {
        step: 4,
        titleTh: 'ปอดขวา 3 กลีบ (Superior/Middle/Inferior)',
        descriptionTh: 'เนื้อปอดขวาที่มีความจุอากาศสูงกว่าเล็กน้อย',
        highlightNodes: [
          { meshFile: 'respiratory_male.glb', node: 'Superior lobe of right lung' },
          { meshFile: 'respiratory_male.glb', node: 'Middle lobe of right lung' },
          { meshFile: 'respiratory_male.glb', node: 'Inferior lobe of right lung' },
        ],
      },
      {
        step: 5,
        titleTh: 'ปอดซ้าย 2 กลีบ + กระบังลมช่วยสูดอากาศ',
        descriptionTh: 'กระบังลมหดตัวแบนราบสร้างแรงดันลบดึงอากาศเข้าปอด',
        highlightNodes: [
          { meshFile: 'respiratory_male.glb', node: 'Superior lobe of left lung' },
          { meshFile: 'respiratory_male.glb', node: 'Inferior lobe of left lung' },
          { meshFile: 'muscular_male.glb', node: 'Diaphragm' },
        ],
      },
    ],
  },

  digestive: {
    id: 'digestive',
    titleTh: 'สำรวจเส้นทางเดินอาหาร 3D',
    subtitleTh: 'หลอดอาหาร • กระเพาะ • ตับ • ตับอ่อน • ลำไส้เล็ก-ใหญ่ • ไส้ติ่ง',
    accentColor: '#f59e0b',
    visibleSystems: ['internal'],
    meshFiles: ['digestive_male.glb'],
    supportsSlice: false,
    defaultSliceAxis: 'coronal',
    defaultSliceProgress: 0,
    items: [
      {
        id: 'oesophagus',
        labelTh: 'หลอดอาหาร (Esophagus)',
        ta2Latin: 'Oesophagus',
        meshFile: 'digestive_male.glb',
        nodes: ['Oesophagus'],
        colorHex: '#fb923c',
        descriptionTh: 'ท่อกล้ามเนื้อยาว ~25 ซม. ใช้คลื่นการบีบตัว (Peristalsis) ลำเลียงอาหารจากคอหอยผ่านกระบังลมลงสู่กระเพาะอาหาร',
      },
      {
        id: 'stomach',
        labelTh: 'กระเพาะอาหาร (Stomach)',
        ta2Latin: 'Gaster',
        meshFile: 'digestive_male.glb',
        nodes: ['Stomach'],
        colorHex: '#f43f5e',
        descriptionTh: 'หลั่งกรดเกลือ (HCl) และเอนไซม์ Pepsin เพื่อคลุกเคล้าและย่อยโปรตีนเบื้องต้นให้เป็นไคม์ (Chyme)',
      },
      {
        id: 'liver_gb',
        labelTh: 'ตับ ถุงน้ำดี และท่อน้ำดี',
        ta2Latin: 'Hepar / Vesica biliaris',
        meshFile: 'digestive_male.glb',
        nodes: ['Liver', 'Gallbladder', 'Bile duct'],
        colorHex: '#b45309',
        descriptionTh: 'ตับสร้างน้ำดีเก็บไว้ที่ถุงน้ำดี แล้วส่งผ่านท่อน้ำดีเข้าสู่ลำไส้เล็กส่วนต้นเพื่อแตกตัวไขมัน พร้อมขจัดสารพิษในเลือด',
      },
      {
        id: 'pancreas',
        labelTh: 'ตับอ่อนและท่อตับอ่อน',
        ta2Latin: 'Pancreas',
        meshFile: 'digestive_male.glb',
        nodes: ['Pancreas', 'Pancreatic duct', 'Accessory pancreatic duct'],
        colorHex: '#facc15',
        descriptionTh: 'สร้างเอนไซม์ย่อยสารอาหารทั้งคาร์โบไฮเดรต โปรตีน ไขมัน และหลั่งฮอร์โมนอินซูลิน-กลูคากอนคุมน้ำตาลในเลือด',
      },
      {
        id: 'small_intestine',
        labelTh: 'ลำไส้เล็ก (Duodenum • Jejunum)',
        ta2Latin: 'Intestinum tenue',
        meshFile: 'digestive_male.glb',
        nodes: ['Duodenum', 'Jejunum'],
        colorHex: '#f97316',
        descriptionTh: 'พื้นที่ย่อยและดูดซึมสารอาหารหลักของร่างกายมากที่สุดถึง 90% ด้วยผิววิลไล (Villi) นับล้านปุ่ม',
      },
      {
        id: 'appendix',
        labelTh: 'ไส้ติ่ง (Vermiform Appendix)',
        ta2Latin: 'Appendix vermiformis',
        meshFile: 'digestive_male.glb',
        nodes: ['Vermiform appendix'],
        colorHex: '#ef4444',
        descriptionTh: 'ติ่งเนื้อขนาดเล็กบริเวณท้องน้อยด้านขวา มีเนื้อเยื่อน้ำเหลืองช่วยสะสมแบคทีเรียดีและภูมิคุ้มกันลำไส้',
      },
      {
        id: 'colon',
        labelTh: 'ลำไส้ใหญ่ (Colon)',
        ta2Latin: 'Colon',
        meshFile: 'digestive_male.glb',
        nodes: ['Ascending colon', 'Transverse colon', 'Descending colon', 'Sigmoid colon'],
        colorHex: '#a16207',
        descriptionTh: 'ดูดซึมน้ำ เกลือแร่ และวิตามิน K กลับเข้าสู่ร่างกาย พร้อมรวมกากอาหารเป็นอุจจาระ',
      },
    ],
    tourSteps: [
      {
        step: 1,
        titleTh: 'หลอดอาหาร (Esophagus)',
        descriptionTh: 'บีบตัวส่งก้อนอาหารลงสู่กระเพาะอาหาร',
        highlightNodes: [{ meshFile: 'digestive_male.glb', node: 'Oesophagus' }],
      },
      {
        step: 2,
        titleTh: 'กระเพาะอาหาร (Stomach)',
        descriptionTh: 'คลุกเคล้าอาหารด้วยกรดและเอนไซม์ย่อยโปรตีน',
        highlightNodes: [{ meshFile: 'digestive_male.glb', node: 'Stomach' }],
      },
      {
        step: 3,
        titleTh: 'ตับ ถุงน้ำดี & ตับอ่อน (อวัยวะช่วยย่อย)',
        descriptionTh: 'ส่งน้ำดีและน้ำย่อยจากตับอ่อนลงสู่ลำไส้เล็กส่วนต้น (Duodenum)',
        highlightNodes: [
          { meshFile: 'digestive_male.glb', node: 'Liver' },
          { meshFile: 'digestive_male.glb', node: 'Gallbladder' },
          { meshFile: 'digestive_male.glb', node: 'Bile duct' },
          { meshFile: 'digestive_male.glb', node: 'Pancreas' },
        ],
      },
      {
        step: 4,
        titleTh: 'ลำไส้เล็ก (ดูดซึมสารอาหารหลัก)',
        descriptionTh: 'ดูดซึมคาร์โบไฮเดรต โปรตีน ไขมัน วิตามิน และแร่ธาตุ',
        highlightNodes: [
          { meshFile: 'digestive_male.glb', node: 'Duodenum' },
          { meshFile: 'digestive_male.glb', node: 'Jejunum' },
        ],
      },
      {
        step: 5,
        titleTh: 'ไส้ติ่ง (บริเวณท้องน้อยขวา)',
        descriptionTh: 'จุดเริ่มต้นติดกับกระพุ้งลำไส้ใหญ่ (Cecum)',
        highlightNodes: [{ meshFile: 'digestive_male.glb', node: 'Vermiform appendix' }],
      },
      {
        step: 6,
        titleTh: 'ลำไส้ใหญ่ 4 ส่วน (ดูดซึมน้ำกลับ)',
        descriptionTh: 'ขึ้น → ขวาง → ลง → รูปตัว S ก่อนขับถ่ายออก',
        highlightNodes: [
          { meshFile: 'digestive_male.glb', node: 'Ascending colon' },
          { meshFile: 'digestive_male.glb', node: 'Transverse colon' },
          { meshFile: 'digestive_male.glb', node: 'Descending colon' },
          { meshFile: 'digestive_male.glb', node: 'Sigmoid colon' },
        ],
      },
    ],
  },
};

export function getDeepGuideForPartId(partId: string): Exclude<DeepGuideId, 'off'> | null {
  if (partId === 'brain') return 'brain';
  if (partId === 'lungs' || partId === 'trachea') return 'respiratory';
  if (
    partId === 'stomach' ||
    partId === 'liver' ||
    partId === 'pancreas' ||
    partId === 'intestines' ||
    partId === 'appendix' ||
    partId === 'esophagus'
  ) {
    return 'digestive';
  }
  return null;
}
