import React, { useState } from 'react';
import {
  Camera,
  RotateCw,
  PenTool,
  Eraser,
  Sparkles,
  Maximize2,
  Minimize2,
  HelpCircle,
  Scissors,
  Layers,
  Crosshair,
  Trash2,
  Download,
  Sliders,
  Settings,
  HeartPulse,
  Tag,
  Brain,
  Wind,
  Utensils,
} from 'lucide-react';
import { CameraPreset } from '../types/anatomy';
import { cameraPresets } from '../data/anatomyData';
import { DeepGuideId } from '../data/organDeepGuides';

interface TeacherToolbarProps {
  onSelectPreset: (preset: CameraPreset) => void;
  activePresetId: string | null;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  explodeProgress: number;
  onChangeExplode: (progress: number) => void;
  isAnnotating: boolean;
  onToggleAnnotate: () => void;
  brushColor: string;
  onChangeBrushColor: (c: string) => void;
  isLaserPointer: boolean;
  onToggleLaserPointer: () => void;
  onOpenQuiz: () => void;
  onOpenAdmin: () => void;
  isHeartMode: boolean;
  onToggleHeartMode: () => void;
  activeOrganGuideId?: DeepGuideId;
  onOpenOrganDeep?: (guideId: Exclude<DeepGuideId, 'off'>) => void;
  onCloseOrganDeep?: () => void;
  showLabels?: boolean;
  onToggleLabels?: () => void;
  onResetView: () => void;
}

