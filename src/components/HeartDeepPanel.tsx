import React, { useState } from 'react';
import {
  X,
  HeartPulse,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  RotateCcw,
  Eye,
  Layers,
  GitBranch,
  Disc,
  Play,
  Pause,
  List,
  Scissors,
  Palette,
} from 'lucide-react';
import {
  HEART_FLOW_STEPS,
  HEART_STRUCTURES,
  HeartBloodType,
  HeartColorTheme,
  HeartPartCategory,
  HeartSliceAxis,
  HeartStructureItem,
  HeartViewMode,
} from '../data/heartGuideData';

interface HeartDeepPanelProps {
  mode: Exclude<HeartViewMode, 'off'>;
  onChangeMode: (mode: Exclude<HeartViewMode, 'off'>) => void;
  highlightedNodes: string[];
  onHighlightStructure: (item: HeartStructureItem | null) => void;
  onSelectFlowStep: (stepIndex: number) => void;
  activeFlowStep: number | null;
  isHeartBeating: boolean;
  onToggleHeartBeat: () => void;
  colorTheme: HeartColorTheme;
  onChangeColorTheme: (theme: HeartColorTheme) => void;
  sliceAxis: HeartSliceAxis;
  onChangeSliceAxis: (axis: HeartSliceAxis) => void;
  sliceProgress: number;
  onChangeSliceProgress: (val: number) => void;
  sliceVessels: boolean;
  onToggleSliceVessels: () => void;
  onClose: () => void;
}

const MODE_BUTTONS: Array<{
  id: Exclude<HeartViewMode, 'off'>;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'full', label: 'ครบ 4 ห้อง', shortLabel: '4 ห้อง', icon: Eye },
  { id: 'cutaway', label: 'ผ่าดูด้านในจริง', shortLabel: 'ผ่าจริง', icon: Scissors },
  { id: 'vessels', label: 'หลอดเลือดเข้า-ออก', shortLabel: 'เข้า-ออก', icon: GitBranch },
  { id: 'valves', label: 'เฉพาะลิ้น 4 ลิ้น', shortLabel: '4 ลิ้น', icon: Disc },
];

const SLICE_AXES: Array<{ id: HeartSliceAxis; label: string }> = [
  { id: 'coronal', label: 'หน้า-หลัง' },
  { id: 'sagittal', label: 'ซ้าย-ขวา' },
  { id: 'transverse', label: 'บน-ล่าง' },
];

const CATEGORY_TABS: Array<{ id: HeartPartCategory; label: string }> = [
  { id: 'chambers', label: '4 ห้อง' },
  { id: 'valves', label: '4 ลิ้น' },
  { id: 'inflow', label: 'เข้า' },
  { id: 'outflow', label: 'ออก' },
  { id: 'coronary', label: 'เลี้ยงหัวใจ' },
];

function getBloodBadge(type: HeartBloodType) {
  if (type === 'deoxygenated') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30 whitespace-nowrap">
        เลือดดำ (CO₂)
      </span>
    );
  }
  if (type === 'oxygenated') {
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-400/30 whitespace-nowrap">
        เลือดแดง (O₂)
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/30 whitespace-nowrap">
      ลิ้นหัวใจ
    </span>
  );
}

