import React, { useState } from 'react';
import {
  X,
  HeartPulse,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Eye,
  Layers,
  GitBranch,
  Disc,
  Play,
} from 'lucide-react';
import {
  HEART_FLOW_STEPS,
  HEART_STRUCTURES,
  HeartBloodType,
  HeartPartCategory,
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
  onClose: () => void;
}

const MODE_BUTTONS: Array<{
  id: Exclude<HeartViewMode, 'off'>;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'full', label: 'ครบ 4 ห้อง', icon: Eye },
  { id: 'cutaway', label: 'ผ่าดูลิ้นหัวใจ', icon: Layers },
  { id: 'vessels', label: 'หลอดเลือดเข้า-ออก', icon: GitBranch },
  { id: 'valves', label: 'เฉพาะลิ้น 4 ลิ้น', icon: Disc },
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
  onClose,
}) => {
  const [activeCat, setActiveCat] = useState<HeartPartCategory>('chambers');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const items = HEART_STRUCTURES.filter((s) => s.category === activeCat);
  const selectedItem = HEART_STRUCTURES.find((s) => s.id === selectedItemId) || null;
  const currentStepObj =
    activeFlowStep !== null ? HEART_FLOW_STEPS[activeFlowStep] : null;

  const handlePickItem = (item: HeartStructureItem) => {
    setSelectedItemId(item.id);
    onHighlightStructure(item);
  };

  const handleStartTour = () => {
    setSelectedItemId(null);
    onSelectFlowStep(0);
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
    <div className="fixed z-50 left-3 right-3 bottom-[calc(4.9rem+env(safe-area-inset-bottom))] md:left-auto md:right-4 md:top-20 md:bottom-auto md:w-[370px] flex flex-col max-h-[54dvh] md:max-h-[calc(100vh-11.5rem)]">
      <div className="glass-panel rounded-2xl border border-rose-500/40 shadow-2xl overflow-hidden flex flex-col max-h-full text-slate-100">
        {/* Header */}
        <div className="px-4 py-3 bg-gradient-to-r from-rose-950/90 via-slate-900 to-slate-900 border-b border-rose-500/30 flex items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300 flex items-center justify-center flex-shrink-0">
              <HeartPulse className="w-4 h-4 animate-pulse" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm text-white truncate">ผ่าสำรวจหัวใจเจาะลึก 3D</h3>
              <p className="text-[10px] text-rose-200/80 truncate">
                4 ห้อง • 4 ลิ้น • เส้นเลือดเข้า-ออก • วงจรไหลเวียน
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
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
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-3.5 space-y-3 overflow-y-auto flex-1 min-h-0">
          {/* 4 Dissection View Modes */}
          <div className="grid grid-cols-2 gap-1.5">
            {MODE_BUTTONS.map((btn) => {
              const Icon = btn.icon;
              const active = mode === btn.id;
              return (
                <button
                  key={btn.id}
                  onClick={() => onChangeMode(btn.id)}
                  className={`px-2.5 py-2 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                    active
                      ? 'bg-rose-500 text-white border-rose-300 shadow-md shadow-rose-500/25'
                      : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{btn.label}</span>
                </button>
              );
            })}
          </div>

          {/* Color Legend */}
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

          {/* 10-Step Interactive Blood Flow Tour */}
          <div className="p-3 rounded-xl bg-gradient-to-r from-sky-950/60 to-rose-950/50 border border-sky-500/30 space-y-2">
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
              <div className="p-2.5 rounded-lg bg-slate-950/70 border border-white/10 space-y-1">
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
      </div>
    </div>
  );
};
