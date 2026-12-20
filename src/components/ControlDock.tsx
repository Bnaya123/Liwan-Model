import { useState, type ChangeEvent } from 'react';
import {
  Accessibility,
  ArrowLeftRight,
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Columns2,
  Compass,
  Database,
  Download,
  Droplets,
  Eye,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  Hand,
  History,
  Keyboard,
  Landmark,
  Layers,
  Lock,
  Maximize2,
  Move,
  Orbit,
  PanelRight,
  Pause,
  Play,
  Printer,
  Redo2,
  RotateCcw,
  Ruler,
  Save,
  Scissors,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sprout,
  Tag,
  Trash2,
  Trees,
  Undo2,
  Unlock,
  Upload,
  Users,
  Waves,
  Wind,
} from 'lucide-react';
import { STUDIO_COPY } from '../data/i18n';
import { HISTORICAL_PRESETS } from '../data/presets';
import { deriveParametricSpecs } from '../three/parametricRules';
import type {
  AccessibilitySettings,
  BlueprintLayout,
  CameraPreset,
  CameraProjection,
  CutawayMode,
  EntryPattern,
  EnvironmentSetting,
  EraMode,
  GraphicsQuality,
  Language,
  LiwanConfig,
  OpeningStyle,
  RenderStyle,
  RoofStyle,
  SectionPlaneAxis,
  SiteTopography,
  StoneFinish,
  SunSeason,
  ViewState,
  WeatherCondition,
} from '../types/liwan';

type DockTab = 'presets' | 'context' | 'view' | 'structure' | 'facade' | 'display' | 'export';

interface ControlDockProps {
  lang: Language;
  config: LiwanConfig;
  activePresetId: string;
  viewState: ViewState;
  blueprintLayout: BlueprintLayout;
  a11y: AccessibilitySettings;
  collapsed: boolean;
  savedModels: LiwanConfig[];
  onToggleCollapse: () => void;
  onSelectPreset: (presetId: string) => void;
  onChangeConfig: (patch: Partial<LiwanConfig>) => void;
  onChangeView: (patch: Partial<ViewState>) => void;
  onChangeBlueprintLayout: (layout: BlueprintLayout) => void;
  onChangeA11y: (patch: Partial<AccessibilitySettings>) => void;
  onSelectCamera: (preset: CameraPreset) => void;
  onExportGlb: () => void;
  onExportIfc: () => void;
  onExportBoqCsv: () => void;
  onExportDxf: () => void;
  onExportObj: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onCapturePng: () => void;
  onOpenBim: () => void;
  onOpenFloorPlan: () => void;
  onOpenA3Board: () => void;
  onOpenCompare: () => void;
  onOpenResearch: () => void;
  onOpenShortcuts: () => void;
  onSaveCustom: () => void;
  onLoadCustom: (cfg: LiwanConfig) => void;
  onDeleteCustom: (id: string) => void;
  onResetPreset: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  onUndo: () => void;
  onRedo: () => void;
}

