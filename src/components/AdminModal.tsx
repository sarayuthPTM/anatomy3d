import React, { useState, useMemo } from 'react';
import {
  X,
  Lock,
  Plus,
  Pencil,
  Trash2,
  Save,
  Clock,
  Trophy,
  Link2,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Download,
  RefreshCw,
  ExternalLink,
  Search,
  Database,
  FileSpreadsheet,
  Sliders,
  BookOpen,
  ArrowLeft,
  Menu,
  Type,
  Building2,
  Settings,
  Megaphone,
  RotateCcw,
  BarChart3,
} from 'lucide-react';
import {
  AppFontFamily,
  AppFontScale,
  CorrectOptionKey,
  ManagedQuizQuestion,
  QuizDifficulty,
  QuizGenderScope,
  QuizScoreRecord,
  QuizSettings,
  QuizTimerMode,
  SiteSettings,
  UsageAnalyticsBundle,
} from '../types/anatomy';
import { anatomicalParts } from '../data/anatomyData';
import { AnalyticsPanel } from './AnalyticsPanel';
import { fetchUsageAnalytics, resetUsageAnalytics } from '../lib/analyticsApi';
import {
  applySiteSettingsToDocument,
  clearAdminScores,
  DEFAULT_QUIZ_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  deleteAdminQuestion,
  exportScoresToCsv,
  fetchAdminData,
  fetchSiteSettings,
  FIREBASE_CONSOLE_URL,
  FIRESTORE_ENABLE_URL,
  getGasWebAppUrl,
  importQuestionsFromGoogleSheets,
  pingFirebaseConnection,
  saveAdminQuestion,
  saveAdminSettings,
  saveSiteSettings,
  seedAdminDatabase,
  setGasWebAppUrl,
  SPREADSHEET_URL,
} from '../lib/quizApi';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteSettings?: SiteSettings;
  onSiteSettingsChange?: (site: SiteSettings) => void;
}

type AdminTab = 'questions' | 'settings' | 'scores' | 'analytics' | 'site' | 'connection';

const EMPTY_QUESTION: ManagedQuizQuestion = {
  id: '',
  questionTh: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctOption: 'A',
  targetOrganId: 'heart',
  gender: 'both',
  difficulty: 'medium',
  timeLimitSec: 0,
  explanationTh: '',
  funFactTh: '',
  active: true,
  order: 1,
};

const FONT_OPTIONS: Array<{ value: AppFontFamily; label: string; desc: string }> = [
  { value: 'Prompt', label: 'Prompt (พร้อม)', desc: 'ทันสมัย คมชัด เหมาะกับเว็บการสอน' },
  { value: 'Sarabun', label: 'Sarabun (สารบรรณ)', desc: 'เป็นทางการ อ่านง่ายสไตล์ราชการ' },
  { value: 'Kanit', label: 'Kanit (คณิต)', desc: 'โค้งมน สบายตา เหมาะกับนักเรียน' },
  { value: 'Noto Sans Thai', label: 'Noto Sans Thai', desc: 'มาตรฐานสากล เรียบสะอาด' },
];

