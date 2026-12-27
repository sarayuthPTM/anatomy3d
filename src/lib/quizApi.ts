import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ManagedQuizQuestion,
  QuizAnswerDetail,
  QuizBundle,
  QuizScoreRecord,
  QuizSettings,
  SiteSettings,
} from '../types/anatomy';
import { quizQuestions as legacySeedQuestions } from '../data/anatomyData';
import {
  db,
  FIREBASE_CONSOLE_URL,
  FIRESTORE_ENABLE_URL,
  isFirebaseConfigured,
} from './firebaseClient';
import { trackFeatureEvent } from './analyticsApi';

export const SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/1vuuUtCCO-apu0otcVXkKsIEuZnSEL0i82OYityS1nXU/edit?gid=0#gid=0';
export const APPS_SCRIPT_PROJECT_URL =
  'https://script.google.com/u/0/home/projects/1COs_f83sDhnwWQSRxknSSKm4nr3msezJ8JUoSxe9VssKkE8zsL4wzFXU/edit';
export { FIREBASE_CONSOLE_URL, FIRESTORE_ENABLE_URL };

const STORAGE_KEY_URL = 'anatomy3d_gas_webapp_url';
const STORAGE_KEY_QUESTIONS = 'anatomy3d_local_questions';
const STORAGE_KEY_SETTINGS = 'anatomy3d_local_settings';
const STORAGE_KEY_SCORES = 'anatomy3d_local_scores';
const STORAGE_KEY_LOCAL_PIN = 'anatomy3d_local_admin_pin';
const STORAGE_KEY_SITE = 'anatomy3d_local_site_settings';

const OLD_BROKEN_GAS_URL =
  'https://script.google.com/macros/s/AKfycbx0iApyEfj7yOf8xHay_q4k-LLokzHUXRqNsDBN9bNo0aIbHnKDDY2qYRYtOUznObqBDA/exec';

export const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbxYOrJrkShb6GADA7ZQ4ABLUFx9mzNivoYZSrjBUelnLvCZF6zeGUK-iyAnBBHmg7iIMw/exec';

const ENV_GAS_URL =
  (import.meta.env.VITE_QUIZ_API_URL as string | undefined) || DEFAULT_GAS_WEBAPP_URL;

// Firestore collection & doc references
const COL_QUESTIONS = 'questions';
const COL_SCORES = 'scores';
const DOC_QUIZ_CONFIG = ['config', 'quiz'] as const;
const DOC_ADMIN_CONFIG = ['config', 'admin'] as const;
const DOC_SITE_CONFIG = ['config', 'site'] as const;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteTitle: '3D Anatomy Studio',
  siteBadge: 'เพื่อการสอน',
  siteSubtitle: 'ระบบกายวิภาคศาสตร์ 3 มิติ • ละเอียด ครบ 6 ระบบอวัยวะ',
  schoolName: '',
  teacherName: '',
  contactText: '',
  announcementText: '',
  footerText: 'พัฒนาเว็บไซต์โดย ว่าที่ ร.ต.ศรายุทธ พงค์ทองเมือง (ใช้ Antigravity ในการเขียนโค้ด) • ตรวจสอบความถูกต้องของเนื้อหากายวิภาคของร่างกายทั้งหมดโดย นางสาวเจตินาร์ นายนุ้ย',
  fontFamily: 'Prompt',
  fontScale: 'normal',
  primaryColor: '#1E3A8A',
  showAnnouncement: false,
};

export const DEFAULT_QUIZ_SETTINGS: QuizSettings = {
  quizTitle: 'แบบทดสอบกายวิภาคศาสตร์ 3D',
  welcomeMessage:
    'เลือกคำตอบที่ถูกต้องที่สุดภายในเวลาที่กำหนด หลังตอบสามารถกดซูมดูตำแหน่งอวัยวะบนโมเดล 3D ได้จริง',
  timerMode: 'per_question',
  timePerQuestionSec: 25,
  totalTimeSec: 300,
  shuffleQuestions: true,
  shuffleOptions: true,
  requireStudentInfo: true,
  showExplanation: true,
  questionLimit: 0,
  passPercentage: 60,
  isQuizOpen: true,
};