export const TeacherToolbar: React.FC<TeacherToolbarProps> = ({
  onSelectPreset,
  activePresetId,
  autoRotate,
  onToggleAutoRotate,
  explodeProgress,
  onChangeExplode,
  isAnnotating,
  onToggleAnnotate,
  brushColor,
  onChangeBrushColor,
  isLaserPointer,
  onToggleLaserPointer,
  onOpenQuiz,
  onOpenAdmin,
  isHeartMode,
  onToggleHeartMode,
  activeOrganGuideId = 'off',
  onOpenOrganDeep,
  onCloseOrganDeep,
  showLabels = false,
  onToggleLabels,
  onResetView,
}) => {
  const [showPresetsMenu, setShowPresetsMenu] = useState(false);
  const [showExplodeSlider, setShowExplodeSlider] = useState(false);
  const [showDissectMenu, setShowDissectMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const handleCaptureSnapshot = () => {
    if (typeof (window as any).__takeAnatomySnapshot === 'function') {
      (window as any).__takeAnatomySnapshot();
    }
  };

  const handleClearDrawing = () => {
    if (typeof (window as any).__clearAnatomyDrawing === 'function') {
      (window as any).__clearAnatomyDrawing();
    }
  };

  const brushColors = [
    { label: 'ฟ้า', color: '#38bdf8' },
    { label: 'เหลือง', color: '#facc15' },
    { label: 'แดง', color: '#ef4444' },
    { label: 'เขียว', color: '#22c55e' },
  ];

  return (
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 w-[calc(100vw-1rem)] sm:w-auto max-w-[96vw]">
      {/* Floating Deep Dissection Quick Picker (1-click Heart / Brain / Lungs / Digestive!) */}
      {showDissectMenu && (
        <div className="glass-panel p-2.5 rounded-2xl shadow-2xl border border-purple-400/40 text-white grid grid-cols-2 sm:grid-cols-4 gap-2 animate-in fade-in zoom-in-95 duration-150 mb-1 max-w-[94vw]">
          <button
            onClick={() => {
              setShowDissectMenu(false);
              if (!isHeartMode) onToggleHeartMode();
            }}
            className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
              isHeartMode
                ? 'bg-rose-600/30 border-rose-400 text-white'
                : 'bg-slate-900/90 hover:bg-rose-950/70 border-slate-700 text-slate-200'
            }`}
          >
            <HeartPulse className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <div>
              <span className="text-xs font-bold block leading-tight">ผ่าหัวใจ 3D</span>
              <span className="text-[10px] text-slate-400 block">4 ห้อง • 4 ลิ้น • เลือด</span>
            </div>
          </button>

          {onOpenOrganDeep && (
            <>
              <button
                onClick={() => {
                  setShowDissectMenu(false);
                  onOpenOrganDeep('brain');
                }}
                className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                  activeOrganGuideId === 'brain'
                    ? 'bg-purple-600/30 border-purple-400 text-white'
                    : 'bg-slate-900/90 hover:bg-purple-950/70 border-slate-700 text-slate-200'
                }`}
              >
                <Brain className="w-4 h-4 text-purple-400 flex-shrink-0" />
                <div>
                  <span className="text-xs font-bold block leading-tight">ผ่าสมอง 3D</span>
                  <span className="text-[10px] text-slate-400 block">ผ่าซีก • โพรง • ก้าน</span>
                </div>
              </button>

              <button
                onClick={() => {
                  setShowDissectMenu(false);
                  onOpenOrganDeep('respiratory');
                }}
                className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                  activeOrganGuideId === 'respiratory'
                    ? 'bg-cyan-600/30 border-cyan-400 text-white'
                    : 'bg-slate-900/90 hover:bg-cyan-950/70 border-slate-700 text-slate-200'
                }`}
              >
                <Wind className="w-4 h-4 text-cyan-400 flex-shrink-0" />
                <div>
                  <span className="text-xs font-bold block leading-tight">ปอด &amp; ทางเดินหายใจ</span>
                  <span className="text-[10px] text-slate-400 block">หลอดลม • 3/2 กลีบ</span>
                </div>
              </button>

              <button
                onClick={() => {
                  setShowDissectMenu(false);
                  onOpenOrganDeep('digestive');
                }}
                className={`px-3 py-2.5 rounded-xl border text-left transition cursor-pointer flex items-center gap-2 ${
                  activeOrganGuideId === 'digestive'
                    ? 'bg-amber-600/30 border-amber-400 text-white'
                    : 'bg-slate-900/90 hover:bg-amber-950/70 border-slate-700 text-slate-200'
                }`}
              >
                <Utensils className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <div>
                  <span className="text-xs font-bold block leading-tight">ทางเดินอาหาร</span>
                  <span className="text-[10px] text-slate-400 block">กระเพาะ • ตับ • ไส้ติ่ง</span>
                </div>
              </button>
            </>
          )}
        </div>
      )}

      {/* Floating Exploded View Slider Popup */}
      {showExplodeSlider && (
        <div className="glass-panel px-4 py-2.5 rounded-2xl shadow-2xl border border-sky-500/40 text-white flex items-center gap-3 animate-in fade-in zoom-in-95 duration-150">
          <Scissors className="w-4 h-4 text-sky-400" />
          <span className="text-xs font-bold whitespace-nowrap">คลี่อวัยวะ (Exploded View):</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={explodeProgress}
            onChange={(e) => onChangeExplode(parseFloat(e.target.value))}
            className="w-36 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-400"
          />
          <span className="text-xs font-mono text-sky-300 w-10 text-right">
            {Math.round(explodeProgress * 100)}%
          </span>
          <button
            onClick={() => onChangeExplode(0)}
            className="text-[11px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
          >
            ปกติ
          </button>
        </div>
      )}

      {/* Camera Presets Menu Popup */}
      {showPresetsMenu && (
        <div className="glass-panel p-2 rounded-2xl shadow-2xl border border-slate-700 text-white grid grid-cols-2 sm:grid-cols-3 gap-1.5 animate-in fade-in zoom-in-95 duration-150 mb-1">
          {cameraPresets.map((preset) => (
            <button
              key={preset.id}
              onClick={() => {
                onSelectPreset(preset);
                setShowPresetsMenu(false);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition-all ${
                activePresetId === preset.id
                  ? 'bg-sky-500 text-slate-950 font-bold shadow'
                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-200'
              }`}
            >
              <Camera className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">{preset.nameTh}</span>
            </button>
          ))}
        </div>
      )}

      {/* Main Teacher Toolbar Bar */}
      <div className="glass-panel px-2 sm:px-3 py-1.5 sm:py-2 rounded-2xl shadow-2xl border border-slate-700/80 flex items-center gap-1 sm:gap-2 text-white overflow-x-auto max-w-full">
        {/* Camera Views Preset Trigger */}
        <button
          onClick={() => {
            setShowPresetsMenu(!showPresetsMenu);
            setShowExplodeSlider(false);
          }}
          className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
            showPresetsMenu
              ? 'bg-sky-500 text-slate-950 border-sky-400'
              : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-200'
          }`}
          title="เลือกมุมมองอวัยวะ"
        >
          <Camera className="w-4 h-4 text-sky-400 flex-shrink-0" />
          <span className="hidden sm:inline">มุมมอง</span>
        </button>

        {/* Exploded View Toggle */}
        <button
          onClick={() => {
            setShowExplodeSlider(!showExplodeSlider);
            setShowPresetsMenu(false);
          }}
          className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
            showExplodeSlider || explodeProgress > 0
              ? 'bg-indigo-600 text-white border-indigo-400'
              : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-200'
          }`}
          title="ระเบิดคลี่ชิ้นส่วนอวัยวะ"
        >
          <Scissors className="w-4 h-4 text-indigo-300 flex-shrink-0" />
          <span className="hidden sm:inline">คลี่ชิ้นส่วน</span>
          {explodeProgress > 0 && (
            <span className="text-[10px] font-mono bg-indigo-900 px-1.5 py-0.5 rounded">
              {Math.round(explodeProgress * 100)}%
            </span>
          )}
        </button>

        {/* Auto Rotate 360 */}
        <button
          onClick={onToggleAutoRotate}
          className={`p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
            autoRotate
              ? 'bg-emerald-600 text-white border-emerald-400 shadow-emerald-900/50 shadow'
              : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-300'
          }`}
          title={autoRotate ? 'หยุดหมุนรอบตัว' : 'หมุนรอบตัว 360°'}
        >
          <RotateCw className={`w-4 h-4 flex-shrink-0 ${autoRotate ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">หมุน 360°</span>
        </button>

        <div className="h-6 w-px bg-slate-700 mx-0.5 flex-shrink-0" />

        {/* Teacher Drawing Tool */}
        <button
          onClick={onToggleAnnotate}
          className={`p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
            isAnnotating
              ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
              : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-300'
          }`}
          title="เครื่องมือปากกาวาดหน้าจอสำหรับคุณครู"
        >
          <PenTool className="w-4 h-4 flex-shrink-0" />
          <span className="hidden sm:inline">ปากกาสอน</span>
        </button>

        {/* Color Palette for Teacher Pen */}
        {isAnnotating && (
          <div className="flex items-center gap-1 px-1 bg-slate-900/90 rounded-xl py-1 border border-slate-700 flex-shrink-0">
            {brushColors.map((c) => (
              <button
                key={c.color}
                onClick={() => onChangeBrushColor(c.color)}
                className={`w-5 h-5 rounded-full border-2 transition-transform cursor-pointer ${
                  brushColor === c.color ? 'scale-110 border-white' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
                style={{ backgroundColor: c.color }}
                title={`สี${c.label}`}
              />
            ))}
            <button
              onClick={handleClearDrawing}
              className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
              title="ลบเส้นวาดทั้งหมด"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Laser Pointer */}
        <button
          onClick={onToggleLaserPointer}
          className={`p-2 rounded-xl text-xs font-bold border transition-all flex-shrink-0 cursor-pointer ${
            isLaserPointer
              ? 'bg-rose-600 text-white border-rose-400 shadow-rose-900/50 shadow'
              : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-300'
          }`}
          title="เลเซอร์พอยเตอร์เสมือน"
        >
          <Crosshair className="w-4 h-4 text-rose-400" />
        </button>

        {/* Snapshot export button */}
        <button
          onClick={handleCaptureSnapshot}
          className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center gap-1.5 transition-all whitespace-nowrap flex-shrink-0 cursor-pointer"
          title="ถ่ายภาพความละเอียดสูงบันทึกภาพ PNG สำหรับทำใบงานหรือสไลด์สอน"
        >
          <Download className="w-4 h-4 text-sky-400 flex-shrink-0" />
          <span className="hidden sm:inline">แคปภาพ</span>
        </button>

        <div className="h-6 w-px bg-slate-700 mx-0.5 flex-shrink-0" />

        {/* 3D Floating Anatomical Labels Toggle */}
        {onToggleLabels && (
          <button
            onClick={onToggleLabels}
            className={`p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
              showLabels
                ? 'bg-sky-500 text-slate-950 border-sky-300 shadow-lg shadow-sky-500/25'
                : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
            title="เปิด/ปิดป้ายชื่ออวัยวะ 3 มิติลอยตัวบนโมเดล"
          >
            <Tag className="w-4 h-4 flex-shrink-0" />
            <span className="hidden lg:inline">ป้ายชื่อ</span>
          </button>
        )}

        {/* Deep Heart Explorer Trigger */}
        <button
          onClick={() => {
            setShowDissectMenu(false);
            onToggleHeartMode();
          }}
          className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
            isHeartMode
              ? 'bg-rose-600 text-white border-rose-300 shadow-lg shadow-rose-500/30'
              : 'bg-rose-950/70 hover:bg-rose-900/80 border-rose-500/40 text-rose-200'
          }`}
          title="ผ่าสำรวจหัวใจเจาะลึก 4 ห้อง 4 ลิ้น และหลอดเลือดเข้า-ออก"
        >
          <HeartPulse className={`w-4 h-4 flex-shrink-0 ${isHeartMode ? 'animate-pulse text-white' : 'text-rose-400'}`} />
          <span className="hidden sm:inline">เจาะลึกหัวใจ</span>
        </button>

        {/* 1-Click Deep Dissection Menu (Brain, Lungs/Respiratory, Digestive) */}
        {onOpenOrganDeep && (
          <button
            onClick={() => {
              if (activeOrganGuideId !== 'off' && !showDissectMenu && onCloseOrganDeep) {
                onCloseOrganDeep();
              } else {
                setShowDissectMenu((v) => !v);
                setShowPresetsMenu(false);
                setShowExplodeSlider(false);
              }
            }}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all whitespace-nowrap flex-shrink-0 cursor-pointer ${
              activeOrganGuideId !== 'off' || showDissectMenu
                ? 'bg-purple-600 text-white border-purple-300 shadow-lg shadow-purple-500/30'
                : 'bg-purple-950/70 hover:bg-purple-900/80 border-purple-500/40 text-purple-200'
            }`}
            title="เปิดเมนูผ่าเจาะลึก 3D: หัวใจ, สมอง, ปอด, ทางเดินอาหาร"
          >
            <Brain className="w-4 h-4 flex-shrink-0" />
            <span className="hidden sm:inline">ผ่าอวัยวะ</span>
          </button>
        )}

        {/* Quiz Button */}
        <button
          onClick={onOpenQuiz}
          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 flex items-center gap-1.5 shadow-lg shadow-amber-500/25 transition-all hover:scale-105 active:scale-95 whitespace-nowrap flex-shrink-0 cursor-pointer"
          title="โหมดแบบทดสอบอินเตอร์แอคทีฟ"
        >
          <HelpCircle className="w-4 h-4 flex-shrink-0" />
          <span>แบบทดสอบ 3D</span>
        </button>

        {/* Admin Backend Button */}
        <button
          onClick={onOpenAdmin}
          className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold bg-[#1E3A8A]/90 hover:bg-blue-700 border border-sky-400/40 text-white flex items-center gap-1.5 transition-all whitespace-nowrap flex-shrink-0 cursor-pointer"
          title="ระบบหลังบ้านครูผู้สอน (ตั้งข้อสอบ เฉลย เวลาเล่น)"
        >
          <Settings className="w-4 h-4 text-[#FBBF24] flex-shrink-0" />
          <span className="hidden md:inline">หลังบ้าน</span>
        </button>

        {/* Fullscreen */}
        <button
          onClick={toggleFullscreen}
          className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors flex-shrink-0 cursor-pointer"
          title={isFullscreen ? 'ออกจากเต็มจอ' : 'เปิดเต็มจอ'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
