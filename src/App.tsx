import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  GripVertical,
  Hand,
  Languages,
  Layers,
  Lock,
  Redo2,
  RotateCcw,
  Ruler,
  Undo2,
  Unlock,
  Wind,
  X,
} from 'lucide-react';
import { A3BoardModal } from './components/A3BoardModal';
import { BimInfoModal } from './components/BimInfoModal';
import { CompareModal } from './components/CompareModal';
import { ControlDock } from './components/ControlDock';
import { BlueprintSheet, FloorPlanModal } from './components/FloorPlanModal';
import { LiwanViewport, type LiwanViewportHandle } from './components/LiwanViewport';
import { ResearchModal } from './components/ResearchModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ViewportCompassHud } from './components/ViewportCompassHud';
import { STUDIO_COPY } from './data/i18n';
import { HISTORICAL_PRESETS, PART_ANNOTATIONS } from './data/presets';
import { exportBimBoqToCsv, exportLiwanToIfc } from './utils/bimExport';
import { exportLiwanToDxf } from './utils/cadExport';
import type {
  AccessibilitySettings,
  ActiveStretchFeedback,
  ArchitecturalPartId,
  BlueprintLayout,
  CameraPreset,
  DesignSnapshot,
  Language,
  LiwanConfig,
  MeasurementReadout,
  RenderStyle,
  StretchHandleAxis,
  ViewState,
} from './types/liwan';

const RENDER_STYLE_ORDER: RenderStyle[] = [
  'realistic',
  'storybook-painted',
  'watercolor-soft',
  'cinematic-dusk',
  'clay-maquette',
  'architectural-pen',
  'blueprint-cad',
];

const CAMERA_BY_DIGIT: Record<string, CameraPreset> = {
  '1': 'hero',
  '2': 'facade',
  '3': 'plan',
  '4': 'interior',
  '5': 'courtyard',
};

const STORAGE_KEY = 'liwan-studio-custom-presets-v1';
const LANG_STORAGE_KEY = 'liwan-studio-lang-v1';
const SPLIT_RATIO_STORAGE_KEY = 'liwan-studio-split-3d-pct-v1';
const MAX_HISTORY = 40;

function loadSavedModels(): LiwanConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'he' || saved === 'en') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'en';
}

function prefersSystemReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => loadInitialLanguage());
  const [activePresetId, setActivePresetId] = useState<string>(HISTORICAL_PRESETS[0].id);
  const [config, setConfig] = useState<LiwanConfig>(HISTORICAL_PRESETS[0].config);
  const [history, setHistory] = useState<{ past: LiwanConfig[]; future: LiwanConfig[] }>({
    past: [],
    future: [],
  });
  const [a11y, setA11y] = useState<AccessibilitySettings>(() => ({
    reducedMotion: prefersSystemReducedMotion(),
    highContrast: false,
    largeText: false,
  }));
  const [viewState, setViewState] = useState<ViewState>(() => ({
    exploded: 0,
    cutaway: 'full',
    sectionPlaneAxis: 'off',
    sectionPlanePos: 0.52,
    sectionPlaneFlipped: false,
    projection: 'perspective',
    sunHour: 10.6,
    sunPlaying: false,
    sunSpeed: 1,
    showSunPath: false,
    showAirflow: false,
    measureMode: false,
    showFoundations: false,
    show3dDimensions: false,
    showRoomLabels: false,
    pauseMotion: false,
    moveObjectsMode: false,
    lockCamera: false,
    sunSeason: 'spring',
    weather: 'clear',
    renderStyle: 'realistic',
    graphicsQuality: 'high',
    reducedMotion: prefersSystemReducedMotion(),
    showWireframe: false,
    showStretchHandles: false,
    cameraPreset: 'hero',
    cameraNonce: 0,
  }));

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selectedPart, setSelectedPart] = useState<ArchitecturalPartId | null>(null);
  const [stretchFeedback, setStretchFeedback] = useState<ActiveStretchFeedback | null>(null);
  const [hoveredHandle, setHoveredHandle] = useState<StretchHandleAxis | null>(null);
  const [measurement, setMeasurement] = useState<MeasurementReadout | null>(null);
  const [blueprintLayout, setBlueprintLayout] = useState<BlueprintLayout>('hidden');
  const [split3dPercent, setSplit3dPercent] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(SPLIT_RATIO_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= 18 && saved <= 82) return Math.round(saved);
    } catch {
      // Ignore storage errors
    }
    return 58;
  });
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const [showBimModal, setShowBimModal] = useState(false);
  const [showResearch, setShowResearch] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [compareSlotA, setCompareSlotA] = useState<DesignSnapshot | null>(null);
  const [compareSlotB, setCompareSlotB] = useState<DesignSnapshot | null>(null);
  const [showA3Board, setShowA3Board] = useState(false);
  const [a3RenderUrl, setA3RenderUrl] = useState<string | null>(null);
  const [savedModels, setSavedModels] = useState<LiwanConfig[]>(() => loadSavedModels());
  const [azimuthDeg, setAzimuthDeg] = useState(35);
  const [toast, setToast] = useState<string | null>(null);
  const [srAnnouncement, setSrAnnouncement] = useState('');

  const workspaceRef = useRef<HTMLElement | null>(null);
  const viewportRef = useRef<LiwanViewportHandle | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const dragStartSnapshotRef = useRef<LiwanConfig | null>(null);
  const lastEditTimeRef = useRef<number>(0);
  const configRef = useRef<LiwanConfig>(config);
  configRef.current = config;

  useEffect(() => {
    try {
      localStorage.setItem(SPLIT_RATIO_STORAGE_KEY, String(split3dPercent));
    } catch {
      // Ignore storage errors
    }
  }, [split3dPercent]);

  const handleSplitPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsResizingSplit(true);
  }, []);

  const handleSplitPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isResizingSplit && !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const rawPct =
        lang === 'he'
          ? ((rect.right - e.clientX) / rect.width) * 100
          : ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.round(Math.min(82, Math.max(18, rawPct)));
      setSplit3dPercent(clamped);
    },
    [isResizingSplit, lang],
  );

  const handleSplitPointerEnd = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsResizingSplit(false);
  }, []);

  const handleSplitKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const dir = lang === 'he' ? -1 : 1;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSplit3dPercent((p) => Math.min(82, Math.max(18, p + 4 * dir)));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSplit3dPercent((p) => Math.min(82, Math.max(18, p - 4 * dir)));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setSplit3dPercent(28);
      } else if (e.key === 'End') {
        e.preventDefault();
        setSplit3dPercent(72);
      }
    },
    [lang],
  );

  const copy = STUDIO_COPY[lang];

  // Sync document RTL/LTR direction and language attribute
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore
    }
  }, [lang]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setSrAnnouncement(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const commitConfig = useCallback((next: LiwanConfig, coalesce = false) => {
    const now = performance.now();
    const shouldMerge = coalesce && now - lastEditTimeRef.current < 480;
    lastEditTimeRef.current = coalesce ? now : 0;

    setConfig((prev) => {
      if (!shouldMerge) {
        setHistory((h) => ({
          past: [...h.past.slice(-(MAX_HISTORY - 1)), prev],
          future: [],
        }));
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    lastEditTimeRef.current = 0;
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      const current = configRef.current;
      setConfig(previous);
      showToast(STUDIO_COPY[lang].toasts.undone);
      return {
        past: h.past.slice(0, -1),
        future: [current, ...h.future].slice(0, MAX_HISTORY),
      };
    });
  }, [lang, showToast]);

  const handleRedo = useCallback(() => {
    lastEditTimeRef.current = 0;
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      const current = configRef.current;
      setConfig(next);
      showToast(STUDIO_COPY[lang].toasts.redone);
      return {
        past: [...h.past.slice(-(MAX_HISTORY - 1)), current],
        future: h.future.slice(1),
      };
    });
  }, [lang, showToast]);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    setViewState((prev) => ({
      ...prev,
      cameraPreset: preset,
      cameraNonce: prev.cameraNonce + 1,
    }));
  }, []);

  const handleToggleProjection = useCallback(() => {
    setViewState((prev) => {
      const next = prev.projection === 'perspective' ? 'orthographic' : 'perspective';
      showToast(STUDIO_COPY[lang].toasts.projectionSet(STUDIO_COPY[lang].viewport.projection[next]));
      return { ...prev, projection: next };
    });
  }, [lang, showToast]);

  const handleToggleLockCamera = useCallback(() => {
    setViewState((prev) => {
      const next = !prev.lockCamera;
      showToast(next ? STUDIO_COPY[lang].toasts.cameraLocked : STUDIO_COPY[lang].toasts.cameraUnlocked);
      return { ...prev, lockCamera: next };
    });
  }, [lang, showToast]);

  const handleTogglePauseMotion = useCallback(() => {
    setViewState((prev) => {
      const next = !prev.pauseMotion;
      showToast(next ? STUDIO_COPY[lang].toasts.motionPaused : STUDIO_COPY[lang].toasts.motionResumed);
      return { ...prev, pauseMotion: next };
    });
  }, [lang, showToast]);

  const handleToggleLanguage = () => {
    const next: Language = lang === 'en' ? 'he' : 'en';
    setLang(next);
    showToast(STUDIO_COPY[next].toasts.languageChanged);
  };

  // Full keyboard navigation, Undo/Redo, Projection & WCAG shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      // Undo / Redo (Ctrl+Z / Cmd+Z / Ctrl+Shift+Z / Ctrl+Y)
      if ((e.metaKey || e.ctrlKey) && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
          return;
        }
        if ((lower === 'z' && e.shiftKey) || lower === 'y') {
          e.preventDefault();
          handleRedo();
          return;
        }
        return;
      }

      if (e.altKey) return;

      const key = e.key;
      if (key === ' ') {
        e.preventDefault();
        setViewState((prev) => ({ ...prev, sunPlaying: !prev.sunPlaying }));
      } else if (key === 'm' || key === 'M') {
        setViewState((prev) => ({
          ...prev,
          measureMode: !prev.measureMode,
          moveObjectsMode: false,
        }));
      } else if (key === 'l' || key === 'L') {
        handleToggleLockCamera();
      } else if (key === 'k' || key === 'K') {
        handleTogglePauseMotion();
      } else if (key === 'g' || key === 'G') {
        setViewState((prev) => ({
          ...prev,
          moveObjectsMode: !prev.moveObjectsMode,
          measureMode: false,
        }));
      } else if (key === 'h' || key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (key === 'b' || key === 'B') {
        setBlueprintLayout((prev) => (prev === 'split' ? 'hidden' : 'split'));
      } else if (key === 'p' || key === 'P') {
        handleToggleProjection();
      } else if (key === 'r' || key === 'R') {
        setViewState((prev) => {
          const idx = RENDER_STYLE_ORDER.indexOf(prev.renderStyle);
          const next = RENDER_STYLE_ORDER[(idx + 1) % RENDER_STYLE_ORDER.length];
          showToast(STUDIO_COPY[lang].toasts.renderStyle(STUDIO_COPY[lang].renderStyles[next].title));
          return { ...prev, renderStyle: next };
        });
      } else if (key === '?') {
        setShowShortcuts((prev) => !prev);
      } else if (key === 'Escape') {
        // First priority: cancel an in-progress 3D stretch rail or object drag cleanly
        const hadDragSnapshot = dragStartSnapshotRef.current;
        dragStartSnapshotRef.current = null;
        if (viewportRef.current?.cancelActiveDrag()) {
          setStretchFeedback(null);
          showToast(STUDIO_COPY[lang].toasts.dragCanceled);
          return;
        }
        dragStartSnapshotRef.current = hadDragSnapshot;
        setSelectedPart(null);
        setShowBimModal(false);
        setShowResearch(false);
        setShowShortcuts(false);
        setShowCompare(false);
        setShowA3Board(false);
        setViewState((prev) =>
          prev.measureMode || prev.moveObjectsMode
            ? { ...prev, measureMode: false, moveObjectsMode: false }
            : prev,
        );
        setBlueprintLayout((prev) => (prev === 'modal' ? 'hidden' : prev));
      } else if (CAMERA_BY_DIGIT[key]) {
        handleSelectCamera(CAMERA_BY_DIGIT[key]);
      } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        e.preventDefault();
        viewportRef.current?.nudgeCamera(-0.14, 0, 1);
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        e.preventDefault();
        viewportRef.current?.nudgeCamera(0.14, 0, 1);
      } else if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        e.preventDefault();
        viewportRef.current?.nudgeCamera(0, -0.09, 1);
      } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
        e.preventDefault();
        viewportRef.current?.nudgeCamera(0, 0.09, 1);
      } else if (key === '+' || key === '=') {
        e.preventDefault();
        viewportRef.current?.nudgeCamera(0, 0, 0.88);
      } else if (key === '-' || key === '_') {
        e.preventDefault();
        viewportRef.current?.nudgeCamera(0, 0, 1.12);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleRedo,
    handleSelectCamera,
    handleToggleLockCamera,
    handleTogglePauseMotion,
    handleToggleProjection,
    handleUndo,
    lang,
    showToast,
  ]);

  const handleSelectPreset = (presetId: string) => {
    const found = HISTORICAL_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(presetId);
    commitConfig({ ...found.config });
    setSelectedPart(null);
    const label = lang === 'he' ? found.config.nameHe : found.config.nameEn;
    setSrAnnouncement(copy.toasts.loadedCaseStudy(label));
  };

  const handleResetPreset = () => {
    const found = HISTORICAL_PRESETS.find((p) => p.id === activePresetId) ?? HISTORICAL_PRESETS[0];
    commitConfig({ ...found.config });
    setViewState((prev) => ({
      ...prev,
      exploded: 0,
      cutaway: 'full',
      sectionPlaneAxis: 'off',
      sectionPlanePos: 0.52,
      sectionPlaneFlipped: false,
      projection: 'perspective',
      sunHour: 10.6,
      sunPlaying: false,
      showSunPath: false,
      showAirflow: false,
      measureMode: false,
      showFoundations: false,
      show3dDimensions: false,
      showRoomLabels: false,
      pauseMotion: false,
      moveObjectsMode: false,
      lockCamera: false,
      sunSeason: 'spring',
      weather: 'clear',
      renderStyle: 'realistic',
      showWireframe: false,
      cameraPreset: 'hero',
      cameraNonce: prev.cameraNonce + 1,
    }));
    showToast(copy.toasts.resetDone);
  };

  const handleChangeConfig = (patch: Partial<LiwanConfig>) => {
    const prev = configRef.current;
    const nextPatch: Partial<LiwanConfig> = { ...patch };

    // When Lock Proportions is enabled and the user edits a single dimension (W, D, or H),
    // automatically scale the companion dimensions to preserve the architectural W:D:H ratio.
    const lockActive = patch.lockProportions ?? prev.lockProportions;
    const hasW = typeof patch.width === 'number';
    const hasD = typeof patch.depth === 'number';
    const hasH = typeof patch.floorHeight === 'number';
    const dimCount = (hasW ? 1 : 0) + (hasD ? 1 : 0) + (hasH ? 1 : 0);

    if (lockActive && dimCount === 1) {
      let ratio = 1;
      if (hasW && prev.width > 0) ratio = patch.width! / prev.width;
      else if (hasD && prev.depth > 0) ratio = patch.depth! / prev.depth;
      else if (hasH && prev.floorHeight > 0) ratio = patch.floorHeight! / prev.floorHeight;

      const clampDim = (v: number, min: number, max: number) =>
        Math.round(Math.min(max, Math.max(min, v)) * 10) / 10;

      if (!hasW) nextPatch.width = clampDim(prev.width * ratio, 9.6, 22.0);
      if (!hasD) nextPatch.depth = clampDim(prev.depth * ratio, 8.6, 19.0);
      if (!hasH) nextPatch.floorHeight = clampDim(prev.floorHeight * ratio, 3.2, 4.6);
    }

    commitConfig({ ...prev, ...nextPatch }, true);
  };

  // SketchUp UX operation bundling: a whole 3D stretch drag counts as ONE undo step
  const handleStretchChange = useCallback(
    (patch: Partial<LiwanConfig>, feedback: ActiveStretchFeedback | null) => {
      if (feedback && !dragStartSnapshotRef.current) {
        dragStartSnapshotRef.current = { ...configRef.current };
      }
      if (Object.keys(patch).length > 0) {
        setConfig((prev) => ({ ...prev, ...patch }));
      }
      if (!feedback && dragStartSnapshotRef.current) {
        const snapshot = dragStartSnapshotRef.current;
        dragStartSnapshotRef.current = null;
        if (Object.keys(patch).length > 0) {
          setHistory((h) => ({
            past: [...h.past.slice(-(MAX_HISTORY - 1)), snapshot],
            future: [],
          }));
        }
      }
      setStretchFeedback(feedback);
    },
    [],
  );

  const handleChangeView = (patch: Partial<ViewState>) => {
    setViewState((prev) => ({ ...prev, ...patch }));
    if (patch.renderStyle) {
      setSrAnnouncement(copy.toasts.renderStyle(copy.renderStyles[patch.renderStyle].title));
    }
  };

  const handleChangeA11y = (patch: Partial<AccessibilitySettings>) => {
    setA11y((prev) => {
      const next = { ...prev, ...patch };
      if (typeof patch.reducedMotion === 'boolean') {
        setViewState((v) => ({ ...v, reducedMotion: next.reducedMotion }));
      }
      return next;
    });
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportGlb = async () => {
    try {
      const blob = await viewportRef.current?.exportGlb();
      if (!blob) return;
      triggerDownload(blob, `liwan-house-${config.id}.glb`);
      showToast(copy.toasts.exportedGlb);
    } catch {
      showToast(copy.toasts.exportedGlbFail);
    }
  };

  const handleExportDxf = () => {
    const blob = exportLiwanToDxf(config);
    triggerDownload(blob, `liwan-cad-${config.id}.dxf`);
    showToast(copy.toasts.exportedDxf);
  };

  const handleExportObj = () => {
    const blob = viewportRef.current?.exportObj();
    if (!blob) return;
    triggerDownload(blob, `liwan-rhino-${config.id}.obj`);
    showToast(copy.toasts.exportedObj);
  };

  const handleExportIfc = () => {
    const blob = exportLiwanToIfc(config);
    triggerDownload(blob, `liwan-bim-${config.id}.ifc`);
    showToast(copy.toasts.exportedIfc);
  };

  const handleExportBoqCsv = () => {
    const blob = exportBimBoqToCsv(config, lang);
    triggerDownload(blob, `liwan-boq-${config.id}.csv`);
    showToast(copy.toasts.exportedBoq);
  };

  const handleResetObjectPositions = () => {
    handleChangeConfig({ objectOffsets: {} });
    showToast(copy.toasts.resetObjectPositions);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    triggerDownload(blob, `liwan-config-${config.id}.json`);
    showToast(copy.toasts.exportedJson);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<LiwanConfig>;
        if (typeof parsed.width === 'number' && typeof parsed.depth === 'number') {
          commitConfig({ ...configRef.current, ...parsed });
          showToast(copy.toasts.importedJson);
        }
      } catch {
        // Ignore malformed JSON
      }
    };
    reader.readAsText(file);
  };

  const handleCapturePng = () => {
    const dataUrl = viewportRef.current?.capturePng();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `liwan-render-${config.id}.png`;
    a.click();
    showToast(copy.toasts.capturedPng);
  };

  const handleOpenA3Board = () => {
    const dataUrl = viewportRef.current?.capturePng() ?? null;
    setA3RenderUrl(dataUrl);
    setShowA3Board(true);
  };

  const handleCaptureCompareSlot = (slot: 'A' | 'B') => {
    const imageDataUrl = viewportRef.current?.capturePng();
    if (!imageDataUrl) return;
    const now = new Date();
    const capturedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const snap: DesignSnapshot = {
      id: `${slot}-${Date.now()}`,
      label: slot === 'A' ? copy.tools.optionA : copy.tools.optionB,
      capturedAt,
      imageDataUrl,
      config: { ...configRef.current },
      sunHour: viewState.sunHour,
      renderStyle: viewState.renderStyle,
    };
    if (slot === 'A') setCompareSlotA(snap);
    else setCompareSlotB(snap);
    showToast(`${snap.label} · ${capturedAt}`);
  };

  const handleOpenCompare = () => {
    if (!compareSlotA) {
      handleCaptureCompareSlot('A');
    }
    setShowCompare(true);
  };

  const handleSunHourTick = useCallback((hour: number) => {
    const rounded = Math.round(hour * 10) / 10;
    setViewState((prev) =>
      prev.sunPlaying && Math.abs(prev.sunHour - rounded) >= 0.09
        ? { ...prev, sunHour: rounded }
        : prev,
    );
  }, []);

  const handleSaveCustom = () => {
    const id = `custom-${Date.now()}`;
    const num = savedModels.length + 1;
    const item: LiwanConfig = {
      ...config,
      id,
      nameHe: `${STUDIO_COPY.he.dock.exportTab.customModelPrefix} #${num}`,
      nameEn: `${STUDIO_COPY.en.dock.exportTab.customModelPrefix} #${num}`,
    };
    const next = [item, ...savedModels].slice(0, 8);
    setSavedModels(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    showToast(copy.toasts.savedPreset);
  };

  const handleLoadCustom = (cfg: LiwanConfig) => {
    commitConfig({ ...cfg });
  };

  const handleDeleteCustom = (id: string) => {
    const next = savedModels.filter((m) => m.id !== id);
    setSavedModels(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const totalArea = Math.round(config.width * config.depth) * config.stories;
  const activeAnnotation = selectedPart ? PART_ANNOTATIONS[selectedPart] : null;
  const houseName = lang === 'he' ? config.nameHe : config.nameEn;
  const a11yClasses = [
    a11y.highContrast ? 'a11y-high-contrast' : '',
    a11y.largeText ? 'a11y-large-text' : '',
    a11y.reducedMotion ? 'a11y-reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      dir={lang === 'he' ? 'rtl' : 'ltr'}
      className={`flex flex-col w-screen h-screen overflow-hidden bg-[#ece9e2] text-[#181b20] ${a11yClasses}`}
    >
      {/* Screen-reader polite status region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {srAnnouncement}
      </div>

      {/* Minimal Architectural 3-Zone Top Bar */}
      <header className="relative z-20 flex items-center justify-between gap-8 px-6 py-3 bg-[#faf8f4]/96 border-b border-[#181b20]/12 shrink-0">
        {/* Zone 1: Brand Wordmark */}
        <span className="font-display text-xl font-bold tracking-tight text-[#181b20] whitespace-nowrap shrink-0">
          {copy.brand}
        </span>

        {/* Zone 2: Clean Single-Line Studio Navigation (5 items) */}
        <nav
          aria-label={copy.nav.ariaLabel}
          className="hidden md:flex items-center gap-6 text-xs font-medium text-[#4e545e]"
        >
          <button
            type="button"
            aria-pressed={blueprintLayout === 'split'}
            onClick={() =>
              setBlueprintLayout((prev) => (prev === 'split' ? 'hidden' : 'split'))
            }
            className={`hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              blueprintLayout === 'split'
                ? 'text-[#b85d38] font-semibold'
                : 'hover:text-[#181b20]'
            }`}
          >
            {blueprintLayout === 'split' ? copy.nav.splitOn : copy.nav.splitOff}
          </button>
          <button
            type="button"
            aria-pressed={viewState.showStretchHandles}
            onClick={() =>
              handleChangeView({ showStretchHandles: !viewState.showStretchHandles })
            }
            className={`hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewState.showStretchHandles
                ? 'text-[#b85d38] font-semibold'
                : 'hover:text-[#181b20]'
            }`}
          >
            {viewState.showStretchHandles ? copy.nav.railsOn : copy.nav.railsOff}
          </button>
          <button
            type="button"
            onClick={() => setShowBimModal(true)}
            className="hover:text-[#b85d38] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer font-semibold text-[#181b20]"
          >
            {copy.nav.bimInfo}
          </button>
          <button
            type="button"
            onClick={() => setShowResearch(true)}
            className="hover:text-[#181b20] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.nav.research}
          </button>
          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            className="hover:text-[#181b20] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.nav.shortcuts}
          </button>
          <button
            type="button"
            onClick={handleToggleLanguage}
            aria-label={copy.nav.langToggleAria}
            className="inline-flex items-center gap-1 hover:text-[#b85d38] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer font-semibold text-[#181b20]"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{copy.nav.langToggle}</span>
          </button>
        </nav>

        {/* Zone 3: Quick Undo/Redo + Single Primary Action (+ compact mobile language switch) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center border border-[#181b20]/16 rounded-[2px] overflow-hidden bg-white">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.past.length === 0}
              title={`${copy.viewport.undo} (Ctrl+Z)`}
              aria-label={copy.viewport.undo}
              className="px-2 py-2 text-[#181b20] hover:bg-[#b85d38]/12 hover:text-[#b85d38] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#181b20] disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={history.future.length === 0}
              title={`${copy.viewport.redo} (Ctrl+Y)`}
              aria-label={copy.viewport.redo}
              className="px-2 py-2 text-[#181b20] border-s border-[#181b20]/12 hover:bg-[#b85d38]/12 hover:text-[#b85d38] disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-[#181b20] disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleToggleLanguage}
            aria-label={copy.nav.langToggleAria}
            className="md:hidden px-2.5 py-2 text-xs font-semibold text-[#181b20] border border-[#181b20]/16 rounded-[2px] cursor-pointer whitespace-nowrap shrink-0"
          >
            {copy.nav.langToggle}
          </button>
          <button
            type="button"
            onClick={handleExportGlb}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#181b20] text-[#faf8f4] rounded-[2px] hover:bg-[#b85d38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.nav.exportGlb}</span>
          </button>
        </div>
      </header>

      {/* Revit/Rhino-Inspired Dual-Pane Workspace with Draggable 3D <-> 2D Splitter */}
      <main
        ref={workspaceRef}
        className={`relative flex-1 flex min-h-0 overflow-hidden ${isResizingSplit ? 'select-none cursor-col-resize' : ''}`}
      >
        {/* Dedicated 3D WebGL Pane */}
        <section
          aria-label={copy.viewport.ariaLabel}
          style={
            blueprintLayout === 'split'
              ? { width: `${split3dPercent}%`, flex: 'none' }
              : undefined
          }
          className={`relative ${blueprintLayout === 'split' ? '' : 'flex-1'} min-w-0 h-full overflow-hidden ${
            isResizingSplit ? 'pointer-events-none' : ''
          }`}
        >
          <div className="absolute inset-0 z-0">
            <LiwanViewport
              ref={viewportRef}
              config={config}
              viewState={viewState}
              lang={lang}
              fallbackMessage={copy.viewport.webglFallback}
              onSelectPart={setSelectedPart}
              onStretchChange={handleStretchChange}
              onAzimuthChange={setAzimuthDeg}
              onSunHourTick={handleSunHourTick}
              onMeasureChange={setMeasurement}
              onHoverHandle={setHoveredHandle}
            />
          </div>

          {/* Quiet Architectural Spec Line (unboxed metadata) */}
          {!stretchFeedback &&
            !activeAnnotation &&
            !dockCollapsed &&
            !viewState.measureMode &&
            !viewState.moveObjectsMode && (
              <div className="absolute top-3 start-4 z-10 pointer-events-none hidden sm:flex items-center gap-2 text-[11px] text-[#2d323a] bg-[#faf8f4]/90 border border-[#181b20]/10 px-3 py-1 rounded-[2px] studio-surface">
                <span className="font-semibold text-[#181b20]">{houseName}</span>
                <span aria-hidden="true">·</span>
                <span>{copy.environments[config.environment].title}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular" dir="ltr">
                  {config.width.toFixed(1)} × {config.depth.toFixed(1)} m ({totalArea} m²) · t=
                  {(config.wallThickness ?? 0.65).toFixed(2)}m
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-[#5e646e]">
                  {copy.renderStyles[viewState.renderStyle].title}
                </span>
              </div>
            )}

          {/* Active Live 3D Object Drag Banner */}
          {viewState.moveObjectsMode && (
            <div className="absolute top-3 start-4 z-20 flex flex-wrap items-center gap-2 bg-[#181b20] text-[#faf8f4] border border-[#faf8f4]/16 px-3.5 py-2 rounded-[2px] shadow-xl text-xs max-w-[min(640px,92%)]">
              <Hand className="w-3.5 h-3.5 text-[#e29d76] shrink-0" />
              <span>{copy.tools.moveBanner}</span>
              <button
                type="button"
                onClick={handleToggleLockCamera}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-[2px] cursor-pointer ${
                  viewState.lockCamera
                    ? 'bg-[#2a6f82] text-white'
                    : 'bg-[#faf8f4]/12 hover:bg-[#faf8f4]/22 text-[#faf8f4]'
                }`}
              >
                {viewState.lockCamera ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                <span>
                  {viewState.lockCamera
                    ? copy.dock.sunView.unlockCamera
                    : copy.dock.sunView.lockCamera}
                </span>
              </button>
              <button
                type="button"
                onClick={handleResetObjectPositions}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] bg-[#faf8f4]/12 hover:bg-[#faf8f4]/22 rounded-[2px] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{copy.tools.moveReset}</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeView({ moveObjectsMode: false })}
                className="px-2 py-0.5 text-[11px] bg-[#b85d38] hover:bg-[#cf6c44] rounded-[2px] cursor-pointer"
              >
                {copy.tools.moveExit}
              </button>
            </div>
          )}

          {/* Active 3D Tape Measure Precision Readout Bar */}
          {viewState.measureMode && (
            <div className="absolute top-3 start-4 z-20 flex flex-wrap items-center gap-2.5 bg-[#181b20] text-[#faf8f4] border border-[#faf8f4]/16 px-3.5 py-2 rounded-[2px] shadow-xl text-xs">
              <Ruler className="w-3.5 h-3.5 text-[#e29d76] shrink-0" />
              {measurement?.distance !== null && measurement?.distance !== undefined ? (
                <div className="flex flex-wrap items-center gap-2.5 font-mono-tabular">
                  <span className="font-semibold text-white">
                    {copy.tools.measureTotal}: {measurement.distance.toFixed(2)} m
                  </span>
                  <span className="text-[#c7c2b9]">
                    {copy.tools.measureHoriz}: {measurement.horizontal?.toFixed(2)} m
                  </span>
                  <span className="text-[#8ad0e8]">
                    {copy.tools.measureVert}: {measurement.vertical?.toFixed(2)} m
                  </span>
                </div>
              ) : (
                <span>
                  {measurement ? copy.tools.measureBannerFirst : copy.tools.measureBannerIdle}
                </span>
              )}
              {measurement && (
                <button
                  type="button"
                  onClick={() => viewportRef.current?.clearMeasurement()}
                  className="px-2 py-0.5 text-[11px] bg-[#faf8f4]/12 hover:bg-[#faf8f4]/22 rounded-[2px] cursor-pointer"
                >
                  {copy.tools.measureClear}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleChangeView({ measureMode: false })}
                className="px-2 py-0.5 text-[11px] bg-[#b85d38] hover:bg-[#cf6c44] rounded-[2px] cursor-pointer"
              >
                {copy.tools.measureExit}
              </button>
            </div>
          )}

          {/* Active Cross-Ventilation Bioclimatic Indicator */}
          {viewState.showAirflow && !viewState.measureMode && !dockCollapsed && (
            <div className="absolute top-12 start-4 z-10 pointer-events-none hidden sm:flex items-center gap-1.5 text-[11px] text-[#1d5e75] bg-[#eef7fa]/94 border border-[#2b9dc4]/30 px-2.5 py-1 rounded-[2px]">
              <Wind className="w-3.5 h-3.5" />
              <span>{copy.tools.airflowBadge}</span>
            </div>
          )}

          {/* Architectural Legend & Symbols Key (when 3D Dimensions, Room Labels, Foundations or Ground Section is active) */}
          {(viewState.show3dDimensions ||
            viewState.showRoomLabels ||
            viewState.showFoundations ||
            viewState.sectionPlaneAxis !== 'off' ||
            viewState.cutaway === 'section-z') &&
            !activeAnnotation &&
            !stretchFeedback &&
            !dockCollapsed && (
              <aside
                aria-label={lang === 'he' ? 'מקרא אדריכלי וטקסטים' : 'Architectural Legend'}
                className="absolute top-12 start-4 z-10 w-[238px] bg-[#faf8f4]/95 border border-[#181b20]/15 rounded-[2px] p-2.5 shadow-md space-y-1.5 studio-surface hidden sm:block"
              >
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#181b20]/10">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#181b20]">
                    <Layers className="w-3 h-3 text-[#b85d38]" />
                    {lang === 'he' ? 'מקרא אדריכלי וטקסטים' : 'Architectural Legend'}
                  </span>
                  <span className="text-[10px] font-mono-tabular text-[#666c76]">
                    {config.eraMode === 'today'
                      ? lang === 'he'
                        ? 'היום'
                        : 'TODAY'
                      : lang === 'he'
                        ? 'אז'
                        : 'THEN'}
                  </span>
                </div>
                <ul className="space-y-1 text-[10.5px] text-[#323842]">
                  <li className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-[1px] bg-[#b85d38] shrink-0" />
                    <span>
                      {lang === 'he'
                        ? 'ליוואן מרכזי · סלון ופינת אוכל'
                        : 'Central Liwan · Salon & Dining'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-[1px] bg-[#1f6178] shrink-0" />
                    <span>
                      {config.eraMode === 'today'
                        ? lang === 'he'
                          ? 'מטבח מודרני · אמבטיה ושירותים'
                          : 'Modern Kitchen · Bath & WC'
                        : lang === 'he'
                          ? 'אח מסורתית · קוּרנה ובאר מים'
                          : 'Stone Hearth · Kurna & Well'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-[1px] bg-[#6d5947] shrink-0" />
                    <span>
                      {lang === 'he'
                        ? `חדרי שינה ואגפי מגורים (${(config.wallThickness ?? 0.65).toFixed(2)} מ׳)`
                        : `Bedrooms & Flanking Wings (${(config.wallThickness ?? 0.65).toFixed(2)}m)`}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-[1px] bg-[#4c525c] shrink-0" />
                    <span>
                      {config.eraMode === 'today'
                        ? lang === 'he'
                          ? 'כביש אספלט, מעבר חציה וחניה'
                          : 'Asphalt Road, Crosswalk & Drive'
                        : lang === 'he'
                          ? 'דרך אבן כפרית, שבילים וטאבון'
                          : 'Cobble Lane, Paths & Tabun'}
                    </span>
                  </li>
                  {(viewState.showFoundations ||
                    viewState.sectionPlaneAxis !== 'off' ||
                    viewState.cutaway === 'section-z') && (
                    <li className="flex items-center gap-2 pt-1 border-t border-[#181b20]/10 font-medium text-[#5c3d22]">
                      <span className="w-2.5 h-2.5 rounded-[1px] bg-[#8b5e34] shrink-0" />
                      <span>
                        {lang === 'he'
                          ? 'חתך קרקע: טרה-רוסה, חמרה, קירטון, סלע, יסודות מדורגים, בור ובאר'
                          : 'Subsurface: Terra Rossa, Hamra, Chalk, Bedrock, Footings, Cistern & Well'}
                      </span>
                    </li>
                  )}
                </ul>
              </aside>
            )}

          {/* Architectural Compass Rose, Cardinal ViewCube, Projection Switch, Freeze Motion, Lock Screen, Day-Cycle Play & Undo/Redo */}
          {!dockCollapsed && (
            <ViewportCompassHud
              lang={lang}
              azimuthDeg={azimuthDeg}
              projection={viewState.projection}
              sunHour={viewState.sunHour}
              sunSeason={viewState.sunSeason}
              sunPlaying={viewState.sunPlaying}
              pauseMotion={viewState.pauseMotion}
              lockCamera={viewState.lockCamera}
              canUndo={history.past.length > 0}
              canRedo={history.future.length > 0}
              onSelectCamera={handleSelectCamera}
              onToggleProjection={handleToggleProjection}
              onToggleSunPlay={() =>
                handleChangeView({ sunPlaying: !viewState.sunPlaying })
              }
              onTogglePauseMotion={handleTogglePauseMotion}
              onToggleLockCamera={handleToggleLockCamera}
              onZoomIn={() => viewportRef.current?.nudgeCamera(0, 0, 0.8)}
              onZoomOut={() => viewportRef.current?.nudgeCamera(0, 0, 1.24)}
              onUndo={handleUndo}
              onRedo={handleRedo}
            />
          )}

          {/* On-Demand Architectural Part Inspector */}
          {activeAnnotation && !stretchFeedback && (
            <aside
              aria-label={copy.viewport.partInspectorAria}
              className="absolute top-3 start-4 z-20 w-[min(330px,90%)] bg-[#faf8f4]/96 border border-[#181b20]/16 rounded-[2px] p-4 shadow-xl space-y-2 studio-surface"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] text-[#b85d38] font-medium">
                    {activeAnnotation.arabicTerm}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#181b20] mt-0.5 leading-snug">
                    {lang === 'he' ? activeAnnotation.titleHe : activeAnnotation.titleEn}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPart(null)}
                  className="p-1 text-[#6a707a] hover:text-[#181b20] cursor-pointer"
                  aria-label={copy.viewport.closePartInspector}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#4a505a] leading-relaxed">
                {lang === 'he' ? activeAnnotation.descriptionHe : activeAnnotation.descriptionEn}
              </p>
              <div className="text-[11px] text-[#757b85] font-mono-tabular pt-1.5 border-t border-[#181b20]/10">
                {copy.viewport.paperCitationPrefix} · {activeAnnotation.paperReference}
              </div>
            </aside>
          )}

          {/* Subtle Side Stretch Handle Hover Cue */}
          {hoveredHandle && !stretchFeedback && !toast && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 px-3 py-1.5 bg-[#181b20]/94 text-[#faf8f4] border border-[#faf8f4]/15 rounded-[2px] text-[11px] shadow-lg whitespace-nowrap">
              <span className="font-semibold text-[#e29d76]">
                {copy.stretchAxis[hoveredHandle]}
              </span>
              <span className="text-[#c7c2b9]">· {copy.tools.hoverStretchCue}</span>
            </div>
          )}

          {/* Minimal Toast Notification */}
          {toast && (
            <div
              role="status"
              className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 bg-[#181b20] text-[#faf8f4] rounded-[2px] text-xs shadow-lg whitespace-nowrap"
            >
              {toast}
            </div>
          )}

          {/* Collapsible Bottom Architectural Control Dock */}
          <ControlDock
            lang={lang}
            config={config}
            activePresetId={activePresetId}
            viewState={viewState}
            blueprintLayout={blueprintLayout}
            a11y={a11y}
            collapsed={dockCollapsed}
            savedModels={savedModels}
            onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
            onSelectPreset={handleSelectPreset}
            onChangeConfig={handleChangeConfig}
            onChangeView={handleChangeView}
            onChangeBlueprintLayout={setBlueprintLayout}
            onChangeA11y={handleChangeA11y}
            onSelectCamera={handleSelectCamera}
            onExportGlb={handleExportGlb}
            onExportIfc={handleExportIfc}
            onExportBoqCsv={handleExportBoqCsv}
            onExportDxf={handleExportDxf}
            onExportObj={handleExportObj}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onCapturePng={handleCapturePng}
            onOpenBim={() => setShowBimModal(true)}
            onOpenFloorPlan={() => setBlueprintLayout('modal')}
            onOpenA3Board={handleOpenA3Board}
            onOpenCompare={handleOpenCompare}
            onOpenResearch={() => setShowResearch(true)}
            onOpenShortcuts={() => setShowShortcuts(true)}
            onSaveCustom={handleSaveCustom}
            onLoadCustom={handleLoadCustom}
            onDeleteCustom={handleDeleteCustom}
            onResetPreset={handleResetPreset}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            undoCount={history.past.length}
            onUndo={handleUndo}
            onRedo={handleRedo}
          />
        </section>

        {/* Interactive Draggable 3D <-> 2D Split-Screen Divider + Live Blueprint Pane */}
        {blueprintLayout === 'split' && (
          <>
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-valuemin={18}
              aria-valuemax={82}
              aria-valuenow={split3dPercent}
              aria-label={
                lang === 'he'
                  ? 'גרור לשינוי היחס בין תצוגת תלת-ממד לתוכניות דו-ממד (לחיצה כפולה לאיזון 50/50)'
                  : 'Drag to resize 3D and 2D split view (double-click for 50/50)'
              }
              title={
                lang === 'he'
                  ? 'גרור ימינה/שמאלה לבחירת גודל ה-3D מול ה-2D · לחיצה כפולה ל-50/50'
                  : 'Drag to balance 3D vs 2D · Double-click for 50/50'
              }
              onPointerDown={handleSplitPointerDown}
              onPointerMove={handleSplitPointerMove}
              onPointerUp={handleSplitPointerEnd}
              onPointerCancel={handleSplitPointerEnd}
              onDoubleClick={() => setSplit3dPercent(50)}
              onKeyDown={handleSplitKeyDown}
              className={`group relative z-20 w-2.5 h-full shrink-0 flex items-center justify-center cursor-col-resize touch-none border-x border-[#181b20]/15 transition-colors focus:outline-none focus:ring-2 focus:ring-[#b85d38] ${
                isResizingSplit
                  ? 'bg-[#b85d38]/28'
                  : 'bg-[#ede9e0] hover:bg-[#e1d9ca]'
              }`}
            >
              {/* Tactile vertical grip handle */}
              <div
                className={`flex items-center justify-center w-4 h-12 rounded-[2px] border shadow-xs transition-colors ${
                  isResizingSplit
                    ? 'bg-[#b85d38] border-[#8d4021] text-[#faf8f4]'
                    : 'bg-[#faf8f4] border-[#181b20]/20 text-[#5a606a] group-hover:border-[#b85d38] group-hover:text-[#b85d38]'
                }`}
              >
                <GripVertical className="w-3 h-3" />
              </div>

              {/* Floating live 3D / 2D percentage badge while dragging or hovering */}
              <div
                dir="ltr"
                className={`pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-[2px] bg-[#181b20] text-[#faf8f4] border border-[#faf8f4]/16 text-[10px] font-mono-tabular whitespace-nowrap shadow-lg transition-opacity ${
                  isResizingSplit ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                3D {split3dPercent}% · 2D {100 - split3dPercent}%
              </div>
            </div>

            <div
              style={{ width: `calc(${100 - split3dPercent}% - 10px)`, flex: 'none' }}
              className={`h-full min-w-0 shrink-0 ${isResizingSplit ? 'pointer-events-none' : ''}`}
            >
              <BlueprintSheet
                config={config}
                lang={lang}
                mode="split"
                split3dPercent={split3dPercent}
                onChangeSplitPercent={setSplit3dPercent}
                onToggleExpand={() => setBlueprintLayout('modal')}
                onClose={() => setBlueprintLayout('hidden')}
              />
            </div>
          </>
        )}
      </main>

      {/* Live 3D Direct-Manipulation Stretch Readout */}
      {stretchFeedback && (
        <div
          className="fixed z-30 pointer-events-none bg-[#181b20] text-[#faf8f4] border border-[#faf8f4]/15 rounded-[2px] px-3.5 py-2.5 shadow-2xl space-y-1"
          style={{
            left: Math.min(window.innerWidth - 270, Math.max(16, stretchFeedback.screenX + 18)),
            top: Math.min(window.innerHeight - 120, Math.max(66, stretchFeedback.screenY - 24)),
          }}
        >
          <div className="text-[10px] tracking-wide text-[#e29d76] font-medium">
            {copy.stretchAxis[stretchFeedback.axis]}
          </div>
          <div className="font-mono-tabular text-sm font-semibold text-white" dir="ltr">
            {stretchFeedback.width.toFixed(1)} m × {stretchFeedback.depth.toFixed(1)} m ·{' '}
            {stretchFeedback.totalHeight.toFixed(1)} m ({copy.drawings.storiesShort(stretchFeedback.stories)})
          </div>
          <div className="font-mono-tabular text-[11px] text-[#c7c2b9]">
            {copy.dock.massing.centralArches(stretchFeedback.derived.centralArchCount)} ·{' '}
            {copy.dock.massing.flankingRooms(stretchFeedback.derived.effectiveRoomsPerWing * 2)}
          </div>
          {config.lockProportions && (
            <div className="text-[10px] font-medium text-[#8ad0e8]">
              {copy.dock.massing.proportionsLockedBadge}
            </div>
          )}
          <div className="text-[10px] text-[#9ea4ae] pt-0.5 border-t border-[#faf8f4]/10">
            {copy.tools.dragCancelHint}
          </div>
        </div>
      )}

      {/* Expanded Full-Screen Architectural Drafting Sheet Modal */}
      {blueprintLayout === 'modal' && (
        <FloorPlanModal
          config={config}
          lang={lang}
          onDockSplit={() => setBlueprintLayout('split')}
          onClose={() => setBlueprintLayout('hidden')}
        />
      )}

      {/* A/B Architectural Option Comparison Studio */}
      {showCompare && (
        <CompareModal
          lang={lang}
          slotA={compareSlotA}
          slotB={compareSlotB}
          onCaptureSlot={handleCaptureCompareSlot}
          onClose={() => setShowCompare(false)}
        />
      )}

      {/* Printable A3 Architectural Presentation Board */}
      {showA3Board && (
        <A3BoardModal
          lang={lang}
          config={config}
          renderImageUrl={a3RenderUrl}
          sunHour={viewState.sunHour}
          renderStyle={viewState.renderStyle}
          onClose={() => setShowA3Board(false)}
        />
      )}

      {/* BIM & Building Information Inspector Modal */}
      {showBimModal && (
        <BimInfoModal
          config={config}
          lang={lang}
          onChangeWallThickness={(wt) => handleChangeConfig({ wallThickness: wt })}
          onExportIfc={handleExportIfc}
          onExportBoqCsv={handleExportBoqCsv}
          onClose={() => setShowBimModal(false)}
        />
      )}

      {/* Reference Paper & Glossary Modal */}
      {showResearch && <ResearchModal lang={lang} onClose={() => setShowResearch(false)} />}

      {/* Keyboard & Accessibility Guide Modal */}
      {showShortcuts && <ShortcutsModal lang={lang} onClose={() => setShowShortcuts(false)} />}
    </div>
  );
}