export const HeartDeepPanel: React.FC<HeartDeepPanelProps> = ({
  mode,
  onChangeMode,
  onHighlightStructure,
  onSelectFlowStep,
  activeFlowStep,
  isHeartBeating,
  onToggleHeartBeat,
  colorTheme,
  onChangeColorTheme,
  sliceAxis,
  onChangeSliceAxis,
  sliceProgress,
  onChangeSliceProgress,
  sliceVessels,
  onToggleSliceVessels,
  onClose,
}) => {
  // Default collapsed on mobile so 100% of the 3D heart stays visible immediately!
  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 768;
  });
  const [activeCat, setActiveCat] = useState<HeartPartCategory>('chambers');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const items = HEART_STRUCTURES.filter((s) => s.category === activeCat);
  const selectedItem = HEART_STRUCTURES.find((s) => s.id === selectedItemId) || null;
  const currentStepObj =
    activeFlowStep !== null ? HEART_FLOW_STEPS[activeFlowStep] : null;

  const handlePickItem = (item: HeartStructureItem) => {
    setSelectedItemId(item.id);
    onHighlightStructure(item);
    // Auto-collapse on phones after selecting so the highlighted part on the 3D heart is unobstructed
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsExpanded(false);
    }
  };

  const handleStartTour = () => {
    setSelectedItemId(null);
    onSelectFlowStep(0);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsExpanded(false);
    }
  };

  const handlePrevStep = () => {
    if (activeFlowStep === null) return;
    const prev = (activeFlowStep - 1 + HEART_FLOW_STEPS.length) % HEART_FLOW_STEPS.length;
    onSelectFlowStep(prev);
  };

  const handleNextStep = () => {
    if (activeFlowStep === null) {
      onSelectFlowStep(0);
      return;
    }
    const next = (activeFlowStep + 1) % HEART_FLOW_STEPS.length;
    onSelectFlowStep(next);
  };

  return (
    <div
      className={`fixed z-50 left-2.5 right-2.5 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] md:left-auto md:right-4 md:top-20 md:bottom-auto flex flex-col transition-all ${
        isExpanded
          ? 'md:w-[362px] max-h-[45dvh] md:max-h-[calc(100vh-11.5rem)]'
          : 'md:w-[344px] max-h-[38dvh]'
      }`}
    >
      <div className="glass-panel rounded-2xl border border-rose-500/40 shadow-2xl overflow-hidden flex flex-col max-h-full text-slate-100">
        {/* Compact Header */}
        <div className="px-3 py-2 bg-gradient-to-r from-rose-950/90 via-slate-900/95 to-slate-900/95 border-b border-rose-500/30 flex items-center justify-between gap-1.5 flex-shrink-0">
          <button
            onClick={() => setIsExpanded((v) => !v)}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer flex-1"
            title={isExpanded ? 'ย่อแผงข้อมูลเพื่อดูภาพหัวใจเต็มตา' : 'ขยายดูรายการและคำอธิบาย'}
          >
            <div className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-300 flex items-center justify-center flex-shrink-0">
              <HeartPulse className={`w-3.5 h-3.5 ${isHeartBeating ? 'animate-pulse' : ''}`} />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-xs sm:text-sm text-white truncate leading-tight">
                ผ่าสำรวจหัวใจเจาะลึก 3D
              </h3>
              <p className="text-[10px] text-rose-200/80 truncate">
                {selectedItem && !isExpanded
                  ? `กำลังชี้: ${selectedItem.labelTh}`
                  : currentStepObj && !isExpanded
                  ? `ขั้น ${currentStepObj.step}/10: ${currentStepObj.titleTh}`
                  : isHeartBeating
                  ? 'กำลังเต้น (72 BPM)'
                  : 'หยุดเต้นแล้ว • พร้อมผ่าสำรวจ'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 flex-shrink-0">
            {/* Heartbeat Play/Pause button always 1 tap away */}
            <button
              onClick={onToggleHeartBeat}
              className={`p-1.5 rounded-lg border transition cursor-pointer ${
                isHeartBeating
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-400/40'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/40'
              }`}
              title={isHeartBeating ? 'หยุดการเต้นของหัวใจ' : 'ให้หัวใจเต้นต่อ'}
            >
              {isHeartBeating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => setIsExpanded((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 border transition cursor-pointer ${
                isExpanded
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600'
                  : 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border-sky-400/40'
              }`}
              title={isExpanded ? 'ย่อแผงข้อมูล' : 'เปิดรายการโครงสร้าง'}
            >
              <List className="w-3 h-3" />
              <span>{isExpanded ? 'ย่อ' : 'ข้อมูล'}</span>
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              onClick={() => {
                setSelectedItemId(null);
                onHighlightStructure(null);
              }}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
              title="ล้างไฮไลต์ดูรวมทั้งดวง"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-700 cursor-pointer"
              title="ปิดโหมดเจาะลึกหัวใจ"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Always-Visible Compact Mode Strip (never hides the heart!) */}
        <div className="px-2.5 py-2 bg-slate-950/75 border-b border-slate-800/80 space-y-1.5 flex-shrink-0">
          <div className="grid grid-cols-4 md:grid-cols-2 gap-1.5">
            {MODE_BUTTONS.map((btn) => {
              const Icon = btn.icon;
              const active = mode === btn.id;
              return (
                <button
                  key={btn.id}
                  onClick={() => onChangeMode(btn.id)}
                  className={`px-1.5 sm:px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold flex items-center justify-center md:justify-start gap-1 border transition cursor-pointer ${
                    active
                      ? 'bg-rose-500 text-white border-rose-300 shadow-md shadow-rose-500/25'
                      : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700'
                  }`}
                >
                  <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-shrink-0" />
                  <span className="md:hidden truncate">{btn.shortLabel}</span>
                  <span className="hidden md:inline truncate">{btn.label}</span>
                </button>
              );
            })}
          </div>

          {/* Live 3D Section Cutaway Slider (visible whenever cutaway mode is active!) */}
          {mode === 'cutaway' && (
            <div className="flex items-center gap-2 px-2 py-1 rounded-xl bg-rose-950/45 border border-rose-500/30">
              <Layers className="w-3.5 h-3.5 text-rose-300 flex-shrink-0" />
              <span className="text-[10px] font-bold text-rose-200 whitespace-nowrap">แนวผ่า</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={sliceProgress}
                onChange={(e) => onChangeSliceProgress(parseFloat(e.target.value))}
                className="flex-1 h-1.5 accent-rose-400 cursor-pointer"
                aria-label="เลื่อนแนวผ่าตัดหัวใจ"
              />
              <span className="text-[10px] font-mono text-rose-200 w-7 text-right">
                {Math.round(sliceProgress * 100)}%
              </span>
            </div>
          )}

          {/* Slim Blood Flow Tour Bar visible even when collapsed */}
          {!isExpanded && (
            <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-xl bg-sky-950/50 border border-sky-500/30">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] font-black text-sky-300 whitespace-nowrap">
                  🔄 เส้นทางเลือด
                </span>
                {currentStepObj && (
                  <span className="text-[10px] text-slate-200 truncate">
                    {currentStepObj.titleTh}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {activeFlowStep === null ? (
                  <button
                    onClick={handleStartTour}
                    className="px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-2.5 h-2.5 fill-slate-950" />
                    นำเที่ยว 10 ขั้น
                  </button>
                ) : (
                  <>
                    <button
                      onClick={handlePrevStep}
                      className="p-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 cursor-pointer"
                      title="ขั้นตอนก่อนหน้า"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-mono font-bold text-amber-300 px-0.5">
                      {activeFlowStep + 1}/{HEART_FLOW_STEPS.length}
                    </span>
                    <button
                      onClick={handleNextStep}
                      className="p-0.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
                      title="ขั้นตอนถัดไป"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Expandable Details Drawer */}
        {isExpanded && (
          <div className="p-3 space-y-2.5 overflow-y-auto flex-1 min-h-0">
            {/* Realistic vs Textbook Diagram Color Switch */}
            <div className="p-1.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-amber-300 ml-1 flex-shrink-0" />
              <button
                onClick={() => onChangeColorTheme('realistic')}
                className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  colorTheme === 'realistic'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                สีจริงกายวิภาค
              </button>
              <button
                onClick={() => onChangeColorTheme('diagram')}
                className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  colorTheme === 'diagram'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                แยกสีแดง-น้ำเงิน
              </button>
            </div>

            {/* Cutaway Plane Orientation & Slice Vessels Toggle */}
            {mode === 'cutaway' && (
              <div className="p-2 rounded-xl bg-rose-950/35 border border-rose-500/25 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-rose-200">ระนาบผ่าตัด 3 มิติ</span>
                  <button
                    onClick={onToggleSliceVessels}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                      sliceVessels
                        ? 'bg-rose-500/30 text-rose-100 border-rose-400/50'
                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                    }`}
                  >
                    {sliceVessels ? 'ผ่าหลอดเลือดด้วย: เปิด' : 'คงหลอดเลือดไว้'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {SLICE_AXES.map((ax) => (
                    <button
                      key={ax.id}
                      onClick={() => onChangeSliceAxis(ax.id)}
                      className={`py-1 rounded-lg text-[10px] font-bold transition cursor-pointer border ${
                        sliceAxis === ax.id
                          ? 'bg-rose-500 text-white border-rose-300'
                          : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      {ax.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Color Legend */}
            {colorTheme === 'realistic' ? (
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-2.5 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800 text-[10px]">
                <span className="inline-flex items-center gap-1 text-rose-200 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#8c2824]" />
                  กล้ามเนื้อ
                </span>
                <span className="inline-flex items-center gap-1 text-amber-200 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#e2c07a]" />
                  ไขมันหลอดเลือด
                </span>
                <span className="inline-flex items-center gap-1 text-rose-100 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#c77a71]" />
                  เยื่อบุใน
                </span>
                <span className="inline-flex items-center gap-1 text-amber-100 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#f3e9d3]" />
                  ลิ้นหัวใจ
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-950/70 border border-slate-800 text-[10px]">
                <span className="inline-flex items-center gap-1 text-blue-300 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  เลือดดำ (CO₂)
                </span>
                <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  เลือดแดง (O₂)
                </span>
                <span className="inline-flex items-center gap-1 text-amber-200 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-100" />
                  ลิ้นหัวใจ
                </span>
              </div>
            )}

            {/* 10-Step Interactive Blood Flow Tour */}
            <div className="p-2.5 rounded-xl bg-gradient-to-r from-sky-950/60 to-rose-950/50 border border-sky-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-sky-300">
                  🔄 เส้นทางเลือด 10 ขั้นตอน
                </span>
                <div className="flex items-center gap-1">
                  {activeFlowStep === null ? (
                    <button
                      onClick={handleStartTour}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-slate-950" />
                      เริ่มนำเที่ยว
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={handlePrevStep}
                        className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 cursor-pointer"
                        title="ขั้นตอนก่อนหน้า"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] font-mono font-bold text-amber-300 px-1">
                        {activeFlowStep + 1}/{HEART_FLOW_STEPS.length}
                      </span>
                      <button
                        onClick={handleNextStep}
                        className="p-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer"
                        title="ขั้นตอนถัดไป"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {currentStepObj && (
                <div className="p-2 rounded-lg bg-slate-950/70 border border-white/10 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white leading-tight">
                      {currentStepObj.step}. {currentStepObj.titleTh}
                    </span>
                    {getBloodBadge(currentStepObj.bloodType)}
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {currentStepObj.descriptionTh}
                  </p>
                </div>
              )}
            </div>

            {/* Category Tabs */}
            <div className="flex gap-1 p-1 rounded-xl bg-slate-950/80 border border-slate-800">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveCat(tab.id)}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer whitespace-nowrap ${
                    activeCat === tab.id
                      ? 'bg-sky-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Clickable Structures List */}
            <div className="space-y-1.5">
              {items.map((item) => {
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
                      {getBloodBadge(item.bloodType)}
                    </div>
                    <div className="text-[10px] font-serif italic text-amber-200/80">
                      TA2: {item.ta2Latin}
                    </div>
                    {(active || selectedItem?.id === item.id) && (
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
