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
} from 'lucide-react';
import {
  CorrectOptionKey,
  ManagedQuizQuestion,
  QuizDifficulty,
  QuizGenderScope,
  QuizScoreRecord,
  QuizSettings,
  QuizTimerMode,
} from '../types/anatomy';
import { anatomicalParts } from '../data/anatomyData';
import {
  clearAdminScores,
  DEFAULT_QUIZ_SETTINGS,
  deleteAdminQuestion,
  exportScoresToCsv,
  fetchAdminData,
  FIREBASE_CONSOLE_URL,
  FIRESTORE_ENABLE_URL,
  getGasWebAppUrl,
  importQuestionsFromGoogleSheets,
  pingFirebaseConnection,
  saveAdminQuestion,
  saveAdminSettings,
  seedAdminDatabase,
  setGasWebAppUrl,
  SPREADSHEET_URL,
} from '../lib/quizApi';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type AdminTab = 'questions' | 'settings' | 'scores' | 'connection';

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

export const AdminModal: React.FC<AdminModalProps> = ({ isOpen, onClose }) => {
  const [pin, setPin] = useState('');
  const [authPin, setAuthPin] = useState('');
  const [isAuthed, setIsAuthed] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [source, setSource] = useState<'firebase' | 'sheets' | 'local'>('firebase');
  const [activeTab, setActiveTab] = useState<AdminTab>('questions');
  const [questions, setQuestions] = useState<ManagedQuizQuestion[]>([]);
  const [settings, setSettings] = useState<QuizSettings>(DEFAULT_QUIZ_SETTINGS);
  const [scores, setScores] = useState<QuizScoreRecord[]>([]);
  const [sheetUrl, setSheetUrl] = useState(FIREBASE_CONSOLE_URL);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);

  // Feedback toast
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Question editor state
  const [editingQuestion, setEditingQuestion] = useState<ManagedQuizQuestion | null>(null);
  const [qSearch, setQSearch] = useState('');

  // Settings extra fields
  const [newAdminPin, setNewAdminPin] = useState('');

  // Scores filter
  const [scoreSearch, setScoreSearch] = useState('');

  // Connection tab
  const [gasUrlInput, setGasUrlInput] = useState(() => getGasWebAppUrl());
  const [pingResult, setPingResult] = useState<{ ok: boolean; text: string } | null>(null);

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setAuthError('กรุณากรอกรหัสผ่าน Admin PIN');
      return;
    }
    setIsLoggingIn(true);
    setAuthError('');
    const res = await fetchAdminData(pin.trim());
    setIsLoggingIn(false);

    if (!res.ok) {
      setAuthError(res.error || 'รหัสผ่านไม่ถูกต้อง');
      return;
    }

    setAuthPin(pin.trim());
    setSource(res.source);
    setQuestions(res.questions || []);
    if (res.settings) setSettings(res.settings);
    setScores(res.scores || []);
    if (res.sheetUrl) setSheetUrl(res.sheetUrl);
    if (typeof res.latencyMs === 'number') setLastLatencyMs(res.latencyMs);
    setIsAuthed(true);
  };

  const handleRefresh = async () => {
    setIsBusy(true);
    const res = await fetchAdminData(authPin);
    setIsBusy(false);
    if (res.ok) {
      setSource(res.source);
      setQuestions(res.questions || []);
      if (res.settings) setSettings(res.settings);
      setScores(res.scores || []);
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
          ? 'บันทึกการตั้งค่าลง Firebase Firestore แล้ว'
          : 'บันทึกการตั้งค่าในเครื่องแล้ว'
      );
    } else {
      showToast('err', res.error || 'บันทึกไม่สำเร็จ');
    }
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/90 backdrop-blur-md">
      <div className="glass-panel w-full max-w-5xl rounded-3xl overflow-hidden shadow-2xl border border-[#1E3A8A]/70 text-slate-100 flex flex-col max-h-[94vh]">
        {/* Header — Navy #1E3A8A & Gold #FBBF24 Theme */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-r from-[#1E3A8A] via-slate-900 to-slate-900 border-b border-slate-700/80 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FBBF24]/20 border border-[#FBBF24]/40 text-[#FBBF24] flex items-center justify-center flex-shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-base sm:text-lg text-white truncate">
                ระบบหลังบ้านจัดการข้อสอบ &amp; เวลา (Admin)
              </h2>
              <p className="text-[11px] text-sky-200/80 truncate">
                ฐานข้อมูล Firebase Firestore •{' '}
                {source === 'firebase'
                  ? `⚡ เชื่อมต่อความเร็วสูง${lastLatencyMs !== null ? ` (${lastLatencyMs} ms)` : ''}`
                  : source === 'sheets'
                  ? '🟢 Google Sheets'
                  : '🟡 โหมดในเครื่อง'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {isAuthed && (
              <button
                onClick={handleRefresh}
                disabled={isBusy}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 transition disabled:opacity-50 cursor-pointer"
                title="รีเฟรชข้อมูลจากฐานข้อมูล"
              >
                <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
              </button>
            )}
            <a
              href={sheetUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              เปิด Firebase Console
            </a>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toast notification */}
        {toast && (
          <div
            className={`px-4 py-2 text-xs font-bold flex items-center gap-2 flex-shrink-0 ${
              toast.type === 'ok'
                ? 'bg-emerald-950/90 text-emerald-200 border-b border-emerald-500/30'
                : 'bg-rose-950/90 text-rose-200 border-b border-rose-500/30'
            }`}
          >
            {toast.type === 'ok' ? (
              <CheckCircle className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* PIN Gate when not authenticated */}
        {!isAuthed ? (
          <div className="p-6 sm:p-10 flex flex-col items-center justify-center space-y-5 overflow-y-auto">
            <div className="w-16 h-16 rounded-3xl bg-[#1E3A8A]/40 border border-[#FBBF24]/40 text-[#FBBF24] flex items-center justify-center">
              <Lock className="w-8 h-8" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-lg font-black text-white">เข้าสู่ระบบผู้ดูแล (ครูผู้สอน)</h3>
              <p className="text-xs text-slate-400">
                กรอกรหัสผ่าน Admin PIN เพื่อจัดการข้อสอบ เฉลย เวลาเล่น และดูคะแนน (ค่าเริ่มต้น:{' '}
                <code className="text-amber-300 font-mono">1234</code>)
              </p>
            </div>

            <form onSubmit={handleLogin} className="w-full max-w-xs space-y-3">
              <input
                type="password"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setAuthError('');
                }}
                placeholder="กรอก Admin PIN"
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 focus:border-[#FBBF24] focus:outline-none text-center text-lg tracking-[0.35em] font-mono text-white"
              />
              {authError && (
                <p className="text-xs text-rose-400 text-center font-medium">{authError}</p>
              )}
              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {isLoggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>เข้าสู่หน้าหลังบ้าน</span>
              </button>
            </form>

            {/* Quick Firebase Connection check before login */}
            <div className="w-full max-w-lg pt-4 border-t border-slate-800 space-y-2 text-center">
              <p className="text-[11px] text-slate-400">
                เชื่อมต่อไปยังฐานข้อมูล <strong>Firebase Firestore</strong> (<code>anatomy3d-studio-app</code>)
              </p>
              <button
                type="button"
                onClick={handleTestFirebase}
                disabled={isBusy}
                className="px-4 py-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                ทดสอบความเร็ว Firebase Firestore
              </button>
              {pingResult && (
                <p
                  className={`text-xs font-medium ${
                    pingResult.ok ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {pingResult.text}
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-800 bg-slate-900/70 px-3 pt-2 gap-1 overflow-x-auto flex-shrink-0">
              {[
                { id: 'questions' as AdminTab, label: `คลังข้อสอบ (${questions.length})`, icon: BookOpen },
                { id: 'settings' as AdminTab, label: 'ตั้งเวลา & กติกา', icon: Sliders },
                { id: 'scores' as AdminTab, label: `ผลคะแนน (${scores.length})`, icon: Trophy },
                { id: 'connection' as AdminTab, label: 'เชื่อมต่อฐานข้อมูล', icon: Link2 },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`px-4 py-2.5 rounded-t-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap border-b-2 transition cursor-pointer ${
                      activeTab === t.id
                        ? 'bg-slate-800/90 text-[#FBBF24] border-[#FBBF24]'
                        : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-800/40'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
              {/* TAB 1: QUESTIONS CRUD */}
              {activeTab === 'questions' && (
                <>
                  {editingQuestion ? (
                    <form
                      onSubmit={handleSaveQuestion}
                      className="p-4 sm:p-5 rounded-2xl bg-slate-900/90 border border-slate-700 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-sm text-[#FBBF24]">
                          {editingQuestion.id ? 'แก้ไขข้อสอบ' : 'เพิ่มข้อสอบใหม่'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setEditingQuestion(null)}
                          className="text-xs text-slate-400 hover:text-white cursor-pointer"
                        >
                          ยกเลิก
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-300">โจทย์คำถาม *</label>
                        <textarea
                          rows={2}
                          value={editingQuestion.questionTh}
                          onChange={(e) =>
                            setEditingQuestion({ ...editingQuestion, questionTh: e.target.value })
                          }
                          placeholder="พิมพ์คำถามทางกายวิภาคศาสตร์..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none text-xs text-white"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(['A', 'B', 'C', 'D'] as CorrectOptionKey[]).map((key, idx) => {
                          const field = `option${key}` as
                            | 'optionA'
                            | 'optionB'
                            | 'optionC'
                            | 'optionD';
                          const isCorrect = editingQuestion.correctOption === key;
                          return (
                            <div
                              key={key}
                              className={`p-2.5 rounded-xl border transition ${
                                isCorrect
                                  ? 'bg-emerald-950/30 border-emerald-500/60'
                                  : 'bg-slate-950/60 border-slate-800'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <label className="text-[11px] font-bold text-slate-300">
                                  ตัวเลือก {['ก', 'ข', 'ค', 'ง'][idx]} ({key})
                                </label>
                                <label className="inline-flex items-center gap-1 text-[11px] text-emerald-300 cursor-pointer">
                                  <input
                                    type="radio"
                                    name="correctOption"
                                    checked={isCorrect}
                                    onChange={() =>
                                      setEditingQuestion({
                                        ...editingQuestion,
                                        correctOption: key,
                                      })
                                    }
                                    className="accent-emerald-500"
                                  />
                                  เฉลยข้อนี้
                                </label>
                              </div>
                              <input
                                type="text"
                                value={editingQuestion[field]}
                                onChange={(e) =>
                                  setEditingQuestion({
                                    ...editingQuestion,
                                    [field]: e.target.value,
                                  })
                                }
                                placeholder={`กรอกตัวเลือก ${key}`}
                                className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 focus:border-sky-500 focus:outline-none text-xs text-white"
                              />
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-300">อวัยวะเป้าหมาย 3D</label>
                          <select
                            value={editingQuestion.targetOrganId}
                            onChange={(e) =>
                              setEditingQuestion({
                                ...editingQuestion,
                                targetOrganId: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                          >
                            {anatomicalParts.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nameTh} ({p.id})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-300">เพศที่เกี่ยวข้อง</label>
                          <select
                            value={editingQuestion.gender}
                            onChange={(e) =>
                              setEditingQuestion({
                                ...editingQuestion,
                                gender: e.target.value as QuizGenderScope,
                              })
                            }
                            className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                          >
                            <option value="both">ใช้ได้ทั้งชาย/หญิง</option>
                            <option value="male">เพศชายเท่านั้น</option>
                            <option value="female">เพศหญิงเท่านั้น</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-300">ความยาก</label>
                          <select
                            value={editingQuestion.difficulty}
                            onChange={(e) =>
                              setEditingQuestion({
                                ...editingQuestion,
                                difficulty: e.target.value as QuizDifficulty,
                              })
                            }
                            className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                          >
                            <option value="easy">ง่าย (Easy)</option>
                            <option value="medium">ปานกลาง (Medium)</option>
                            <option value="hard">ยาก (Hard)</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-300">
                            เวลาเฉพาะข้อ (วิ, 0=ค่ากลาง)
                          </label>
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
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-300">คำอธิบายเฉลย</label>
                          <textarea
                            rows={2}
                            value={editingQuestion.explanationTh}
                            onChange={(e) =>
                              setEditingQuestion({
                                ...editingQuestion,
                                explanationTh: e.target.value,
                              })
                            }
                            placeholder="อธิบายเหตุผลของคำตอบที่ถูกต้อง..."
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-300">เกร็ดน่ารู้ (ไม่บังคับ)</label>
                          <textarea
                            rows={2}
                            value={editingQuestion.funFactTh}
                            onChange={(e) =>
                              setEditingQuestion({
                                ...editingQuestion,
                                funFactTh: e.target.value,
                              })
                            }
                            placeholder="ข้อเท็จจริงทางการแพทย์เพิ่มเติม..."
                            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                        <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editingQuestion.active}
                            onChange={(e) =>
                              setEditingQuestion({
                                ...editingQuestion,
                                active: e.target.checked,
                              })
                            }
                            className="accent-emerald-500 w-4 h-4"
                          />
                          เปิดใช้งานข้อสอบนี้
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingQuestion(null)}
                            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="submit"
                            disabled={isBusy}
                            className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] text-slate-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Save className="w-4 h-4" />
                            )}
                            บันทึกข้อสอบ
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="relative flex-1 min-w-[200px]">
                          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            value={qSearch}
                            onChange={(e) => setQSearch(e.target.value)}
                            placeholder="ค้นหาคำถาม หรือชื่ออวัยวะ..."
                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          {questions.length === 0 && (
                            <button
                              onClick={handleSeedDefaults}
                              disabled={isBusy}
                              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-sky-300 disabled:opacity-60 cursor-pointer"
                            >
                              เติมข้อสอบเริ่มต้น 8 ข้อ
                            </button>
                          )}
                          <button
                            onClick={() =>
                              setEditingQuestion({
                                ...EMPTY_QUESTION,
                                order: questions.length + 1,
                              })
                            }
                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            เพิ่มข้อสอบใหม่
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {filteredQuestions.map((q, idx) => (
                          <div
                            key={q.id}
                            className={`p-3.5 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              q.active
                                ? 'bg-slate-900/80 border-slate-700/80'
                                : 'bg-slate-900/40 border-slate-800 opacity-60'
                            }`}
                          >
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-md bg-slate-800 font-mono text-[10px] font-bold text-sky-300">
                                  #{idx + 1}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 text-[10px] font-bold border border-emerald-500/30">
                                  เฉลย: {q.correctOption}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[10px] font-mono">
                                  {q.targetOrganId}
                                </span>
                                {q.timeLimitSec > 0 && (
                                  <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 text-[10px] font-mono">
                                    ⏱ {q.timeLimitSec}วิ
                                  </span>
                                )}
                              </div>
                              <p className="text-xs sm:text-sm font-bold text-white leading-snug">
                                {q.questionTh}
                              </p>
                              <p className="text-[11px] text-slate-400 truncate">
                                A: {q.optionA} | B: {q.optionB} | C: {q.optionC} | D: {q.optionD}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <button
                                onClick={() => handleToggleActive(q)}
                                disabled={isBusy}
                                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                  q.active
                                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                    : 'bg-slate-800 text-slate-400 border-slate-700'
                                }`}
                              >
                                {q.active ? 'เปิดใช้' : 'ปิดไว้'}
                              </button>
                              <button
                                onClick={() => setEditingQuestion(q)}
                                className="p-2 rounded-lg bg-slate-800 hover:bg-sky-500/20 text-sky-300 border border-slate-700 cursor-pointer"
                                title="แก้ไข"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteQuestion(q)}
                                disabled={isBusy}
                                className="p-2 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-rose-400 border border-slate-700 cursor-pointer"
                                title="ลบ"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                        {filteredQuestions.length === 0 && (
                          <div className="p-8 text-center text-xs text-slate-400 bg-slate-900/40 rounded-2xl border border-dashed border-slate-700">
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
                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-200">ชื่อหัวข้อแบบทดสอบ</label>
                      <input
                        type="text"
                        value={settings.quizTitle}
                        onChange={(e) => setSettings({ ...settings, quizTitle: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-200">สถานะการเปิดสอบ</label>
                      <select
                        value={settings.isQuizOpen ? 'open' : 'closed'}
                        onChange={(e) =>
                          setSettings({ ...settings, isQuizOpen: e.target.value === 'open' })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                      >
                        <option value="open">🟢 เปิดให้นักเรียนเข้าทำแบบทดสอบ</option>
                        <option value="closed">🔴 ปิดรับคำตอบชั่วคราว</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200">ข้อความต้อนรับก่อนเริ่มทำ</label>
                    <textarea
                      rows={2}
                      value={settings.welcomeMessage}
                      onChange={(e) =>
                        setSettings({ ...settings, welcomeMessage: e.target.value })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                    />
                  </div>

                  {/* Timer Settings Highlight Card */}
                  <div className="p-4 rounded-2xl bg-[#1E3A8A]/20 border border-sky-500/40 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-black text-sky-300">
                      <Clock className="w-4 h-4" />
                      <span>ตั้งค่าเวลาเล่น (Timer Settings)</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-300">โหมดการจับเวลา</label>
                        <select
                          value={settings.timerMode}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              timerMode: e.target.value as QuizTimerMode,
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                        >
                          <option value="per_question">จับเวลาต่อข้อ (แนะนำ)</option>
                          <option value="total">จับเวลารวมทั้งชุด</option>
                          <option value="none">ไม่จำกัดเวลา</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-300">เวลาต่อข้อ (วินาที)</label>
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
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          เวลารวมทั้งชุด (วินาที)
                        </label>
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
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Quiz Rules */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">
                        จำนวนข้อสอบต่อรอบ (0 = ใช้ทั้งหมด)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={settings.questionLimit}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            questionLimit: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-300">เกณฑ์ผ่านร้อยละ (%)</label>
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
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      { key: 'shuffleQuestions' as const, label: 'สุ่มลำดับข้อสอบทุกครั้งที่เล่น' },
                      { key: 'shuffleOptions' as const, label: 'สุ่มสลับตัวเลือก ก-ง ทุกข้อ' },
                      { key: 'requireStudentInfo' as const, label: 'บังคับกรอกชื่อ-ชั้น-เลขที่ ก่อนเริ่ม' },
                      { key: 'showExplanation' as const, label: 'แสดงเฉลยและคำอธิบายทันทีหลังตอบ' },
                    ].map((opt) => (
                      <label
                        key={opt.key}
                        className="p-3 rounded-xl bg-slate-900/80 border border-slate-700 flex items-center gap-2.5 text-xs cursor-pointer hover:border-sky-500/40"
                      >
                        <input
                          type="checkbox"
                          checked={settings[opt.key]}
                          onChange={(e) =>
                            setSettings({ ...settings, [opt.key]: e.target.checked })
                          }
                          className="accent-sky-500 w-4 h-4"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700 space-y-2">
                    <label className="text-xs font-bold text-amber-300 block">
                      เปลี่ยนรหัสผ่าน Admin PIN (เว้นว่างหากไม่ต้องการเปลี่ยน)
                    </label>
                    <input
                      type="password"
                      value={newAdminPin}
                      onChange={(e) => setNewAdminPin(e.target.value)}
                      placeholder="PIN ใหม่อย่างน้อย 4 ตัวอักษร"
                      className="w-full sm:w-64 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] text-slate-950 font-black text-xs flex items-center gap-2 disabled:opacity-60 cursor-pointer shadow-lg shadow-amber-500/20"
                    >
                      {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      บันทึกการตั้งค่าทั้งหมด
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 3: SCORES & LEADERBOARD */}
              {activeTab === 'scores' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-700">
                      <span className="text-[11px] text-slate-400 block">ผู้เข้าทำทั้งหมด</span>
                      <span className="text-xl font-black text-sky-300 font-mono">{scoreStats.count}</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-700">
                      <span className="text-[11px] text-slate-400 block">คะแนนเฉลี่ย</span>
                      <span className="text-xl font-black text-amber-300 font-mono">{scoreStats.avgPct}%</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-700">
                      <span className="text-[11px] text-slate-400 block">คะแนนสูงสุด</span>
                      <span className="text-xl font-black text-emerald-300 font-mono">{scoreStats.maxPct}%</span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-700">
                      <span className="text-[11px] text-slate-400 block">อัตราสอบผ่าน</span>
                      <span className="text-xl font-black text-indigo-300 font-mono">{scoreStats.passRate}%</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={scoreSearch}
                        onChange={(e) => setScoreSearch(e.target.value)}
                        placeholder="ค้นหาชื่อนักเรียน หรือชั้น/ห้อง..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => exportScoresToCsv(scores)}
                        disabled={scores.length === 0}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        ส่งออก CSV (Excel)
                      </button>
                      <button
                        onClick={handleClearScores}
                        disabled={scores.length === 0 || isBusy}
                        className="px-3.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        ล้างคะแนน
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-slate-800">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-900 text-slate-300 uppercase text-[11px]">
                        <tr>
                          <th className="px-3 py-2.5">ชื่อ-สกุล</th>
                          <th className="px-3 py-2.5">ชั้น/ห้อง</th>
                          <th className="px-3 py-2.5">เลขที่</th>
                          <th className="px-3 py-2.5 text-center">คะแนน</th>
                          <th className="px-3 py-2.5 text-center">ผล</th>
                          <th className="px-3 py-2.5 text-center">เวลา</th>
                          <th className="px-3 py-2.5">วันเวลา</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 bg-slate-950/70">
                        {filteredScores.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-900/60">
                            <td className="px-3 py-2 font-semibold text-white">{r.studentName}</td>
                            <td className="px-3 py-2 text-slate-300">{r.studentClass}</td>
                            <td className="px-3 py-2 font-mono text-slate-400">{r.studentNo}</td>
                            <td className="px-3 py-2 text-center font-mono font-bold text-amber-300">
                              {r.score}/{r.total} ({r.percentage}%)
                            </td>
                            <td className="px-3 py-2 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  r.passed
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-rose-500/20 text-rose-300'
                                }`}
                              >
                                {r.passed ? 'ผ่าน' : 'ไม่ผ่าน'}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-center font-mono text-slate-300">
                              {r.timeUsedSec}วิ
                            </td>
                            <td className="px-3 py-2 text-slate-400 whitespace-nowrap">
                              {r.timestamp ? new Date(r.timestamp).toLocaleString('th-TH') : '-'}
                            </td>
                          </tr>
                        ))}
                        {filteredScores.length === 0 && (
                          <tr>
                            <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                              ยังไม่มีประวัติคะแนนผู้เข้าทดสอบ
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: FIREBASE FIRESTORE & SHEETS MIGRATION */}
              {activeTab === 'connection' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/40 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <Database className="w-4 h-4 text-emerald-400" />
                          ฐานข้อมูลหลัก: Firebase Firestore (ความเร็วสูง)
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          โปรเจกต์: <code className="text-emerald-300">anatomy3d-studio-app</code> • Cloud Firestore (Native)
                        </p>
                      </div>
                      <button
                        onClick={handleTestFirebase}
                        disabled={isBusy}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                        ทดสอบความเร็ว
                      </button>
                    </div>
                    {pingResult && (
                      <p
                        className={`text-xs font-semibold ${
                          pingResult.ok ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {pingResult.text}
                      </p>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-700 space-y-3">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Link2 className="w-4 h-4 text-sky-400" />
                      นำเข้าข้อสอบจาก Google Sheets เดิม (คลิกเดียว)
                    </h3>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={gasUrlInput}
                        onChange={(e) => setGasUrlInput(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none text-xs font-mono text-white"
                      />
                      <button
                        onClick={handleImportFromSheets}
                        disabled={isBusy}
                        className="px-5 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        นำเข้าเข้า Firebase
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <a
                      href={FIREBASE_CONSOLE_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="p-4 rounded-2xl bg-amber-950/30 hover:bg-amber-950/50 border border-amber-500/30 flex items-center justify-between transition"
                    >
                      <div>
                        <span className="text-xs font-bold text-amber-300 block">Firebase Firestore Console</span>
                        <span className="text-[11px] text-slate-400">anatomy3d-studio-app</span>
                      </div>
                      <ExternalLink className="w-4 h-4 text-amber-400" />
                    </a>
                    <a
                      href={SPREADSHEET_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="p-4 rounded-2xl bg-emerald-950/30 hover:bg-emerald-950/50 border border-emerald-500/30 flex items-center justify-between transition"
                    >
                      <div>
                        <span className="text-xs font-bold text-emerald-300 block">Google Sheets (สำรองเดิม)</span>
                        <span className="text-[11px] text-slate-400">Questions / Settings / Scores</span>
                      </div>
                      <ExternalLink className="w-4 h-4 text-emerald-400" />
                    </a>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-1.5 text-xs text-slate-300 leading-relaxed">
                    <h4 className="font-bold text-[#FBBF24]">หมายเหตุการใช้งาน</h4>
                    <p>• หากกดทดสอบแล้วขึ้นแจ้งเตือนว่ายังไม่ได้เปิดใช้ Firestore API ให้กดเปิดที่ลิงก์ <a href={FIRESTORE_ENABLE_URL} target="_blank" rel="noreferrer" className="text-sky-400 underline">เปิดใช้งาน Firestore API</a> แล้วกลับมาลองอีกครั้ง</p>
                    <p>• แท็บ <strong>ผลคะแนน</strong> มีปุ่ม <strong>ส่งออก CSV (Excel)</strong> สำหรับดาวน์โหลดคะแนนนักเรียนเป็นภาษาไทยไปใช้ใน Excel/Google Sheets ได้ทุกเมื่อ</p>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