function clampVal(val: number, min: number, max: number): number {
  if (Number.isNaN(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function ControlDock({
  lang,
  config,
  activePresetId,
  viewState,
  blueprintLayout,
  a11y,
  collapsed,
  savedModels,
  onToggleCollapse,
  onSelectPreset,
  onChangeConfig,
  onChangeView,
  onChangeBlueprintLayout,
  onChangeA11y,
  onSelectCamera,
  onExportGlb,
  onExportIfc,
  onExportBoqCsv,
  onExportDxf,
  onExportObj,
  onExportJson,
  onImportJson,
  onCapturePng,
  onOpenBim,
  onOpenFloorPlan,
  onOpenA3Board,
  onOpenCompare,
  onOpenResearch,
  onOpenShortcuts,
  onSaveCustom,
  onLoadCustom,
  onDeleteCustom,
  onResetPreset,
  canUndo,
  canRedo,
  undoCount,
  onUndo,
  onRedo,
}: ControlDockProps) {
  const [tab, setTab] = useState<DockTab>('view');
  const derived = deriveParametricSpecs(config);
  const copy = STUDIO_COPY[lang];
  const d = copy.dock;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJson(file);
      e.target.value = '';
    }
  };

  const formatHour = (h: number) => {
    const hrs = Math.floor(h);
    const mins = Math.round((h - hrs) * 60);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  };

  const segBtn = (active: boolean) =>
    `px-2.5 py-1.5 text-xs font-medium rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? 'bg-[#181b20] border-[#181b20] text-[#faf8f4]'
        : 'bg-white border-[#181b20]/14 text-[#424852] hover:border-[#181b20]/35 hover:text-[#181b20]'
    }`;

  const toggleBtn = (active: boolean) =>
    `px-2.5 py-1.5 text-xs font-medium rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? 'bg-[#b85d38]/12 border-[#b85d38] text-[#8d4021]'
        : 'bg-[#faf8f4] border-[#181b20]/14 text-[#585f6a] hover:border-[#181b20]/35 hover:text-[#181b20]'
    }`;

  const metricInputCls =
    'w-14 px-1.5 py-0.5 text-[11px] font-mono-tabular font-medium text-[#181b20] bg-white border border-[#181b20]/18 rounded-[2px] text-end focus:border-[#b85d38]';

  return (
    <div
      className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
      style={{ width: 'min(940px, calc(100% - 24px))' }}
    >
      {/* Clean Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className="pointer-events-auto flex items-center gap-2 px-4 py-1.5 bg-[#faf8f4]/96 border border-b-0 border-[#181b20]/14 rounded-t-[2px] text-[11px] font-medium text-[#3b4049] hover:text-[#181b20] hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0 studio-surface"
        title={d.toggleTooltip}
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{collapsed ? d.showControls : d.hideControls}</span>
        <span className="font-mono-tabular text-[10px] text-[#7a808a]">H</span>
      </button>

      {/* Architectural Light Studio Control Dock */}
      <div
        className={`pointer-events-auto w-full bg-[#faf8f4]/96 border border-[#181b20]/14 rounded-[2px] shadow-xl transition-transform duration-200 ease-out overflow-hidden studio-surface ${
          collapsed
            ? 'translate-y-[120%] max-h-0 border-transparent pointer-events-none'
            : 'translate-y-0'
        }`}
      >
        {/* Tab Bar */}
        <div
          className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#181b20]/10 overflow-x-auto studio-scroll"
          role="tablist"
          aria-label={d.tablistAria}
        >
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'presets', label: d.tabs.presets, icon: Landmark },
                { id: 'context', label: d.tabs.context, icon: Compass },
                { id: 'view', label: d.tabs.view, icon: CloudSun },
                { id: 'structure', label: d.tabs.structure, icon: Building2 },
                { id: 'facade', label: d.tabs.facade, icon: SlidersHorizontal },
                { id: 'display', label: d.tabs.display, icon: Eye },
                { id: 'export', label: d.tabs.export, icon: Download },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === id
                    ? 'bg-[#181b20] text-[#faf8f4]'
                    : 'text-[#555b65] hover:text-[#181b20] hover:bg-[#181b20]/6'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title={`${copy.viewport.undo} (Ctrl+Z)`}
              aria-label={copy.viewport.undo}
              className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-[2px] border border-[#181b20]/14 bg-white text-[#181b20] hover:border-[#b85d38] hover:text-[#b85d38] disabled:opacity-35 disabled:hover:border-[#181b20]/14 disabled:hover:text-[#181b20] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{copy.viewport.undo}</span>
              {undoCount > 0 && (
                <span className="font-mono-tabular text-[10px] text-[#7a808a]">({undoCount})</span>
              )}
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title={`${copy.viewport.redo} (Ctrl+Y)`}
              aria-label={copy.viewport.redo}
              className="flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-[2px] border border-[#181b20]/14 bg-white text-[#181b20] hover:border-[#b85d38] hover:text-[#b85d38] disabled:opacity-35 disabled:hover:border-[#181b20]/14 disabled:hover:text-[#181b20] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{copy.viewport.redo}</span>
            </button>
            <button
              type="button"
              onClick={onResetPreset}
              className="flex items-center gap-1 px-2 py-1 text-xs text-[#636973] hover:text-[#181b20] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{d.reset}</span>
            </button>
          </div>
        </div>

        {/* Active Panel */}
        <div className="p-4 max-h-[240px] overflow-y-auto studio-scroll">
          {tab === 'presets' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {HISTORICAL_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  const title = lang === 'he' ? preset.config.nameHe : preset.config.nameEn;
                  const city = lang === 'he' ? preset.config.cityHe : preset.config.cityEn;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectPreset(preset.id)}
                      className={`text-start p-2.5 rounded-[2px] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#b85d38]/10 border-[#b85d38] text-[#181b20]'
                          : 'bg-white border-[#181b20]/12 text-[#3a3f48] hover:border-[#181b20]/30'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{title}</div>
                      <div className="text-[11px] text-[#6a707a] mt-0.5 truncate">
                        {city} · <span className="font-mono-tabular">{preset.figureRef}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
              {(() => {
                const current = HISTORICAL_PRESETS.find((p) => p.id === activePresetId);
                if (!current) return null;
                return (
                  <p className="text-xs text-[#545a64] leading-relaxed">
                    {lang === 'he' ? current.summaryHe : current.summaryEn}
                  </p>
                );
              })()}
            </div>
          )}

          {tab === 'structure' && (
            <div className="space-y-3">
              {/* Live Parametric Rhythm Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#181b20]/10 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-[#545a64] font-mono-tabular">
                  <span className="text-[#181b20] font-sans font-semibold">
                    {d.massing.liveAdaptation}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{d.massing.centralArches(derived.centralArchCount)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {derived.leftFrontWindows === derived.rightFrontWindows
                      ? d.massing.windowsPerWing(derived.leftFrontWindows)
                      : d.massing.asymmetricWindows(
                          derived.leftFrontWindows,
                          derived.rightFrontWindows,
                        )}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{d.massing.flankingRooms(derived.effectiveRoomsPerWing * 2)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{d.massing.totalHeight(derived.totalHeight.toFixed(1))}</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={config.lockProportions}
                    onClick={() => onChangeConfig({ lockProportions: !config.lockProportions })}
                    className={toggleBtn(config.lockProportions)}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {config.lockProportions ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        <Unlock className="w-3 h-3" />
                      )}
                      {config.lockProportions
                        ? d.massing.lockProportionsOn
                        : d.massing.lockProportionsOff}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ autoParametric: !config.autoParametric })}
                    className={toggleBtn(config.autoParametric)}
                  >
                    {config.autoParametric ? d.massing.autoAdaptOn : d.massing.autoAdaptManual}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeView({ showStretchHandles: !viewState.showStretchHandles })
                    }
                    className={toggleBtn(viewState.showStretchHandles)}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Move className="w-3 h-3" />
                      {d.massing.dimensionRails}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                {/* Typology selectors */}
                <div className="md:col-span-6 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="space-y-1">
                      <div className="text-[11px] text-[#666c76]">{d.massing.stories}</div>
                      <div className="flex gap-1">
                        {([1, 2, 3] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => onChangeConfig({ stories: s })}
                            className={segBtn(config.stories === s)}
                          >
                            {d.massing.storyLabel(s)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] text-[#666c76]">{d.massing.topography}</div>
                      <div className="flex gap-1">
                        {(['flat', 'hillside', 'coastal-cliff'] as SiteTopography[]).map((id) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onChangeConfig({ topography: id })}
                            className={segBtn(config.topography === id)}
                          >
                            {copy.topographies[id].short}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="space-y-1">
                      <div className="text-[11px] text-[#666c76]">{d.massing.entryPattern}</div>
                      <div className="flex gap-1">
                        {(['rear-direct', 'side-corridor', 'dual-side'] as EntryPattern[]).map(
                          (id) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => onChangeConfig({ entryPattern: id })}
                              className={segBtn(config.entryPattern === id)}
                            >
                              {copy.entryPatterns[id]}
                            </button>
                          ),
                        )}
                      </div>
                    </div>

                    {!config.autoParametric && (
                      <div className="space-y-1">
                        <div className="text-[11px] text-[#666c76]">{d.massing.roomsPerWing}</div>
                        <div className="flex gap-1">
                          {([2, 3, 4] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => onChangeConfig({ roomsPerWing: r })}
                              className={segBtn(config.roomsPerWing === r)}
                            >
                              {r} × 2
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Precision Metric Sliders + Proportional Uniform Scale + CAD Inputs */}
                <div className="md:col-span-6 grid grid-cols-2 gap-x-5 gap-y-2.5">
                  {(() => {
                    const basePreset =
                      HISTORICAL_PRESETS.find((p) => p.id === activePresetId)?.config ??
                      HISTORICAL_PRESETS[0].config;
                    const currentScale = clampVal(
                      Math.round(((config.width / basePreset.width + config.depth / basePreset.depth) * 0.5) * 100),
                      70,
                      145,
                    );
                    const applyUniformScale = (pct: number) => {
                      const f = pct / 100;
                      onChangeConfig({
                        width: Math.round(clampVal(basePreset.width * f, 9.6, 22.0) * 10) / 10,
                        depth: Math.round(clampVal(basePreset.depth * f, 8.6, 19.0) * 10) / 10,
                        floorHeight:
                          Math.round(clampVal(basePreset.floorHeight * (1 + (f - 1) * 0.45), 3.2, 4.6) * 10) / 10,
                      });
                    };
                    return (
                      <label className="col-span-2 space-y-1 block pb-1 border-b border-[#181b20]/8">
                        <div className="flex justify-between text-[11px] text-[#5c626c]">
                          <span className="font-medium text-[#181b20]">{d.massing.uniformScale}</span>
                          <span className="font-mono-tabular font-semibold text-[#b85d38]" dir="ltr">
                            {currentScale}%
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label={d.massing.uniformScale}
                          min={70}
                          max={145}
                          step={1}
                          value={currentScale}
                          onChange={(e) => applyUniformScale(parseInt(e.target.value, 10))}
                          className="studio-slider w-full"
                        />
                      </label>
                    );
                  })()}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#5c626c]">
                      <label htmlFor="metric-width">{d.massing.width}</label>
                      <div className="flex items-center gap-1" dir="ltr">
                        <input
                          id="metric-width"
                          type="number"
                          min={9.6}
                          max={22.0}
                          step={0.2}
                          value={Number(config.width.toFixed(1))}
                          onChange={(e) =>
                            onChangeConfig({
                              width: clampVal(parseFloat(e.target.value), 9.6, 22.0),
                            })
                          }
                          className={metricInputCls}
                        />
                        <span className="font-mono-tabular text-[10px] text-[#6e747e]">m</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label={d.massing.width}
                      min={9.6}
                      max={22.0}
                      step={0.2}
                      value={config.width}
                      onChange={(e) => onChangeConfig({ width: parseFloat(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#5c626c]">
                      <label htmlFor="metric-depth">{d.massing.depth}</label>
                      <div className="flex items-center gap-1" dir="ltr">
                        <input
                          id="metric-depth"
                          type="number"
                          min={8.6}
                          max={19.0}
                          step={0.2}
                          value={Number(config.depth.toFixed(1))}
                          onChange={(e) =>
                            onChangeConfig({
                              depth: clampVal(parseFloat(e.target.value), 8.6, 19.0),
                            })
                          }
                          className={metricInputCls}
                        />
                        <span className="font-mono-tabular text-[10px] text-[#6e747e]">m</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label={d.massing.depth}
                      min={8.6}
                      max={19.0}
                      step={0.2}
                      value={config.depth}
                      onChange={(e) => onChangeConfig({ depth: parseFloat(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#5c626c]">
                      <label htmlFor="metric-height">{d.massing.floorHeight}</label>
                      <div className="flex items-center gap-1" dir="ltr">
                        <input
                          id="metric-height"
                          type="number"
                          min={3.2}
                          max={4.6}
                          step={0.1}
                          value={Number(config.floorHeight.toFixed(1))}
                          onChange={(e) =>
                            onChangeConfig({
                              floorHeight: clampVal(parseFloat(e.target.value), 3.2, 4.6),
                            })
                          }
                          className={metricInputCls}
                        />
                        <span className="font-mono-tabular text-[10px] text-[#6e747e]">m</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label={d.massing.floorHeight}
                      min={3.2}
                      max={4.6}
                      step={0.1}
                      value={config.floorHeight}
                      onChange={(e) => onChangeConfig({ floorHeight: parseFloat(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>

                  <label className="space-y-1.5 block">
                    <div className="flex justify-between text-[11px] text-[#5c626c]">
                      <span>{d.massing.liwanRatio}</span>
                      <span className="font-mono-tabular font-medium text-[#181b20]" dir="ltr">
                        {Math.round(config.liwanWidthRatio * 100)}% ({derived.liwanWidth.toFixed(1)}m)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.24}
                      max={0.48}
                      step={0.01}
                      value={config.liwanWidthRatio}
                      onChange={(e) =>
                        onChangeConfig({ liwanWidthRatio: parseFloat(e.target.value) })
                      }
                      className="studio-slider w-full"
                    />
                  </label>

                  {/* Parametric Material / Stone Wall Thickness (drives 3D walls, footings, 2D plan & BIM) */}
                  <div className="col-span-2 space-y-1.5 pt-1 border-t border-[#181b20]/8">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#5c626c]">
                      <label htmlFor="metric-wall-thickness" className="font-medium text-[#181b20]">
                        {d.massing.wallThickness}
                      </label>
                      <div className="flex items-center gap-1" dir="ltr">
                        <input
                          id="metric-wall-thickness"
                          type="number"
                          min={0.35}
                          max={1.1}
                          step={0.05}
                          value={Number((config.wallThickness ?? 0.65).toFixed(2))}
                          onChange={(e) =>
                            onChangeConfig({
                              wallThickness: clampVal(parseFloat(e.target.value), 0.35, 1.1),
                            })
                          }
                          className={metricInputCls}
                        />
                        <span className="font-mono-tabular text-[10px] text-[#6e747e]">m</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label={d.massing.wallThickness}
                      min={0.35}
                      max={1.1}
                      step={0.05}
                      value={config.wallThickness ?? 0.65}
                      onChange={(e) =>
                        onChangeConfig({ wallThickness: parseFloat(e.target.value) })
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'facade' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <div className="text-[11px] text-[#666c76]">{d.facade.aperture}</div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      ['triple-arch', 'double-arch', 'jerusalem-door', 'open-portico'] as OpeningStyle[]
                    ).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeConfig({ openingStyle: id })}
                        className={segBtn(config.openingStyle === id)}
                      >
                        {copy.openings[id]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] text-[#666c76]">{d.facade.roofSystem}</div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        'marseilles-hip',
                        'marseilles-gable',
                        'jerusalem-domes',
                        'flat-alali',
                      ] as RoofStyle[]
                    ).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeConfig({ roofStyle: id })}
                        className={segBtn(config.roofStyle === id)}
                      >
                        {copy.roofs[id]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] text-[#666c76]">{d.facade.masonry}</div>
                  <div className="flex flex-wrap gap-1">
                    {(['ablaq-rose', 'jerusalem-gold', 'coastal-kurkar'] as StoneFinish[]).map(
                      (id) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onChangeConfig({ stoneFinish: id })}
                          className={segBtn(config.stoneFinish === id)}
                        >
                          {copy.stones[id]}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#181b20]/10">
                <span className="text-[11px] text-[#666c76] me-1">{d.facade.elements}</span>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ hasBalcony: !config.hasBalcony })}
                  className={toggleBtn(config.hasBalcony)}
                >
                  {d.facade.balcony}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ hasExternalStairs: !config.hasExternalStairs })}
                  className={toggleBtn(config.hasExternalStairs)}
                >
                  {d.facade.externalStairs}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ hasPorticoColumns: !config.hasPorticoColumns })}
                  className={toggleBtn(config.hasPorticoColumns)}
                >
                  {d.facade.portico}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ hasGroundRiwaq: !config.hasGroundRiwaq })}
                  className={toggleBtn(config.hasGroundRiwaq)}
                >
                  {d.facade.groundRiwaq}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ hasCourtyardTabun: !config.hasCourtyardTabun })}
                  className={toggleBtn(config.hasCourtyardTabun)}
                >
                  {d.facade.tabun}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ hasInteriorDiwan: !config.hasInteriorDiwan })}
                  className={toggleBtn(config.hasInteriorDiwan)}
                >
                  {d.facade.diwan}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ asymmetricWindows: !config.asymmetricWindows })}
                  className={toggleBtn(config.asymmetricWindows)}
                >
                  {d.facade.asymmetric}
                </button>
              </div>
            </div>
          )}

          {tab === 'context' && (
            <div className="space-y-3">
              {/* Geographic Region & Biome Selector */}
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#666c76]">{d.site.settingHeading}</div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(
                    [
                      'galilee-jerusalem',
                      'coastal-sea',
                      'citrus-orchard',
                      'old-city',
                      'open-field',
                    ] as EnvironmentSetting[]
                  ).map((id) => {
                    const active = config.environment === id;
                    const item = copy.environments[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeConfig({ environment: id })}
                        className={`text-start p-2.5 rounded-[2px] border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#b85d38]/10 border-[#b85d38] text-[#181b20]'
                            : 'bg-white border-[#181b20]/12 text-[#3a3f48] hover:border-[#181b20]/30'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{item.title}</div>
                        <div className="text-[10px] text-[#6a707a] mt-0.5 leading-snug">
                          {item.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Historical Era ("Then & Today") + Bustan, Groves & Water Features */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#181b20]/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#666c76] flex items-center gap-1 me-0.5">
                    <History className="w-3.5 h-3.5 text-[#b85d38]" />
                    {d.site.eraLabel}
                  </span>
                  {(['then', 'today'] as EraMode[]).map((era) => {
                    const active = config.eraMode === era;
                    const item = copy.eras[era];
                    return (
                      <button
                        key={era}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeConfig({ eraMode: era })}
                        title={item.sub}
                        className={segBtn(active)}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {era === 'today' && <Sparkles className="w-3 h-3" />}
                          {item.title}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#666c76] me-0.5">
                    {d.site.landscapeFeatures}
                  </span>
                  <button
                    type="button"
                    aria-pressed={config.hasVegetableGarden}
                    onClick={() =>
                      onChangeConfig({ hasVegetableGarden: !config.hasVegetableGarden })
                    }
                    className={toggleBtn(config.hasVegetableGarden)}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Sprout className="w-3.5 h-3.5" />
                      {d.site.vegetableGarden}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={config.hasOrchardGroves}
                    onClick={() =>
                      onChangeConfig({ hasOrchardGroves: !config.hasOrchardGroves })
                    }
                    className={toggleBtn(config.hasOrchardGroves)}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Trees className="w-3.5 h-3.5" />
                      {d.site.orchardGroves}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={config.hasStream}
                    onClick={() => onChangeConfig({ hasStream: !config.hasStream })}
                    className={toggleBtn(config.hasStream)}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Waves className="w-3.5 h-3.5" />
                      {d.site.stream}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={config.hasWellAndCistern}
                    onClick={() =>
                      onChangeConfig({ hasWellAndCistern: !config.hasWellAndCistern })
                    }
                    className={toggleBtn(config.hasWellAndCistern)}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="w-3.5 h-3.5" />
                      {d.site.wellCistern}
                    </span>
                  </button>
                </div>
              </div>

              {/* Topography & Living Scene Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#181b20]/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#666c76] me-1">{d.site.topographyLabel}</span>
                  {(['flat', 'hillside', 'coastal-cliff'] as SiteTopography[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeConfig({ topography: id })}
                      className={segBtn(config.topography === id)}
                    >
                      {copy.topographies[id].full}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeConfig({ showLife: !config.showLife })}
                    className={toggleBtn(config.showLife)}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      {config.showLife ? d.site.livingSceneOn : d.site.livingSceneOff}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCamera('courtyard')}
                    className={segBtn(false)}
                  >
                    {d.site.viewCourtyard}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'view' && (
            <div className="space-y-3">
              {/* Top Row: Day-Cycle Timelapse Runner + Solar Time + Weather + Season */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeView({ sunPlaying: !viewState.sunPlaying })}
                      aria-pressed={viewState.sunPlaying}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-[2px] border transition-colors cursor-pointer whitespace-nowrap ${
                        viewState.sunPlaying
                          ? 'bg-[#b85d38] border-[#b85d38] text-[#faf8f4]'
                          : 'bg-[#181b20] border-[#181b20] text-[#faf8f4] hover:bg-[#b85d38] hover:border-[#b85d38]'
                      }`}
                    >
                      {viewState.sunPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      <span>{viewState.sunPlaying ? d.sunView.pauseDay : d.sunView.playDay}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      {([1, 2, 4] as const).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => onChangeView({ sunSpeed: sp })}
                          className={segBtn(viewState.sunSpeed === sp)}
                        >
                          {sp}×
                        </button>
                      ))}
                      <span className="font-mono-tabular text-xs font-semibold text-[#181b20] ms-1">
                        {formatHour(viewState.sunHour)}
                      </span>
                    </div>
                  </div>

                  <input
                    type="range"
                    aria-label={d.sunView.solarTime}
                    min={5.8}
                    max={19.8}
                    step={0.1}
                    value={viewState.sunHour}
                    onChange={(e) =>
                      onChangeView({ sunHour: parseFloat(e.target.value), sunPlaying: false })
                    }
                    className="studio-slider w-full"
                  />

                  <div className="flex flex-wrap gap-1">
                    {[
                      { label: d.sunView.timePresets.dawn, h: 6.7 },
                      { label: d.sunView.timePresets.morning, h: 10.6 },
                      { label: d.sunView.timePresets.noon, h: 13.0 },
                      { label: d.sunView.timePresets.golden, h: 17.6 },
                      { label: d.sunView.timePresets.dusk, h: 19.3 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onChangeView({ sunHour: preset.h, sunPlaying: false })}
                        className={segBtn(Math.abs(viewState.sunHour - preset.h) < 0.35)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-7 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#666c76] me-1">{d.sunView.weather}</span>
                    {(
                      [
                        'clear',
                        'partly-cloudy',
                        'overcast',
                        'rainy',
                        'hail',
                        'snow',
                        'hamsin',
                      ] as WeatherCondition[]
                    ).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeView({ weather: id })}
                        className={segBtn(viewState.weather === id)}
                      >
                        {copy.weathers[id]}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#666c76] me-1">{d.sunView.season}</span>
                    {(['spring', 'summer', 'autumn', 'winter'] as SunSeason[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeView({ sunSeason: id })}
                        className={segBtn(viewState.sunSeason === id)}
                      >
                        {copy.seasons[id]}
                      </button>
                    ))}
                  </div>

                  {/* Bioclimatic, Subsurface Foundations, 3D Dimensions & Live Move Overlays */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      aria-pressed={viewState.showFoundations}
                      onClick={() =>
                        onChangeView({ showFoundations: !viewState.showFoundations })
                      }
                      className={toggleBtn(viewState.showFoundations)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        {d.sunView.foundations3d}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewState.show3dDimensions}
                      onClick={() =>
                        onChangeView({ show3dDimensions: !viewState.show3dDimensions })
                      }
                      className={toggleBtn(viewState.show3dDimensions)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Maximize2 className="w-3.5 h-3.5" />
                        {d.sunView.dims3d}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewState.showRoomLabels}
                      onClick={() =>
                        onChangeView({ showRoomLabels: !viewState.showRoomLabels })
                      }
                      className={toggleBtn(viewState.showRoomLabels)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5" />
                        {d.sunView.roomLabels}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewState.pauseMotion}
                      onClick={() => onChangeView({ pauseMotion: !viewState.pauseMotion })}
                      className={toggleBtn(viewState.pauseMotion)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Snowflake className="w-3.5 h-3.5" />
                        {viewState.pauseMotion ? d.sunView.resumeMotion : d.sunView.pauseMotion} (K)
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewState.moveObjectsMode}
                      onClick={() =>
                        onChangeView({
                          moveObjectsMode: !viewState.moveObjectsMode,
                          measureMode: false,
                        })
                      }
                      className={toggleBtn(viewState.moveObjectsMode)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Hand className="w-3.5 h-3.5" />
                        {d.sunView.moveObjects}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewState.lockCamera}
                      onClick={() => onChangeView({ lockCamera: !viewState.lockCamera })}
                      className={toggleBtn(viewState.lockCamera)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {viewState.lockCamera ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5" />
                        )}
                        {viewState.lockCamera ? d.sunView.unlockCamera : d.sunView.lockCamera} (L)
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewState.showSunPath}
                      onClick={() => onChangeView({ showSunPath: !viewState.showSunPath })}
                      className={toggleBtn(viewState.showSunPath)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Orbit className="w-3.5 h-3.5" />
                        {d.sunView.sunPath3d}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewState.showAirflow}
                      onClick={() => onChangeView({ showAirflow: !viewState.showAirflow })}
                      className={toggleBtn(viewState.showAirflow)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Wind className="w-3.5 h-3.5" />
                        {d.sunView.airflow3d}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewState.measureMode}
                      onClick={() =>
                        onChangeView({
                          measureMode: !viewState.measureMode,
                          moveObjectsMode: false,
                        })
                      }
                      className={toggleBtn(viewState.measureMode)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Ruler className="w-3.5 h-3.5" />
                        {d.sunView.measure3d} (M)
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Middle Row: Live 3D Architectural Section Plane Slicer (Building + Ground & Foundations) */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2.5 border-t border-[#181b20]/10 items-center">
                <div className="md:col-span-6 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#666c76] flex items-center gap-1 me-0.5">
                    <Scissors className="w-3.5 h-3.5 text-[#b85d38]" />
                    {d.sunView.sectionSlicer}
                  </span>
                  {(['off', 'horizontal', 'longitudinal', 'transverse'] as SectionPlaneAxis[]).map(
                    (axis) => (
                      <button
                        key={axis}
                        type="button"
                        onClick={() => onChangeView({ sectionPlaneAxis: axis })}
                        className={segBtn(viewState.sectionPlaneAxis === axis)}
                      >
                        {copy.sectionPlanes[axis]}
                      </button>
                    ),
                  )}
                  {viewState.sectionPlaneAxis !== 'off' && (
                    <button
                      type="button"
                      aria-pressed={viewState.sectionPlaneFlipped}
                      onClick={() =>
                        onChangeView({ sectionPlaneFlipped: !viewState.sectionPlaneFlipped })
                      }
                      className={toggleBtn(viewState.sectionPlaneFlipped)}
                    >
                      <span className="inline-flex items-center gap-1">
                        <ArrowLeftRight className="w-3 h-3" />
                        {d.sunView.flipSection}
                      </span>
                    </button>
                  )}
                </div>

                <div className="md:col-span-6 flex flex-wrap items-center gap-2.5">
                  {viewState.sectionPlaneAxis !== 'off' ? (
                    (() => {
                      const topY = derived.totalHeight + 2.6;
                      const minY = -4.2;
                      let metricLabel = '';
                      if (viewState.sectionPlaneAxis === 'horizontal') {
                        const cutY = minY + (topY - minY) * viewState.sectionPlanePos;
                        metricLabel = `Y = ${cutY >= 0 ? '+' : ''}${cutY.toFixed(2)} m`;
                      } else if (viewState.sectionPlaneAxis === 'longitudinal') {
                        const halfD = config.depth * 0.5 + 8.5;
                        const cutZ = -halfD + halfD * 2 * viewState.sectionPlanePos;
                        metricLabel = `Z = ${cutZ >= 0 ? '+' : ''}${cutZ.toFixed(2)} m`;
                      } else {
                        const halfW = config.width * 0.5 + 8.5;
                        const cutX = -halfW + halfW * 2 * viewState.sectionPlanePos;
                        metricLabel = `X = ${cutX >= 0 ? '+' : ''}${cutX.toFixed(2)} m`;
                      }
                      const setHorizontalElevation = (targetY: number) => {
                        const norm = clampVal((targetY - minY) / (topY - minY), 0.02, 0.98);
                        onChangeView({ sectionPlanePos: Math.round(norm * 100) / 100 });
                      };
                      return (
                        <div className="flex-1 min-w-[200px] space-y-1.5">
                          <label className="space-y-1 block">
                            <div className="flex justify-between text-[11px] text-[#5c626c]">
                              <span>{d.sunView.sliceHeight}</span>
                              <span
                                className="font-mono-tabular font-semibold text-[#b85d38]"
                                dir="ltr"
                              >
                                {metricLabel}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.02}
                              max={0.98}
                              step={0.01}
                              value={viewState.sectionPlanePos}
                              onChange={(e) =>
                                onChangeView({ sectionPlanePos: parseFloat(e.target.value) })
                              }
                              className="studio-slider w-full"
                            />
                          </label>
                          {viewState.sectionPlaneAxis === 'horizontal' && (
                            <div className="flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setHorizontalElevation(-1.8)}
                                className="px-2 py-0.5 text-[10px] font-medium rounded-[2px] border border-[#181b20]/14 bg-white text-[#424852] hover:border-[#b85d38] hover:text-[#b85d38] cursor-pointer"
                              >
                                {d.sunView.cutPresetFootings}
                              </button>
                              <button
                                type="button"
                                onClick={() => setHorizontalElevation(0)}
                                className="px-2 py-0.5 text-[10px] font-medium rounded-[2px] border border-[#181b20]/14 bg-white text-[#424852] hover:border-[#b85d38] hover:text-[#b85d38] cursor-pointer"
                              >
                                {d.sunView.cutPresetGround}
                              </button>
                              <button
                                type="button"
                                onClick={() => setHorizontalElevation(1.5)}
                                className="px-2 py-0.5 text-[10px] font-medium rounded-[2px] border border-[#181b20]/14 bg-white text-[#424852] hover:border-[#b85d38] hover:text-[#b85d38] cursor-pointer"
                              >
                                {d.sunView.cutPresetFloor}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-[#666c76]">{d.sunView.projection}</span>
                      {(['perspective', 'orthographic'] as CameraProjection[]).map((proj) => (
                        <button
                          key={proj}
                          type="button"
                          onClick={() => onChangeView({ projection: proj })}
                          className={segBtn(viewState.projection === proj)}
                        >
                          {copy.viewport.projection[proj]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Row: Exploded View, Cutaway Presets & Camera Presets */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2.5 border-t border-[#181b20]/10 items-center">
                <div className="md:col-span-3">
                  <label className="space-y-1 block">
                    <div className="flex justify-between text-[11px] text-[#5c626c]">
                      <span>{d.sunView.exploded}</span>
                      <span className="font-mono-tabular font-medium text-[#181b20]">
                        {Math.round(viewState.exploded * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={viewState.exploded}
                      onChange={(e) => onChangeView({ exploded: parseFloat(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </label>
                </div>

                <div className="md:col-span-9 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#666c76]">{d.sunView.cutaway}</span>
                  {(['full', 'no-roof', 'section-z', 'floor-cut'] as CutawayMode[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeView({ cutaway: id })}
                      className={segBtn(viewState.cutaway === id)}
                    >
                      {copy.cutaways[id]}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => onChangeView({ showWireframe: !viewState.showWireframe })}
                    className={toggleBtn(viewState.showWireframe)}
                  >
                    {d.sunView.edges}
                  </button>

                  <span className="text-[11px] text-[#666c76] flex items-center gap-1 ms-1">
                    <Camera className="w-3 h-3" />
                  </span>
                  {(
                    ['hero', 'wide', 'cutaway', 'facade', 'plan', 'interior', 'courtyard'] as CameraPreset[]
                  ).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectCamera(id)}
                      className={segBtn(viewState.cameraPreset === id)}
                    >
                      {copy.cameras[id]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'display' && (
            <div className="space-y-3">
              {/* Row 1: 7 Full Architectural & Artistic 3D Graphic Styles */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#666c76]">
                  <span>{d.display.styleHeading}</span>
                  <span className="font-mono-tabular">{d.display.styleInspired}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5">
                  {(
                    [
                      { id: 'realistic', swatches: ['#d4be98', '#b85d38', '#4f82b8'] },
                      { id: 'storybook-painted', swatches: ['#e8964c', '#5e9c58', '#3c86c4'] },
                      { id: 'watercolor-soft', swatches: ['#f4eee2', '#d7a98d', '#8fb2a4'] },
                      { id: 'cinematic-dusk', swatches: ['#172445', '#d97648', '#ffcf73'] },
                      { id: 'clay-maquette', swatches: ['#ebe6dc', '#cbc3b4', '#8f8779'] },
                      { id: 'architectural-pen', swatches: ['#faf8f3', '#d9d5cc', '#181b20'] },
                      { id: 'blueprint-cad', swatches: ['#10243d', '#1c4a78', '#a8e2ff'] },
                    ] as Array<{ id: RenderStyle; swatches: [string, string, string] }>
                  ).map(({ id, swatches }) => {
                    const active = viewState.renderStyle === id;
                    const item = copy.renderStyles[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeView({ renderStyle: id })}
                        className={`text-start p-2 rounded-[2px] border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#b85d38]/10 border-[#b85d38] text-[#181b20]'
                            : 'bg-white border-[#181b20]/12 text-[#3a3f48] hover:border-[#181b20]/30'
                        }`}
                      >
                        <div className="flex items-center gap-1 mb-1">
                          {swatches.map((hex) => (
                            <span
                              key={hex}
                              className="w-2.5 h-2.5 rounded-[1px] border border-black/15 shrink-0"
                              style={{ backgroundColor: hex }}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <div className="text-[11px] font-semibold leading-tight truncate">
                          {item.title}
                        </div>
                        <div className="text-[10px] text-[#6a707a] mt-0.5 leading-snug line-clamp-2">
                          {item.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: Live 2D Drawings Workspace + Graphics Quality */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#181b20]/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#666c76] flex items-center gap-1 me-0.5">
                    <PanelRight className="w-3.5 h-3.5" />
                    {d.display.drawingsLabel}
                  </span>
                  {(['hidden', 'split', 'modal'] as BlueprintLayout[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={blueprintLayout === id}
                      onClick={() => onChangeBlueprintLayout(id)}
                      className={segBtn(blueprintLayout === id)}
                    >
                      {copy.blueprintLayouts[id]}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#666c76] me-0.5">{d.display.qualityLabel}</span>
                  {(['high', 'standard', 'eco'] as GraphicsQuality[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={viewState.graphicsQuality === id}
                      onClick={() => onChangeView({ graphicsQuality: id })}
                      className={segBtn(viewState.graphicsQuality === id)}
                    >
                      {copy.qualities[id]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 3: Ergonomics & Accessibility */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#181b20]/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#666c76] flex items-center gap-1 me-0.5">
                    <Accessibility className="w-3.5 h-3.5 text-[#b85d38]" />
                    {d.display.a11yLabel}
                  </span>
                  <button
                    type="button"
                    aria-pressed={a11y.highContrast}
                    onClick={() => onChangeA11y({ highContrast: !a11y.highContrast })}
                    className={toggleBtn(a11y.highContrast)}
                  >
                    {d.display.highContrast}
                  </button>
                  <button
                    type="button"
                    aria-pressed={a11y.largeText}
                    onClick={() => onChangeA11y({ largeText: !a11y.largeText })}
                    className={toggleBtn(a11y.largeText)}
                  >
                    {d.display.largeText}
                  </button>
                  <button
                    type="button"
                    aria-pressed={a11y.reducedMotion}
                    onClick={() => onChangeA11y({ reducedMotion: !a11y.reducedMotion })}
                    className={toggleBtn(a11y.reducedMotion)}
                  >
                    {d.display.reducedMotion}
                  </button>
                </div>

                <button type="button" onClick={onOpenShortcuts} className={segBtn(false)}>
                  <span className="inline-flex items-center gap-1.5">
                    <Keyboard className="w-3.5 h-3.5" />
                    {d.display.keyboardBtn}
                  </span>
                </button>
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onExportGlb}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-[2px] bg-[#181b20] text-[#faf8f4] hover:bg-[#b85d38] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{d.exportTab.exportGlb}</span>
                </button>
                <button
                  type="button"
                  onClick={onExportIfc}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-[2px] bg-[#1d5e75] text-[#faf8f4] hover:bg-[#144759] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{d.exportTab.exportIfc}</span>
                </button>
                <button type="button" onClick={onOpenBim} className={toggleBtn(true)}>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    {d.exportTab.bimInspector}
                  </span>
                </button>
                <button type="button" onClick={onExportBoqCsv} className={segBtn(false)}>
                  <span className="inline-flex items-center gap-1.5">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    {d.exportTab.exportBoq}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onExportDxf}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[2px] bg-[#2a6f82] text-[#faf8f4] hover:bg-[#1f5666] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{d.exportTab.exportDxf}</span>
                </button>
                <button
                  type="button"
                  onClick={onExportObj}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[2px] bg-[#8d4021] text-[#faf8f4] hover:bg-[#b85d38] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{d.exportTab.exportObj}</span>
                </button>
                <button type="button" onClick={onCapturePng} className={segBtn(false)}>
                  <span className="flex items-center gap-1.5">
                    <FileImage className="w-3.5 h-3.5" />
                    {d.exportTab.snapshotPng}
                  </span>
                </button>
                <button type="button" onClick={onExportJson} className={segBtn(false)}>
                  <span className="flex items-center gap-1.5">
                    <FileCode2 className="w-3.5 h-3.5" />
                    {d.exportTab.saveJson}
                  </span>
                </button>
                <label className={`${segBtn(false)} inline-flex items-center gap-1.5`}>
                  <Upload className="w-3.5 h-3.5" />
                  <span>{d.exportTab.importJson}</span>
                  <input
                    type="file"
                    accept="application/json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                <button type="button" onClick={onSaveCustom} className={segBtn(false)}>
                  <span className="flex items-center gap-1.5">
                    <Save className="w-3.5 h-3.5" />
                    {d.exportTab.savePreset}
                  </span>
                </button>
                <button type="button" onClick={onOpenA3Board} className={toggleBtn(true)}>
                  <span className="inline-flex items-center gap-1.5">
                    <Printer className="w-3.5 h-3.5" />
                    {d.exportTab.a3Board}
                  </span>
                </button>
                <button type="button" onClick={onOpenCompare} className={segBtn(false)}>
                  <span className="inline-flex items-center gap-1.5">
                    <Columns2 className="w-3.5 h-3.5" />
                    {d.exportTab.compareOptions}
                  </span>
                </button>
                <button type="button" onClick={onOpenFloorPlan} className={toggleBtn(false)}>
                  {d.exportTab.floorPlanSvg}
                </button>
                <button type="button" onClick={onOpenResearch} className={toggleBtn(false)}>
                  {d.exportTab.referencePaper}
                </button>
              </div>

              {savedModels.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#181b20]/10">
                  <span className="text-[11px] text-[#666c76]">{d.exportTab.savedModels}</span>
                  {savedModels.map((m) => (
                    <div
                      key={m.id}
                      className="inline-flex items-center bg-white border border-[#181b20]/14 rounded-[2px] text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => onLoadCustom(m)}
                        className="px-2.5 py-1 text-[#262a31] hover:text-[#b85d38] cursor-pointer"
                      >
                        {lang === 'he' ? m.nameHe : m.nameEn}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustom(m.id)}
                        className="px-1.5 py-1 text-[#7a808a] hover:text-[#b9382c] border-s border-[#181b20]/12 cursor-pointer"
                        aria-label={d.exportTab.deleteSavedAria}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
