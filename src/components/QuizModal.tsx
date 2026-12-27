import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Trophy,
  Award,
  CheckCircle,
  XCircle,
  ArrowRight,
  RotateCcw,
  Eye,
  Clock,
  Play,
  UserCheck,
  Loader2,
  Cloud,
  HardDrive,
  Lock,
  Settings,
  Printer,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  AnatomicalPart,
  CorrectOptionKey,
  Gender,
  ManagedQuizQuestion,
  QuizAnswerDetail,
  QuizSettings,
} from '../types/anatomy';
import { anatomicalParts } from '../data/anatomyData';
import {
  DEFAULT_QUIZ_SETTINGS,
  fetchQuizBundle,
  submitQuizScore,
} from '../lib/quizApi';

interface QuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInspectOrgan: (part: AnatomicalPart) => void;
  onOpenAdmin: () => void;
  currentGender: Gender;
  siteTitle?: string;
  schoolName?: string;
}

interface ShuffledOption {
  key: CorrectOptionKey;
  label: string;
}

interface ActiveQuestionItem {
  data: ManagedQuizQuestion;
  options: ShuffledOption[];
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  isOpen,
  onClose,
  onInspectOrgan,
  onOpenAdmin,
  currentGender,
  siteTitle = '3D Anatomy Studio',
  schoolName = '',
}) => {
  const [phase, setPhase] = useState<'loading' | 'intro' | 'playing' | 'finished'>('loading');
  const [source, setSource] = useState<'firebase' | 'sheets' | 'local'>('local');
  const [settings, setSettings] = useState<QuizSettings>(DEFAULT_QUIZ_SETTINGS);
  const [rawQuestions, setRawQuestions] = useState<ManagedQuizQuestion[]>([]);
  const [activeQuestions, setActiveQuestions] = useState<ActiveQuestionItem[]>([]);

  // Student info
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [studentNo, setStudentNo] = useState('');
  const [infoError, setInfoError] = useState('');

  // Playing state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedKey, setSelectedKey] = useState<CorrectOptionKey | 'TIMEOUT' | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [answers, setAnswers] = useState<QuizAnswerDetail[]>([]);
  const [score, setScore] = useState(0);

  // Timers
  const [timeLeft, setTimeLeft] = useState(0);
  const [maxTime, setMaxTime] = useState(25);
  const quizStartTsRef = useRef<number>(0);
  const [totalTimeUsedSec, setTotalTimeUsedSec] = useState(0);

  // Score submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'synced' | 'local' | 'error'>('idle');
  const submittedOnceRef = useRef(false);

  const loadQuiz = useCallback(async () => {
    setPhase('loading');
    const bundle = await fetchQuizBundle();
    setSettings(bundle.settings);
    setRawQuestions(bundle.questions);
    setSource(bundle.source);
    setPhase('intro');
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadQuiz();
    }
  }, [isOpen, loadQuiz]);

  const finishQuiz = useCallback(
    async (finalAnswers: QuizAnswerDetail[], finalScore: number, totalCount: number) => {
      const elapsed = Math.max(1, Math.round((Date.now() - quizStartTsRef.current) / 1000));
      setTotalTimeUsedSec(elapsed);
      setPhase('finished');

      const pct = totalCount > 0 ? Math.round((finalScore / totalCount) * 100) : 0;
      const passed = pct >= settings.passPercentage;

      if (passed) {
        confetti({ particleCount: 120, spread: 90, origin: { y: 0.55 } });
      }

      if (submittedOnceRef.current) return;
      submittedOnceRef.current = true;

      setIsSubmitting(true);
      const res = await submitQuizScore({
        studentName: studentName.trim() || 'ไม่ระบุชื่อ',
        studentClass: studentClass.trim() || '-',
        studentNo: studentNo.trim() || '-',
        score: finalScore,
        total: totalCount,
        percentage: pct,
        passed,
        timeUsedSec: elapsed,
        timerMode: settings.timerMode,
        genderView: currentGender,
        answers: finalAnswers,
      });
      setIsSubmitting(false);
      if (res.syncedToSheets) setSubmitStatus('synced');
      else if (res.ok) setSubmitStatus('local');
      else setSubmitStatus('error');
    },
    [currentGender, settings.passPercentage, settings.timerMode, studentClass, studentName, studentNo]
  );

  // Build active question set & start playing
  const handleStartQuiz = () => {
    if (settings.requireStudentInfo && !studentName.trim()) {
      setInfoError('กรุณากรอกชื่อ-นามสกุลก่อนเริ่มทำแบบทดสอบ');
      return;
    }
    setInfoError('');
    if (rawQuestions.length === 0) return;

    let pool = [...rawQuestions].filter((q) => q.active !== false);
    if (settings.shuffleQuestions) {
      pool = shuffleArray(pool);
    }
    if (settings.questionLimit > 0 && settings.questionLimit < pool.length) {
      pool = pool.slice(0, settings.questionLimit);
    }

    const prepared: ActiveQuestionItem[] = pool.map((q) => {
      const allOpts: ShuffledOption[] = [
        { key: 'A', label: q.optionA },
        { key: 'B', label: q.optionB },
        { key: 'C', label: q.optionC },
        { key: 'D', label: q.optionD },
      ];
      const opts = allOpts.filter((o) => o.label.trim().length > 0);
      return {
        data: q,
        options: settings.shuffleOptions ? shuffleArray(opts) : opts,
      };
    });

    setActiveQuestions(prepared);
    setCurrentIndex(0);
    setSelectedKey(null);
    setIsAnswered(false);
    setAnswers([]);
    setScore(0);
    setSubmitStatus('idle');
    submittedOnceRef.current = false;
    quizStartTsRef.current = Date.now();

    if (settings.timerMode === 'per_question') {
      const firstLimit =
        prepared[0].data.timeLimitSec > 0
          ? prepared[0].data.timeLimitSec
          : settings.timePerQuestionSec;
      setMaxTime(firstLimit);
      setTimeLeft(firstLimit);
    } else if (settings.timerMode === 'total') {
      setMaxTime(settings.totalTimeSec);
      setTimeLeft(settings.totalTimeSec);
    } else {
      setMaxTime(0);
      setTimeLeft(0);
    }

    setPhase('playing');
  };

  // Countdown tick effect
  useEffect(() => {
    if (phase !== 'playing' || settings.timerMode === 'none') return;
    if (settings.timerMode === 'per_question' && isAnswered) return;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, settings.timerMode, isAnswered, currentIndex]);

  // Handle timeout automatically
  useEffect(() => {
    if (phase !== 'playing' || settings.timerMode === 'none') return;
    if (timeLeft !== 0) return;

    const currentItem = activeQuestions[currentIndex];
    if (!currentItem) return;

    if (settings.timerMode === 'per_question' && !isAnswered) {
      setSelectedKey('TIMEOUT');
      setIsAnswered(true);
      const detail: QuizAnswerDetail = {
        questionId: currentItem.data.id,
        selectedKey: 'TIMEOUT',
        correctKey: currentItem.data.correctOption,
        isCorrect: false,
      };
      setAnswers((prev) => [...prev, detail]);
    } else if (settings.timerMode === 'total') {
      // Total quiz time expired — record unanswered remaining questions as TIMEOUT and finish
      const remaining = activeQuestions.slice(currentIndex).map((item) => ({
        questionId: item.data.id,
        selectedKey: 'TIMEOUT' as const,
        correctKey: item.data.correctOption,
        isCorrect: false,
      }));
      const merged = isAnswered ? answers : [...answers, ...remaining];
      finishQuiz(merged, score, activeQuestions.length);
    }
  }, [timeLeft, phase, settings.timerMode, activeQuestions, currentIndex, isAnswered, answers, score, finishQuiz]);

  if (!isOpen) return null;

  const currentItem = activeQuestions[currentIndex];
  const isCorrect =
    currentItem && selectedKey !== null && selectedKey === currentItem.data.correctOption;

  const handleSelectOption = (optKey: CorrectOptionKey) => {
    if (isAnswered || !currentItem) return;
    const correct = optKey === currentItem.data.correctOption;
    setSelectedKey(optKey);
    setIsAnswered(true);

    const detail: QuizAnswerDetail = {
      questionId: currentItem.data.id,
      selectedKey: optKey,
      correctKey: currentItem.data.correctOption,
      isCorrect: correct,
    };
    const nextAnswers = [...answers, detail];
    const nextScore = correct ? score + 1 : score;

    setAnswers(nextAnswers);
    if (correct) {
      setScore(nextScore);
      if (settings.showExplanation) {
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
      }
    }

    // If instant explanation is turned OFF by teacher, advance smoothly after a short beat
    if (!settings.showExplanation) {
      setTimeout(() => {
        if (currentIndex < activeQuestions.length - 1) {
          goToNext(nextAnswers, nextScore);
        } else {
          finishQuiz(nextAnswers, nextScore, activeQuestions.length);
        }
      }, 450);
    }
  };

  const goToNext = (latestAnswers?: QuizAnswerDetail[], latestScore?: number) => {
    if (currentIndex < activeQuestions.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setSelectedKey(null);
      setIsAnswered(false);

      if (settings.timerMode === 'per_question') {
        const nextLimit =
          activeQuestions[nextIdx].data.timeLimitSec > 0
            ? activeQuestions[nextIdx].data.timeLimitSec
            : settings.timePerQuestionSec;
        setMaxTime(nextLimit);
        setTimeLeft(nextLimit);
      }
    } else {
      finishQuiz(latestAnswers || answers, latestScore ?? score, activeQuestions.length);
    }
  };

  const handleZoomToOrgan = (organId: string) => {
    const part = anatomicalParts.find((p) => p.id === organId);
    if (part) {
      onInspectOrgan(part);
      onClose();
    }
  };

  const timerPct = maxTime > 0 ? Math.max(0, Math.min(100, (timeLeft / maxTime) * 100)) : 100;
  const timerUrgent = settings.timerMode !== 'none' && timeLeft <= 5 && timeLeft > 0;
  const timerWarn = settings.timerMode !== 'none' && timerPct <= 40 && !timerUrgent;
  const percentage =
    activeQuestions.length > 0 ? Math.round((score / activeQuestions.length) * 100) : 0;
  const passed = percentage >= settings.passPercentage;

  const handlePrintCertificate = () => {
    const win = window.open('', '_blank', 'width=900,height=660');
    if (!win) {
      window.print();
      return;
    }
    const safe = (v: string) =>
      String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
    const dateStr = new Date().toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });
    const displayName = safe(studentName || 'ผู้เรียนระบบกายวิภาคศาสตร์ 3D');
    const meta = [studentClass && `ชั้น ${safe(studentClass)}`, studentNo && `เลขที่ ${safe(studentNo)}`].filter(Boolean).join(' • ');
    const badgeText = passed ? 'ผ่านเกณฑ์การทดสอบ' : 'สรุปผลการเข้าร่วมทดสอบ';
    const badgeColor = passed ? '#047857' : '#b45309';

    win.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8" />
