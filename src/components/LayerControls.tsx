import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Sliders,
  Layers,
  Sparkles,
  RotateCcw,
  Zap,
  Activity,
  HeartPulse,
  User,
  Dumbbell,
  Bone
} from 'lucide-react';
import { BodySystem, Gender, SystemLayerMap } from '../types/anatomy';

interface LayerControlsProps {
  gender: Gender;
  onChangeGender: (gender: Gender) => void;
  onSelectOrganId?: (organId: string) => void;
  layers: SystemLayerMap;
  onChangeLayers: (layers: SystemLayerMap) => void;
  isXray: boolean;
  onToggleXray: () => void;
  isOpen: boolean;
  onToggleOpen: () => void;
}

export const LayerControls: React.FC<LayerControlsProps> = ({
  gender,
  onChangeGender,
  onSelectOrganId,
  layers,
  onChangeLayers,
  isXray,
  onToggleXray,
  isOpen,
  onToggleOpen,
}) => {
  const [peelLevel, setPeelLevel] = useState(2); // 0 (skin) to 5 (nervous)

  const getSystemIcon = (system: BodySystem) => {
    switch (system) {
      case 'integumentary':
        return <User className="w-4 h-4 text-sky-400" />;
      case 'muscular':
        return <Dumbbell className="w-4 h-4 text-rose-400" />;
      case 'skeletal':
        return <Bone className="w-4 h-4 text-amber-200" />;
      case 'internal':
        return <Activity className="w-4 h-4 text-red-400" />;
      case 'circulatory':
        return <HeartPulse className="w-4 h-4 text-red-500" />;
      case 'nervous':
        return <Zap className="w-4 h-4 text-yellow-300" />;
    }
  };

  const handleToggleVisible = (sys: BodySystem) => {
    onChangeLayers({
      ...layers,
      [sys]: {
        ...layers[sys],
        visible: !layers[sys].visible,
      },
    });
  };

  const handleOpacityChange = (sys: BodySystem, value: number) => {
    onChangeLayers({
      ...layers,
      [sys]: {
        ...layers[sys],
        opacity: value,
        visible: value > 0 ? true : layers[sys].visible,
      },
    });
  };

  // Zygote Body Signature: Peeling Slider (0 = Solid Skin outside -> 5 = Deep Nerves inside)
  const handlePeelSlider = (level: number) => {
    setPeelLevel(level);
    const updated = { ...layers };

    if (level === 0) {
      // Level 0: 100% Solid Realistic Human Surface Anatomy (Skin, Face, Breasts/Body)
      updated.integumentary = { ...updated.integumentary, visible: true, opacity: 1.0 };
      updated.muscular = { ...updated.muscular, visible: false, opacity: 0 };
      updated.skeletal = { ...updated.skeletal, visible: false, opacity: 0 };
      updated.internal = { ...updated.internal, visible: false, opacity: 0 };
      updated.circulatory = { ...updated.circulatory, visible: false, opacity: 0 };
      updated.nervous = { ...updated.nervous, visible: false, opacity: 0 };
    } else if (level === 1) {
      // Level 1: 100% Solid Striated Muscles, Tendons & Underlying Skeleton
      updated.integumentary = { ...updated.integumentary, visible: false, opacity: 0 };
      updated.muscular = { ...updated.muscular, visible: true, opacity: 1.0 };
      updated.skeletal = { ...updated.skeletal, visible: true, opacity: 1.0 };
      updated.internal = { ...updated.internal, visible: true, opacity: 1.0 };
      updated.circulatory = { ...updated.circulatory, visible: false, opacity: 0 };
      updated.nervous = { ...updated.nervous, visible: false, opacity: 0 };
    } else if (level === 2) {
      // Level 2: 100% Solid Skeleton + Internal & Reproductive Organs + Vessels (Default Medical View)
      updated.integumentary = { ...updated.integumentary, visible: false, opacity: 0 };
      updated.muscular = { ...updated.muscular, visible: false, opacity: 0 };
      updated.skeletal = { ...updated.skeletal, visible: true, opacity: 1.0 };
      updated.internal = { ...updated.internal, visible: true, opacity: 1.0 };
      updated.circulatory = { ...updated.circulatory, visible: true, opacity: 1.0 };
      updated.nervous = { ...updated.nervous, visible: false, opacity: 0 };
    } else if (level === 3) {
      // Level 3: Unobstructed Internal & Reproductive Organs (Subtle 22% Skeletal Reference)
      updated.integumentary = { ...updated.integumentary, visible: false, opacity: 0 };
      updated.muscular = { ...updated.muscular, visible: false, opacity: 0 };
      updated.skeletal = { ...updated.skeletal, visible: true, opacity: 0.22 };
      updated.internal = { ...updated.internal, visible: true, opacity: 1.0 };
      updated.circulatory = { ...updated.circulatory, visible: true, opacity: 1.0 };
      updated.nervous = { ...updated.nervous, visible: false, opacity: 0 };
    } else if (level === 4) {
      // Level 4: 100% Solid Heart & Cardiovascular Tree (640+ Arteries & Veins)
      updated.integumentary = { ...updated.integumentary, visible: false, opacity: 0 };
      updated.muscular = { ...updated.muscular, visible: false, opacity: 0 };
      updated.skeletal = { ...updated.skeletal, visible: true, opacity: 0.2 };
      updated.internal = { ...updated.internal, visible: false, opacity: 0 };
      updated.circulatory = { ...updated.circulatory, visible: true, opacity: 1.0 };
      updated.nervous = { ...updated.nervous, visible: false, opacity: 0 };
    } else if (level === 5) {
      // Level 5: 100% Solid Brain, Eyeballs, Spinal Cord & Peripheral Nerves
      updated.integumentary = { ...updated.integumentary, visible: false, opacity: 0 };
      updated.muscular = { ...updated.muscular, visible: false, opacity: 0 };
      updated.skeletal = { ...updated.skeletal, visible: true, opacity: 0.18 };
      updated.internal = { ...updated.internal, visible: false, opacity: 0 };
      updated.circulatory = { ...updated.circulatory, visible: false, opacity: 0 };
      updated.nervous = { ...updated.nervous, visible: true, opacity: 1.0 };
    }

    onChangeLayers(updated);
  };

  // Sync Peeler slider label whenever layers change via presets or individual sliders
  React.useEffect(() => {
    const s = layers.integumentary.visible && layers.integumentary.opacity > 0.5;
    const m = layers.muscular.visible && layers.muscular.opacity > 0.5;
    const sk = layers.skeletal.visible && layers.skeletal.opacity > 0.5;
    const i = layers.internal.visible && layers.internal.opacity > 0.5;
    const c = layers.circulatory.visible && layers.circulatory.opacity > 0.5;
    const n = layers.nervous.visible && layers.nervous.opacity > 0.5;

    if (s && !m && !sk && !i) setPeelLevel(0);
    else if (!s && m) setPeelLevel(1);
    else if (!s && !m && sk && i) setPeelLevel(2);
    else if (!s && !m && !sk && i) setPeelLevel(3);
    else if (!s && !m && !i && c) setPeelLevel(4);
    else if (!s && !m && !i && !c && n) setPeelLevel(5);
  }, [layers]);

  const setPreset = (targetSystem: BodySystem | 'all' | 'organs-skeleton') => {
    const updated = { ...layers };
    if (targetSystem === 'all') {
      setPeelLevel(2);
      updated.integumentary = { ...updated.integumentary, visible: false, opacity: 1.0 };
      updated.muscular = { ...updated.muscular, visible: false, opacity: 1.0 };
      updated.skeletal = { ...updated.skeletal, visible: true, opacity: 1.0 };
      updated.internal = { ...updated.internal, visible: true, opacity: 1.0 };
      updated.circulatory = { ...updated.circulatory, visible: true, opacity: 1.0 };
      updated.nervous = { ...updated.nervous, visible: true, opacity: 1.0 };
    } else if (targetSystem === 'organs-skeleton') {
      setPeelLevel(3);
      updated.integumentary = { ...updated.integumentary, visible: false, opacity: 0 };
      updated.muscular = { ...updated.muscular, visible: false, opacity: 0 };
      updated.skeletal = { ...updated.skeletal, visible: true, opacity: 0.22 };
      updated.internal = { ...updated.internal, visible: true, opacity: 1.0 };
      updated.circulatory = { ...updated.circulatory, visible: true, opacity: 1.0 };
      updated.nervous = { ...updated.nervous, visible: false, opacity: 0 };
    } else {
      if (targetSystem === 'integumentary') setPeelLevel(0);
      else if (targetSystem === 'muscular') setPeelLevel(1);
      else if (targetSystem === 'skeletal') setPeelLevel(2);
      else if (targetSystem === 'internal') setPeelLevel(3);
      else if (targetSystem === 'circulatory') setPeelLevel(4);
      else if (targetSystem === 'nervous') setPeelLevel(5);

      (Object.keys(updated) as BodySystem[]).forEach((sys) => {
        const isTarget =
          sys === targetSystem || (targetSystem === 'muscular' && sys === 'skeletal');
        updated[sys] = {
          ...updated[sys],
          visible: isTarget,
          opacity: 1.0,
        };
      });
    }
    onChangeLayers(updated);
  };

  return (
    <div
      className={`fixed top-[6.85rem] sm:top-20 left-3 sm:left-4 transition-all duration-300 ease-in-out ${
        isOpen
          ? 'z-50 md:z-40 w-[min(20rem,calc(100vw-1.5rem))] bottom-[calc(4.9rem+env(safe-area-inset-bottom))] md:bottom-auto flex flex-col'
          : 'z-30 w-12'
      }`}
    >
      <div
        className={`glass-panel rounded-2xl overflow-hidden shadow-2xl border border-slate-700/60 text-slate-100 ${
          isOpen ? 'flex flex-col max-h-full md:max-h-[calc(100vh-11.5rem)]' : ''
        }`}
      >
        {/* Header Toggle */}
        <div
          onClick={onToggleOpen}
          className="flex items-center justify-between p-3 sm:p-3.5 bg-slate-900/90 cursor-pointer hover:bg-slate-800/90 transition-colors border-b border-slate-700/50 flex-shrink-0"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="p-1.5 rounded-lg bg-sky-500/20 text-sky-400 flex-shrink-0">
              <Layers className="w-5 h-5" />
            </span>
            {isOpen && (
              <div className="min-w-0">
                <h3 className="font-bold text-sm tracking-wide text-white truncate">ระบบร่างกาย (Layers)</h3>
                <p className="text-[11px] text-slate-400 truncate">ปรับความลึกและลอกชั้นอวัยวะ</p>
              </div>
            )}
          </div>
          {isOpen && (
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className="text-[11px] bg-slate-800 text-sky-300 px-2 py-0.5 rounded-md font-mono border border-slate-700 whitespace-nowrap">
                6 ระบบ
              </span>
              <span
                className="md:hidden w-7 h-7 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center text-xs font-bold border border-slate-700"
                aria-label="ปิดแผง"
              >
                ✕
              </span>
            </div>
          )}
        </div>

        {/* Content Body (strictly bounded ABOVE the bottom toolbar!) */}
        {isOpen && (
          <div className="p-3.5 pb-6 space-y-3.5 flex-1 min-h-0 overflow-y-auto overscroll-contain">
            {/* Zygote Body Gender Selector (Male / Female) */}
            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider whitespace-nowrap">
                  เลือกเพศสรีระ
                </span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold border whitespace-nowrap ${
                    gender === 'female'
                      ? 'bg-pink-500/20 text-pink-300 border-pink-500/40'
                      : 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                  }`}
                >
                  {gender === 'female' ? '♀ เพศหญิง' : '♂ เพศชาย'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                <button
                  onClick={() => onChangeGender('male')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    gender === 'male'
                      ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/25'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <span className="text-sm leading-none">♂</span>
                  <span>เพศชาย</span>
                </button>
                <button
                  onClick={() => onChangeGender('female')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    gender === 'female'
                      ? 'bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-500/25'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <span className="text-sm leading-none">♀</span>
                  <span>เพศหญิง</span>
                </button>
              </div>

              {/* Quick Sex-Specific Organ Focus Buttons */}
              {onSelectOrganId && (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  {gender === 'female' ? (
                    <>
                      <button
                        onClick={() => onSelectOrganId('uterus')}
                        className="py-1.5 px-2 rounded-lg bg-pink-950/60 hover:bg-pink-900/70 border border-pink-500/30 text-[10px] font-semibold text-pink-200 transition cursor-pointer whitespace-nowrap"
                      >
                        🔍 มดลูก/รังไข่
                      </button>
                      <button
                        onClick={() => onSelectOrganId('mammary')}
                        className="py-1.5 px-2 rounded-lg bg-pink-950/60 hover:bg-pink-900/70 border border-pink-500/30 text-[10px] font-semibold text-pink-200 transition cursor-pointer whitespace-nowrap"
                      >
                        🔍 ต่อมน้ำนม
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => onSelectOrganId('prostate')}
                        className="py-1.5 px-2 rounded-lg bg-sky-950/60 hover:bg-sky-900/70 border border-sky-500/30 text-[10px] font-semibold text-sky-200 transition cursor-pointer whitespace-nowrap"
                      >
                        🔍 ต่อมลูกหมาก
                      </button>
                      <button
                        onClick={() => onSelectOrganId('pelvis')}
                        className="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-semibold text-slate-300 transition cursor-pointer whitespace-nowrap"
                      >
                        🦴 เชิงกรานชาย
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Zygote Body Signature: Master Layer Peeler Slider */}
            <div className="p-3 rounded-xl bg-gradient-to-r from-sky-950/60 via-slate-900 to-indigo-950/60 border border-sky-500/30">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  สไลเดอร์ลอกชั้นอวัยวะ (Peeler)
                </span>
                <span className="text-[11px] font-mono text-sky-400 font-bold">
                  {peelLevel === 0 && 'ผิวหนัง'}
                  {peelLevel === 1 && 'กล้ามเนื้อ'}
                  {peelLevel === 2 && 'กระดูก'}
                  {peelLevel === 3 && 'อวัยวะภายใน'}
                  {peelLevel === 4 && 'ไหลเวียนโลหิต'}
                  {peelLevel === 5 && 'ระบบประสาท'}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="1"
                value={peelLevel}
                onChange={(e) => handlePeelSlider(parseInt(e.target.value))}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400 hover:accent-sky-300"
              />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1 font-mono">
                <span>ผิวหนัง</span>
                <span>กล้ามเนื้อ</span>
                <span>กระดูก</span>
                <span>อวัยวะ</span>
                <span>ประสาท</span>
              </div>
            </div>

            {/* Quick Presets */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  มุมมองด่วน
                </span>
                <button
                  onClick={() => setPreset('all')}
                  className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1 font-medium"
                >
                  <RotateCcw className="w-3 h-3" />
                  รีเซ็ต
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                <button
                  onClick={() => setPreset('integumentary')}
                  className="px-2 py-1.5 rounded-lg bg-slate-800/80 hover:bg-sky-950/40 border border-slate-700 hover:border-sky-500/40 text-sky-200 transition-all text-left truncate flex items-center gap-1.5"
                >
                  <User className="w-3 h-3 flex-shrink-0" />
                  <span>ผิวและตัวคน</span>
                </button>
                <button
                  onClick={() => setPreset('muscular')}
                  className="px-2 py-1.5 rounded-lg bg-slate-800/80 hover:bg-red-950/40 border border-slate-700 hover:border-red-500/40 text-red-200 transition-all text-left truncate flex items-center gap-1.5"
                >
                  <Dumbbell className="w-3 h-3 flex-shrink-0" />
                  <span>กล้ามเนื้อ 500+ มัด</span>
                </button>
                <button
                  onClick={() => setPreset('skeletal')}
                  className="px-2 py-1.5 rounded-lg bg-slate-800/80 hover:bg-amber-950/40 border border-slate-700 hover:border-amber-500/40 text-amber-200 transition-all text-left truncate flex items-center gap-1.5"
                >
                  <Bone className="w-3 h-3 flex-shrink-0" />
                  <span>โครงกระดูก 335 ชิ้น</span>
                </button>
                <button
                  onClick={() => setPreset('internal')}
                  className="px-2 py-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-950/40 border border-slate-700 hover:border-rose-500/40 text-rose-300 transition-all text-left truncate flex items-center gap-1.5"
                >
                  <Activity className="w-3 h-3 flex-shrink-0" />
                  <span>อวัยวะภายใน</span>
                </button>
              </div>
            </div>

            {/* X-Ray Mode Toggle Button */}
            <button
              onClick={onToggleXray}
              className={`w-full py-2 px-3 rounded-xl border flex items-center justify-between transition-all ${
                isXray
                  ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200 shadow-lg shadow-cyan-950/50'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-750 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles className={`w-4 h-4 ${isXray ? 'text-cyan-400 animate-spin' : 'text-slate-400'}`} />
                <span className="text-xs font-bold">โหมดภาพเอกซเรย์ (X-Ray)</span>
              </div>
              <span
                className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold ${
                  isXray ? 'bg-cyan-500 text-black' : 'bg-slate-700 text-slate-400'
                }`}
              >
                {isXray ? 'เปิด' : 'ปิด'}
              </span>
            </button>

            {/* Individual System Sliders */}
            <div className="space-y-2.5 pt-1 border-t border-slate-800">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                ปรับความโปร่งใสรายระบบ
              </span>

              {(Object.keys(layers) as BodySystem[]).map((sysKey) => {
                const layer = layers[sysKey];
                return (
                  <div
                    key={sysKey}
                    className={`p-2.5 rounded-xl border transition-all ${
                      layer.visible
                        ? 'bg-slate-800/50 border-slate-700/80'
                        : 'bg-slate-900/30 border-slate-800/50 opacity-60'
                    }`}
                  >
                    {/* Title & Visibility Eye */}
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        {getSystemIcon(sysKey)}
                        <div>
                          <span className="text-xs font-bold text-white block leading-tight">
                            {layer.nameTh}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {layer.nameEn}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleVisible(sysKey)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          layer.visible
                            ? 'text-sky-400 hover:bg-sky-500/20'
                            : 'text-slate-500 hover:bg-slate-800'
                        }`}
                        title={layer.visible ? 'ซ่อนระบบนี้' : 'แสดงระบบนี้'}
                      >
                        {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Opacity Slider */}
                    {layer.visible && (
                      <div className="flex items-center gap-2 mt-1.5">
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={layer.opacity}
                          onChange={(e) => handleOpacityChange(sysKey, parseFloat(e.target.value))}
                          className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-400 hover:accent-sky-300"
                        />
                        <span className="text-[10px] font-mono text-slate-300 w-8 text-right">
                          {Math.round(layer.opacity * 100)}%
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
