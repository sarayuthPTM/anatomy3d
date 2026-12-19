import {
  ManagedQuizQuestion,
  QuizAnswerDetail,
  QuizBundle,
  QuizScoreRecord,
  QuizSettings,
} from '../types/anatomy';
import { quizQuestions as legacySeedQuestions } from '../data/anatomyData';

export const SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/1vuuUtCCO-apu0otcVXkKsIEuZnSEL0i82OYityS1nXU/edit?gid=0#gid=0';
export const APPS_SCRIPT_PROJECT_URL =
  'https://script.google.com/u/0/home/projects/1COs_f83sDhnwWQSRxknSSKm4nr3msezJ8JUoSxe9VssKkE8zsL4wzFXU/edit';

const STORAGE_KEY_URL = 'anatomy3d_gas_webapp_url';
const STORAGE_KEY_QUESTIONS = 'anatomy3d_local_questions';
const STORAGE_KEY_SETTINGS = 'anatomy3d_local_settings';
const STORAGE_KEY_SCORES = 'anatomy3d_local_scores';
const STORAGE_KEY_LOCAL_PIN = 'anatomy3d_local_admin_pin';

const OLD_BROKEN_GAS_URL =
  'https://script.google.com/macros/s/AKfycbx0iApyEfj7yOf8xHay_q4k-LLokzHUXRqNsDBN9bNo0aIbHnKDDY2qYRYtOUznObqBDA/exec';

export const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbxYOrJrkShb6GADA7ZQ4ABLUFx9mzNivoYZSrjBUelnLvCZF6zeGUK-iyAnBBHmg7iIMw/exec';

// Optional build-time override via Vite env, otherwise falls back to the deployed Web App URL
const ENV_GAS_URL =
  (import.meta.env.VITE_QUIZ_API_URL as string | undefined) || DEFAULT_GAS_WEBAPP_URL;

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

  // Add female anatomy questions for medical/biology completeness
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
    }
  );
  return converted;
}

