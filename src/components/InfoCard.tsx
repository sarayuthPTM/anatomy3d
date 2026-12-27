import React, { useState, useEffect } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Focus,
  BookOpen,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  HeartPulse,
  Pause,
  Play,
  Layers,
} from 'lucide-react';
import { AnatomicalPart } from '../types/anatomy';
import { DeepGuideId, getDeepGuideForPartId } from '../data/organDeepGuides';

interface InfoCardProps {
  part: AnatomicalPart | null;
  onClose: () => void;
  onFocus: (part: AnatomicalPart) => void;
  onOpenHeartDeep?: () => void;
  onOpenOrganDeep?: (guideId: Exclude<DeepGuideId, 'off'>) => void;
  isHeartBeating?: boolean;
  onToggleHeartBeat?: () => void;
}

export const InfoCard: React.FC<InfoCardProps> = ({
  part,
  onClose,
  onFocus,
  onOpenHeartDeep,
  onOpenOrganDeep,
  isHeartBeating = false,
  onToggleHeartBeat,
}) => {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioNotice, setAudioNotice] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'functions' | 'clinical'>('overview');

  useEffect(() => {
    setActiveTab('overview');
    setIsPlayingAudio(false);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [part?.id, part?.specificNameEn]);

  if (!part) return null;

  const playSpeech = (text: string, lang = 'th-TH') => {
    if (!('speechSynthesis' in window)) {
      setAudioNotice('เบราว์เซอร์นี้ไม่รองรับระบบอ่านออกเสียงอัตโนมัติ');
      globalThis.setTimeout(() => setAudioNotice(''), 4000);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.95;

    utterance.onstart = () => setIsPlayingAudio(true);
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);

    window.speechSynthesis.speak(utterance);
  };

  const handleReadAloud = () => {
    // Read Thai name, English name, and main summary
    const textToRead = `${part.nameTh} หรือภาษาอังกฤษเรียกว่า ${part.nameEn} ${part.descriptionTh}`;
    playSpeech(textToRead, 'th-TH');
  };

  return (
    <div className="fixed top-[6.85rem] sm:top-20 right-3 sm:right-4 z-50 sm:z-40 w-[min(24rem,calc(100vw-1.5rem))] transition-all duration-300 ease-in-out animate-in slide-in-from-right-8">
      <div className="glass-panel rounded-2xl overflow-hidden shadow-2xl border border-sky-500/30 text-slate-100 flex flex-col max-h-[calc(100dvh-12.5rem-env(safe-area-inset-bottom))] sm:max-h-[calc(100vh-11.5rem)]">
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-slate-900 via-slate-850 to-sky-950 border-b border-slate-700/60 flex items-start justify-between relative">
          <div className="space-y-1 pr-6">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide bg-sky-500/20 text-sky-300 border border-sky-500/30">
              {part.categoryTh}
            </span>
            <h2 className="text-xl font-black text-white leading-tight flex items-center gap-2">
              {part.nameTh}
            </h2>
            <p className="text-xs font-mono text-sky-400 font-semibold">
              {part.specificNameEn || part.nameEn}
            </p>
            {part.ta2Latin && (
              <p className="text-[11px] font-serif italic text-amber-300/90">
                Terminologia Anatomica (TA2): {part.ta2Latin}
              </p>
            )}
            {part.hierarchyPath && part.hierarchyPath.length > 0 && (
              <p className="text-[10px] font-mono text-slate-400">
                {part.hierarchyPath.join(' › ')}
              </p>
            )}
            {audioNotice && (
              <p className="mt-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-semibold">
                {audioNotice}
              </p>
            )}
            {onOpenOrganDeep && (() => {
              const gId = getDeepGuideForPartId(part.id);
              if (!gId) return null;
              const label =
                gId === 'brain'
                  ? 'ผ่าเจาะลึกโครงสร้างสมอง'
                  : gId === 'respiratory'
                  ? 'สำรวจหลอดลม & ปอด 3/2 กลีบ'
                  : 'สำรวจเส้นทางเดินอาหาร 3D';
              return (
                <button
                  onClick={() => onOpenOrganDeep(gId)}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold shadow-md shadow-sky-500/25 cursor-pointer transition"
                >
                  <Layers className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })()}
            {part.id === 'heart' && (onOpenHeartDeep || onToggleHeartBeat) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {onOpenHeartDeep && (
                  <button
                    onClick={onOpenHeartDeep}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-500/25 cursor-pointer transition"
                  >
                    <HeartPulse className={`w-3.5 h-3.5 ${isHeartBeating ? 'animate-pulse' : ''}`} />
                    ผ่าดู 4 ห้อง / 4 ลิ้น / หลอดเลือดเข้า-ออก
                  </button>
                )}
                {onToggleHeartBeat && (
                  <button
                    onClick={onToggleHeartBeat}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer transition ${
                      isHeartBeating
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-400/40'
                        : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/40'
                    }`}
                  >
                    {isHeartBeating ? (
                      <>
                        <Pause className="w-3 h-3" />
                        กำลังเต้น • กดหยุด
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        หยุดเต้นแล้ว • กดให้เต้นต่อ
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={handleReadAloud}
              className={`p-2 rounded-xl border transition-all ${
                isPlayingAudio
                  ? 'bg-sky-500 text-black border-sky-400 animate-pulse'
                  : 'bg-slate-800 text-sky-300 border-slate-700 hover:bg-slate-700'
              }`}
              title="ฟังเสียงอ่านคำอธิบาย"
            >
              {isPlayingAudio ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-slate-900/60 p-1 text-xs">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
              activeTab === 'overview'
                ? 'bg-sky-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            ภาพรวม
          </button>
          <button
            onClick={() => setActiveTab('functions')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
              activeTab === 'functions'
                ? 'bg-sky-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            หน้าที่สำคัญ
          </button>
          <button
            onClick={() => setActiveTab('clinical')}
            className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${
              activeTab === 'clinical'
                ? 'bg-sky-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            การแพทย์ & เกร็ด
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 overflow-y-auto space-y-4 text-xs leading-relaxed">
          {activeTab === 'overview' && (
            <div className="space-y-3.5">
              <div>
                <h4 className="text-[11px] font-bold text-sky-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  คำอธิบายทางกายวิภาคศาสตร์
                </h4>
                <p className="text-slate-200 text-justify text-xs leading-5">
                  {part.descriptionTh}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60">
                <span className="text-[10px] text-slate-400 uppercase font-mono block mb-1">
                  English Reference Description:
                </span>
                <p className="text-slate-300 text-[11px] font-mono leading-relaxed">
                  {part.descriptionEn}
                </p>
              </div>

              {/* Action Focus button */}
              <button
                onClick={() => onFocus(part)}
                className="w-full py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-sky-600/30 transition-all hover:scale-[1.02] active:scale-95 text-xs"
              >
                <Focus className="w-4 h-4" />
                ซูมหมุนเจาะลึกเฉพาะตำแหน่งนี้
              </button>
            </div>
          )}

          {activeTab === 'functions' && (
            <div className="space-y-3">
              <h4 className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                หน้าที่การทำงานในร่างกาย
              </h4>
              <ul className="space-y-2">
                {part.functionsTh.map((func, i) => (
                  <li
                    key={i}
                    className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/60 text-slate-200 flex items-start gap-2 text-xs"
                  >
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold flex items-center justify-center text-[10px] flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span className="flex-1">{func}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === 'clinical' && (
            <div className="space-y-3">
              {/* Clinical Significance */}
              <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30">
                <h4 className="text-[11px] font-bold text-rose-300 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                  โรคและความผิดปกติที่พบบ่อย
                </h4>
                <p className="text-rose-100 text-xs leading-5">
                  {part.clinicalSignificanceTh}
                </p>
              </div>

              {/* Fun Fact */}
              {part.funFactTh && (
                <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/30">
                  <h4 className="text-[11px] font-bold text-amber-300 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    เกร็ดน่ารู้ (Anatomy Fun Fact)
                  </h4>
                  <p className="text-amber-100 text-xs leading-5">
                    {part.funFactTh}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
