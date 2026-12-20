import { useState } from 'react';
import { Camera, Columns2, X } from 'lucide-react';
import { STUDIO_COPY } from '../data/i18n';
import { deriveParametricSpecs } from '../three/parametricRules';
import type { DesignSnapshot, Language } from '../types/liwan';

interface CompareModalProps {
  lang: Language;
  slotA: DesignSnapshot | null;
  slotB: DesignSnapshot | null;
  onCaptureSlot: (slot: 'A' | 'B') => void;
  onClose: () => void;
}

export function CompareModal({
  lang,
  slotA,
  slotB,
  onCaptureSlot,
  onClose,
}: CompareModalProps) {
  const [wipePercent, setWipePercent] = useState(50);
  const copy = STUDIO_COPY[lang];
  const t = copy.tools;

  const derivedA = slotA ? deriveParametricSpecs(slotA.config) : null;
  const derivedB = slotB ? deriveParametricSpecs(slotB.config) : null;

  const formatArea = (snap: DesignSnapshot | null) =>
    snap ? Math.round(snap.config.width * snap.config.depth * snap.config.stories) : null;

  const areaA = formatArea(slotA);
  const areaB = formatArea(slotB);

  const diffRows = [
    {
      label: copy.drawings.schedule.grossArea,
      a: areaA !== null ? `${areaA} m²` : '—',
      b: areaB !== null ? `${areaB} m²` : '—',
      changed: areaA !== null && areaB !== null && areaA !== areaB,
    },
    {
      label: `${copy.dock.massing.width} × ${copy.dock.massing.depth}`,
      a: slotA ? `${slotA.config.width.toFixed(1)} × ${slotA.config.depth.toFixed(1)} m` : '—',
      b: slotB ? `${slotB.config.width.toFixed(1)} × ${slotB.config.depth.toFixed(1)} m` : '—',
      changed:
        !!slotA &&
        !!slotB &&
        (slotA.config.width !== slotB.config.width || slotA.config.depth !== slotB.config.depth),
    },
    {
      label: copy.dock.massing.stories,
      a: slotA ? copy.dock.massing.storyLabel(slotA.config.stories) : '—',
      b: slotB ? copy.dock.massing.storyLabel(slotB.config.stories) : '—',
      changed: !!slotA && !!slotB && slotA.config.stories !== slotB.config.stories,
    },
    {
      label: copy.drawings.schedule.facadeRhythm,
      a: derivedA
        ? `${derivedA.centralArchCount} · ${derivedA.leftFrontWindows}L/${derivedA.rightFrontWindows}R`
        : '—',
      b: derivedB
        ? `${derivedB.centralArchCount} · ${derivedB.leftFrontWindows}L/${derivedB.rightFrontWindows}R`
        : '—',
      changed:
        !!derivedA &&
        !!derivedB &&
        (derivedA.centralArchCount !== derivedB.centralArchCount ||
          derivedA.leftFrontWindows !== derivedB.leftFrontWindows),
    },
    {
      label: copy.drawings.schedule.roofType,
      a: slotA ? copy.roofs[slotA.config.roofStyle] : '—',
      b: slotB ? copy.roofs[slotB.config.roofStyle] : '—',
      changed: !!slotA && !!slotB && slotA.config.roofStyle !== slotB.config.roofStyle,
    },
    {
      label: copy.drawings.schedule.stoneFinish,
      a: slotA ? copy.stones[slotA.config.stoneFinish] : '—',
      b: slotB ? copy.stones[slotB.config.stoneFinish] : '—',
      changed: !!slotA && !!slotB && slotA.config.stoneFinish !== slotB.config.stoneFinish,
    },
    {
      label: copy.dock.tabs.context,
      a: slotA ? copy.environments[slotA.config.environment].title : '—',
      b: slotB ? copy.environments[slotB.config.environment].title : '—',
      changed: !!slotA && !!slotB && slotA.config.environment !== slotB.config.environment,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181b20]/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.compareTitle}
    >
      <div className="w-full max-w-5xl bg-[#faf8f4] border border-[#181b20]/16 rounded-[2px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] studio-surface">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#181b20]/12 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Columns2 className="w-4 h-4 text-[#b85d38] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-[#181b20] truncate">
                {t.compareTitle}
              </h2>
              <p className="text-xs text-[#636973] truncate">{t.compareSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onCaptureSlot('A')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#181b20]/18 text-[#181b20] hover:border-[#b85d38] rounded-[2px] cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-[#b85d38]" />
              <span>{t.captureA}</span>
            </button>
            <button
              type="button"
              onClick={() => onCaptureSlot('B')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181b20] text-[#faf8f4] hover:bg-[#b85d38] rounded-[2px] cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{t.captureB}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#5a606a] hover:text-[#181b20] cursor-pointer"
              aria-label={copy.drawings.closeAria}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto studio-scroll space-y-5 flex-1">
          {/* Interactive Split-Wipe Render Comparator */}
          {slotA && slotB ? (
            <div className="space-y-2.5">
              <div
                className="relative w-full aspect-[16/9] max-h-[360px] bg-[#e9e4da] border border-[#181b20]/16 overflow-hidden select-none"
                dir="ltr"
              >
                {/* Option B full layer */}
                <img
                  src={slotB.imageDataUrl}
                  alt={t.optionB}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                {/* Option A clipped layer */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - wipePercent}% 0 0)` }}
                >
                  <img
                    src={slotA.imageDataUrl}
                    alt={t.optionA}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </div>
                {/* Vertical divider hairline */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#faf8f4] shadow-[0_0_8px_rgba(0,0,0,0.45)] pointer-events-none"
                  style={{ left: `${wipePercent}%` }}
                />
                <div className="absolute top-2.5 left-3 bg-[#181b20]/85 text-[#faf8f4] px-2.5 py-1 text-[11px] font-medium rounded-[2px]">
                  {t.optionA} · {lang === 'he' ? slotA.config.nameHe : slotA.config.nameEn}
                </div>
                <div className="absolute top-2.5 right-3 bg-[#b85d38]/92 text-[#faf8f4] px-2.5 py-1 text-[11px] font-medium rounded-[2px]">
                  {t.optionB} · {lang === 'he' ? slotB.config.nameHe : slotB.config.nameEn}
                </div>
              </div>

              <label className="flex items-center gap-3 text-xs text-[#4a505a]">
                <span className="whitespace-nowrap">{t.wipeLabel}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={wipePercent}
                  onChange={(e) => setWipePercent(Number(e.target.value))}
                  className="studio-slider flex-1"
                />
                <span className="font-mono-tabular text-[11px] w-10 text-end">{wipePercent}%</span>
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(['A', 'B'] as const).map((key) => {
                const snap = key === 'A' ? slotA : slotB;
                return (
                  <div
                    key={key}
                    className="border border-[#181b20]/14 bg-white rounded-[2px] overflow-hidden flex flex-col"
                  >
                    <div className="flex items-center justify-between px-3 py-2 border-b border-[#181b20]/10 text-xs font-semibold">
                      <span>{key === 'A' ? t.optionA : t.optionB}</span>
                      {snap && (
                        <span className="text-[11px] font-mono-tabular text-[#636973]">
                          {snap.capturedAt}
                        </span>
                      )}
                    </div>
                    {snap ? (
                      <img
                        src={snap.imageDataUrl}
                        alt={key === 'A' ? t.optionA : t.optionB}
                        className="w-full aspect-[16/10] object-cover"
                      />
                    ) : (
                      <div className="aspect-[16/10] flex flex-col items-center justify-center p-6 text-center bg-[#f4f1ea] gap-3">
                        <p className="text-xs text-[#5d636e] max-w-xs">{t.emptySlotHint}</p>
                        <button
                          type="button"
                          onClick={() => onCaptureSlot(key)}
                          className="px-3 py-1.5 text-xs font-medium bg-[#181b20] text-[#faf8f4] hover:bg-[#b85d38] rounded-[2px] cursor-pointer"
                        >
                          {key === 'A' ? t.captureA : t.captureB}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Parametric Metric Diff Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#181b20]">{t.diffHeading}</h3>
            <div className="border border-[#181b20]/14 bg-white rounded-[2px] overflow-hidden">
              <div className="grid grid-cols-12 px-3.5 py-2 bg-[#f4f1ea] border-b border-[#181b20]/12 text-[11px] font-semibold text-[#424852]">
                <div className="col-span-4">{t.metricCol}</div>
                <div className="col-span-4">{t.optionA}</div>
                <div className="col-span-4">{t.optionB}</div>
              </div>
              <div className="divide-y divide-[#181b20]/8">
                {diffRows.map((row) => (
                  <div
                    key={row.label}
                    className={`grid grid-cols-12 px-3.5 py-2 text-xs ${
                      row.changed ? 'bg-[#b85d38]/6' : ''
                    }`}
                  >
                    <div className="col-span-4 text-[#525862]">{row.label}</div>
                    <div className="col-span-4 font-mono-tabular text-[#181b20]">{row.a}</div>
                    <div
                      className={`col-span-4 font-mono-tabular ${
                        row.changed ? 'text-[#8d4021] font-semibold' : 'text-[#181b20]'
                      }`}
                    >
                      {row.b}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