export function getGasWebAppUrl(): string {
  try {
    const saved = (localStorage.getItem(STORAGE_KEY_URL) || '').trim();
    // Auto-upgrade browsers that cached the old 403 deployment URL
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
    // ignore storage errors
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

async function fetchJsonWithTimeout(url: string, init?: RequestInit, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error('เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ กรุณาตรวจสอบสิทธิ์ Deploy (Anyone)');
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('การเชื่อมต่อหมดเวลา (Google Sheets ตอบสนองช้า กรุณาลองใหม่อีกครั้ง)');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Apps Script CORS-safe POST uses text/plain so browsers skip preflight OPTIONS
async function postToGas(url: string, payload: Record<string, unknown>) {
  return await fetchJsonWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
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
    const data = await fetchJsonWithTimeout(`${cleaned}?action=ping`, undefined, 20000);
    if (!data?.ok) {
      return { ok: false, error: data?.error || 'ไม่สามารถเชื่อมต่อกับ Apps Script ได้' };
    }
    return { ok: true, sheetName: data.sheetName };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'เชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ Deploy (Who has access: Anyone)',
    };
  }
}

export async function fetchQuizBundle(): Promise<QuizBundle> {
  const url = getGasWebAppUrl();
  if (url) {
    try {
      const data = await fetchJsonWithTimeout(`${url}?action=getQuizData`, undefined, 20000);
      if (data?.ok && Array.isArray(data.questions)) {
        const settings: QuizSettings = { ...DEFAULT_QUIZ_SETTINGS, ...(data.settings || {}) };
        writeLocalSettings(settings);
        writeLocalQuestions(data.questions);
        return { settings, questions: data.questions, source: 'sheets' };
      }
    } catch (err) {
      console.warn('Quiz API fallback to local cache:', err);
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
}): Promise<{ ok: boolean; syncedToSheets: boolean; error?: string }> {
  const record: QuizScoreRecord = {
    id: `sc_${Date.now()}`,
    timestamp: new Date().toISOString(),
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
  };

  // Always save locally first so score is never lost
  const existing = readLocalScores();
  writeLocalScores([record, ...existing].slice(0, 500));

  const url = getGasWebAppUrl();
  if (url) {
    try {
      const res = await postToGas(url, { action: 'submitScore', ...payload });
      if (res?.ok) {
        return { ok: true, syncedToSheets: true };
      }
      return { ok: true, syncedToSheets: false, error: res?.error };
    } catch (err) {
      return {
        ok: true,
        syncedToSheets: false,
        error: err instanceof Error ? err.message : 'ส่งข้อมูลไป Google Sheets ไม่สำเร็จ',
      };
    }
  }
  return { ok: true, syncedToSheets: false };
}

export async function fetchAdminData(pin: string): Promise<{
  ok: boolean;
  source: 'sheets' | 'local';
  settings?: QuizSettings;
  questions?: ManagedQuizQuestion[];
  scores?: QuizScoreRecord[];
  sheetUrl?: string;
  error?: string;
}> {
  const url = getGasWebAppUrl();
  if (url) {
    try {
      const res = await postToGas(url, { action: 'verifyPin', pin });
      if (!res?.ok) {
        return { ok: false, source: 'sheets', error: res?.error || 'รหัสผ่าน Admin PIN ไม่ถูกต้อง' };
      }
      const settings = { ...DEFAULT_QUIZ_SETTINGS, ...(res.settings || {}) };
      const questions = Array.isArray(res.questions) ? res.questions : [];
      const scores = Array.isArray(res.scores) ? res.scores : [];
      writeLocalSettings(settings);
      writeLocalQuestions(questions);
      writeLocalScores(scores);
      return {
        ok: true,
        source: 'sheets',
        settings,
        questions,
        scores,
        sheetUrl: res.sheetUrl || SPREADSHEET_URL,
      };
    } catch (err) {
      return {
        ok: false,
        source: 'sheets',
        error:
          err instanceof Error
            ? `เชื่อมต่อ Google Sheets ไม่สำเร็จ: ${err.message}`
            : 'เชื่อมต่อ Google Sheets ไม่สำเร็จ',
      };
    }
  }

  // Local / Offline mode authentication
  if (pin.trim() !== getLocalPin()) {
    return {
      ok: false,
      source: 'local',
      error: 'รหัสผ่าน Admin PIN ไม่ถูกต้อง (ค่าเริ่มต้นโหมดออฟไลน์คือ 1234)',
    };
  }
  return {
    ok: true,
    source: 'local',
    settings: readLocalSettings(),
    questions: readLocalQuestions(),
    scores: readLocalScores(),
    sheetUrl: SPREADSHEET_URL,
  };
}

export async function saveAdminQuestion(
  pin: string,
  question: ManagedQuizQuestion
): Promise<{ ok: boolean; questions?: ManagedQuizQuestion[]; source: 'sheets' | 'local'; error?: string }> {
  const url = getGasWebAppUrl();
  if (url) {
    try {
      const res = await postToGas(url, { action: 'saveQuestion', pin, question });
      if (!res?.ok) return { ok: false, source: 'sheets', error: res?.error || 'บันทึกไม่สำเร็จ' };
      writeLocalQuestions(res.questions || []);
      return { ok: true, source: 'sheets', questions: res.questions };
    } catch (err) {
      return { ok: false, source: 'sheets', error: err instanceof Error ? err.message : 'เชื่อมต่อผิดพลาด' };
    }
  }

  const list = readLocalQuestions();
  const idx = list.findIndex((item) => item.id === question.id);
  const updatedQuestion = { ...question, updatedAt: new Date().toISOString() };
  if (idx >= 0) list[idx] = updatedQuestion;
  else list.push(updatedQuestion);
  list.sort((a, b) => a.order - b.order);
  writeLocalQuestions(list);
  return { ok: true, source: 'local', questions: list };
}

export async function deleteAdminQuestion(
  pin: string,
  id: string
): Promise<{ ok: boolean; questions?: ManagedQuizQuestion[]; source: 'sheets' | 'local'; error?: string }> {
  const url = getGasWebAppUrl();
  if (url) {
    try {
      const res = await postToGas(url, { action: 'deleteQuestion', pin, id });
      if (!res?.ok) return { ok: false, source: 'sheets', error: res?.error || 'ลบไม่สำเร็จ' };
      writeLocalQuestions(res.questions || []);
      return { ok: true, source: 'sheets', questions: res.questions };
    } catch (err) {
      return { ok: false, source: 'sheets', error: err instanceof Error ? err.message : 'เชื่อมต่อผิดพลาด' };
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
): Promise<{ ok: boolean; settings?: QuizSettings; source: 'sheets' | 'local'; error?: string }> {
  const url = getGasWebAppUrl();
  if (url) {
    try {
      const res = await postToGas(url, {
        action: 'saveSettings',
        pin,
        settings,
        newAdminPin: newAdminPin?.trim() || undefined,
      });
      if (!res?.ok) return { ok: false, source: 'sheets', error: res?.error || 'บันทึกการตั้งค่าไม่สำเร็จ' };
      const merged = { ...DEFAULT_QUIZ_SETTINGS, ...(res.settings || settings) };
      writeLocalSettings(merged);
      return { ok: true, source: 'sheets', settings: merged };
    } catch (err) {
      return { ok: false, source: 'sheets', error: err instanceof Error ? err.message : 'เชื่อมต่อผิดพลาด' };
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
  const url = getGasWebAppUrl();
  if (url) {
    try {
      const res = await postToGas(url, { action: 'seedDatabase', pin });
      if (!res?.ok) return { ok: false, error: res?.error || 'สร้างข้อสอบเริ่มต้นไม่สำเร็จ' };
      writeLocalQuestions(res.questions || []);
      if (res.settings) writeLocalSettings(res.settings);
      return { ok: true, questions: res.questions, settings: res.settings };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'เชื่อมต่อผิดพลาด' };
    }
  }
  const seeds = getDefaultSeedQuestions();
  writeLocalQuestions(seeds);
  writeLocalSettings(DEFAULT_QUIZ_SETTINGS);
  return { ok: true, questions: seeds, settings: DEFAULT_QUIZ_SETTINGS };
}

export async function clearAdminScores(
  pin: string
): Promise<{ ok: boolean; error?: string }> {
  const url = getGasWebAppUrl();
  if (url) {
    try {
      const res = await postToGas(url, { action: 'clearScores', pin });
      if (!res?.ok) return { ok: false, error: res?.error || 'ล้างคะแนนไม่สำเร็จ' };
      writeLocalScores([]);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'เชื่อมต่อผิดพลาด' };
    }
  }
  writeLocalScores([]);
  return { ok: true };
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
