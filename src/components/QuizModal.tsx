import React, { useState } from 'react';
import {
  X,
  Trophy,
  Award,
  CheckCircle,
  XCircle,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Eye,
  HelpCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { QuizQuestion, AnatomicalPart } from '../types/anatomy';
import { quizQuestions, anatomicalParts } from '../data/anatomyData';

interface QuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInspectOrgan: (part: AnatomicalPart) => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  isOpen,
  onClose,
  onInspectOrgan,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  if (!isOpen) return null;

  const currentQ: QuizQuestion = quizQuestions[currentIndex];
  const isCorrect = selectedOptionId === currentQ.targetOrganId;

  const handleSelectOption = (optId: string) => {
    if (isAnswered) return;
    setSelectedOptionId(optId);
    setIsAnswered(true);

    if (optId === currentQ.targetOrganId) {
      setScore((s) => s + 1);
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    }
  };

  const handleNext = () => {
    if (currentIndex < quizQuestions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedOptionId(null);
      setIsAnswered(false);
    } else {
      setIsFinished(true);
      confetti({
        particleCount: 150,
        spread: 100,
        origin: { y: 0.5 },
      });
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setSelectedOptionId(null);
    setIsAnswered(false);
    setScore(0);
    setIsFinished(false);
  };

  const handleZoomToOrgan = () => {
    const part = anatomicalParts.find((p) => p.id === currentQ.targetOrganId);
    if (part) {
      onInspectOrgan(part);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
      <div className="glass-panel w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl border border-amber-500/30 text-white flex flex-col">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-amber-950/80 via-slate-900 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-bold">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base sm:text-lg text-white">
                แบบทดสอบกายวิภาคศาสตร์ 3D
              </h3>
              <p className="text-xs text-amber-300/80 font-medium">
                Anatomy Challenge Quiz
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-amber-400">
              คะแนน {score} / {quizQuestions.length}
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Content */}
        {!isFinished ? (
          <div className="p-5 sm:p-6 space-y-5">
            {/* Progress bar */}
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1 font-mono">
                <span>คำถามข้อที่ {currentIndex + 1} จาก {quizQuestions.length}</span>
                <span>{Math.round(((currentIndex + 1) / quizQuestions.length) * 100)}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                  style={{ width: `${((currentIndex + 1) / quizQuestions.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Question Text */}
            <div className="p-4 rounded-2xl bg-slate-850 border border-slate-750">
              <h4 className="text-base sm:text-lg font-bold text-slate-100 leading-snug">
                {currentQ.questionTh}
              </h4>
            </div>

            {/* Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentQ.optionsTh.map((opt) => {
                let btnStyle = 'bg-slate-800/80 hover:bg-slate-750 border-slate-700 text-slate-200';
                if (isAnswered) {
                  if (opt.id === currentQ.targetOrganId) {
                    btnStyle = 'bg-emerald-950/90 border-emerald-500 text-emerald-200 ring-2 ring-emerald-500/30';
                  } else if (opt.id === selectedOptionId) {
                    btnStyle = 'bg-rose-950/90 border-rose-500 text-rose-200';
                  } else {
                    btnStyle = 'bg-slate-900/50 border-slate-800 text-slate-500';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    onClick={() => handleSelectOption(opt.id)}
                    disabled={isAnswered}
                    className={`p-3.5 rounded-xl border text-left font-medium text-xs sm:text-sm transition-all flex items-center justify-between ${btnStyle}`}
                  >
                    <span>{opt.label}</span>
                    {isAnswered && opt.id === currentQ.targetOrganId && (
                      <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    )}
                    {isAnswered && opt.id === selectedOptionId && opt.id !== currentQ.targetOrganId && (
                      <XCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Explanation box when answered */}
            {isAnswered && (
              <div
                className={`p-4 rounded-2xl border space-y-2 animate-in fade-in ${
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
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-rose-400" />
                      <span>ยังไม่ถูกต้องครับ</span>
                    </>
                  )}
                </div>
                <p className="text-xs leading-relaxed opacity-90">
                  {currentQ.explanationTh}
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
                  <button
                    onClick={handleZoomToOrgan}
                    className="text-xs font-bold text-sky-400 hover:text-sky-300 flex items-center gap-1.5 underline decoration-sky-400/50"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    ซูมส่องตำแหน่ง 3D บนร่างกาย
                  </button>

                  <button
                    onClick={handleNext}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/20"
                  >
                    <span>{currentIndex < quizQuestions.length - 1 ? 'ข้อถัดไป' : 'ดูสรุปผลคะแนน'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Finished Screen */
          <div className="p-8 text-center space-y-5 animate-in zoom-in-95">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-2xl">
              <Award className="w-10 h-10" />
            </div>

            <div>
              <h3 className="text-2xl font-black text-white">ทดสอบเสร็จสิ้น!</h3>
              <p className="text-slate-400 text-sm mt-1">
                คุณทำคะแนนได้{' '}
                <span className="text-amber-400 font-bold text-lg font-mono">{score}</span> /{' '}
                <span className="font-mono">{quizQuestions.length}</span> คะแนน
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-slate-300 max-w-sm mx-auto leading-relaxed">
              {score >= 6
                ? '🌟 สุดยอดมาก! คุณมีความรู้ความเข้าใจระบบกายวิภาคศาสตร์ในระดับดีเยี่ยม!'
                : score >= 4
                ? '👍 ทำได้ดีมาก! ลองทบทวนอีกนิดเพื่อความแม่นยำยิ่งขึ้น'
                : '📖 หมั่นสำรวจและคลิกดูข้อมูลอวัยวะบนโมเดล 3D เพิ่มเติมนะคร้าบ'}
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={handleRestart}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-2 border border-slate-700"
              >
                <RotateCcw className="w-4 h-4" />
                เริ่มทำใหม่
              </button>
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs shadow-lg shadow-sky-500/25"
              >
                กลับสู่หน้าโมเดล 3D
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