async function sha256Hex(text: string): Promise<string> {
  const clean = text.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`anatomy3d::${clean}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return clean;
}

function formatFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code || '';
  if (
    code === 'permission-denied' ||
    raw.includes('Cloud Firestore API has not been used') ||
    raw.includes('firestore.googleapis.com') ||
    code === 'failed-precondition' ||
    code === 'not-found'
  ) {
    return 'ยังไม่ได้เปิดใช้งานฐานข้อมูล Firestore ใน Firebase Console (กดเปิดที่แท็บ เชื่อมต่อฐานข้อมูล แล้วลองอีกครั้ง)';
  }
  return raw;
}

export function getDefaultSeedQuestions(): ManagedQuizQuestion[] {
  const letters = ['A', 'B', 'C', 'D'] as const;
  const converted: ManagedQuizQuestion[] = legacySeedQuestions.map((q, idx) => {
    const correctIdx = Math.max(
      0,
      q.optionsTh.findIndex((o) => o.id === q.targetOrganId)
    );
    return {
      id: q.id,
      questionTh: q.questionTh,
      optionA: q.optionsTh[0]?.label || '',
      optionB: q.optionsTh[1]?.label || '',
      optionC: q.optionsTh[2]?.label || '',
      optionD: q.optionsTh[3]?.label || '',
      correctOption: letters[correctIdx] || 'A',
      targetOrganId: q.targetOrganId,
      gender: 'both',
      difficulty: idx % 3 === 0 ? 'easy' : 'medium',
      timeLimitSec: 0,
      explanationTh: q.explanationTh,
      funFactTh: q.funFactTh || '',
      active: true,
      order: idx + 1,
    };
  });

  converted.push(
    {
      id: 'q7',
      questionTh:
        'อวัยวะสืบพันธุ์เพศหญิงส่วนใดที่เป็นตำแหน่งหลักในการเกิดการปฏิสนธิระหว่างเซลล์ไข่กับอสุจิ?',
      optionA: 'มดลูก (Uterus)',
      optionB: 'ท่อนำไข่ (Fallopian Tube / Ampulla)',
      optionC: 'ปากมดลูก (Cervix)',
      optionD: 'ช่องคลอด (Vagina)',
      correctOption: 'B',
      targetOrganId: 'uterus',
      gender: 'female',
      difficulty: 'medium',
      timeLimitSec: 0,
      explanationTh:
        'ถูกต้อง! การปฏิสนธิมักเกิดขึ้นที่ส่วน Ampulla ของท่อนำไข่ (Fallopian Tube) จากนั้นตัวอ่อนจะเคลื่อนที่ไปฝังตัวที่เยื่อบุโพรงมดลูก',
      funFactTh: 'ขณะตั้งครรภ์ มดลูกสามารถขยายความจุได้มากกว่า 500 เท่าของขนาดปกติ!',
      active: true,
      order: converted.length + 1,
    },
    {
      id: 'q8',
      questionTh: 'ฮอร์โมนใดทำหน้าที่กระตุ้นการสร้างน้ำนมในต่อมน้ำนม (Mammary Glands) ของเพศหญิง?',
      optionA: 'อินซูลิน (Insulin)',
      optionB: 'โพรแลกติน (Prolactin)',
      optionC: 'เทสโทสเตอโรน (Testosterone)',
      optionD: 'อะดรีนาลีน (Adrenaline)',
      correctOption: 'B',
      targetOrganId: 'mammary',
      gender: 'female',
      difficulty: 'hard',
      timeLimitSec: 0,
      explanationTh:
        'ถูกต้อง! ฮอร์โมนโพรแลกติน (Prolactin) กระตุ้นการสร้างน้ำนม ส่วนออกซิโทซิน (Oxytocin) กระตุ้นการหลั่งน้ำนม',
      funFactTh: 'น้ำนมเหลืองหยดแรก (Colostrum) อุดมด้วยภูมิคุ้มกัน IgA สำหรับทารกแรกเกิด',
      active: true,
      order: converted.length + 2,
    },
    {
      id: 'q9',
      questionTh: 'หัวใจห้องใดมีผนังกล้ามเนื้อ (Myocardium) หนาที่สุด เพราะต้องสูบฉีดเลือดแรงดันสูงไปเลี้ยงทั่วร่างกาย?',
      optionA: 'ห้องบนขวา (Right Atrium)',
      optionB: 'ห้องล่างขวา (Right Ventricle)',
      optionC: 'ห้องบนซ้าย (Left Atrium)',
      optionD: 'ห้องล่างซ้าย (Left Ventricle)',
      correctOption: 'D',
      targetOrganId: 'heart',
      gender: 'both',
      difficulty: 'easy',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! ผนังห้องล่างซ้ายหนาประมาณ 10–12 มม. หนากว่าห้องล่างขวาเกือบ 3 เท่า เพื่อส่งเลือดออกสู่หลอดเลือดแดงใหญ่เอออร์ตา',
      funFactTh: 'ลิ้นไมทรัลและลิ้นเอออร์ติกฝั่งซ้ายต้องรับแรงดันสูงกว่าฝั่งขวาหลายเท่าตลอดชีวิต!',
      active: true,
      order: 9,
    },
    {
      id: 'q10',
      questionTh: 'หลอดเลือดใดนำ "เลือดดำ (O₂ ต่ำ)" ออกจากหัวใจห้องล่างขวาไปฟอกที่ปอดทั้ง 2 ข้าง?',
      optionA: 'Pulmonary trunk / Pulmonary arteries',
      optionB: 'Pulmonary veins',
      optionC: 'Ascending aorta',
      optionD: 'Superior vena cava',
      correctOption: 'A',
      targetOrganId: 'heart',
      gender: 'both',
      difficulty: 'medium',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! หลอดเลือดแดงปอด (Pulmonary trunk & arteries) เป็นข้อยกเว้นพิเศษที่เป็น "หลอดเลือดแดง" แต่ลำเลียงเลือดดำออกจากหัวใจไปฟอกที่ปอด',
      funFactTh: 'ส่วนหลอดเลือดดำปอดทั้ง 4 เส้น (Pulmonary veins) จะนำเลือดแดงกลับเข้าห้องบนซ้าย!',
      active: true,
      order: 10,
    },
    {
      id: 'q11',
      questionTh: 'ลิ้นหัวใจใดกั้นระหว่างหัวใจห้องบนขวาและห้องล่างขวา?',
      optionA: 'ลิ้นไมทรัล (Mitral Valve)',
      optionB: 'ลิ้นไตรคัสปิด (Tricuspid Valve)',
      optionC: 'ลิ้นเอออร์ติก (Aortic Valve)',
      optionD: 'ลิ้นพัลโมนารี (Pulmonary Valve)',
      correctOption: 'B',
      targetOrganId: 'heart',
      gender: 'both',
      difficulty: 'easy',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! ลิ้นไตรคัสปิดมี 3 แฉก กั้นระหว่างห้องบนขวาและล่างขวา ป้องกันเลือดดำไหลย้อนกลับขณะหัวใจบีบตัว',
      funFactTh: 'เสียงหัวใจ "Lub" เกิดจากการปิดพร้อมกันของลิ้น Tricuspid และ Mitral!',
      active: true,
      order: 11,
    },
    {
      id: 'q12',
      questionTh: 'โครงสร้างใดของสมองทำหน้าที่เชื่อมสมองซีกซ้ายและซีกขวาเข้าด้วยกัน?',
      optionA: 'Cerebellum',
      optionB: 'Corpus callosum',
      optionC: 'Medulla oblongata',
      optionD: 'Thalamus',
      correctOption: 'B',
      targetOrganId: 'brain',
      gender: 'both',
      difficulty: 'medium',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! Corpus callosum เป็นมัดใยประสาทสีขาวขนาดใหญ่ที่ประสานการทำงานระหว่างสมองทั้งสองซีก',
      funFactTh: 'ประกอบด้วยเส้นใยแอกซอนมากถึงกว่า 200 ล้านเส้น!',
      active: true,
      order: 12,
    },
    {
      id: 'q13',
      questionTh: 'ปอดข้างขวาและปอดข้างซ้ายของมนุษย์แบ่งออกเป็นกี่กลีบตามลำดับ?',
      optionA: 'ขวา 2 กลีบ • ซ้าย 3 กลีบ',
      optionB: 'ขวา 3 กลีบ • ซ้าย 2 กลีบ',
      optionC: 'ขวา 3 กลีบ • ซ้าย 3 กลีบ',
      optionD: 'ขวา 2 กลีบ • ซ้าย 2 กลีบ',
      correctOption: 'B',
      targetOrganId: 'lungs',
      gender: 'both',
      difficulty: 'easy',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! ปอดขวามี 3 กลีบ (บน-กลาง-ล่าง) ส่วนปอดซ้ายมีเพียง 2 กลีบเพราะมีรอยเว้า Cardiac notch รองรับหัวใจ',
      funFactTh: 'พื้นที่ผิวถุงลมปอดรวมกันทั้งหมดกว้างพอๆ กับสนามเทนนิส 1 สนาม!',
      active: true,
      order: 13,
    },
    {
      id: 'q14',
      questionTh: 'กล้ามเนื้อใดเป็นกล้ามเนื้อหลักในการหายใจเข้าที่กั้นระหว่างช่องอกกับช่องท้อง?',
      optionA: 'Biceps brachii',
      optionB: 'Pectoralis major',
      optionC: 'Diaphragm (กระบังลม)',
      optionD: 'Quadriceps femoris',
      correctOption: 'C',
      targetOrganId: 'diaphragm',
      gender: 'both',
      difficulty: 'easy',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! กระบังลมหดตัวแบนราบลงเมื่อหายใจเข้า สร้างแรงดันลบให้ปอดขยายตัวดึงอากาศเข้ามาได้',
      funFactTh: 'อาการสะอึกเกิดจากการหดเกร็งกระตุกของกล้ามเนื้อกระบังลมแบบไม่ตั้งใจ!',
      active: true,
      order: 14,
    },
    {
      id: 'q15',
      questionTh: 'ไส้ติ่ง (Vermiform appendix) ตั้งอยู่ติดกับส่วนใดของทางเดินอาหารและอยู่ด้านใดของช่องท้อง?',
      optionA: 'ลำไส้เล็กส่วนต้น ด้านซ้ายบน',
      optionB: 'กระพุ้งลำไส้ใหญ่ (Cecum) ด้านขวาล่าง',
      optionC: 'กระเพาะอาหาร ด้านซ้ายล่าง',
      optionD: 'ลำไส้ใหญ่รูปตัว S ด้านซ้ายล่าง',
      correctOption: 'B',
      targetOrganId: 'appendix',
      gender: 'both',
      difficulty: 'medium',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! ไส้ติ่งเกาะอยู่ที่กระพุ้งลำไส้ใหญ่ (Cecum) บริเวณท้องน้อยด้านขวา (Right lower quadrant)',
      funFactTh: 'ไส้ติ่งมีเนื้อเยื่อน้ำเหลืองช่วยเป็นแหล่งเก็บแบคทีเรียที่ดีสำหรับลำไส้!',
      active: true,
      order: 15,
    },
    {
      id: 'q16',
      questionTh: 'กระดูกชิ้นใดที่จัดเป็นกระดูกชิ้นที่หักบ่อยที่สุดในร่างกาย และเชื่อมกระดูกสันอกกับกระดูกสะบัก?',
      optionA: 'กระดูกต้นแขน (Humerus)',
      optionB: 'กระดูกไหปลาร้า (Clavicle)',
      optionC: 'กระดูกสะบ้า (Patella)',
      optionD: 'กระดูกหน้าแข้ง (Tibia)',
      correctOption: 'B',
      targetOrganId: 'clavicle',
      gender: 'both',
      difficulty: 'medium',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! กระดูกไหปลาร้า (Clavicle) รับแรงกระแทกเมื่อล้มเอามือหรือไหล่ยันพื้น จึงหักบ่อยที่สุด โดยเฉพาะช่วง 1/3 กลาง',
      funFactTh: 'เป็นกระดูกชิ้นแรกที่เริ่มสร้างตัวในทารกตั้งแต่อายุครรภ์ 5 สัปดาห์!',
      active: true,
      order: 16,
    },
    {
      id: 'q17',
      questionTh: 'กระดูกสะบ้าหัวเข่า (Patella) จัดเป็นกระดูกประเภทใด?',
      optionA: 'กระดูกยาว (Long bone)',
      optionB: 'กระดูกแบน (Flat bone)',
      optionC: 'กระดูกในเอ็นกล้ามเนื้อ (Sesamoid bone)',
      optionD: 'กระดูกไม่สม่ำเสมอ (Irregular bone)',
      correctOption: 'C',
      targetOrganId: 'patella',
      gender: 'both',
      difficulty: 'medium',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! กระดูกสะบ้าเป็น Sesamoid bone ขนาดใหญ่ที่สุดในร่างกาย ฝังอยู่ในเอ็น Quadriceps tendon เพื่อเพิ่มแรงงัดเหยียดเข่า',
      funFactTh: 'ช่วยให้กล้ามเนื้อหน้าขาสร้างแรงเหยียดเข่าได้เพิ่มขึ้นถึงราว 30%!',
      active: true,
      order: 17,
    },
    {
      id: 'q18',
      questionTh: 'ต่อมไร้ท่อรูปร่างคล้ายผีเสื้อบริเวณหน้าหลอดลมที่ต้องการธาตุ "ไอโอดีน" ในการสร้างฮอร์โมนคือข้อใด?',
      optionA: 'ต่อมหมวกไต (Adrenal gland)',
      optionB: 'ต่อมไทรอยด์ (Thyroid gland)',
      optionC: 'ต่อมใต้สมอง (Pituitary gland)',
      optionD: 'ตับอ่อน (Pancreas)',
      correctOption: 'B',
      targetOrganId: 'thyroid',
      gender: 'both',
      difficulty: 'easy',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! ต่อมไทรอยด์ผลิตฮอร์โมน T3 และ T4 เพื่อควบคุมอัตราการเผาผลาญพลังงานของเซลล์ทั่วร่างกาย',
      funFactTh: 'หากร่างกายขาดไอโอดีน ต่อมไทรอยด์จะโตขึ้นกลายเป็นโรคคอพอก!',
      active: true,
      order: 18,
    },
    {
      id: 'q19',
      questionTh: 'อวัยวะใดสร้างฮอร์โมน Erythropoietin (EPO) เพื่อกระตุ้นไขกระดูกให้สร้างเม็ดเลือดแดง และกรองเลือดวันละ ~180 ลิตร?',
      optionA: 'ไต (Kidneys)',
      optionB: 'ม้าม (Spleen)',
      optionC: 'ตับ (Liver)',
      optionD: 'กระเพาะปัสสาวะ (Bladder)',
      correctOption: 'A',
      targetOrganId: 'kidneys',
      gender: 'both',
      difficulty: 'hard',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! ไตแต่ละข้างมีหน่วยไต (Nephrons) กว่า 1 ล้านหน่วย กรองเลือดและผลิต EPO รวมถึงเอนไซม์ Renin ควบคุมความดันโลหิต',
      funFactTh: 'ไตขวาจะอยู่ต่ำกว่าไตซ้ายเล็กน้อย ~1–2 ซม. เพราะหลบตับกลีบขวาด้านบน!',
      active: true,
      order: 19,
    },
    {
      id: 'q20',
      questionTh: 'กลไกใดที่ทำให้หลอดอาหาร (Esophagus) ลำเลียงอาหารลงสู่กระเพาะได้แม้ตอนนอนราบ?',
      optionA: 'แรงโน้มถ่วงของโลกเพียงอย่างเดียว',
      optionB: 'คลื่นการบีบคลายของกล้ามเนื้อ (Peristalsis)',
      optionC: 'แรงดูดจากกระดูกซี่โครง',
      optionD: 'แรงดันเลือดจากหัวใจ',
      correctOption: 'B',
      targetOrganId: 'esophagus',
      gender: 'both',
      difficulty: 'easy',
      timeLimitSec: 0,
      explanationTh: 'ถูกต้อง! หลอดอาหารบีบคลายกล้ามเนื้อเป็นคลื่น (Peristalsis) ช่วยผลักอาหารลงสู่กระเพาะได้อย่างปลอดภัยแม้ในอวกาศ',
      funFactTh: 'ใช้เวลาเฉลี่ยเพียง 4–8 วินาทีสำหรับอาหารเหลวในการลงถึงกระเพาะ!',
      active: true,
      order: 20,
    }
  );
  return converted;
}

export function getGasWebAppUrl(): string {
  try {
    const saved = (localStorage.getItem(STORAGE_KEY_URL) || '').trim();
    if (saved === OLD_BROKEN_GAS_URL) {
      localStorage.setItem(STORAGE_KEY_URL, DEFAULT_GAS_WEBAPP_URL);
      return DEFAULT_GAS_WEBAPP_URL;
    }
    return (saved || ENV_GAS_URL || '').trim();
  } catch {
    return ENV_GAS_URL.trim();
  }
}

export function setGasWebAppUrl(url: string): void {
  try {
    const cleaned = url.trim();
    if (cleaned) localStorage.setItem(STORAGE_KEY_URL, cleaned);
    else localStorage.removeItem(STORAGE_KEY_URL);
  } catch {
    // ignore
  }
}

function readLocalSettings(): QuizSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return { ...DEFAULT_QUIZ_SETTINGS };
    return { ...DEFAULT_QUIZ_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_QUIZ_SETTINGS };
  }
}

function writeLocalSettings(settings: QuizSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function readLocalQuestions(): ManagedQuizQuestion[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_QUESTIONS);
    if (!raw) return getDefaultSeedQuestions();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : getDefaultSeedQuestions();
  } catch {
    return getDefaultSeedQuestions();
  }
}

function writeLocalQuestions(questions: ManagedQuizQuestion[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_QUESTIONS, JSON.stringify(questions));
  } catch {
    // ignore
  }
}

function readLocalScores(): QuizScoreRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SCORES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalScores(scores: QuizScoreRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SCORES, JSON.stringify(scores));
  } catch {
    // ignore
  }
}

function getLocalPin(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_LOCAL_PIN) || '1234';
  } catch {
    return '1234';
  }
}

function setLocalPin(pin: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_LOCAL_PIN, pin);
  } catch {
    // ignore
  }
}

async function verifyFirebasePin(pin: string): Promise<boolean> {
  const input = pin.trim();
  if (!input) return false;
  const adminRef = doc(db, ...DOC_ADMIN_CONFIG);
  const snap = await getDoc(adminRef);
  const inputHash = await sha256Hex(input);
  if (!snap.exists()) {
    // First-time default PIN = 1234 (auto-initializes hash doc)
    if (input === '1234') {
      await setDoc(adminRef, {
        adminPinHash: inputHash,
        updatedAt: new Date().toISOString(),
      });
      return true;
    }
    return false;
  }
  const data = snap.data() as { adminPinHash?: string; adminPin?: string };
  if (data.adminPinHash) return data.adminPinHash === inputHash;
  if (data.adminPin) return String(data.adminPin).trim() === input;
  return input === '1234';
}

async function readFirebaseQuestions(): Promise<ManagedQuizQuestion[]> {
  const qRef = query(collection(db, COL_QUESTIONS), orderBy('order', 'asc'));
  const snap = await getDocs(qRef);
  return snap.docs.map((d) => {
    const raw = d.data() as Partial<ManagedQuizQuestion>;
    return {
      id: raw.id || d.id,
      questionTh: String(raw.questionTh || ''),
      optionA: String(raw.optionA || ''),
      optionB: String(raw.optionB || ''),
      optionC: String(raw.optionC || ''),
      optionD: String(raw.optionD || ''),
      correctOption: (raw.correctOption || 'A') as ManagedQuizQuestion['correctOption'],
      targetOrganId: String(raw.targetOrganId || 'heart'),
      gender: (raw.gender || 'both') as ManagedQuizQuestion['gender'],
      difficulty: (raw.difficulty || 'medium') as ManagedQuizQuestion['difficulty'],
      timeLimitSec: Number(raw.timeLimitSec) || 0,
      explanationTh: String(raw.explanationTh || ''),
      funFactTh: String(raw.funFactTh || ''),
      active: raw.active !== false,
      order: Number(raw.order) || 1,
      updatedAt: raw.updatedAt,
    };
  });
}

async function readFirebaseSettings(): Promise<QuizSettings> {
  const snap = await getDoc(doc(db, ...DOC_QUIZ_CONFIG));
  if (!snap.exists()) return { ...DEFAULT_QUIZ_SETTINGS };
  return { ...DEFAULT_QUIZ_SETTINGS, ...(snap.data() as Partial<QuizSettings>) };
}

async function readFirebaseScores(): Promise<QuizScoreRecord[]> {
  const sRef = query(collection(db, COL_SCORES), orderBy('createdAtMs', 'desc'), limit(500));
  const snap = await getDocs(sRef);
  return snap.docs.map((d) => {
    const raw = d.data() as Partial<QuizScoreRecord>;
    return {
      id: d.id,
      timestamp: String(raw.timestamp || ''),
      studentName: String(raw.studentName || 'ไม่ระบุชื่อ'),
      studentClass: String(raw.studentClass || '-'),
      studentNo: String(raw.studentNo || '-'),
      score: Number(raw.score) || 0,
      total: Number(raw.total) || 0,
      percentage: Number(raw.percentage) || 0,
      passed: Boolean(raw.passed),
      timeUsedSec: Number(raw.timeUsedSec) || 0,
      timerMode: String(raw.timerMode || 'per_question'),
      genderView: String(raw.genderView || 'male'),
      answers: Array.isArray(raw.answers) ? raw.answers : undefined,
    };
  });
}

export async function pingFirebaseConnection(): Promise<{
  ok: boolean;
  questionCount?: number;
  latencyMs?: number;
  error?: string;
}> {
  const t0 = performance.now();
  try {
    const [settingsSnap, qSnap] = await Promise.all([
      getDoc(doc(db, ...DOC_QUIZ_CONFIG)),
      getDocs(query(collection(db, COL_QUESTIONS), limit(100))),
    ]);
    const latencyMs = Math.round(performance.now() - t0);
    // Keep reference used
    void settingsSnap;
    return { ok: true, questionCount: qSnap.size, latencyMs };
  } catch (err) {
    return { ok: false, error: formatFirestoreError(err) };
  }
}

export async function fetchQuizBundle(): Promise<QuizBundle> {
  if (isFirebaseConfigured) {
    try {
      const [settings, questions] = await Promise.all([
        readFirebaseSettings(),
        readFirebaseQuestions(),
      ]);
      writeLocalSettings(settings);
      if (questions.length > 0) {
        writeLocalQuestions(questions);
        return {
          settings,
          questions: questions.filter((q) => q.active !== false),
          source: 'firebase',
        };
      }
      // Firestore connected but empty — show starter questions so quiz works immediately!
      return {
        settings,
        questions: getDefaultSeedQuestions(),
        source: 'firebase',
      };
    } catch (err) {
      console.warn('Firestore fallback to local cache:', err);
    }
  }
  return {
    settings: readLocalSettings(),
    questions: readLocalQuestions().filter((q) => q.active !== false),
    source: 'local',
  };
}

export async function submitQuizScore(payload: {
  studentName: string;
  studentClass: string;
  studentNo: string;
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  timeUsedSec: number;
  timerMode: string;
  genderView: string;
  answers: QuizAnswerDetail[];
}): Promise<{ ok: boolean; syncedToSheets: boolean; syncedToCloud: boolean; source: 'firebase' | 'local'; error?: string }> {
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const record: QuizScoreRecord = {
    id: `sc_${nowMs}`,
    timestamp: nowIso,
    studentName: payload.studentName,
    studentClass: payload.studentClass,
    studentNo: payload.studentNo,
    score: payload.score,
    total: payload.total,
    percentage: payload.percentage,
    passed: payload.passed,
    timeUsedSec: payload.timeUsedSec,
    timerMode: payload.timerMode,
    genderView: payload.genderView,
    answers: payload.answers || [],
  };

  // Always save locally first so score is never lost
  const existing = readLocalScores();
  writeLocalScores([record, ...existing].slice(0, 500));
  void trackFeatureEvent('quiz_complete');

  if (isFirebaseConfigured) {
    try {
      await addDoc(collection(db, COL_SCORES), {
        timestamp: nowIso,
        createdAtMs: nowMs,
        studentName: payload.studentName.slice(0, 140),
        studentClass: payload.studentClass.slice(0, 40),
        studentNo: payload.studentNo.slice(0, 20),
        score: Number(payload.score) || 0,
        total: Number(payload.total) || 0,
        percentage: Number(payload.percentage) || 0,
        passed: Boolean(payload.passed),
        timeUsedSec: Number(payload.timeUsedSec) || 0,
        timerMode: String(payload.timerMode || 'per_question'),
        genderView: String(payload.genderView || 'male'),
        answers: payload.answers || [],
      });
      return { ok: true, syncedToSheets: true, syncedToCloud: true, source: 'firebase' };
    } catch (err) {
      return {
        ok: true,
        syncedToSheets: false,
        syncedToCloud: false,
        source: 'local',
        error: formatFirestoreError(err),
      };
    }
  }
  return { ok: true, syncedToSheets: false, syncedToCloud: false, source: 'local' };
}

export async function fetchAdminData(pin: string): Promise<{
  ok: boolean;
  source: 'firebase' | 'sheets' | 'local';
  settings?: QuizSettings;
  questions?: ManagedQuizQuestion[];
  scores?: QuizScoreRecord[];
  sheetUrl?: string;
  latencyMs?: number;
  error?: string;
}> {
  const t0 = performance.now();
  if (isFirebaseConfigured) {
    try {
      const valid = await verifyFirebasePin(pin);
      if (!valid) {
        return {
          ok: false,
          source: 'firebase',
          error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง',
        };
      }
      const [settings, questions, scores] = await Promise.all([
        readFirebaseSettings(),
        readFirebaseQuestions(),
        readFirebaseScores(),
      ]);
      writeLocalSettings(settings);
      writeLocalQuestions(questions);
      writeLocalScores(scores);
      return {
        ok: true,
        source: 'firebase',
        settings,
        questions,
        scores,
        sheetUrl: FIREBASE_CONSOLE_URL,
        latencyMs: Math.round(performance.now() - t0),
      };
    } catch (err) {
      return {
        ok: false,
        source: 'firebase',
        error: formatFirestoreError(err),
      };
    }
  }

  if (pin.trim() !== getLocalPin()) {
    return {
      ok: false,
      source: 'local',
      error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง',
    };
  }
  return {
    ok: true,
    source: 'local',
    settings: readLocalSettings(),
    questions: readLocalQuestions(),
    scores: readLocalScores(),
    sheetUrl: FIREBASE_CONSOLE_URL,
  };
}

export async function saveAdminQuestion(
  pin: string,
  question: ManagedQuizQuestion
): Promise<{ ok: boolean; questions?: ManagedQuizQuestion[]; source: 'firebase' | 'sheets' | 'local'; error?: string }> {
  const updatedQuestion: ManagedQuizQuestion = {
    ...question,
    id: question.id || `q_${Date.now()}`,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured) {
    try {
      if (!(await verifyFirebasePin(pin))) {
        return { ok: false, source: 'firebase', error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }
      await setDoc(doc(db, COL_QUESTIONS, updatedQuestion.id), updatedQuestion);
      const questions = await readFirebaseQuestions();
      writeLocalQuestions(questions);
      return { ok: true, source: 'firebase', questions };
    } catch (err) {
      return { ok: false, source: 'firebase', error: formatFirestoreError(err) };
    }
  }

  const list = readLocalQuestions();
  const idx = list.findIndex((item) => item.id === updatedQuestion.id);
  if (idx >= 0) list[idx] = updatedQuestion;
  else list.push(updatedQuestion);
  list.sort((a, b) => a.order - b.order);
  writeLocalQuestions(list);
  return { ok: true, source: 'local', questions: list };
}

export async function deleteAdminQuestion(
  pin: string,
  id: string
): Promise<{ ok: boolean; questions?: ManagedQuizQuestion[]; source: 'firebase' | 'sheets' | 'local'; error?: string }> {
  if (isFirebaseConfigured) {
    try {
      if (!(await verifyFirebasePin(pin))) {
        return { ok: false, source: 'firebase', error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }
      await deleteDoc(doc(db, COL_QUESTIONS, id));
      const questions = await readFirebaseQuestions();
      writeLocalQuestions(questions);
      return { ok: true, source: 'firebase', questions };
    } catch (err) {
      return { ok: false, source: 'firebase', error: formatFirestoreError(err) };
    }
  }

  const next = readLocalQuestions().filter((q) => q.id !== id);
  writeLocalQuestions(next);
  return { ok: true, source: 'local', questions: next };
}

export async function saveAdminSettings(
  pin: string,
  settings: QuizSettings,
  newAdminPin?: string
): Promise<{ ok: boolean; settings?: QuizSettings; source: 'firebase' | 'sheets' | 'local'; error?: string }> {
  if (isFirebaseConfigured) {
    try {
      if (!(await verifyFirebasePin(pin))) {
        return { ok: false, source: 'firebase', error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }
      await setDoc(doc(db, ...DOC_QUIZ_CONFIG), settings);
      if (newAdminPin && newAdminPin.trim().length >= 4) {
        await setDoc(doc(db, ...DOC_ADMIN_CONFIG), {
          adminPinHash: await sha256Hex(newAdminPin.trim()),
          updatedAt: new Date().toISOString(),
        });
      }
      writeLocalSettings(settings);
      return { ok: true, source: 'firebase', settings };
    } catch (err) {
      return { ok: false, source: 'firebase', error: formatFirestoreError(err) };
    }
  }

  writeLocalSettings(settings);
  if (newAdminPin && newAdminPin.trim().length >= 4) {
    setLocalPin(newAdminPin.trim());
  }
  return { ok: true, source: 'local', settings };
}

export async function seedAdminDatabase(
  pin: string
): Promise<{ ok: boolean; questions?: ManagedQuizQuestion[]; settings?: QuizSettings; error?: string }> {
  const seeds = getDefaultSeedQuestions();
  if (isFirebaseConfigured) {
    try {
      if (!(await verifyFirebasePin(pin))) {
        return { ok: false, error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }
      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();
      batch.set(doc(db, ...DOC_QUIZ_CONFIG), DEFAULT_QUIZ_SETTINGS);
      for (const q of seeds) {
        batch.set(doc(db, COL_QUESTIONS, q.id), { ...q, updatedAt: nowIso });
      }
      await batch.commit();
      writeLocalQuestions(seeds);
      writeLocalSettings(DEFAULT_QUIZ_SETTINGS);
      return { ok: true, questions: seeds, settings: DEFAULT_QUIZ_SETTINGS };
    } catch (err) {
      return { ok: false, error: formatFirestoreError(err) };
    }
  }
  writeLocalQuestions(seeds);
  writeLocalSettings(DEFAULT_QUIZ_SETTINGS);
  return { ok: true, questions: seeds, settings: DEFAULT_QUIZ_SETTINGS };
}

export async function importQuestionsFromGoogleSheets(
  pin: string,
  gasUrl?: string
): Promise<{ ok: boolean; importedCount?: number; questions?: ManagedQuizQuestion[]; settings?: QuizSettings; error?: string }> {
  const targetUrl = (gasUrl || getGasWebAppUrl()).trim();
  if (!targetUrl.startsWith('https://script.google.com/')) {
    return { ok: false, error: 'กรุณาระบุ Google Apps Script Web App URL ที่ถูกต้อง' };
  }
  try {
    const res = await fetch(`${targetUrl}?action=getQuizData`);
    if (!res.ok) return { ok: false, error: `Google Sheets ตอบกลับ HTTP ${res.status}` };
    const data = await res.json();
    if (!data?.ok || !Array.isArray(data.questions)) {
      return { ok: false, error: data?.error || 'ไม่พบข้อสอบใน Google Sheets' };
    }
    if (isFirebaseConfigured) {
      if (!(await verifyFirebasePin(pin))) {
        return { ok: false, error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }
      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();
      const imported = data.questions as ManagedQuizQuestion[];
      for (let i = 0; i < imported.length; i++) {
        const q = imported[i];
        const id = q.id || `q_sheet_${i + 1}`;
        batch.set(doc(db, COL_QUESTIONS, id), {
          ...q,
          id,
          order: q.order || i + 1,
          updatedAt: nowIso,
        });
      }
      const mergedSettings: QuizSettings = {
        ...DEFAULT_QUIZ_SETTINGS,
        ...(data.settings || {}),
      };
      batch.set(doc(db, ...DOC_QUIZ_CONFIG), mergedSettings);
      await batch.commit();
      const next = await readFirebaseQuestions();
      writeLocalQuestions(next);
      writeLocalSettings(mergedSettings);
      return { ok: true, importedCount: imported.length, questions: next, settings: mergedSettings };
    }
    return { ok: false, error: 'ยังไม่ได้ตั้งค่า Firebase' };
  } catch (err) {
    return { ok: false, error: formatFirestoreError(err) };
  }
}

export async function clearAdminScores(pin: string): Promise<{ ok: boolean; error?: string }> {
  if (isFirebaseConfigured) {
    try {
      if (!(await verifyFirebasePin(pin))) {
        return { ok: false, error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }
      const snap = await getDocs(collection(db, COL_SCORES));
      const docs = snap.docs;
      // Firestore batches hold up to 500 operations
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      writeLocalScores([]);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatFirestoreError(err) };
    }
  }
  writeLocalScores([]);
  return { ok: true };
}

export function applySiteSettingsToDocument(site: SiteSettings): void {
  if (typeof document === 'undefined') return;
  const fontStack = `'${site.fontFamily || 'Prompt'}', 'Sarabun', system-ui, sans-serif`;
  document.documentElement.style.setProperty('--app-font', fontStack);
  document.documentElement.style.setProperty('--font-sans', fontStack);
  document.documentElement.style.fontFamily = fontStack;
  if (document.body) {
    document.body.style.fontFamily = fontStack;
  }
  const scalePx = site.fontScale === 'small' ? '14.5px' : site.fontScale === 'large' ? '17.5px' : '16px';
  document.documentElement.style.fontSize = scalePx;
  document.title = site.schoolName
    ? `${site.siteTitle} | ${site.schoolName}`
    : `${site.siteTitle} | ${site.siteSubtitle}`;
}

export function readLocalSiteSettings(): SiteSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SITE);
    if (!raw) return { ...DEFAULT_SITE_SETTINGS };
    return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SITE_SETTINGS };
  }
}

function writeLocalSiteSettings(site: SiteSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_SITE, JSON.stringify(site));
  } catch {
    // ignore
  }
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  if (isFirebaseConfigured) {
    try {
      const snap = await getDoc(doc(db, ...DOC_SITE_CONFIG));
      if (snap.exists()) {
        const merged: SiteSettings = {
          ...DEFAULT_SITE_SETTINGS,
          ...(snap.data() as Partial<SiteSettings>),
        };
        writeLocalSiteSettings(merged);
        return merged;
      }
    } catch (err) {
      console.warn('Site settings fallback to cache:', err);
    }
  }
  return readLocalSiteSettings();
}

export async function saveSiteSettings(
  pin: string,
  site: SiteSettings
): Promise<{ ok: boolean; site?: SiteSettings; source: 'firebase' | 'local'; error?: string }> {
  const payload: SiteSettings = {
    ...DEFAULT_SITE_SETTINGS,
    ...site,
    updatedAt: new Date().toISOString(),
  };
  writeLocalSiteSettings(payload);
  applySiteSettingsToDocument(payload);

  if (isFirebaseConfigured) {
    try {
      if (!(await verifyFirebasePin(pin))) {
        return { ok: false, source: 'firebase', error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }
      await setDoc(doc(db, ...DOC_SITE_CONFIG), payload);
      return { ok: true, site: payload, source: 'firebase' };
    } catch (err) {
      return { ok: false, source: 'firebase', error: formatFirestoreError(err) };
    }
  }
  return { ok: true, site: payload, source: 'local' };
}

export async function pingGasConnection(url: string): Promise<{
  ok: boolean;
  sheetName?: string;
  error?: string;
}> {
  try {
    const cleaned = url.trim();
    if (!cleaned.startsWith('https://script.google.com/')) {
      return { ok: false, error: 'URL ต้องขึ้นต้นด้วย https://script.google.com/macros/s/.../exec' };
    }
    const res = await fetch(`${cleaned}?action=ping`);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    if (!data?.ok) return { ok: false, error: data?.error || 'ไม่สามารถเชื่อมต่อกับ Apps Script ได้' };
    return { ok: true, sheetName: data.sheetName };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'เชื่อมต่อไม่สำเร็จ' };
  }
}

export function exportScoresToCsv(scores: QuizScoreRecord[]): void {
  const headers = [
    'วันเวลา',
    'ชื่อ-สกุล',
    'ชั้น/ห้อง',
    'เลขที่',
    'คะแนนที่ได้',
    'คะแนนเต็ม',
    'ร้อยละ (%)',
    'ผลการสอบ',
    'เวลาที่ใช้ (วินาที)',
    'โหมดจับเวลา',
    'เพศโมเดล',
  ];
  const escape = (v: string | number | boolean) =>
    `"${String(v ?? '').replace(/"/g, '""')}"`;

  const rows = scores.map((s) =>
    [
      s.timestamp ? new Date(s.timestamp).toLocaleString('th-TH') : '',
      s.studentName,
      s.studentClass,
      s.studentNo,
      s.score,
      s.total,
      s.percentage,
      s.passed ? 'ผ่าน' : 'ไม่ผ่าน',
      s.timeUsedSec,
      s.timerMode,
      s.genderView,
    ]
      .map(escape)
      .join(',')
  );

  // UTF-8 BOM so Microsoft Excel displays Thai cleanly
  const csvContent = '\uFEFF' + [headers.map(escape).join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Anatomy3D-Scores-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
