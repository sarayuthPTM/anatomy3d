import React, { useState, useEffect, lazy, Suspense } from 'react';
import {
  Activity,
  Layers,
  HelpCircle,
  ExternalLink,
  RotateCcw,
  Sparkles,
  Heart,
  BookOpen,
  Info
} from 'lucide-react';
import { AnatomyCanvas } from './components/AnatomyCanvas';
import { LayerControls } from './components/LayerControls';
import { InfoCard } from './components/InfoCard';
import { TeacherToolbar } from './components/TeacherToolbar';
import { SearchBar } from './components/SearchBar';
import {
  HEART_FLOW_STEPS,
  HeartColorTheme,
  HeartSliceAxis,
  HeartStructureItem,
  HeartViewMode,
} from './data/heartGuideData';
import {
  DeepGuideId,
  ORGAN_DEEP_GUIDES,
  OrganGuideItem,
} from './data/organDeepGuides';

// Code-split heavy modals & dissection panels so initial 3D viewport loads faster on 4G/mobile!
const QuizModal = lazy(() =>
  import('./components/QuizModal').then((m) => ({ default: m.QuizModal }))
);
const AdminModal = lazy(() =>
  import('./components/AdminModal').then((m) => ({ default: m.AdminModal }))
);
const HeartDeepPanel = lazy(() =>
  import('./components/HeartDeepPanel').then((m) => ({ default: m.HeartDeepPanel }))
);
const OrganDeepPanel = lazy(() =>
  import('./components/OrganDeepPanel').then((m) => ({ default: m.OrganDeepPanel }))
);
import { initialSystemLayers, cameraPresets, anatomicalParts } from './data/anatomyData';
import { AnatomicalPart, CameraPreset, Gender, SiteSettings, SystemLayerMap, UsageSummary } from './types/anatomy';
import {
  applySiteSettingsToDocument,
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  readLocalSiteSettings,
} from './lib/quizApi';
import {
  fetchPublicUsageSummary,
  trackFeatureEvent,
  trackOrganView,
  trackVisitOncePerSession,
} from './lib/analyticsApi';