<title>เกียรติบัตร - ${safe(siteTitle)}</title>
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>
  body { margin:0; padding:24px; background:#f1f5f9; font-family:'Sarabun',sans-serif; color:#0f172a; }
  .cert { max-width:780px; margin:0 auto; background:#fff; border:10px double #1E3A8A; border-radius:16px; padding:40px 44px; text-align:center; box-shadow:0 12px 40px rgba(15,23,42,.12); }
  .badge { display:inline-block; padding:6px 18px; border-radius:999px; font-weight:700; font-size:14px; color:#fff; background:${badgeColor}; margin-bottom:16px; }
  h1 { margin:0; font-size:32px; color:#1E3A8A; font-weight:800; }
  .sub { margin:6px 0 22px; color:#475569; font-size:15px; }
  .name { font-size:30px; font-weight:800; color:#0f172a; border-bottom:2px solid #FBBF24; display:inline-block; padding:4px 28px; margin:8px 0; }
  .meta { color:#64748b; font-size:14px; margin-bottom:18px; }
  .score { font-size:22px; font-weight:800; color:#1E3A8A; background:#eff6ff; border:1px solid #bfdbfe; border-radius:12px; padding:12px 24px; display:inline-block; margin:8px 0 22px; }
  .footer { margin-top:26px; padding-top:16px; border-top:1px solid #e2e8f0; font-size:12px; color:#475569; line-height:1.7; }
  .btns { text-align:center; margin-top:18px; }
  button { padding:10px 24px; border:none; border-radius:10px; background:#1E3A8A; color:#fff; font-weight:700; font-size:14px; cursor:pointer; }
  @media print { body { background:#fff; padding:0; } .btns { display:none; } .cert { box-shadow:none; } }
</style></head><body>
<div class="cert">
  <div class="badge">${badgeText}</div>
  <h1>ใบรับรองผลการทดสอบ</h1>
  <div class="sub">${safe(siteTitle)}${schoolName ? ` • ${safe(schoolName)}` : ''}</div>
  <div>ขอมอบให้แก่</div>
  <div class="name">${displayName}</div>
  ${meta ? `<div class="meta">${meta}</div>` : '<div class="meta">&nbsp;</div>'}
  <div class="sub" style="margin-bottom:8px;">ผ่านการทำแบบทดสอบเรื่อง <strong>${safe(settings.quizTitle)}</strong></div>
  <div class="score">ได้คะแนน ${score} / ${activeQuestions.length} (${percentage}%) • ใช้เวลา ${formatSeconds(totalTimeUsedSec)}</div>
  <div style="font-size:14px;color:#334155;">วันที่ทดสอบ: ${safe(dateStr)}</div>
  <div class="footer">
    พัฒนาเว็บไซต์โดย <strong>ว่าที่ ร.ต.ศรายุทธ พงค์ทองเมือง</strong> (ใช้ Antigravity ในการเขียนโค้ด)<br/>
    ตรวจสอบความถูกต้องของเนื้อหากายวิภาคของร่างกายทั้งหมดโดย <strong>นางสาวเจตินาร์ นายนุ้ย</strong>
  </div>
</div>
<div class="btns"><button onclick="window.print()">🖨️ พิมพ์ / บันทึกเป็น PDF</button></div>
</body></html>`);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="glass-panel w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl border border-amber-500/30 text-white flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#1E3A8A]/90 via-slate-900 to-slate-900 border-b border-slate-700/80 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-400/40 flex items-center justify-center flex-shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base sm:text-lg text-white truncate">
                {settings.quizTitle}
              </h3>
              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1">
                  {source === 'firebase' ? (
                    <>
                      <Cloud className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-300">Firebase Firestore</span>
                    </>
                  ) : source === 'sheets' ? (
                    <>
                      <Cloud className="w-3 h-3 text-sky-400" />
                      <span className="text-sky-300">Google Sheets</span>
                    </>
                  ) : (
                    <>
                      <HardDrive className="w-3 h-3 text-amber-400" />
                      <span className="text-amber-300">โหมดในเครื่อง</span>
                    </>
                  )}
                </span>
                <span>•</span>
                <span>เกณฑ์ผ่าน {settings.passPercentage}%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {phase === 'playing' && (
              <div className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-amber-300">
                {score} / {activeQuestions.length}
              </div>
            )}
            <button
              onClick={() => {
                onClose();
                onOpenAdmin();
              }}
              className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-amber-300 border border-slate-700 transition cursor-pointer"
              title="เปิดระบบหลังบ้าน (ตั้งข้อสอบ/เวลา)"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1">
          {phase === 'loading' && (
            <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-300">
              <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
              <span className="text-sm font-semibold">กำลังโหลดชุดข้อสอบและเวลาเล่น...</span>
            </div>
          )}

          {phase === 'intro' && (
            <div className="p-5 sm:p-6 space-y-5">
              {!settings.isQuizOpen ? (
                <div className="p-6 rounded-2xl bg-rose-950/50 border border-rose-500/40 text-center space-y-2">
                  <Lock className="w-8 h-8 text-rose-400 mx-auto" />
                  <h4 className="text-base font-bold text-white">แบบทดสอบถูกปิดชั่วคราว</h4>
                  <p className="text-xs text-rose-200">
                    ครูผู้สอนยังไม่เปิดให้ทำแบบทดสอบในขณะนี้ กรุณาติดต่อผู้ดูแลระบบ
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-900/70 p-3.5 rounded-2xl border border-slate-800">
                    {settings.welcomeMessage}
                  </p>

                  {/* Summary badges */}
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-700/80">
                      <span className="text-[11px] text-slate-400 block">จำนวนข้อ</span>
                      <span className="text-lg font-black text-sky-300 font-mono">
                        {settings.questionLimit > 0
                          ? Math.min(settings.questionLimit, rawQuestions.length)
                          : rawQuestions.length}
                      </span>
                      <span className="text-[11px] text-slate-400 ml-1">ข้อ</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-700/80">
                      <span className="text-[11px] text-slate-400 block">เวลาเล่น</span>
                      <span className="text-lg font-black text-amber-300 font-mono">
                        {settings.timerMode === 'none'
                          ? '∞'
                          : settings.timerMode === 'per_question'
                          ? `${settings.timePerQuestionSec}วิ`
                          : formatSeconds(settings.totalTimeSec)}
                      </span>
                      <span className="text-[10px] text-slate-400 block">
                        {settings.timerMode === 'none'
                          ? 'ไม่จำกัดเวลา'
                          : settings.timerMode === 'per_question'
                          ? 'ต่อข้อ'
                          : 'รวมทั้งชุด'}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-700/80">
                      <span className="text-[11px] text-slate-400 block">เกณฑ์ผ่าน</span>
                      <span className="text-lg font-black text-emerald-300 font-mono">
                        {settings.passPercentage}%
                      </span>
                    </div>
                  </div>

                  {/* Student info inputs */}
                  {settings.requireStudentInfo && (
                    <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700/80 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                        <UserCheck className="w-4 h-4" />
                        <span>ข้อมูลผู้เข้าทดสอบ (เพื่อบันทึกคะแนนลงฐานข้อมูล)</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <input
                          type="text"
                          value={studentName}
                          onChange={(e) => {
                            setStudentName(e.target.value);
                            setInfoError('');
                          }}
                          placeholder="ชื่อ-นามสกุล *"
                          className="sm:col-span-6 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none text-xs text-white"
                        />
                        <input
                          type="text"
                          value={studentClass}
                          onChange={(e) => setStudentClass(e.target.value)}
                          placeholder="ชั้น/ห้อง (เช่น ม.6/1)"
                          className="sm:col-span-3 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none text-xs text-white"
                        />
                        <input
                          type="text"
                          value={studentNo}
                          onChange={(e) => setStudentNo(e.target.value)}
                          placeholder="เลขที่"
                          className="sm:col-span-3 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-sky-500 focus:outline-none text-xs text-white"
                        />
                      </div>
                      {infoError && (
                        <p className="text-xs text-rose-400 font-medium">{infoError}</p>
                      )}
                    </div>
                  )}

                  {rawQuestions.length === 0 ? (
                    <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200 text-center">
                      ยังไม่มีข้อสอบที่เปิดใช้งาน กรุณากดปุ่ม ⚙️ มุมขวาบนเพื่อเพิ่มข้อสอบ
                    </div>
                  ) : (
                    <button
                      onClick={handleStartQuiz}
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#D97706] to-[#FBBF24] hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25 transition cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-slate-950" />
                      <span>เริ่มทำแบบทดสอบเลย!</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {phase === 'playing' && currentItem && (
            <div className="p-5 sm:p-6 space-y-4">
              {/* Question progress + Live Countdown Timer */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-300 font-semibold">
                    ข้อที่ {currentIndex + 1} / {activeQuestions.length}
                    <span
                      className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        currentItem.data.difficulty === 'easy'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : currentItem.data.difficulty === 'hard'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}
                    >
                      {currentItem.data.difficulty === 'easy'
                        ? 'ง่าย'
                        : currentItem.data.difficulty === 'hard'
                        ? 'ยาก'
                        : 'ปานกลาง'}
                    </span>
                  </span>

                  {settings.timerMode !== 'none' && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono font-bold text-xs border ${
                        timerUrgent
                          ? 'bg-rose-600/30 border-rose-400 text-rose-200 animate-pulse'
                          : timerWarn
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-800 border-slate-700 text-sky-300'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatSeconds(timeLeft)}</span>
                    </span>
                  )}
                </div>

                {/* Progress bar (Timer when active, question index otherwise) */}
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      settings.timerMode === 'none'
                        ? 'bg-gradient-to-r from-sky-500 to-indigo-500'
                        : timerUrgent
                        ? 'bg-rose-500'
                        : timerWarn
                        ? 'bg-amber-400'
                        : 'bg-gradient-to-r from-emerald-400 to-sky-400'
                    }`}
                    style={{
                      width: `${
                        settings.timerMode === 'none'
                          ? ((currentIndex + 1) / activeQuestions.length) * 100
                          : timerPct
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Question text */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-700/80">
                <h4 className="text-base sm:text-lg font-bold text-slate-100 leading-relaxed">
                  {currentItem.data.questionTh}
                </h4>
              </div>

              {/* Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentItem.options.map((opt, idx) => {
                  const displayChoice = ['ก', 'ข', 'ค', 'ง'][idx] || opt.key;
                  let btnStyle =
                    'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-100 cursor-pointer';
                  if (isAnswered) {
                    if (opt.key === currentItem.data.correctOption) {
                      btnStyle =
                        'bg-emerald-950/90 border-emerald-400 text-emerald-100 ring-2 ring-emerald-500/30';
                    } else if (opt.key === selectedKey) {
                      btnStyle = 'bg-rose-950/90 border-rose-500 text-rose-100';
                    } else {
                      btnStyle = 'bg-slate-900/50 border-slate-800 text-slate-500';
                    }
                  }

              return (
                    <button
                      key={opt.key}
                      onClick={() => handleSelectOption(opt.key)}
                      disabled={isAnswered}
                      className={`p-3.5 rounded-xl border text-left font-medium text-xs sm:text-sm transition-all flex items-center justify-between gap-2 ${btnStyle}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-950/70 border border-white/10 text-xs font-bold flex items-center justify-center flex-shrink-0">
                          {displayChoice}
                        </span>
                        <span className="break-words">{opt.label}</span>
                      </div>
                      {isAnswered && opt.key === currentItem.data.correctOption && (
                        <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      )}
                      {isAnswered &&
                        opt.key === selectedKey &&
                        opt.key !== currentItem.data.correctOption && (
                          <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                        )}
                    </button>
                  );
                })}
              </div>

              {/* Explanation box */}
              {isAnswered && settings.showExplanation && (
                <div
                  className={`p-4 rounded-2xl border space-y-2 ${
                    isCorrect
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100'
                      : 'bg-rose-950/40 border-rose-500/40 text-rose-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {isCorrect ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-emerald-400" />
                        <span>ยอดเยี่ยม! ตอบถูกต้อง</span>
                      </>
                    ) : selectedKey === 'TIMEOUT' ? (
                      <>
                        <Clock className="w-4 h-4 text-rose-400" />
                        <span>หมดเวลา!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-400" />
                        <span>ยังไม่ถูกต้อง</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed opacity-95">
                    {currentItem.data.explanationTh || 'ตรวจสอบตำแหน่งอวัยวะที่ถูกต้องได้บนโมเดล 3D'}
                  </p>
                  {currentItem.data.funFactTh && (
                    <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-xl p-2">
                      💡 {currentItem.data.funFactTh}
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
                    <button
                      onClick={() => handleZoomToOrgan(currentItem.data.targetOrganId)}
                      className="text-xs font-bold text-sky-300 hover:text-sky-200 flex items-center gap-1.5 underline decoration-sky-400/50 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>ซูมส่องตำแหน่ง 3D บนร่างกาย</span>
                    </button>

                    <button
                      onClick={() => goToNext()}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/20 cursor-pointer"
                    >
                      <span>
                        {currentIndex < activeQuestions.length - 1
                          ? 'ข้อถัดไป'
                          : 'ดูสรุปผลคะแนน'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {phase === 'finished' && (
            <div className="p-6 sm:p-8 text-center space-y-5">
              <div
                className={`w-20 h-20 mx-auto rounded-3xl border flex items-center justify-center shadow-2xl ${
                  passed
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                }`}
              >
                <Award className="w-10 h-10" />
              </div>

              <div className="space-y-1">
                <h3 className="text-2xl font-black text-white">
                  {passed ? 'ผ่านเกณฑ์! ยอดเยี่ยมมาก' : 'ทดสอบเสร็จสิ้น!'}
                </h3>
                {studentName && (
                  <p className="text-xs text-slate-300">
                    {studentName} {studentClass && `• ${studentClass}`} {studentNo && `เลขที่ ${studentNo}`}
                  </p>
                )}
                <div className="flex items-center justify-center gap-4 pt-2 font-mono text-sm">
                  <span className="text-amber-300 font-black text-xl">
                    {score} / {activeQuestions.length} ({percentage}%)
                  </span>
                  <span className="text-slate-400">
                    ⏱ ใช้เวลา {formatSeconds(totalTimeUsedSec)}
                  </span>
                </div>
              </div>

              {/* Save status badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs border bg-slate-900/90 border-slate-700">
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                    <span className="text-sky-300">กำลังบันทึกคะแนนลงฐานข้อมูล...</span>
                  </>
                ) : submitStatus === 'synced' ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">บันทึกคะแนนลงฐานข้อมูลออนไลน์เรียบร้อยแล้ว</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-amber-200">บันทึกคะแนนไว้ในเครื่องเรียบร้อยแล้ว</span>
                  </>
                )}
              </div>

              {/* Answer summary review */}
              <div className="text-left max-h-44 overflow-y-auto space-y-1.5 bg-slate-900/60 p-3 rounded-2xl border border-slate-800">
                {activeQuestions.map((item, idx) => {
                  const ans = answers[idx];
                  const ok = ans?.isCorrect;
              return (
                    <div
                      key={item.data.id}
                      className="flex items-center justify-between gap-2 text-xs p-2 rounded-xl bg-slate-900/90 border border-slate-800"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {ok ? (
                          <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                        )}
                        <span className="truncate text-slate-200">
                          {idx + 1}. {item.data.questionTh}
                        </span>
                      </div>
                      <button
                        onClick={() => handleZoomToOrgan(item.data.targetOrganId)}
                        className="text-[11px] text-sky-400 hover:underline whitespace-nowrap flex-shrink-0 cursor-pointer"
                      >
                        ดู 3D
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  onClick={handlePrintCertificate}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/25 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  พิมพ์ใบรับรองผล / PDF
                </button>
                <button
                  onClick={() => setPhase('intro')}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-2 border border-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  ทำใหม่อีกครั้ง
                </button>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs shadow-lg shadow-sky-500/25 cursor-pointer"
                >
                  กลับสู่โมเดล 3D
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