const PRIMARY_COLOR_PRESETS = [
  { hex: '#1E3A8A', label: 'กรมท่า (ค่าเริ่มต้น)' },
  { hex: '#0F766E', label: 'เขียวน้ำทะเลการแพทย์' },
  { hex: '#4338CA', label: 'น้ำเงินอินดิโก' },
  { hex: '#BE123C', label: 'แดงเลือดหมู' },
  { hex: '#0369A1', label: 'ฟ้าเข้มวิทยาศาสตร์' },
];

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  siteSettings: initialSiteSettings,
  onSiteSettingsChange,
}) => {
  const [pin, setPin] = useState('');
  const [authPin, setAuthPin] = useState('');
  const [isAuthed, setIsAuthed] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [source, setSource] = useState<'firebase' | 'sheets' | 'local'>('firebase');
  const [activeTab, setActiveTab] = useState<AdminTab>('questions');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [questions, setQuestions] = useState<ManagedQuizQuestion[]>([]);
  const [settings, setSettings] = useState<QuizSettings>(DEFAULT_QUIZ_SETTINGS);
  const [siteForm, setSiteForm] = useState<SiteSettings>(
    initialSiteSettings || DEFAULT_SITE_SETTINGS
  );
  const [scores, setScores] = useState<QuizScoreRecord[]>([]);
  const [sheetUrl, setSheetUrl] = useState(FIREBASE_CONSOLE_URL);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);

  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [editingQuestion, setEditingQuestion] = useState<ManagedQuizQuestion | null>(null);
  const [qSearch, setQSearch] = useState('');
  const [newAdminPin, setNewAdminPin] = useState('');
  const [scoreSearch, setScoreSearch] = useState('');

  const [gasUrlInput, setGasUrlInput] = useState(() => getGasWebAppUrl());
  const [pingResult, setPingResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [analyticsBundle, setAnalyticsBundle] = useState<UsageAnalyticsBundle | null>(null);
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState(false);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 3500);
  };

  const scoreStats = useMemo(() => {
    if (scores.length === 0) {
      return { count: 0, avgPct: 0, maxPct: 0, passRate: 0 };
    }
    const sum = scores.reduce((acc, s) => acc + s.percentage, 0);
    const maxPct = Math.max(...scores.map((s) => s.percentage));
    const passed = scores.filter((s) => s.passed).length;
    return {
      count: scores.length,
      avgPct: Math.round(sum / scores.length),
      maxPct,
      passRate: Math.round((passed / scores.length) * 100),
    };
  }, [scores]);

  const itemAnalysis = useMemo(() => {
    const stats = new Map<string, { total: number; correct: number }>();
    for (const s of scores) {
      if (!Array.isArray(s.answers)) continue;
      for (const a of s.answers) {
        if (!a?.questionId) continue;
        const cur = stats.get(a.questionId) || { total: 0, correct: 0 };
        cur.total += 1;
        if (a.isCorrect) cur.correct += 1;
        stats.set(a.questionId, cur);
      }
    }
    const qMap = new Map(questions.map((q) => [q.id, q.questionTh]));
    return Array.from(stats.entries())
      .map(([id, st]) => ({
        id,
        label: qMap.get(id) || id,
        total: st.total,
        correct: st.correct,
        pct: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
      }))
      .sort((a, b) => a.pct - b.pct);
  }, [scores, questions]);

  const filteredQuestions = useMemo(() => {
    const q = qSearch.trim().toLowerCase();
    if (!q) return questions;
    return questions.filter(
      (item) =>
        item.questionTh.toLowerCase().includes(q) ||
        item.targetOrganId.toLowerCase().includes(q) ||
        item.optionA.toLowerCase().includes(q) ||
        item.optionB.toLowerCase().includes(q)
    );
  }, [questions, qSearch]);

  const filteredScores = useMemo(() => {
    const s = scoreSearch.trim().toLowerCase();
    if (!s) return scores;
    return scores.filter(
      (r) =>
        r.studentName.toLowerCase().includes(s) ||
        r.studentClass.toLowerCase().includes(s)
    );
  }, [scores, scoreSearch]);

  if (!isOpen) return null;

  const brandColor = siteForm.primaryColor || '#1E3A8A';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setAuthError('กรุณากรอกรหัสผ่าน Admin PIN');
      return;
    }
    setIsLoggingIn(true);
    setAuthError('');
    const [res, siteRes, statsRes] = await Promise.all([
      fetchAdminData(pin.trim()),
      fetchSiteSettings(),
      fetchUsageAnalytics(pin.trim()),
    ]);
    setIsLoggingIn(false);

    if (!res.ok) {
      setAuthError(res.error || 'รหัสผ่านไม่ถูกต้อง');
      return;
    }

    setAuthPin(pin.trim());
    setSource(res.source);
    setQuestions(res.questions || []);
    if (res.settings) setSettings(res.settings);
    setSiteForm(siteRes);
    setScores(res.scores || []);
    if (statsRes.ok && statsRes.data) setAnalyticsBundle(statsRes.data);
    if (res.sheetUrl) setSheetUrl(res.sheetUrl);
    if (typeof res.latencyMs === 'number') setLastLatencyMs(res.latencyMs);
    setIsAuthed(true);
  };

  const handleLoadAnalytics = async (showNotice = false) => {
    if (!authPin) return;
    setIsAnalyticsLoading(true);
    const res = await fetchUsageAnalytics(authPin);
    setIsAnalyticsLoading(false);
    if (res.ok && res.data) {
      setAnalyticsBundle(res.data);
      if (showNotice) {
        showToast(
          'ok',
          res.data.source === 'firebase'
            ? `อัปเดตสถิติล่าสุดแล้ว${res.data.latencyMs ? ` (${res.data.latencyMs} ms)` : ''}`
            : 'แสดงสถิติจากหน่วยความจำในเครื่อง'
        );
      }
    } else if (showNotice) {
      showToast('err', res.error || 'โหลดสถิติไม่สำเร็จ');
    }
  };

  const handleResetAnalytics = async () => {
    if (!window.confirm('ยืนยันรีเซ็ตสถิติการเข้าใช้งานทั้งหมด (รวมกราฟรายวันและประวัติเข้าชมล่าสุด)? ไม่สามารถย้อนกลับได้')) {
      return;
    }
    setIsBusy(true);
    const res = await resetUsageAnalytics(authPin);
    setIsBusy(false);
    if (res.ok) {
      await handleLoadAnalytics(false);
      showToast('ok', 'รีเซ็ตสถิติการเข้าใช้งานเรียบร้อยแล้ว');
    } else {
      showToast('err', res.error || 'รีเซ็ตสถิติไม่สำเร็จ');
    }
  };

  const handleRefresh = async () => {
    setIsBusy(true);
    const [res, siteRes, statsRes] = await Promise.all([
      fetchAdminData(authPin),
      fetchSiteSettings(),
      fetchUsageAnalytics(authPin),
    ]);
    setIsBusy(false);
    if (res.ok) {
      setSource(res.source);
      setQuestions(res.questions || []);
      if (res.settings) setSettings(res.settings);
      setSiteForm(siteRes);
      onSiteSettingsChange?.(siteRes);
      setScores(res.scores || []);
      if (statsRes.ok && statsRes.data) setAnalyticsBundle(statsRes.data);
      if (typeof res.latencyMs === 'number') setLastLatencyMs(res.latencyMs);
      showToast('ok', `ซิงก์ข้อมูลล่าสุดสำเร็จ${res.latencyMs ? ` (${res.latencyMs}ms)` : ''}`);
    } else {
      showToast('err', res.error || 'โหลดข้อมูลไม่สำเร็จ');
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuestion) return;
    if (!editingQuestion.questionTh.trim() || !editingQuestion.optionA.trim() || !editingQuestion.optionB.trim()) {
      showToast('err', 'กรุณากรอกคำถามและตัวเลือกอย่างน้อย 2 ข้อ');
      return;
    }
    setIsBusy(true);
    const payload: ManagedQuizQuestion = {
      ...editingQuestion,
      id: editingQuestion.id || `q_${Date.now()}`,
      order: editingQuestion.order || questions.length + 1,
    };
    const res = await saveAdminQuestion(authPin, payload);
    setIsBusy(false);
    if (res.ok) {
      setQuestions(res.questions || []);
      setEditingQuestion(null);
      showToast(
        'ok',
        res.source === 'firebase'
          ? 'บันทึกข้อสอบลง Firebase Firestore แล้ว'
          : 'บันทึกข้อสอบในเครื่องแล้ว'
      );
    } else {
      showToast('err', res.error || 'บันทึกข้อสอบไม่สำเร็จ');
    }
  };

  const handleToggleActive = async (q: ManagedQuizQuestion) => {
    setIsBusy(true);
    const res = await saveAdminQuestion(authPin, { ...q, active: !q.active });
    setIsBusy(false);
    if (res.ok) {
      setQuestions(res.questions || []);
    } else {
      showToast('err', res.error || 'อัปเดตสถานะไม่สำเร็จ');
    }
  };

  const handleDeleteQuestion = async (q: ManagedQuizQuestion) => {
    if (!window.confirm(`ยืนยันการลบข้อสอบ:\n"${q.questionTh.slice(0, 60)}..." ?`)) return;
    setIsBusy(true);
    const res = await deleteAdminQuestion(authPin, q.id);
    setIsBusy(false);
    if (res.ok) {
      setQuestions(res.questions || []);
      showToast('ok', 'ลบข้อสอบเรียบร้อยแล้ว');
    } else {
      showToast('err', res.error || 'ลบไม่สำเร็จ');
    }
  };

  const handleSeedDefaults = async () => {
    setIsBusy(true);
    const res = await seedAdminDatabase(authPin);
    setIsBusy(false);
    if (res.ok) {
      if (res.questions) setQuestions(res.questions);
      if (res.settings) setSettings(res.settings);
      showToast('ok', 'เติมข้อสอบเริ่มต้นเรียบร้อยแล้ว');
    } else {
      showToast('err', res.error || 'เติมข้อสอบไม่สำเร็จ');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminPin && newAdminPin.trim().length < 4) {
      showToast('err', 'รหัส Admin PIN ใหม่ต้องมีอย่างน้อย 4 ตัวอักษร');
      return;
    }
    setIsBusy(true);
    const res = await saveAdminSettings(authPin, settings, newAdminPin);
    setIsBusy(false);
    if (res.ok) {
      if (res.settings) setSettings(res.settings);
      if (newAdminPin.trim().length >= 4) {
        setAuthPin(newAdminPin.trim());
        setNewAdminPin('');
      }
      showToast(
        'ok',
        res.source === 'firebase'
          ? 'บันทึกการตั้งค่าเวลา & กติกาลง Firebase แล้ว'
          : 'บันทึกการตั้งค่าในเครื่องแล้ว'
      );
    } else {
      showToast('err', res.error || 'บันทึกไม่สำเร็จ');
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteForm.siteTitle.trim()) {
      showToast('err', 'กรุณากรอกชื่อระบบ / ชื่อเว็บไซต์');
      return;
    }
    setIsBusy(true);
    const res = await saveSiteSettings(authPin, siteForm);
    setIsBusy(false);
    if (res.ok && res.site) {
      setSiteForm(res.site);
      onSiteSettingsChange?.(res.site);
      applySiteSettingsToDocument(res.site);
      showToast(
        'ok',
        res.source === 'firebase'
          ? 'บันทึกตั้งค่าระบบและตัวอักษรลง Firebase แล้ว (มีผลทุกเครื่องทันที)'
          : 'บันทึกตั้งค่าระบบในเครื่องแล้ว'
      );
    } else {
      showToast('err', res.error || 'บันทึกตั้งค่าระบบไม่สำเร็จ');
    }
  };

  const handleResetSiteDefaults = () => {
    setSiteForm({ ...DEFAULT_SITE_SETTINGS });
    applySiteSettingsToDocument(DEFAULT_SITE_SETTINGS);
  };

  const handleClearScores = async () => {
    if (!window.confirm('ยืนยันล้างประวัติคะแนนนักเรียนทั้งหมด? การกระทำนี้ไม่สามารถย้อนกลับได้')) return;
    setIsBusy(true);
    const res = await clearAdminScores(authPin);
    setIsBusy(false);
    if (res.ok) {
      setScores([]);
      showToast('ok', 'ล้างประวัติคะแนนเรียบร้อยแล้ว');
    } else {
      showToast('err', res.error || 'ล้างคะแนนไม่สำเร็จ');
    }
  };

  const handleTestFirebase = async () => {
    setIsBusy(true);
    const res = await pingFirebaseConnection();
    setIsBusy(false);
    if (res.ok) {
      setSource('firebase');
      setLastLatencyMs(res.latencyMs ?? null);
      setPingResult({
        ok: true,
        text: `เชื่อมต่อ Firebase Firestore สำเร็จ! พบข้อสอบ ${res.questionCount ?? 0} ข้อ (ความเร็ว ${res.latencyMs ?? 0} ms)`,
      });
      if (isAuthed) {
        await handleRefresh();
      }
    } else {
      setPingResult({ ok: false, text: res.error || 'เชื่อมต่อ Firebase ไม่สำเร็จ' });
    }
  };

  const handleImportFromSheets = async () => {
    const cleaned = gasUrlInput.trim();
    if (!cleaned) {
      showToast('err', 'กรุณากรอก URL ของ Google Apps Script ก่อนนำเข้า');
      return;
    }
    setGasWebAppUrl(cleaned);
    setIsBusy(true);
    const res = await importQuestionsFromGoogleSheets(authPin, cleaned);
    setIsBusy(false);
    if (res.ok) {
      if (res.questions) setQuestions(res.questions);
      if (res.settings) setSettings(res.settings);
      setPingResult({
        ok: true,
        text: `นำเข้าข้อสอบจาก Google Sheets เข้า Firebase สำเร็จ ${res.importedCount ?? 0} ข้อ!`,
      });
      showToast('ok', `นำเข้าข้อสอบ ${res.importedCount ?? 0} ข้อเรียบร้อยแล้ว`);
    } else {
      setPingResult({ ok: false, text: res.error || 'นำเข้าไม่สำเร็จ' });
      showToast('err', res.error || 'นำเข้าไม่สำเร็จ');
    }
  };

  const navItems: Array<{
    id: AdminTab;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    group: 'quiz' | 'system';
  }> = [
    { id: 'questions', label: 'คลังข้อสอบ', desc: 'เพิ่ม/แก้ไข/เฉลย', icon: BookOpen, badge: questions.length, group: 'quiz' },
    { id: 'settings', label: 'ตั้งเวลา & กติกา', desc: 'จับเวลา/เกณฑ์ผ่าน/PIN', icon: Sliders, group: 'quiz' },
    { id: 'scores', label: 'ผลคะแนนนักเรียน', desc: 'สถิติ & ส่งออก Excel', icon: Trophy, badge: scores.length, group: 'quiz' },
    { id: 'analytics', label: 'สถิติการใช้งาน', desc: 'ยอดเข้าชม/กราฟ/อุปกรณ์', icon: BarChart3, badge: analyticsBundle?.summary.totalVisits, group: 'system' },
    { id: 'site', label: 'ตั้งค่าระบบ & ตัวอักษร', desc: 'ชื่อเว็บ/ฟอนต์/โรงเรียน', icon: Type, group: 'system' },
    { id: 'connection', label: 'เชื่อมต่อฐานข้อมูล', desc: 'Firebase & นำเข้า Sheets', icon: Link2, group: 'system' },
  ];

  const activeNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 focus:outline-none text-sm transition';

  const selectTab = (id: AdminTab) => {
    setActiveTab(id);
    setSidebarOpen(false);
    if (id === 'analytics' && isAuthed) {
      void handleLoadAnalytics(false);
    }
  };

  const activeFontStack = `'${siteForm.fontFamily || 'Prompt'}', 'Sarabun', system-ui, sans-serif`;

  return (
    <div
      className="fixed inset-0 z-50 w-screen h-screen bg-slate-50 text-slate-800 flex flex-col overflow-hidden"
      style={{ fontFamily: activeFontStack }}
    >
      {/* PIN Login View (Clean centered white card on airy light canvas) */}
      {!isAuthed ? (
        <>
          <header
            className="text-white shadow-sm flex-shrink-0"
            style={{ backgroundColor: brandColor }}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FBBF24] text-slate-950 flex items-center justify-center flex-shrink-0">
                  <Database className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-black text-base text-white truncate">
                    {siteForm.siteTitle || '3D Anatomy Studio'} — Admin
                  </h2>
                  <p className="text-[11px] text-white/80 truncate">
                    ระบบจัดการหลังบ้าน{siteForm.schoolName ? ` • ${siteForm.schoolName}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold transition cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>กลับหน้า 3D</span>
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-100 flex items-center justify-center p-4 sm:p-8">
            <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-9 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#1E3A8A]/10 border border-[#1E3A8A]/20 text-[#1E3A8A] flex items-center justify-center">
                  <Lock className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-slate-900">เข้าสู่ระบบผู้ดูแล (ครูผู้สอน)</h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  กรอกรหัสผ่าน Admin PIN เพื่อจัดการข้อสอบ เวลาเรียน ตัวอักษร และข้อมูลระบบ
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setAuthError('');
                  }}
                  placeholder="กรอก Admin PIN"
                  className="w-full px-4 py-3.5 rounded-xl bg-slate-50 border border-slate-300 focus:bg-white focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 focus:outline-none text-center text-xl tracking-[0.35em] font-mono text-slate-900"
                />
                {authError && (
                  <p className="text-xs text-rose-600 text-center font-semibold bg-rose-50 border border-rose-200 rounded-xl py-2 px-3">
                    {authError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] hover:brightness-105 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 disabled:opacity-60 cursor-pointer transition"
                >
                  {isLoggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>เข้าสู่หน้าหลังบ้าน</span>
                </button>
              </form>

              <div className="pt-5 border-t border-slate-200 space-y-2.5 text-center">
                <p className="text-xs text-slate-500">
                  เชื่อมต่อไปยังฐานข้อมูล <strong className="text-slate-700">Firebase Firestore</strong>{' '}
                  (<code className="text-[#1E3A8A] font-mono">anatomy3d-studio-app</code>)
                </p>
                <button
                  type="button"
                  onClick={handleTestFirebase}
                  disabled={isBusy}
                  className="px-4 py-2 rounded-xl bg-[#1E3A8A]/10 hover:bg-[#1E3A8A]/15 text-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer transition"
                >
                  {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                  ทดสอบความเร็ว Firebase Firestore
                </button>
                {pingResult && (
                  <p className={`text-xs font-semibold ${pingResult.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {pingResult.text}
                  </p>
                )}
                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-0.5">
                  <p>ผู้พัฒนาเว็บไซต์: <strong className="text-[#1E3A8A]">ว่าที่ ร.ต.ศรายุทธ พงค์ทองเมือง</strong> (ใช้ Antigravity ในการเขียนโค้ด)</p>
                  <p>ผู้ตรวจสอบความถูกต้องของเนื้อหากายวิภาคของร่างกายทั้งหมด: <strong className="text-amber-700">นางสาวเจตินาร์ นายนุ้ย</strong></p>
                </div>
              </div>
            </div>
          </main>
        </>
      ) : (
        /* Authenticated Full-Screen Sidebar Dashboard */
        <div className="flex flex-1 min-h-0 overflow-hidden relative">
          {/* Mobile backdrop for slide-over sidebar */}
          {sidebarOpen && (
            <div
              className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
          )}

          {/* LEFT SIDEBAR (Fixed w-64 on desktop, slide-over drawer on mobile) */}
          <aside
            className={`fixed lg:static inset-y-0 left-0 z-40 w-72 lg:w-64 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 transition-transform duration-200 shadow-xl lg:shadow-none ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
            }`}
          >
            {/* Sidebar Brand Header */}
            <div
              className="px-4 h-16 flex items-center justify-between gap-2 text-white flex-shrink-0"
              style={{ backgroundColor: brandColor }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FBBF24] text-slate-950 flex items-center justify-center flex-shrink-0 shadow-sm">
                  <Database className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="font-black text-sm block truncate leading-tight">
                    {siteForm.siteTitle || '3D Anatomy Studio'}
                  </span>
                  <span className="text-[11px] text-white/80 block truncate">
                    Admin Dashboard
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sidebar Navigation Groups */}
            <div className="flex-1 overflow-y-auto p-3 space-y-5">
              {/* Group 1: Quiz & Assessment */}
              <div className="space-y-1">
                <div className="px-3 pb-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  การจัดการแบบทดสอบ
                </div>
                {navItems
                  .filter((i) => i.group === 'quiz')
                  .map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => selectTab(item.id)}
                        className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-left transition cursor-pointer ${
                          active
                            ? 'bg-blue-50 text-[#1E3A8A] border border-blue-200/80 shadow-xs'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            active ? 'bg-[#1E3A8A] text-[#FBBF24]' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-bold block truncate">{item.label}</span>
                          <span className="text-[11px] text-slate-400 block truncate">{item.desc}</span>
                        </div>
                        {typeof item.badge === 'number' && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                              active ? 'bg-[#FBBF24] text-slate-950' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>

              {/* Group 2: System & Appearance */}
              <div className="space-y-1">
                <div className="px-3 pb-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  ตั้งค่าระบบ &amp; ข้อมูล
                </div>
                {navItems
                  .filter((i) => i.group === 'system')
                  .map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => selectTab(item.id)}
                        className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-left transition cursor-pointer ${
                          active
                            ? 'bg-blue-50 text-[#1E3A8A] border border-blue-200/80 shadow-xs'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            active ? 'bg-[#1E3A8A] text-[#FBBF24]' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-bold block truncate">{item.label}</span>
                          <span className="text-[11px] text-slate-400 block truncate">{item.desc}</span>
                        </div>
                        {typeof item.badge === 'number' && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                              active ? 'bg-[#FBBF24] text-slate-950' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>

              {/* Quick School Info Card inside Sidebar */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-slate-700">
                  <Building2 className="w-3.5 h-3.5 text-[#1E3A8A]" />
                  <span className="truncate">{siteForm.schoolName || 'ยังไม่ระบุชื่อโรงเรียน'}</span>
                </div>
                {siteForm.teacherName && (
                  <p className="text-[11px] text-slate-500 truncate">ผู้สอน: {siteForm.teacherName}</p>
                )}
                <div className="pt-1.5 border-t border-slate-200 text-[10.5px] text-slate-600 space-y-1 leading-snug">
                  <p>พัฒนาเว็บ: <strong className="text-[#1E3A8A]">ว่าที่ ร.ต.ศรายุทธ พงค์ทองเมือง</strong><span className="block text-[9.5px] text-slate-400">ใช้ Antigravity ในการเขียนโค้ด</span></p>
                  <p>ตรวจสอบเนื้อหากายวิภาค: <strong className="text-amber-700">นางสาวเจตินาร์ นายนุ้ย</strong></p>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-slate-200 text-[11px]">
                  <span className="text-slate-500">ฟอนต์: <strong className="text-slate-700">{siteForm.fontFamily}</strong></span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    {source === 'firebase' ? 'ออนไลน์' : 'แคช'}
                  </span>
                </div>
              </div>
            </div>

            {/* Sidebar Footer Actions */}
            <div className="p-3 border-t border-slate-200 space-y-2 flex-shrink-0 bg-slate-50/70">
              <a
                href={sheetUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <FileSpreadsheet className="w-4 h-4" />
                เปิด Firebase Console
              </a>
              <button
                onClick={onClose}
                className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <ArrowLeft className="w-4 h-4" />
                กลับสู่หน้าโมเดล 3D
              </button>
            </div>
          </aside>

          {/* RIGHT MAIN PANEL */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50">
            {/* Clean White Topbar */}
            <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  aria-label="เปิดเมนู"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-black text-slate-900 truncate leading-tight">
                    {activeNav.label}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                    {activeNav.desc}
                    {lastLatencyMs !== null && source === 'firebase' ? ` • ซิงก์เร็ว ${lastLatencyMs} ms` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={handleRefresh}
                  disabled={isBusy}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition"
                  title="รีเฟรชข้อมูลล่าสุด"
                >
                  <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">รีเฟรช</span>
                </button>
                <button
                  onClick={onClose}
                  className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  title="กลับหน้า 3D"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Toast Notification Bar */}
            {toast && (
              <div
                className={`px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 flex-shrink-0 border-b ${
                  toast.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {toast.type === 'ok' ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                )}
                <span>{toast.text}</span>
              </div>
            )}

            {/* Main Scrollable Content */}
            <main className="flex-1 overflow-y-auto">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 pb-12">
                {/* TAB 1: QUESTIONS CRUD */}
                {activeTab === 'questions' && (
                  <>
                    {editingQuestion ? (
                      <form
                        onSubmit={handleSaveQuestion}
                        className="p-5 sm:p-7 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-5"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                          <div>
                            <h3 className="font-black text-base sm:text-lg text-[#1E3A8A]">
                              {editingQuestion.id ? 'แก้ไขข้อสอบ' : 'เพิ่มข้อสอบใหม่'}
                            </h3>
                            <p className="text-xs text-slate-500">กรอกโจทย์ ตัวเลือก และเลือกคำตอบที่ถูกต้อง</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingQuestion(null)}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition"
                          >
                            ยกเลิก
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs sm:text-sm font-bold text-slate-700">โจทย์คำถาม *</label>
                          <textarea
                            rows={2}
                            value={editingQuestion.questionTh}
                            onChange={(e) =>
                              setEditingQuestion({ ...editingQuestion, questionTh: e.target.value })
                            }
                            placeholder="พิมพ์คำถามทางกายวิภาคศาสตร์..."
                            className={inputCls}
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {(['A', 'B', 'C', 'D'] as CorrectOptionKey[]).map((key, idx) => {
                            const field = `option${key}` as 'optionA' | 'optionB' | 'optionC' | 'optionD';
                            const isCorrect = editingQuestion.correctOption === key;
                            return (
                              <div
                                key={key}
                                className={`p-3.5 rounded-xl border-2 transition ${
                                  isCorrect ? 'bg-emerald-50/70 border-emerald-400' : 'bg-slate-50 border-slate-200'
                                }`}
                              >
                                <div className="flex items-center justify-between mb-2">
                                  <label className="text-xs font-bold text-slate-700">
                                    ตัวเลือก {['ก', 'ข', 'ค', 'ง'][idx]} ({key})
                                  </label>
                                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 cursor-pointer">
                                    <input
                                      type="radio"
                                      name="correctOption"
                                      checked={isCorrect}
                                      onChange={() =>
                                        setEditingQuestion({ ...editingQuestion, correctOption: key })
                                      }
                                      className="accent-emerald-600 w-4 h-4"
                                    />
                                    เฉลยข้อนี้
                                  </label>
                                </div>
                                <input
                                  type="text"
                                  value={editingQuestion[field]}
                                  onChange={(e) =>
                                    setEditingQuestion({ ...editingQuestion, [field]: e.target.value })
                                  }
                                  placeholder={`กรอกตัวเลือก ${key}`}
                                  className="w-full px-3.5 py-2 rounded-lg bg-white border border-slate-300 focus:border-[#1E3A8A] focus:outline-none text-sm text-slate-900"
                                />
                              </div>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700">อวัยวะเป้าหมาย 3D</label>
                            <select
                              value={editingQuestion.targetOrganId}
                              onChange={(e) =>
                                setEditingQuestion({ ...editingQuestion, targetOrganId: e.target.value })
                              }
                              className={inputCls}
                            >
                              {anatomicalParts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.nameTh} ({p.id})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700">เพศที่เกี่ยวข้อง</label>
                            <select
                              value={editingQuestion.gender}
                              onChange={(e) =>
                                setEditingQuestion({ ...editingQuestion, gender: e.target.value as QuizGenderScope })
                              }
                              className={inputCls}
                            >
                              <option value="both">ใช้ได้ทั้งชาย/หญิง</option>
                              <option value="male">เพศชายเท่านั้น</option>
                              <option value="female">เพศหญิงเท่านั้น</option>
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700">ความยาก</label>
                            <select
                              value={editingQuestion.difficulty}
                              onChange={(e) =>
                                setEditingQuestion({ ...editingQuestion, difficulty: e.target.value as QuizDifficulty })
                              }
                              className={inputCls}
                            >
                              <option value="easy">ง่าย (Easy)</option>
                              <option value="medium">ปานกลาง (Medium)</option>
                              <option value="hard">ยาก (Hard)</option>
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700">เวลาเฉพาะข้อ (วิ, 0=ค่ากลาง)</label>
                            <input
                              type="number"
                              min={0}
                              max={600}
                              value={editingQuestion.timeLimitSec}
                              onChange={(e) =>
                                setEditingQuestion({
                                  ...editingQuestion,
                                  timeLimitSec: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className={`${inputCls} font-mono`}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700">คำอธิบายเฉลย</label>
                            <textarea
                              rows={2}
                              value={editingQuestion.explanationTh}
                              onChange={(e) =>
                                setEditingQuestion({ ...editingQuestion, explanationTh: e.target.value })
                              }
                              placeholder="อธิบายเหตุผลของคำตอบที่ถูกต้อง..."
                              className={inputCls}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-700">เกร็ดน่ารู้ (ไม่บังคับ)</label>
                            <textarea
                              rows={2}
                              value={editingQuestion.funFactTh}
                              onChange={(e) =>
                                setEditingQuestion({ ...editingQuestion, funFactTh: e.target.value })
                              }
                              placeholder="ข้อเท็จจริงทางการแพทย์เพิ่มเติม..."
                              className={inputCls}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                          <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editingQuestion.active}
                              onChange={(e) =>
                                setEditingQuestion({ ...editingQuestion, active: e.target.checked })
                              }
                              className="accent-emerald-600 w-4 h-4 rounded"
                            />
                            เปิดใช้งานข้อสอบนี้
                          </label>
                          <div className="flex gap-2.5">
                            <button
                              type="button"
                              onClick={() => setEditingQuestion(null)}
                              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer transition"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="submit"
                              disabled={isBusy}
                              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] hover:brightness-105 text-slate-950 text-sm font-black flex items-center gap-2 shadow-md shadow-amber-500/20 disabled:opacity-60 cursor-pointer transition"
                            >
                              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                              บันทึกข้อสอบ
                            </button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="relative flex-1 min-w-[220px] max-w-lg">
                            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              value={qSearch}
                              onChange={(e) => setQSearch(e.target.value)}
                              placeholder="ค้นหาคำถาม หรือชื่ออวัยวะ..."
                              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/15 focus:outline-none shadow-xs"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            {questions.length === 0 && (
                              <button
                                onClick={handleSeedDefaults}
                                disabled={isBusy}
                                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-xs sm:text-sm font-bold text-[#1E3A8A] disabled:opacity-60 cursor-pointer shadow-xs"
                              >
                                เติมข้อสอบเริ่มต้น 8 ข้อ
                              </button>
                            )}
                            <button
                              onClick={() => setEditingQuestion({ ...EMPTY_QUESTION, order: questions.length + 1 })}
                              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] hover:brightness-105 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-amber-500/20 cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-4 h-4" />
                              เพิ่มข้อสอบใหม่
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3">
                          {filteredQuestions.map((q, idx) => (
                            <div
                              key={q.id}
                              className={`p-4 sm:p-5 rounded-2xl border bg-white shadow-xs transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-md ${
                                q.active ? 'border-slate-200' : 'border-slate-200 opacity-65 bg-slate-50'
                              }`}
                            >
                              <div className="space-y-1.5 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-2.5 py-0.5 rounded-lg bg-[#1E3A8A]/10 font-mono text-xs font-bold text-[#1E3A8A]">
                                    #{idx + 1}
                                  </span>
                                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                                    เฉลย: {q.correctOption}
                                  </span>
                                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-mono">
                                    {q.targetOrganId}
                                  </span>
                                  {q.timeLimitSec > 0 && (
                                    <span className="px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-mono">
                                      ⏱ {q.timeLimitSec}วิ
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                                  {q.questionTh}
                                </p>
                                <p className="text-xs text-slate-500 truncate">
                                  A: {q.optionA} &nbsp;|&nbsp; B: {q.optionB} &nbsp;|&nbsp; C: {q.optionC} &nbsp;|&nbsp; D: {q.optionD}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 flex-shrink-0">
                                <button
                                  onClick={() => handleToggleActive(q)}
                                  disabled={isBusy}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                                    q.active
                                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                                      : 'bg-slate-100 text-slate-500 border-slate-300 hover:bg-slate-200'
                                  }`}
                                >
                                  {q.active ? 'เปิดใช้' : 'ปิดไว้'}
                                </button>
                                <button
                                  onClick={() => setEditingQuestion(q)}
                                  className="p-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1E3A8A] border border-blue-200 cursor-pointer transition"
                                  title="แก้ไข"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteQuestion(q)}
                                  disabled={isBusy}
                                  className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer transition"
                                  title="ลบ"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                          {filteredQuestions.length === 0 && (
                            <div className="p-12 text-center text-sm text-slate-500 bg-white rounded-2xl border border-dashed border-slate-300">
                              ไม่พบข้อสอบที่ตรงกับเงื่อนไข
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* TAB 2: TIMER & QUIZ SETTINGS */}
                {activeTab === 'settings' && (
                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-7 space-y-5"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs sm:text-sm font-bold text-slate-700">ชื่อหัวข้อแบบทดสอบ</label>
                        <input
                          type="text"
                          value={settings.quizTitle}
                          onChange={(e) => setSettings({ ...settings, quizTitle: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs sm:text-sm font-bold text-slate-700">สถานะการเปิดสอบ</label>
                        <select
                          value={settings.isQuizOpen ? 'open' : 'closed'}
                          onChange={(e) => setSettings({ ...settings, isQuizOpen: e.target.value === 'open' })}
                          className={inputCls}
                        >
                          <option value="open">🟢 เปิดให้นักเรียนเข้าทำแบบทดสอบ</option>
                          <option value="closed">🔴 ปิดรับคำตอบชั่วคราว</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs sm:text-sm font-bold text-slate-700">ข้อความต้อนรับก่อนเริ่มทำ</label>
                      <textarea
                        rows={2}
                        value={settings.welcomeMessage}
                        onChange={(e) => setSettings({ ...settings, welcomeMessage: e.target.value })}
                        className={inputCls}
                      />
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3.5">
                      <div className="flex items-center gap-2 text-sm font-black text-[#1E3A8A]">
                        <Clock className="w-4 h-4" />
                        <span>ตั้งค่าเวลาเล่น (Timer Settings)</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-700">โหมดการจับเวลา</label>
                          <select
                            value={settings.timerMode}
                            onChange={(e) => setSettings({ ...settings, timerMode: e.target.value as QuizTimerMode })}
                            className={inputCls}
                          >
                            <option value="per_question">จับเวลาต่อข้อ (แนะนำ)</option>
                            <option value="total">จับเวลารวมทั้งชุด</option>
                            <option value="none">ไม่จำกัดเวลา</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-700">เวลาต่อข้อ (วินาที)</label>
                          <input
                            type="number"
                            min={5}
                            max={600}
                            value={settings.timePerQuestionSec}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                timePerQuestionSec: Math.max(5, Number(e.target.value) || 25),
                              })
                            }
                            className={`${inputCls} font-mono`}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-slate-700">เวลารวมทั้งชุด (วินาที)</label>
                          <input
                            type="number"
                            min={30}
                            max={7200}
                            value={settings.totalTimeSec}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                totalTimeSec: Math.max(30, Number(e.target.value) || 300),
                              })
                            }
                            className={`${inputCls} font-mono`}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs sm:text-sm font-bold text-slate-700">
                          จำนวนข้อสอบต่อรอบ (0 = ใช้ทั้งหมด)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={200}
                          value={settings.questionLimit}
                          onChange={(e) =>
                            setSettings({ ...settings, questionLimit: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs sm:text-sm font-bold text-slate-700">เกณฑ์ผ่านร้อยละ (%)</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={settings.passPercentage}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              passPercentage: Math.max(1, Math.min(100, Number(e.target.value) || 60)),
                            })
                          }
                          className={`${inputCls} font-mono`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { key: 'shuffleQuestions' as const, label: 'สุ่มลำดับข้อสอบทุกครั้งที่เล่น' },
                        { key: 'shuffleOptions' as const, label: 'สุ่มสลับตัวเลือก ก-ง ทุกข้อ' },
                        { key: 'requireStudentInfo' as const, label: 'บังคับกรอกชื่อ-ชั้น-เลขที่ ก่อนเริ่ม' },
                        { key: 'showExplanation' as const, label: 'แสดงเฉลยและคำอธิบายทันทีหลังตอบ' },
                      ].map((opt) => (
                        <label
                          key={opt.key}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-sm font-medium text-slate-800 cursor-pointer hover:border-[#1E3A8A]/40 hover:bg-blue-50/40 transition"
                        >
                          <input
                            type="checkbox"
                            checked={settings[opt.key]}
                            onChange={(e) => setSettings({ ...settings, [opt.key]: e.target.checked })}
                            className="accent-[#1E3A8A] w-4 h-4"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <label className="text-xs sm:text-sm font-bold text-amber-900 block">
                        เปลี่ยนรหัสผ่าน Admin PIN (เว้นว่างหากไม่ต้องการเปลี่ยน)
                      </label>
                      <input
                        type="password"
                        value={newAdminPin}
                        onChange={(e) => setNewAdminPin(e.target.value)}
                        placeholder="PIN ใหม่อย่างน้อย 4 ตัวอักษร"
                        className="w-full sm:w-72 px-3.5 py-2.5 rounded-xl bg-white border border-amber-300 text-sm font-mono text-slate-900 focus:border-[#D97706] focus:outline-none"
                      />
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="px-7 py-3 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] hover:brightness-105 text-slate-950 font-black text-sm flex items-center gap-2 disabled:opacity-60 cursor-pointer shadow-md shadow-amber-500/20"
                      >
                        {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        บันทึกการตั้งค่าทั้งหมด
                      </button>
                    </div>
                  </form>
                )}

                {/* TAB 3: SCORES & LEADERBOARD */}
                {activeTab === 'scores' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                        <span className="text-xs font-semibold text-slate-500 block">ผู้เข้าทำทั้งหมด</span>
                        <span className="text-2xl sm:text-3xl font-black text-[#1E3A8A] font-mono">{scoreStats.count}</span>
                      </div>
                      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                        <span className="text-xs font-semibold text-slate-500 block">คะแนนเฉลี่ย</span>
                        <span className="text-2xl sm:text-3xl font-black text-[#D97706] font-mono">{scoreStats.avgPct}%</span>
                      </div>
                      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                        <span className="text-xs font-semibold text-slate-500 block">คะแนนสูงสุด</span>
                        <span className="text-2xl sm:text-3xl font-black text-emerald-600 font-mono">{scoreStats.maxPct}%</span>
                      </div>
                      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                        <span className="text-xs font-semibold text-slate-500 block">อัตราสอบผ่าน</span>
                        <span className="text-2xl sm:text-3xl font-black text-indigo-600 font-mono">{scoreStats.passRate}%</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="relative flex-1 min-w-[220px] max-w-lg">
                        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={scoreSearch}
                          onChange={(e) => setScoreSearch(e.target.value)}
                          placeholder="ค้นหาชื่อนักเรียน หรือชั้น/ห้อง..."
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:border-[#1E3A8A] focus:outline-none shadow-xs"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => exportScoresToCsv(scores)}
                          disabled={scores.length === 0}
                          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shadow-sm"
                        >
                          <Download className="w-4 h-4" />
                          ส่งออก CSV (Excel)
                        </button>
                        <button
                          onClick={handleClearScores}
                          disabled={scores.length === 0 || isBusy}
                          className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                          ล้างคะแนน
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-100 text-slate-600 uppercase text-xs border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-3 font-bold">ชื่อ-สกุล</th>
                            <th className="px-4 py-3 font-bold">ชั้น/ห้อง</th>
                            <th className="px-4 py-3 font-bold">เลขที่</th>
                            <th className="px-4 py-3 font-bold text-center">คะแนน</th>
                            <th className="px-4 py-3 font-bold text-center">ผล</th>
                            <th className="px-4 py-3 font-bold text-center">เวลา</th>
                            <th className="px-4 py-3 font-bold">วันเวลา</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                          {filteredScores.map((r) => (
                            <tr key={r.id} className="hover:bg-slate-50 transition">
                              <td className="px-4 py-3 font-bold text-slate-900">{r.studentName}</td>
                              <td className="px-4 py-3 text-slate-600">{r.studentClass}</td>
                              <td className="px-4 py-3 font-mono text-slate-500">{r.studentNo}</td>
                              <td className="px-4 py-3 text-center font-mono font-bold text-[#1E3A8A]">
                                {r.score}/{r.total} ({r.percentage}%)
                              </td>
                              <td className="px-4 py-3 text-center">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                    r.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                                  }`}
                                >
                                  {r.passed ? 'ผ่าน' : 'ไม่ผ่าน'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-center font-mono text-slate-600">{r.timeUsedSec}วิ</td>
                              <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">
                                {r.timestamp ? new Date(r.timestamp).toLocaleString('th-TH') : '-'}
                              </td>
                            </tr>
                          ))}
                          {filteredScores.length === 0 && (
                            <tr>
                              <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                ยังไม่มีประวัติคะแนนผู้เข้าทดสอบ
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Item Analysis (Hardest -> Easiest questions) */}
                    {itemAnalysis.length > 0 && (
                      <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            วิเคราะห์ข้อสอบรายข้อ (Item Analysis)
                          </h3>
                          <span className="text-xs text-slate-500">
                            เรียงจากข้อที่นักเรียนตอบผิดบ่อยที่สุด
                          </span>
                        </div>
                        <div className="space-y-2.5">
                          {itemAnalysis.map((it) => {
                            const barCol =
                              it.pct < 50 ? '#e11d48' : it.pct < 75 ? '#d97706' : '#059669';
                            return (
                              <div key={it.id} className="space-y-1 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-800 truncate">{it.label}</span>
                                  <span className="font-mono font-bold text-slate-700 whitespace-nowrap">
                                    ถูก {it.correct}/{it.total} ({it.pct}%)
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all"
                                    style={{ width: `${Math.max(4, it.pct)}%`, backgroundColor: barCol }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 4: SYSTEM SETTINGS, FONTS, BRANDING & ANNOUNCEMENT */}
                {activeTab === 'site' && (
                  <form onSubmit={handleSaveSiteConfig} className="space-y-5">
                    {/* Site Identity Card */}
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-7 space-y-4">
                      <div className="flex items-center gap-2 text-base font-black text-[#1E3A8A] border-b border-slate-100 pb-3">
                        <Settings className="w-5 h-5" />
                        <span>ข้อมูลเว็บไซต์ &amp; หน่วยงาน</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5 md:col-span-2">
                          <label className="text-xs sm:text-sm font-bold text-slate-700">ชื่อเว็บไซต์ / ชื่อระบบ *</label>
                          <input
                            type="text"
                            value={siteForm.siteTitle}
                            onChange={(e) => setSiteForm({ ...siteForm, siteTitle: e.target.value })}
                            placeholder="เช่น 3D Anatomy Studio"
                            className={inputCls}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs sm:text-sm font-bold text-slate-700">ป้ายกำกับข้างชื่อ (Badge)</label>
                          <input
                            type="text"
                            value={siteForm.siteBadge}
                            onChange={(e) => setSiteForm({ ...siteForm, siteBadge: e.target.value })}
                            placeholder="เช่น เพื่อการสอน"
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs sm:text-sm font-bold text-slate-700">คำบรรยายใต้ชื่อระบบ</label>
                        <input
                          type="text"
                          value={siteForm.siteSubtitle}
                          onChange={(e) => setSiteForm({ ...siteForm, siteSubtitle: e.target.value })}
                          placeholder="เช่น ระบบกายวิภาคศาสตร์ 3 มิติ • ละเอียด ครบ 6 ระบบอวัยวะ"
                          className={inputCls}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs sm:text-sm font-bold text-slate-700">ชื่อโรงเรียน / หน่วยงาน</label>
                          <input
                            type="text"
                            value={siteForm.schoolName}
                            onChange={(e) => setSiteForm({ ...siteForm, schoolName: e.target.value })}
                            placeholder="เช่น โรงเรียน..."
                            className={inputCls}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs sm:text-sm font-bold text-slate-700">ชื่อครูผู้สอน / ผู้จัดทำ</label>
                          <input
                            type="text"
                            value={siteForm.teacherName}
                            onChange={(e) => setSiteForm({ ...siteForm, teacherName: e.target.value })}
                            placeholder="เช่น ครู..."
                            className={inputCls}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs sm:text-sm font-bold text-slate-700">ช่องทางติดต่อ / หมายเหตุ</label>
                          <input
                            type="text"
                            value={siteForm.contactText}
                            onChange={(e) => setSiteForm({ ...siteForm, contactText: e.target.value })}
                            placeholder="เช่น กลุ่มสาระวิทยาศาสตร์ฯ"
                            className={inputCls}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Typography & Theme Card */}
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-7 space-y-5">
                      <div className="flex items-center gap-2 text-base font-black text-[#1E3A8A] border-b border-slate-100 pb-3">
                        <Type className="w-5 h-5" />
                        <span>ตัวอักษร (Font) &amp; สีหลักของระบบ</span>
                      </div>

                      {/* Font family picker */}
                      <div className="space-y-2">
                        <label className="text-xs sm:text-sm font-bold text-slate-700 block">
                          รูปแบบตัวอักษรภาษาไทย (เปลี่ยนทั้งเว็บทันที!)
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {FONT_OPTIONS.map((f) => {
                            const selected = siteForm.fontFamily === f.value;
                            return (
                              <button
                                key={f.value}
                                type="button"
                                onClick={() => {
                                  const next = { ...siteForm, fontFamily: f.value };
                                  setSiteForm(next);
                                  applySiteSettingsToDocument(next);
                                }}
                                className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer ${
                                  selected
                                    ? 'border-[#1E3A8A] bg-blue-50/70 shadow-xs'
                                    : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                                }`}
                                style={{ fontFamily: `'${f.value}', sans-serif` }}
                              >
                                <span className="text-sm font-bold text-slate-900 block">{f.label}</span>
                                <span className="text-[11px] text-slate-500 block mt-0.5">{f.desc}</span>
                                <span className="text-xs text-[#1E3A8A] font-medium block mt-2">
                                  กขคง Anatomy 3D 123
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Font scale + Primary color */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                        <div className="space-y-2">
                          <label className="text-xs sm:text-sm font-bold text-slate-700 block">ขนาดตัวอักษร</label>
                          <div className="grid grid-cols-3 gap-2">
                            {(
                              [
                                { value: 'small', label: 'เล็ก' },
                                { value: 'normal', label: 'ปกติ' },
                                { value: 'large', label: 'ใหญ่สบายตา' },
                              ] as Array<{ value: AppFontScale; label: string }>
                            ).map((s) => (
                              <button
                                key={s.value}
                                type="button"
                                onClick={() => {
                                  const next = { ...siteForm, fontScale: s.value };
                                  setSiteForm(next);
                                  applySiteSettingsToDocument(next);
                                }}
                                className={`py-2.5 rounded-xl border-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                                  siteForm.fontScale === s.value
                                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs sm:text-sm font-bold text-slate-700 block">สีหลักหน้าหลังบ้าน</label>
                          <div className="flex flex-wrap items-center gap-2">
                            {PRIMARY_COLOR_PRESETS.map((c) => (
                              <button
                                key={c.hex}
                                type="button"
                                onClick={() => setSiteForm({ ...siteForm, primaryColor: c.hex })}
                                className={`w-9 h-9 rounded-xl border-2 transition cursor-pointer ${
                                  siteForm.primaryColor === c.hex
                                    ? 'border-slate-900 scale-110 ring-2 ring-amber-400'
                                    : 'border-white shadow-sm'
                                }`}
                                style={{ backgroundColor: c.hex }}
                                title={c.label}
                              />
                            ))}
                            <input
                              type="color"
                              value={siteForm.primaryColor || '#1E3A8A'}
                              onChange={(e) => setSiteForm({ ...siteForm, primaryColor: e.target.value })}
                              className="w-9 h-9 rounded-xl border border-slate-300 cursor-pointer p-0.5 bg-white"
                              title="เลือกสีเอง"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Live Header Preview */}
                      <div className="p-4 rounded-2xl bg-slate-950 text-white border border-slate-800 space-y-1">
                        <span className="text-[10px] uppercase tracking-wider text-sky-400 font-bold block mb-1.5">
                          ตัวอย่างแถบหัวเว็บหน้าแรก (Live Preview)
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base sm:text-lg font-black">{siteForm.siteTitle || '3D Anatomy Studio'}</span>
                          {siteForm.siteBadge && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
                              {siteForm.siteBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300">
                          {siteForm.schoolName ? `${siteForm.schoolName} • ` : ''}
                          {siteForm.siteSubtitle}
                        </p>
                      </div>
                    </div>

                    {/* Announcement & Footer Card */}
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-7 space-y-4">
                      <div className="flex items-center gap-2 text-base font-black text-[#1E3A8A] border-b border-slate-100 pb-3">
                        <Megaphone className="w-5 h-5" />
                        <span>ประกาศหน้าแรก &amp; ข้อความท้ายระบบ</span>
                      </div>

                      <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={siteForm.showAnnouncement}
                          onChange={(e) => setSiteForm({ ...siteForm, showAnnouncement: e.target.checked })}
                          className="accent-[#D97706] w-4 h-4"
                        />
                        เปิดแสดงแถบประกาศบนหน้าเว็บ 3D
                      </label>

                      <div className="space-y-1.5">
                        <label className="text-xs sm:text-sm font-bold text-slate-700">ข้อความประกาศ (เช่น วัน-เวลาสอบ)</label>
                        <input
                          type="text"
                          value={siteForm.announcementText}
                          onChange={(e) => setSiteForm({ ...siteForm, announcementText: e.target.value })}
                          placeholder="เช่น สอบเก็บคะแนนบทที่ 3 ภายในวันศุกร์นี้ เวลา 16:00 น."
                          className={inputCls}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs sm:text-sm font-bold text-slate-700">ข้อความท้ายระบบ / เครดิต</label>
                        <input
                          type="text"
                          value={siteForm.footerText}
                          onChange={(e) => setSiteForm({ ...siteForm, footerText: e.target.value })}
                          placeholder="เช่น สื่อการสอนกายวิภาคศาสตร์ 3 มิติเพื่อการศึกษา"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handleResetSiteDefaults}
                        className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        คืนค่าเริ่มต้น
                      </button>
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="px-7 py-3 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] hover:brightness-105 text-slate-950 font-black text-sm flex items-center gap-2 disabled:opacity-60 cursor-pointer shadow-md shadow-amber-500/20"
                      >
                        {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        บันทึกตั้งค่าระบบ &amp; ตัวอักษร
                      </button>
                    </div>
                  </form>
                )}

                {/* TAB 5: FIREBASE FIRESTORE & SHEETS MIGRATION */}
                {activeTab === 'connection' && (
                  <div className="space-y-5">
                    <div className="p-5 sm:p-6 rounded-2xl bg-white border border-emerald-200 shadow-sm space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <Database className="w-5 h-5 text-emerald-600" />
                            ฐานข้อมูลหลัก: Firebase Firestore (ความเร็วสูง)
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            โปรเจกต์: <code className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-mono font-bold">anatomy3d-studio-app</code> • Cloud Firestore (Native)
                          </p>
                        </div>
                        <button
                          onClick={handleTestFirebase}
                          disabled={isBusy}
                          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-sm"
                        >
                          {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                          ทดสอบความเร็ว
                        </button>
                      </div>
                      {pingResult && (
                        <p className={`text-xs sm:text-sm font-semibold ${pingResult.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {pingResult.text}
                        </p>
                      )}
                    </div>

                    <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                      <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                        <Link2 className="w-4 h-4 text-[#1E3A8A]" />
                        นำเข้าข้อสอบจาก Google Sheets เดิม (คลิกเดียว)
                      </h3>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="url"
                          value={gasUrlInput}
                          onChange={(e) => setGasUrlInput(e.target.value)}
                          placeholder="https://script.google.com/macros/s/.../exec"
                          className={`${inputCls} flex-1 font-mono`}
                        />
                        <button
                          onClick={handleImportFromSheets}
                          disabled={isBusy}
                          className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-800 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer whitespace-nowrap shadow-sm"
                        >
                          {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                          นำเข้าเข้า Firebase
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <a
                        href={FIREBASE_CONSOLE_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="p-5 rounded-2xl bg-white hover:bg-amber-50 border border-amber-200 shadow-sm flex items-center justify-between transition"
                      >
                        <div>
                          <span className="text-sm font-bold text-amber-800 block">Firebase Firestore Console</span>
                          <span className="text-xs text-slate-500">anatomy3d-studio-app</span>
                        </div>
                        <ExternalLink className="w-4 h-4 text-amber-600" />
                      </a>
                      <a
                        href={SPREADSHEET_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="p-5 rounded-2xl bg-white hover:bg-emerald-50 border border-emerald-200 shadow-sm flex items-center justify-between transition"
                      >
                        <div>
                          <span className="text-sm font-bold text-emerald-800 block">Google Sheets (สำรองเดิม)</span>
                          <span className="text-xs text-slate-500">Questions / Settings / Scores</span>
                        </div>
                        <ExternalLink className="w-4 h-4 text-emerald-600" />
                      </a>
                    </div>

                    <div className="p-5 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                      <h4 className="font-bold text-[#1E3A8A]">หมายเหตุการใช้งาน</h4>
                      <p>• หากกดทดสอบแล้วขึ้นแจ้งเตือนว่ายังไม่ได้เปิดใช้ Firestore API ให้กดเปิดที่ลิงก์ <a href={FIRESTORE_ENABLE_URL} target="_blank" rel="noreferrer" className="text-[#1E3A8A] font-semibold underline">เปิดใช้งาน Firestore API</a> แล้วกลับมาลองอีกครั้ง</p>
                      <p>• แท็บ <strong>ผลคะแนนนักเรียน</strong> มีปุ่ม <strong>ส่งออก CSV (Excel)</strong> สำหรับดาวน์โหลดคะแนนนักเรียนเป็นภาษาไทยไปใช้ใน Excel/Google Sheets ได้ทุกเมื่อ</p>
                    </div>
                  </div>
                )}

                {/* TAB: USAGE ANALYTICS */}
                {activeTab === 'analytics' && (
                  <AnalyticsPanel
                    bundle={analyticsBundle}
                    isLoading={isAnalyticsLoading}
                    isBusy={isBusy}
                    brandColor={brandColor}
                    onRefresh={() => void handleLoadAnalytics(true)}
                    onReset={() => void handleResetAnalytics()}
                  />
                )}
              </div>
            </main>
          </div>
        </div>
      )}
    </div>
  );
};