export const App: React.FC = () => {
  const [gender, setGender] = useState<Gender>('male');
  const [systemLayers, setSystemLayers] = useState<SystemLayerMap>(initialSystemLayers);
  const [selectedPart, setSelectedPart] = useState<AnatomicalPart | null>(null);
  const [isXray, setIsXray] = useState(false);
  const [explodeProgress, setExplodeProgress] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => {
    const local = readLocalSiteSettings();
    return local || DEFAULT_SITE_SETTINGS;
  });

  useEffect(() => {
    applySiteSettingsToDocument(siteSettings);
  }, [siteSettings]);

  useEffect(() => {
    fetchSiteSettings().then((remote) => {
      setSiteSettings(remote);
      applySiteSettingsToDocument(remote);
    });
    void trackVisitOncePerSession('male');
  }, []);

  // Panels (start collapsed on phones so the 3D body is completely unobstructed!)
  const [isLayerPanelOpen, setIsLayerPanelOpen] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true)
  );
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [publicStats, setPublicStats] = useState<UsageSummary | null>(null);

  useEffect(() => {
    if (!isHelpOpen) return;
    fetchPublicUsageSummary().then((data) => setPublicStats(data));
  }, [isHelpOpen]);

  // Heart Deep Dissection Explorer
  const [heartViewMode, setHeartViewMode] = useState<HeartViewMode>('off');
  const [heartHighlightNodes, setHeartHighlightNodes] = useState<string[]>([]);
  const [activeHeartFlowStep, setActiveHeartFlowStep] = useState<number | null>(null);
  const [heartColorTheme, setHeartColorTheme] = useState<HeartColorTheme>('realistic');
  const [heartSliceAxis, setHeartSliceAxis] = useState<HeartSliceAxis>('coronal');
  const [heartSliceProgress, setHeartSliceProgress] = useState<number>(0.44);
  const [heartSliceVessels, setHeartSliceVessels] = useState<boolean>(false);
  // null = auto (stops immediately when heart is clicked or Heart Mode is open; resumes when closed)
  const [manualHeartBeatOverride, setManualHeartBeatOverride] = useState<boolean | null>(null);
  const isHeartBeating =
    manualHeartBeatOverride !== null
      ? manualHeartBeatOverride
      : selectedPart?.id !== 'heart' && heartViewMode === 'off';

  // Brain / Lungs / Digestive Deep Explorers
  const [organDeepId, setOrganDeepId] = useState<DeepGuideId>('off');
  const [organDeepMode, setOrganDeepMode] = useState<'full' | 'slice'>('full');
  const [organDeepItemId, setOrganDeepItemId] = useState<string | null>(null);
  const [organDeepStepIndex, setOrganDeepStepIndex] = useState<number | null>(null);
  const [organDeepHighlightNodes, setOrganDeepHighlightNodes] = useState<Array<{ meshFile: string; node: string }>>([]);
  const [organSliceAxis, setOrganSliceAxis] = useState<HeartSliceAxis>('sagittal');
  const [organSliceProgress, setOrganSliceProgress] = useState<number>(0.45);
  const activeOrganGuide = organDeepId !== 'off' ? ORGAN_DEEP_GUIDES[organDeepId] : null;

  // 3D Floating Anatomical Labels Toggle
  const [showLabels, setShowLabels] = useState(false);

  // Teacher tools
  const [isAnnotating, setIsAnnotating] = useState(false);
  const [brushColor, setBrushColor] = useState('#facc15');
  const [brushSize, setBrushSize] = useState(4);
  const [isLaserPointer, setIsLaserPointer] = useState(false);

  const handleSelectPart = (part: AnatomicalPart | null) => {
    if (part?.gender && part.gender !== gender) {
      setGender(part.gender);
    }
    if (part) {
      const targetSys = part.id === 'brain' ? 'nervous' : part.system;
      setSystemLayers((prev) => {
        const next = { ...prev };
        let changed = false;
        if (!next[targetSys].visible || next[targetSys].opacity < 0.25) {
          next[targetSys] = { ...next[targetSys], visible: true, opacity: 1.0 };
          changed = true;
        }
        // If searching/selecting an inner organ while solid skin is ON, softly ghost skin so the glowing target is visible!
        if (targetSys !== 'integumentary' && next.integumentary.visible && next.integumentary.opacity >= 0.95) {
          next.integumentary = { ...next.integumentary, opacity: 0.18 };
          changed = true;
        }
        return changed ? next : prev;
      });
    }
    setSelectedPart(part);
    if (part) {
      void trackOrganView(part.id);
    }
    if (part?.id === 'heart' || part === null) {
      // Clicking the heart ALWAYS stops beating immediately; deselecting restores auto-beating
      setManualHeartBeatOverride(null);
    }
    if (part && typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsLayerPanelOpen(false);
    }
  };

  const handleFocusPart = (part: AnatomicalPart) => {
    if (part.gender && part.gender !== gender) {
      setGender(part.gender);
    }
    setSelectedPart(part);
    if (part?.id === 'heart' || part === null) {
      // Clicking the heart ALWAYS stops beating immediately; deselecting restores auto-beating
      setManualHeartBeatOverride(null);
    }
    if (part && typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsLayerPanelOpen(false);
    }
  };

  const handleChangeGender = (newGender: Gender) => {
    setGender(newGender);
    void trackFeatureEvent(newGender === 'female' ? 'gender_female' : 'gender_male');
    setSelectedPart((prev) => {
      if (prev?.gender && prev.gender !== newGender) {
        const targetId = newGender === 'female' ? 'uterus' : 'prostate';
        return anatomicalParts.find((p) => p.id === targetId) || null;
      }
      return prev;
    });
  };

  const handleSelectOrganById = (organId: string) => {
    const found = anatomicalParts.find((p) => p.id === organId);
    if (found) {
      if (organId === 'mammary') {
        // Softly ghost female skin so internal mammary gland lobes & lactiferous ducts show inside the breast
        setSystemLayers((prev) => ({
          ...prev,
          integumentary: { ...prev.integumentary, visible: true, opacity: 0.24 },
          internal: { ...prev.internal, visible: true, opacity: 1.0 },
        }));
      }
      handleSelectPart(found);
    }
  };

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === 'SET_GENDER' && (e.data.gender === 'male' || e.data.gender === 'female')) {
        handleChangeGender(e.data.gender);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const handleOpenHeartMode = (mode: Exclude<HeartViewMode, 'off'> = 'cutaway') => {
    setOrganDeepId('off');
    setOrganDeepHighlightNodes([]);
    setOrganDeepItemId(null);
    setOrganDeepStepIndex(null);
    setSelectedPart(null);
    setManualHeartBeatOverride(null);
    setIsXray(false);
    setExplodeProgress(0);
    setHeartViewMode(mode);
    setHeartHighlightNodes([]);
    setActiveHeartFlowStep(null);
    void trackFeatureEvent('heart_deep');
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsLayerPanelOpen(false);
    }
  };

  const handleOpenOrganDeep = (guideId: Exclude<DeepGuideId, 'off'>) => {
    const g = ORGAN_DEEP_GUIDES[guideId];
    setHeartViewMode('off');
    setHeartHighlightNodes([]);
    setActiveHeartFlowStep(null);
    setSelectedPart(null);
    setIsXray(false);
    setExplodeProgress(0);
    // Ensure required lazy systems (nervous for brain, muscular for diaphragm) are loaded & enabled
    setSystemLayers((prev) => {
      const next = { ...prev };
      for (const s of g.visibleSystems) {
        if (!next[s].visible) next[s] = { ...next[s], visible: true, opacity: 1.0 };
      }
      return next;
    });
    setOrganDeepId(guideId);
    setOrganDeepMode(g.supportsSlice ? 'slice' : 'full');
    setOrganSliceAxis(g.defaultSliceAxis);
    setOrganSliceProgress(g.defaultSliceProgress);
    setOrganDeepItemId(null);
    setOrganDeepStepIndex(null);
    setOrganDeepHighlightNodes([]);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsLayerPanelOpen(false);
    }
  };

  const handleCloseOrganDeep = () => {
    setOrganDeepId('off');
    setOrganDeepHighlightNodes([]);
    setOrganDeepItemId(null);
    setOrganDeepStepIndex(null);
  };

  const handleSelectOrganGuideItem = (item: OrganGuideItem | null) => {
    setOrganDeepStepIndex(null);
    if (!item) {
      setOrganDeepItemId(null);
      setOrganDeepHighlightNodes([]);
      return;
    }
    setOrganDeepItemId(item.id);
    setOrganDeepHighlightNodes(item.nodes.map((node) => ({ meshFile: item.meshFile, node })));
  };

  const handleSelectOrganGuideStep = (stepIndex: number) => {
    if (!activeOrganGuide) return;
    const step = activeOrganGuide.tourSteps[stepIndex];
    if (!step) return;
    setOrganDeepItemId(null);
    setOrganDeepStepIndex(stepIndex);
    setOrganDeepHighlightNodes(step.highlightNodes);
  };

  const handleCloseHeartMode = () => {
    setHeartViewMode('off');
    setHeartHighlightNodes([]);
    setActiveHeartFlowStep(null);
    setManualHeartBeatOverride(null);
  };

  const handleSelectHeartStructure = (item: HeartStructureItem | null) => {
    setActiveHeartFlowStep(null);
    if (!item) {
      setHeartHighlightNodes([]);
      return;
    }
    if (item.category === 'valves' && heartViewMode === 'full') {
      setHeartViewMode('cutaway');
    } else if (item.category === 'chambers' && heartViewMode === 'valves') {
      setHeartViewMode('full');
    } else if (item.category === 'inflow' || item.category === 'outflow') {
      if (heartViewMode === 'valves') setHeartViewMode('vessels');
    }
    setHeartHighlightNodes(item.nodes);
  };

  const handleSelectHeartFlowStep = (stepIndex: number) => {
    const step = HEART_FLOW_STEPS[stepIndex];
    if (!step) return;
    setActiveHeartFlowStep(stepIndex);
    setHeartViewMode(step.recommendedMode);
    setHeartHighlightNodes(step.highlightNodes);
  };

  const handleResetAll = () => {
    setHeartViewMode('off');
    setHeartHighlightNodes([]);
    setActiveHeartFlowStep(null);
    setOrganDeepId('off');
    setOrganDeepHighlightNodes([]);
    setOrganDeepItemId(null);
    setOrganDeepStepIndex(null);
    setShowLabels(false);
    setHeartColorTheme('realistic');
    setHeartSliceAxis('coronal');
    setHeartSliceProgress(0.44);
    setHeartSliceVessels(false);
    setManualHeartBeatOverride(null);
    setSystemLayers(initialSystemLayers);
    setSelectedPart(null);
    setIsXray(false);
    setExplodeProgress(0);
    setAutoRotate(false);
    setCameraPreset(cameraPresets[0]);
    setIsAnnotating(false);
    setIsLaserPointer(false);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      {/* Top Navigation Bar — clean 2-row layout on phones, single-row on tablet/desktop */}
      <header className="absolute top-0 left-0 right-0 z-40 px-3 sm:px-4 pt-2.5 sm:py-3 pb-2 bg-gradient-to-b from-slate-950/95 via-slate-950/85 to-transparent flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 pointer-events-none">
        {/* Brand / Logo */}
        <div className="flex items-center gap-2 sm:gap-2.5 pointer-events-auto flex-shrink-0 min-w-0 order-1">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/25 border border-sky-400/30 flex-shrink-0">
            <Activity className="w-4 h-4 sm:w-6 sm:h-6 animate-pulse" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-lg font-black tracking-tight text-white flex items-center gap-1.5 whitespace-nowrap">
              <span className="hidden sm:inline">{siteSettings.siteTitle || '3D Anatomy Studio'}</span>
              <span className="sm:hidden">{(siteSettings.siteTitle || 'Anatomy 3D').slice(0, 14)}</span>
              {siteSettings.siteBadge && (
                <span className="hidden lg:inline text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-medium border border-sky-500/30 whitespace-nowrap">
                  {siteSettings.siteBadge}
                </span>
              )}
            </h1>
            <p className="text-[11px] text-slate-400 hidden lg:block whitespace-nowrap">
              {siteSettings.schoolName ? `${siteSettings.schoolName} • ` : ''}
              {siteSettings.siteSubtitle || 'ระบบกายวิภาคศาสตร์ 3 มิติ • ละเอียด ครบ 6 ระบบอวัยวะ'}
            </p>
          </div>
        </div>

        {/* Center: Search Bar (full-width second row on mobile!) */}
        <div className="pointer-events-auto w-full sm:w-auto sm:flex-1 sm:max-w-xs md:max-w-sm min-w-0 order-3 sm:order-2">
          <SearchBar
            onSelectPart={(p) => {
              if (heartViewMode !== 'off') handleCloseHeartMode();
              if (organDeepId !== 'off') handleCloseOrganDeep();
              if (p) void trackFeatureEvent('search');
              handleSelectPart(p);
            }}
          />
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto flex-shrink-0 order-2 sm:order-3">
          {/* Quick Gender Switcher in Header */}
          <div className="flex items-center p-1 rounded-xl bg-slate-900/90 border border-slate-700/80">
            <button
              onClick={() => handleChangeGender('male')}
              className={`px-2 sm:px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                gender === 'male'
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="สลับเป็นสรีระเพศชาย (Male Anatomy)"
            >
              <span>♂</span>
              <span className="hidden xl:inline">ชาย</span>
            </button>
            <button
              onClick={() => handleChangeGender('female')}
              className={`px-2 sm:px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                gender === 'female'
                  ? 'bg-pink-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="สลับเป็นสรีระเพศหญิง (Female Anatomy)"
            >
              <span>♀</span>
              <span className="hidden xl:inline">หญิง</span>
            </button>
          </div>

          <button
            onClick={() => setIsHelpOpen(true)}
            className="p-2 lg:px-3 lg:py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
            title="วิธีใช้งานและการควบคุม"
          >
            <HelpCircle className="w-4 h-4 text-sky-400 flex-shrink-0" />
            <span className="hidden lg:inline">วิธีใช้งาน</span>
          </button>

          <button
            onClick={handleResetAll}
            className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white text-xs font-medium transition-all cursor-pointer"
            title="รีเซ็ตมุมมองและเลเยอร์ทั้งหมด"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main 3D Canvas */}
      <main className="w-full h-full relative">
        <AnatomyCanvas
          gender={gender}
          systemLayers={systemLayers}
          selectedPart={selectedPart}
          onSelectPart={handleSelectPart}
          isXray={isXray}
          explodeProgress={explodeProgress}
          autoRotate={autoRotate}
          cameraPreset={cameraPreset}
          isAnnotating={isAnnotating}
          brushColor={brushColor}
          brushSize={brushSize}
          isLaserPointer={isLaserPointer}
          heartViewMode={heartViewMode}
          heartHighlightNodes={heartHighlightNodes}
          isHeartBeating={isHeartBeating}
          heartColorTheme={heartColorTheme}
          heartSliceAxis={heartSliceAxis}
          heartSliceProgress={heartSliceProgress}
          heartSliceVessels={heartSliceVessels}
          organDeepGuide={activeOrganGuide}
          organDeepMode={organDeepMode}
          organDeepHighlightNodes={organDeepHighlightNodes}
          organSliceAxis={organSliceAxis}
          organSliceProgress={organSliceProgress}
          showLabels={showLabels}
          siteTitle={siteSettings.siteTitle}
          schoolName={siteSettings.schoolName}
        />
      </main>

      {/* Left Layer Controls (hidden when dissecting an organ so focus stays 100% clean) */}
      {heartViewMode === 'off' && !activeOrganGuide && (
        <LayerControls
          gender={gender}
          onChangeGender={handleChangeGender}
          onSelectOrganId={handleSelectOrganById}
          layers={systemLayers}
          onChangeLayers={setSystemLayers}
          isXray={isXray}
          onToggleXray={() => setIsXray(!isXray)}
          isOpen={isLayerPanelOpen}
          onToggleOpen={() => setIsLayerPanelOpen(!isLayerPanelOpen)}
        />
      )}

      {/* Right Info Card Panel */}
      {heartViewMode === 'off' && !activeOrganGuide && (
        <InfoCard
          part={selectedPart}
          onClose={() => {
            setSelectedPart(null);
            setManualHeartBeatOverride(null);
          }}
          onFocus={handleFocusPart}
          onOpenHeartDeep={() => handleOpenHeartMode('cutaway')}
          onOpenOrganDeep={handleOpenOrganDeep}
          isHeartBeating={isHeartBeating}
          onToggleHeartBeat={() => setManualHeartBeatOverride(!isHeartBeating)}
        />
      )}

      {/* Heart Deep Dissection Panel (lazy-loaded) */}
      {heartViewMode !== 'off' && (
        <Suspense fallback={null}>
          <HeartDeepPanel
            mode={heartViewMode}
            onChangeMode={(m) => {
              setHeartViewMode(m);
              setActiveHeartFlowStep(null);
            }}
            highlightedNodes={heartHighlightNodes}
            onHighlightStructure={handleSelectHeartStructure}
            onSelectFlowStep={handleSelectHeartFlowStep}
            activeFlowStep={activeHeartFlowStep}
            isHeartBeating={isHeartBeating}
            onToggleHeartBeat={() => setManualHeartBeatOverride(!isHeartBeating)}
            colorTheme={heartColorTheme}
            onChangeColorTheme={setHeartColorTheme}
            sliceAxis={heartSliceAxis}
            onChangeSliceAxis={setHeartSliceAxis}
            sliceProgress={heartSliceProgress}
            onChangeSliceProgress={setHeartSliceProgress}
            sliceVessels={heartSliceVessels}
            onToggleSliceVessels={() => setHeartSliceVessels((v) => !v)}
            onClose={handleCloseHeartMode}
          />
        </Suspense>
      )}

      {/* Brain / Respiratory / Digestive Deep Explorer Panel (lazy-loaded) */}
      {activeOrganGuide && (
        <Suspense fallback={null}>
          <OrganDeepPanel
            guide={activeOrganGuide}
            mode={organDeepMode}
            onChangeMode={(m) => setOrganDeepMode(m)}
            sliceAxis={organSliceAxis}
            onChangeSliceAxis={setOrganSliceAxis}
            sliceProgress={organSliceProgress}
            onChangeSliceProgress={setOrganSliceProgress}
            activeStepIndex={organDeepStepIndex}
            onSelectStep={handleSelectOrganGuideStep}
            selectedItemId={organDeepItemId}
            onSelectItem={handleSelectOrganGuideItem}
            onClose={handleCloseOrganDeep}
          />
        </Suspense>
      )}

      {/* Bottom Teacher Toolbar */}
      <TeacherToolbar
        onSelectPreset={(preset) => {
          setCameraPreset(preset);
          setSelectedPart(null);
        }}
        activePresetId={cameraPreset ? cameraPreset.id : null}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate(!autoRotate)}
        explodeProgress={explodeProgress}
        onChangeExplode={setExplodeProgress}
        isAnnotating={isAnnotating}
        onToggleAnnotate={() => {
          setIsAnnotating(!isAnnotating);
          if (isLaserPointer) setIsLaserPointer(false);
        }}
        brushColor={brushColor}
        onChangeBrushColor={setBrushColor}
        isLaserPointer={isLaserPointer}
        onToggleLaserPointer={() => {
          setIsLaserPointer(!isLaserPointer);
          if (isAnnotating) setIsAnnotating(false);
        }}
        onOpenQuiz={() => {
          setIsQuizOpen(true);
          void trackFeatureEvent('quiz_start');
        }}
        onOpenAdmin={() => setIsAdminOpen(true)}
        isHeartMode={heartViewMode !== 'off'}
        onToggleHeartMode={() => {
          if (heartViewMode !== 'off') handleCloseHeartMode();
          else handleOpenHeartMode('cutaway');
        }}
        activeOrganGuideId={organDeepId}
        onOpenOrganDeep={handleOpenOrganDeep}
        onCloseOrganDeep={handleCloseOrganDeep}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((v) => !v)}
        onResetView={handleResetAll}
      />

      {/* Interactive Timed Quiz Modal (lazy-loaded) */}
      {isQuizOpen && (
        <Suspense fallback={null}>
          <QuizModal
            isOpen={isQuizOpen}
            onClose={() => setIsQuizOpen(false)}
            onInspectOrgan={handleFocusPart}
            onOpenAdmin={() => setIsAdminOpen(true)}
            currentGender={gender}
            siteTitle={siteSettings.siteTitle}
            schoolName={siteSettings.schoolName}
          />
        </Suspense>
      )}

      {/* Optional live announcement banner managed from Admin Sidebar */}
      {siteSettings.showAnnouncement && siteSettings.announcementText && !isAdminOpen && (
        <div className="fixed top-[6.85rem] sm:top-[4.4rem] left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-2rem)] px-4 py-1.5 rounded-full bg-amber-500/95 text-slate-950 text-xs font-bold shadow-lg border border-amber-300 truncate pointer-events-none">
          📢 {siteSettings.announcementText}
        </div>
      )}

      {/* Subtle Developer & Reviewer Credit Line (desktop bottom edge, zero 3D/mobile overlap) */}
      {!isAdminOpen && (
        <button
          onClick={() => setIsHelpOpen(true)}
          className="hidden sm:flex fixed bottom-0.5 left-1/2 -translate-x-1/2 z-30 items-center gap-2 px-3 py-0.5 rounded-full text-[10px] text-slate-400/90 hover:text-white hover:bg-slate-900/80 transition cursor-pointer whitespace-nowrap"
          title="ดูข้อมูลคณะผู้จัดทำและคู่มือการใช้งาน"
        >
          <span>พัฒนาเว็บโดย <strong className="text-sky-300/95 font-semibold">ว่าที่ ร.ต.ศรายุทธ พงค์ทองเมือง</strong> (Antigravity)</span>
          <span className="text-slate-600">•</span>
          <span>ตรวจสอบความถูกต้องของเนื้อหากายวิภาคของร่างกายทั้งหมดโดย <strong className="text-amber-300/95 font-semibold">นางสาวเจตินาร์ นายนุ้ย</strong></span>
        </button>
      )}

      {/* Teacher Admin Backend (Full-Screen Light Sidebar Dashboard, lazy-loaded) */}
      {isAdminOpen && (
        <Suspense fallback={null}>
          <AdminModal
            isOpen={isAdminOpen}
            onClose={() => setIsAdminOpen(false)}
            siteSettings={siteSettings}
            onSiteSettingsChange={setSiteSettings}
          />
        </Suspense>
      )}

      {/* Help / Guide Modal */}
      {isHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
          <div className="glass-panel w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-sky-500/30 text-white">
            <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-black text-base text-white flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-sky-400" />
                คู่มือการใช้งานระบบกายวิภาคศาสตร์ 3D
              </h3>
              <button
                onClick={() => setIsHelpOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs leading-relaxed max-h-[75vh] overflow-y-auto">
              {/* Controls */}
              <div className="space-y-2">
                <h4 className="font-bold text-sky-400 uppercase tracking-wider">
                  การควบคุมการหมุนและซูม (Mouse / Touch)
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-850 border border-slate-750">
                    <span className="font-bold text-white block">คลิกซ้ายค้างแล้วลาก:</span>
                    <span className="text-slate-400">หมุนมุมมองรอบตัวโมเดล 360°</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-850 border border-slate-750">
                    <span className="font-bold text-white block">หมุนลูกกลิ้งเมาส์ (Scroll):</span>
                    <span className="text-slate-400">ซูมเข้า - ซูมออกระยะใกล้ไกล</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-850 border border-slate-750">
                    <span className="font-bold text-white block">คลิกขวาค้างแล้วลาก:</span>
                    <span className="text-slate-400">เลื่อนตำแหน่งโมเดล (Pan)</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-850 border border-slate-750">
                    <span className="font-bold text-white block">คลิกที่ชิ้นส่วนอวัยวะ:</span>
                    <span className="text-slate-400">เปิดแผงข้อมูลรายละเอียด 2 ภาษา</span>
                  </div>
                </div>
              </div>

              {/* Teaching features */}
              <div className="space-y-2">
                <h4 className="font-bold text-emerald-400 uppercase tracking-wider">
                  ฟังก์ชันเด่นสำหรับคุณครู
                </h4>
                <ul className="space-y-1.5 text-slate-300">
                  <li>• <strong>ปรับความโปร่งใส (Transparency Slider):</strong> แผงด้านซ้ายสามารถลดความทึบของกระดูกเหลือ 30-50% เพื่อให้เห็นหัวใจและปอดที่อยู่ข้างในได้อย่างชัดเจน</li>
                  <li>• <strong>คลี่ชิ้นส่วน (Exploded View):</strong> แถบเลื่อนด้านล่างช่วยแยกชิ้นส่วนอวัยวะออกจากกันในมิติ 3D ให้เห็นลำดับความลึก</li>
                  <li>• <strong>ปากกาสอน (Teacher Pen):</strong> วาดไฮไลต์บนจอแบบเรียลไทม์ขณะบรรยายในชั้นเรียน</li>
                  <li>• <strong>แคปภาพความละเอียดสูง:</strong> บันทึกภาพมุมมอง 3D รวมเส้นวาด นำไปใช้ทำใบงานและสไลด์สอนได้ทันที</li>
                  <li>• <strong>แบบทดสอบ 3D (Quiz):</strong> กิจกรรมทายชื่อและหน้าที่อวัยวะพร้อมระบบเฉลย</li>
                </ul>
              </div>

              {/* Developer & Anatomical Verification Credits */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 to-sky-950/70 border border-amber-400/30 space-y-2">
                <h4 className="font-bold text-amber-300 text-xs flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  คณะผู้จัดทำและตรวจสอบความถูกต้อง
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-slate-950/60 border border-sky-500/20">
                    <span className="text-slate-400 block">ผู้พัฒนาเว็บไซต์และระบบ</span>
                    <strong className="text-sky-300 text-xs font-bold block">ว่าที่ ร.ต.ศรายุทธ พงค์ทองเมือง</strong>
                    <span className="text-[10px] text-slate-400 block mt-0.5">พัฒนาเว็บเองโดยใช้ Antigravity ในการเขียนโค้ด</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950/60 border border-amber-500/20">
                    <span className="text-slate-400 block">ผู้ตรวจสอบความถูกต้องของเนื้อหากายวิภาคของร่างกายทั้งหมด</span>
                    <strong className="text-amber-300 text-xs font-bold block">นางสาวเจตินาร์ นายนุ้ย</strong>
                  </div>
                </div>
                {(siteSettings.schoolName || siteSettings.teacherName || siteSettings.contactText || siteSettings.footerText) && (
                  <div className="pt-2 border-t border-white/10 text-[10.5px] text-slate-300 space-y-0.5 leading-relaxed">
                    {siteSettings.schoolName && <p>หน่วยงาน/โรงเรียน: <strong className="text-white">{siteSettings.schoolName}</strong></p>}
                    {siteSettings.teacherName && <p>ผู้สอน: <strong className="text-white">{siteSettings.teacherName}</strong></p>}
                    {siteSettings.contactText && <p>ติดต่อ/หมายเหตุ: {siteSettings.contactText}</p>}
                    {siteSettings.footerText && <p className="text-slate-400 pt-0.5">{siteSettings.footerText}</p>}
                  </div>
                )}
              </div>

              {/* Subtle live usage summary badge */}
              {publicStats && (
                <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/80 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-sky-300">📊 สถิติการเข้าใช้งานสะสม</span>
                  <span className="font-mono text-slate-200">
                    เข้าชม <strong>{publicStats.totalVisits.toLocaleString('th-TH')}</strong> ครั้ง • ไม่ซ้ำ{' '}
                    <strong>{publicStats.uniqueVisitors.toLocaleString('th-TH')}</strong> เครื่อง
                  </span>
                </div>
              )}

              <button
                onClick={() => setIsHelpOpen(false)}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold transition-all"
              >
                เข้าใจแล้ว เริ่มใช้งานเลย
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
