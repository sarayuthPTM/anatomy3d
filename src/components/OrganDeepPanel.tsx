import React, { useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Scissors,
  Eye,
  Play,
  List,
  Layers,
} from 'lucide-react';
import { OrganDeepGuide, OrganGuideItem } from '../data/organDeepGuides';
import { HeartSliceAxis } from '../data/heartGuideData';

interface OrganDeepPanelProps {
  guide: OrganDeepGuide;
  mode: 'full' | 'slice';
  onChangeMode: (mode: 'full' | 'slice') => void;
  sliceAxis: HeartSliceAxis;
  onChangeSliceAxis: (axis: HeartSliceAxis) => void;
  sliceProgress: number;
  onChangeSliceProgress: (val: number) => void;
  activeStepIndex: number | null;
  onSelectStep: (idx: number) => void;
  selectedItemId: string | null;
  onSelectItem: (item: OrganGuideItem | null) => void;
  onClose: () => void;
}

const SLICE_AXES: Array<{ id: HeartSliceAxis; label: string }> = [
  { id: 'sagittal', label: 'ซ้าย-ขวา' },
  { id: 'coronal', label: 'หน้า-หลัง' },
  { id: 'transverse', label: 'บน-ล่าง' },
];

export const OrganDeepPanel: React.FC<OrganDeepPanelProps> = ({
  guide,
  mode,
  onChangeMode,
  sliceAxis,
  onChangeSliceAxis,
  sliceProgress,
  onChangeSliceProgress,
  activeStepIndex,
  onSelectStep,
  selectedItemId,
  onSelectItem,
  onClose,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 768;
  });

  const selectedItem = guide.items.find((i) => i.id === selectedItemId) || null;
  const currentStep = activeStepIndex !== null ? guide.tourSteps[activeStepIndex] : null;

  const handlePickItem = (item: OrganGuideItem) => {
    onSelectItem(item);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsExpanded(false);
    }
  };

  const handleStartTour = () => {
    onSelectStep(0);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsExpanded(false);
    }
  };

  const handlePrev = () => {
    if (activeStepIndex === null) return;
    onSelectStep((activeStepIndex - 1 + guide.tourSteps.length) % guide.tourSteps.length);
  };

  const handleNext = () => {
    if (activeStepIndex === null) {
      onSelectStep(0);
      return;
    }
    onSelectStep((activeStepIndex + 1) % guide.tourSteps.length);
  };

  return (
    <div
      className={`fixed z-50 left-2.5 right-2.5 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] md:left-auto md:right-4 md:top-20 md:bottom-auto flex flex-col transition-all ${
        isExpanded
          ? 'md:w-[360px] max-h-[45dvh] md:max-h-[calc(100vh-11.5rem)]'
          : 'md:w-[336px] max-h-[34dvh]'
      }`}
    >
      <div
        className="glass-panel rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-full text-slate-100"
        style={{ borderColor: `${guide.accentColor}66` }}
      >
        {/* Header */}
        <div
          className="px-3 py-2 border-b flex items-center justify-between gap-2 flex-shrink-0"
          style={{
            background: `linear-gradient(90deg, ${guide.accentColor}30, rgba(15,23,42,0.96))`,
            borderColor: `${guide.accentColor}40`,
          }}
        >
          <button
            onClick={() => setIsExpanded((v) => !v)}
            className="min-w-0 text-left flex-1 cursor-pointer"
          >
            <h3 className="font-black text-xs sm:text-sm text-white truncate">{guide.titleTh}</h3>
            <p className="text-[10px] text-slate-200/80 truncate">
              {selectedItem && !isExpanded
                ? `กำลังชี้: ${selectedItem.labelTh}`
                : currentStep && !isExpanded
                ? `ขั้น ${currentStep.step}/${guide.tourSteps.length}: ${currentStep.titleTh}`
                : guide.subtitleTh}
            </p>
          </button>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={() => setIsExpanded((v) => !v)}
              className="px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 border border-sky-400/40 bg-sky-500/20 text-sky-200 cursor-pointer"
            >
              <List className="w-3 h-3" />
              <span>{isExpanded ? 'ย่อ' : 'ข้อมูล'}</span>
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => onSelectItem(null)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
              title="ดูรวมทั้งระบบ"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-200 border border-slate-700 cursor-pointer"
              title="ปิดโหมดเจาะลึก"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Compact Strip */}
        <div className="px-2.5 py-2 bg-slate-950/75 border-b border-slate-800/80 space-y-1.5 flex-shrink-0">
          {guide.supportsSlice && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => onChangeMode('full')}
                className={`py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border cursor-pointer transition ${
                  mode === 'full'
                    ? 'text-white border-transparent shadow'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                }`}
                style={mode === 'full' ? { backgroundColor: guide.accentColor } : undefined}
              >
                <Eye className="w-3.5 h-3.5" />
                ครบทั้งระบบ
              </button>
              <button
                onClick={() => onChangeMode('slice')}
                className={`py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border cursor-pointer transition ${
                  mode === 'slice'
                    ? 'text-white border-transparent shadow'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                }`}
                style={mode === 'slice' ? { backgroundColor: guide.accentColor } : undefined}
              >
                <Scissors className="w-3.5 h-3.5" />
                ผ่าดูด้านใน
              </button>
            </div>
          )}

          {guide.supportsSlice && mode === 'slice' && (
            <div className="flex items-center gap-2 px-2 py-1 rounded-xl bg-slate-900 border border-slate-700/80">
              <Layers className="w-3.5 h-3.5 flex-shrink-0" style={{ color: guide.accentColor }} />
              <span className="text-[10px] font-bold text-slate-200 whitespace-nowrap">แนวผ่า</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={sliceProgress}
                onChange={(e) => onChangeSliceProgress(parseFloat(e.target.value))}
                className="flex-1 h-1.5 accent-sky-400 cursor-pointer"
                aria-label="เลื่อนแนวผ่าตัดอวัยวะ"
              />
              <span className="text-[10px] font-mono text-slate-300 w-7 text-right">
                {Math.round(sliceProgress * 100)}%
              </span>
            </div>
          )}

          {!isExpanded && (
            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-xl bg-slate-900/90 border border-slate-700">
              <span className="text-[10px] font-bold text-sky-300 truncate">
                {currentStep ? `${currentStep.step}. ${currentStep.titleTh}` : `นำเที่ยว ${guide.tourSteps.length} ขั้น`}
              </span>
              <div className="flex items-center gap-1 flex-shrink-0">
                {activeStepIndex === null ? (
                  <button
                    onClick={handleStartTour}
                    className="px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-2.5 h-2.5 fill-slate-950" />
                    เริ่ม
                  </button>
                ) : (
                  <>
                    <button onClick={handlePrev} className="p-0.5 rounded bg-slate-800 text-white cursor-pointer">
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-mono text-amber-300 px-0.5">
                      {activeStepIndex + 1}/{guide.tourSteps.length}
                    </span>
                    <button onClick={handleNext} className="p-0.5 rounded bg-amber-500 text-slate-950 cursor-pointer">
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Expandable Body */}
        {isExpanded && (
          <div className="p-3 space-y-2.5 overflow-y-auto flex-1 min-h-0">
            {guide.supportsSlice && mode === 'slice' && (
              <div className="grid grid-cols-3 gap-1">
                {SLICE_AXES.map((ax) => (
                  <button
                    key={ax.id}
                    onClick={() => onChangeSliceAxis(ax.id)}
                    className={`py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition ${
                      sliceAxis === ax.id
                        ? 'text-white border-transparent'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                    style={sliceAxis === ax.id ? { backgroundColor: guide.accentColor } : undefined}
                  >
                    {ax.label}
                  </button>
                ))}
              </div>
            )}

            {/* Tour Box */}
            <div className="p-2.5 rounded-xl bg-slate-950/75 border border-slate-700/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-sky-300">
                  🧭 นำเที่ยว {guide.tourSteps.length} ขั้นตอน
                </span>
                <div className="flex items-center gap-1">
                  {activeStepIndex === null ? (
                    <button
                      onClick={handleStartTour}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-slate-950" />
                      เริ่มนำเที่ยว
                    </button>
                  ) : (
                    <>
                      <button onClick={handlePrev} className="p-1 rounded-lg bg-slate-800 text-white cursor-pointer">
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] font-mono font-bold text-amber-300 px-1">
                        {activeStepIndex + 1}/{guide.tourSteps.length}
                      </span>
                      <button onClick={handleNext} className="p-1 rounded-lg bg-amber-500 text-slate-950 cursor-pointer">
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {currentStep && (
                <div className="p-2 rounded-lg bg-slate-900 border border-white/10 space-y-0.5">
                  <div className="text-xs font-bold text-white">
                    {currentStep.step}. {currentStep.titleTh}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{currentStep.descriptionTh}</p>
                </div>
              )}
            </div>

            {/* Structure List */}
            <div className="space-y-1.5">
              {guide.items.map((item) => {
                const active = selectedItemId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handlePickItem(item)}
                    className={`w-full p-2.5 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-white'
                        : 'bg-slate-900/80 hover:bg-slate-800 border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold leading-snug">{item.labelTh}</span>
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.colorHex }} />
                    </div>
                    <div className="text-[10px] font-serif italic text-amber-200/80">
                      TA2: {item.ta2Latin}
                    </div>
                    {active && (
                      <p className="text-[11px] text-slate-200 leading-relaxed pt-1 border-t border-white/10">
                        {item.descriptionTh}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
