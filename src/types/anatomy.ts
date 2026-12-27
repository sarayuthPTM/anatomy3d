export type BodySystem =
  | 'skeletal'      // ระบบโครงกระดูก
  | 'internal'      // ระบบอวัยวะภายใน
  | 'muscular'      // ระบบกล้ามเนื้อ
  | 'circulatory'   // ระบบไหลเวียนโลหิต
  | 'nervous'       // ระบบประสาท
  | 'integumentary'; // ผิวหนัง/รูปทรงโปร่งแสง

export type Gender = 'male' | 'female';

export interface AnatomicalPart {
  id: string;
  nameTh: string;
  nameEn: string;
  specificNameEn?: string; // ชื่อโครงสร้างย่อยเฉพาะจุดจาก Z-Anatomy / NIH HRA
  ta2Latin?: string;       // ชื่อภาษาละตินทางการแพทย์ตามมาตรฐาน Terminologia Anatomica (TA2)
  hierarchyPath?: string[]; // ลำดับชั้นทางกายวิภาคศาสตร์
  meshFile?: string;       // ไฟล์ GLB ต้นทางสำหรับโฟกัสและไฮไลต์เฉพาะชิ้น
  nodeName?: string;       // ชื่อ Node จริงในไฟล์ GLB
  system: BodySystem;
  subsystem?: string;
  gender?: Gender;
  categoryTh: string;
  categoryEn: string;
  position: [number, number, number];
  cameraTarget?: [number, number, number];
  cameraDistance?: number;
  descriptionTh: string;
  descriptionEn: string;
  functionsTh: string[];
  functionsEn: string[];
  clinicalSignificanceTh: string;
  funFactTh: string;
  relatedOrganIds?: string[];
}

export interface SystemLayerState {
  visible: boolean;
  opacity: number; // 0.0 - 1.0
  color: string;
  nameTh: string;
  nameEn: string;
  icon: string;
}

export type SystemLayerMap = Record<BodySystem, SystemLayerState>;

export interface CameraPreset {
  id: string;
  nameTh: string;
  nameEn: string;
  target: [number, number, number];
  position: [number, number, number];
  icon: string;
}

export interface QuizQuestion {
  id: string;
  questionTh: string;
  targetOrganId: string;
  optionsTh: { id: string; label: string }[];
  explanationTh: string;
  funFactTh?: string;
}

// =========================================================================
// Google Sheets / Apps Script Backend Quiz & Admin Types
// =========================================================================
export type CorrectOptionKey = 'A' | 'B' | 'C' | 'D';
export type QuizDifficulty = 'easy' | 'medium' | 'hard';
export type QuizGenderScope = 'both' | 'male' | 'female';
export type QuizTimerMode = 'per_question' | 'total' | 'none';

export interface ManagedQuizQuestion {
  id: string;
  questionTh: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: CorrectOptionKey;
  targetOrganId: string;
  gender: QuizGenderScope;
  difficulty: QuizDifficulty;
  timeLimitSec: number; // 0 = ใช้ค่าเวลารวมจาก Settings
  explanationTh: string;
  funFactTh: string;
  active: boolean;
  order: number;
  updatedAt?: string;
}

export interface QuizSettings {
  quizTitle: string;
  welcomeMessage: string;
  timerMode: QuizTimerMode;
  timePerQuestionSec: number;
  totalTimeSec: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  requireStudentInfo: boolean;
  showExplanation: boolean;
  questionLimit: number; // 0 = ใช้ทุกข้อที่เปิดใช้งาน
  passPercentage: number;
  isQuizOpen: boolean;
}

export interface QuizScoreRecord {
  id: string;
  timestamp: string;
  studentName: string;
  studentClass: string;
  studentNo: string;
  score: number;
  total: number;
  percentage: number;
  passed: boolean;
  timeUsedSec: number;
  timerMode: QuizTimerMode | string;
  genderView: Gender | string;
  answers?: QuizAnswerDetail[];
}

export interface QuizAnswerDetail {
  questionId: string;
  selectedKey: CorrectOptionKey | 'TIMEOUT';
  correctKey: CorrectOptionKey;
  isCorrect: boolean;
}

export interface QuizBundle {
  settings: QuizSettings;
  questions: ManagedQuizQuestion[];
  source: 'firebase' | 'sheets' | 'local';
}

export type AppFontFamily = 'Prompt' | 'Sarabun' | 'Kanit' | 'Noto Sans Thai';
export type AppFontScale = 'small' | 'normal' | 'large';

export interface SiteSettings {
  siteTitle: string;
  siteBadge: string;
  siteSubtitle: string;
  schoolName: string;
  teacherName: string;
  contactText: string;
  announcementText: string;
  footerText: string;
  fontFamily: AppFontFamily;
  fontScale: AppFontScale;
  primaryColor: string;
  showAnnouncement: boolean;
  updatedAt?: string;
}

// =========================================================================
// System Usage Analytics Types (Privacy-safe, Firestore quota-efficient)
// =========================================================================
export type DeviceCategory = 'mobile' | 'tablet' | 'desktop';

export interface UsageSummary {
  totalVisits: number;
  uniqueVisitors: number;
  totalHeartDeepOpens: number;
  totalQuizStarts: number;
  totalQuizCompletes: number;
  totalOrganClicks: number;
  totalSearches: number;
  maleViews: number;
  femaleViews: number;
  deviceCounts: {
    mobile: number;
    tablet: number;
    desktop: number;
  };
  organViews: Record<string, number>;
  lastVisitAt?: string;
}

export interface DailyUsageRecord {
  date: string; // YYYY-MM-DD (Asia/Bangkok)
  visits: number;
  uniqueVisitors: number;
  heartDeepOpens: number;
  quizStarts: number;
  quizCompletes: number;
  organClicks: number;
  mobile: number;
  tablet: number;
  desktop: number;
  updatedAt?: string;
}

export interface UsageVisitLog {
  id: string;
  timestamp: string;
  date: string;
  deviceType: DeviceCategory;
  os: string;
  browser: string;
  screenSize: string;
  source: string;
  genderStart: Gender | string;
}

export interface UsageAnalyticsBundle {
  summary: UsageSummary;
  daily: DailyUsageRecord[];
  recentLogs: UsageVisitLog[];
  source: 'firebase' | 'local';
  latencyMs?: number;
}
