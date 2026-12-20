import { Box, Lock, Pause, Play, Redo2, Snowflake, Undo2, Unlock, ZoomIn, ZoomOut } from 'lucide-react';
import { STUDIO_COPY } from '../data/i18n';
import type { CameraPreset, CameraProjection, Language, SunSeason } from '../types/liwan';

interface ViewportCompassHudProps {
  lang: Language;
  azimuthDeg: number;
  projection: CameraProjection;
  sunHour: number;
  sunSeason: SunSeason;
  sunPlaying: boolean;
  pauseMotion: boolean;
  lockCamera: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onSelectCamera: (preset: CameraPreset) => void;
  onToggleProjection: () => void;
  onToggleSunPlay: () => void;
  onTogglePauseMotion: () => void;
  onToggleLockCamera: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

function computeSolarAngles(hour: number, season: SunSeason): { alt: number; az: number } {
  const t = Math.max(0, Math.min(1, (hour - 5.75) / 14.25));
  const maxElev =
    season === 'summer' ? 73 : season === 'winter' ? 39 : season === 'spring' ? 62 : 57;
  const alt = Math.round(Math.sin(t * Math.PI) * maxElev + 5);
  const azRange =
    season === 'summer' ? 115 : season === 'winter' ? 68 : season === 'spring' ? 94 : 88;
  const az = Math.round((180 - azRange + t * azRange * 2 + 360) % 360);
  return { alt, az };
}

export function ViewportCompassHud({
  lang,
  azimuthDeg,
  projection,
  sunHour,
  sunSeason,
  sunPlaying,
  pauseMotion,
  lockCamera,
  canUndo,
  canRedo,
  onSelectCamera,
  onToggleProjection,
  onToggleSunPlay,
  onTogglePauseMotion,
  onToggleLockCamera,
  onZoomIn,
  onZoomOut,
  onUndo,
  onRedo,
}: ViewportCompassHudProps) {
  const t = STUDIO_COPY[lang].viewport;
  const sunCopy = STUDIO_COPY[lang].dock.sunView;
  const solar = computeSolarAngles(sunHour, sunSeason);

  const dirBtn =
    'px-1.5 py-0.5 text-[10px] font-mono-tabular font-semibold text-[#3a404a] hover:text-[#faf8f4] hover:bg-[#181b20] rounded-[2px] transition-colors cursor-pointer';

  return (
    <div
      aria-label={t.compassAria}
      className="absolute top-3 end-4 z-10 hidden sm:flex flex-col items-end gap-1.5 pointer-events-none"
    >
      {/* Top Instrument Bar: Day-Cycle Play + Freeze Motion + Undo / Redo + Projection + Lock */}
      <div className="pointer-events-auto flex items-center gap-1 bg-[#faf8f4]/94 border border-[#181b20]/14 rounded-[2px] p-1 shadow-sm studio-surface">
        <button
          type="button"
          onClick={onToggleSunPlay}
          aria-pressed={sunPlaying}
          title={`${sunPlaying ? sunCopy.pauseDay : sunCopy.playDay} (Space)`}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
            sunPlaying
              ? 'bg-[#b85d38] text-[#faf8f4]'
              : 'text-[#2d323a] hover:bg-[#181b20]/8'
          }`}
        >
          {sunPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{sunPlaying ? sunCopy.pauseDay : sunCopy.playDay}</span>
        </button>
        <button
          type="button"
          onClick={onTogglePauseMotion}
          aria-pressed={pauseMotion}
          title={`${pauseMotion ? t.resumeMotion : t.pauseMotion} (K)`}
          aria-label={pauseMotion ? t.resumeMotion : t.pauseMotion}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
            pauseMotion
              ? 'bg-[#2a6f82] text-[#faf8f4]'
              : 'text-[#2d323a] hover:bg-[#181b20]/8'
          }`}
        >
          <Snowflake className="w-3 h-3" />
          <span>{pauseMotion ? t.resumeMotion : t.pauseMotion}</span>
        </button>
        <span className="w-px h-4 bg-[#181b20]/12 mx-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title={`${t.undo} (Ctrl+Z)`}
          aria-label={t.undo}
          className="p-1.5 text-[#2d323a] hover:bg-[#181b20]/8 disabled:opacity-35 disabled:cursor-not-allowed rounded-[2px] transition-colors cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title={`${t.redo} (Ctrl+Y)`}
          aria-label={t.redo}
          className="p-1.5 text-[#2d323a] hover:bg-[#181b20]/8 disabled:opacity-35 disabled:cursor-not-allowed rounded-[2px] transition-colors cursor-pointer"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>
        <span className="w-px h-4 bg-[#181b20]/12 mx-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={onToggleProjection}
          aria-pressed={projection === 'orthographic'}
          title={`${t.projection[projection]} (P)`}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
            projection === 'orthographic'
              ? 'bg-[#181b20] text-[#faf8f4]'
              : 'text-[#2d323a] hover:bg-[#181b20]/8'
          }`}
        >
          <Box className="w-3 h-3" />
          <span>{t.projectionShort[projection]}</span>
        </button>
        <span className="w-px h-4 bg-[#181b20]/12 mx-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={onToggleLockCamera}
          aria-pressed={lockCamera}
          title={`${lockCamera ? sunCopy.unlockCamera : sunCopy.lockCamera} (L)`}
          aria-label={lockCamera ? sunCopy.unlockCamera : sunCopy.lockCamera}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
            lockCamera
              ? 'bg-[#b85d38] text-[#faf8f4]'
              : 'text-[#2d323a] hover:bg-[#181b20]/8'
          }`}
        >
          {lockCamera ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
        </button>
      </div>

      {/* Architectural North Compass Rose, Cardinal Snapper & Zoom Controls */}
      <div className="pointer-events-auto bg-[#faf8f4]/94 border border-[#181b20]/14 rounded-[2px] p-2 shadow-sm studio-surface flex flex-col items-center gap-1.5">
        <div className="relative w-[78px] h-[78px] flex items-center justify-center" dir="ltr">
          <svg
            viewBox="0 0 80 80"
            className="w-[54px] h-[54px] pointer-events-none"
            style={{ transform: `rotate(${azimuthDeg.toFixed(1)}deg)` }}
            aria-hidden="true"
          >
            <circle cx="40" cy="40" r="24" fill="none" stroke="#181b20" strokeOpacity="0.16" strokeWidth="1" />
            <line x1="40" y1="14" x2="40" y2="66" stroke="#181b20" strokeOpacity="0.14" strokeWidth="0.9" />
            <line x1="14" y1="40" x2="66" y2="40" stroke="#181b20" strokeOpacity="0.14" strokeWidth="0.9" />
            <polygon points="40,12 44.5,39 35.5,39" fill="#b85d38" />
            <polygon points="40,66 44,41 36,41" fill="#181b20" fillOpacity="0.28" />
            <circle cx="40" cy="40" r="2.6" fill="#faf8f4" stroke="#181b20" strokeWidth="1.2" />
          </svg>

          <button
            type="button"
            onClick={() => onSelectCamera('north')}
            className={`absolute top-0 left-1/2 -translate-x-1/2 ${dirBtn} text-[#b85d38]`}
            title={STUDIO_COPY[lang].cameras.north}
          >
            {t.north}
          </button>
          <button
            type="button"
            onClick={() => onSelectCamera('facade')}
            className={`absolute bottom-0 left-1/2 -translate-x-1/2 ${dirBtn}`}
            title={STUDIO_COPY[lang].cameras.facade}
          >
            {t.south}
          </button>
          <button
            type="button"
            onClick={() => onSelectCamera('east')}
            className={`absolute right-0 top-1/2 -translate-y-1/2 ${dirBtn}`}
            title={STUDIO_COPY[lang].cameras.east}
          >
            {t.east}
          </button>
          <button
            type="button"
            onClick={() => onSelectCamera('west')}
            className={`absolute left-0 top-1/2 -translate-y-1/2 ${dirBtn}`}
            title={STUDIO_COPY[lang].cameras.west}
          >
            {t.west}
          </button>
        </div>

        {/* Quick Plan, Isometric & Wide Framing Row */}
        <div className="flex items-center gap-1 pt-1 border-t border-[#181b20]/10 w-full justify-center">
          <button type="button" onClick={() => onSelectCamera('plan')} className={dirBtn}>
            {t.top}
          </button>
          <span className="text-[#181b20]/20 text-[10px]" aria-hidden="true">·</span>
          <button type="button" onClick={() => onSelectCamera('hero')} className={dirBtn}>
            {t.iso}
          </button>
          <span className="text-[#181b20]/20 text-[10px]" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onSelectCamera('wide')}
            className={dirBtn}
            title={STUDIO_COPY[lang].cameras.wide}
          >
            {t.wide}
          </button>
        </div>

        {/* Zoom Out / Zoom In Row (for inspecting foundations cutaway & full site) */}
        <div className="flex items-center gap-1 pt-1 border-t border-[#181b20]/10 w-full justify-center">
          <button
            type="button"
            onClick={onZoomOut}
            disabled={lockCamera}
            title={`${t.zoomOut} (-)`}
            aria-label={t.zoomOut}
            className="flex-1 flex items-center justify-center py-0.5 text-[#3a404a] hover:text-[#faf8f4] hover:bg-[#181b20] disabled:opacity-35 rounded-[2px] transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="w-px h-3 bg-[#181b20]/12" aria-hidden="true" />
          <button
            type="button"
            onClick={onZoomIn}
            disabled={lockCamera}
            title={`${t.zoomIn} (+)`}
            aria-label={t.zoomIn}
            className="flex-1 flex items-center justify-center py-0.5 text-[#3a404a] hover:text-[#faf8f4] hover:bg-[#181b20] disabled:opacity-35 rounded-[2px] transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quiet Live Heliodon Readout (Altitude & Azimuth) */}
      <div className="bg-[#faf8f4]/90 border border-[#181b20]/10 rounded-[2px] px-2 py-0.5 text-[10px] font-mono-tabular text-[#4c525c] studio-surface">
        {t.solarAltAz(solar.alt, solar.az)}
      </div>
    </div>
  );
}
