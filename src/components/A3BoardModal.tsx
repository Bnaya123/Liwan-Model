import { Printer, X } from 'lucide-react';
import { STUDIO_COPY } from '../data/i18n';
import { deriveParametricSpecs } from '../three/parametricRules';
import type { Language, LiwanConfig, RenderStyle } from '../types/liwan';

interface A3BoardModalProps {
  lang: Language;
  config: LiwanConfig;
  renderImageUrl: string | null;
  sunHour: number;
  renderStyle: RenderStyle;
  onClose: () => void;
}

export function A3BoardModal({
  lang,
  config,
  renderImageUrl,
  sunHour,
  renderStyle,
  onClose,
}: A3BoardModalProps) {
  const copy = STUDIO_COPY[lang];
  const t = copy.tools;
  const d = copy.drawings;
  const derived = deriveParametricSpecs(config);
  const houseName = lang === 'he' ? config.nameHe : config.nameEn;
  const city = lang === 'he' ? config.cityHe : config.cityEn;

  const { width, depth, stories, floorHeight, liwanWidthRatio, roofStyle } = config;
  const { effectiveRoomsPerWing, centralArchCount, leftFrontWindows, rightFrontWindows, totalHeight } =
    derived;

  const footprintArea = width * depth;
  const grossArea = footprintArea * stories;
  const liwanArea = derived.liwanWidth * depth;
  const roomsPerFloor = effectiveRoomsPerWing * 2;
  const hrs = Math.floor(sunHour);
  const mins = Math.round((sunHour - hrs) * 60);
  const timeStr = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const todayStr = new Date().toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB');

  // Compact synchronized vector drawings for the A3 crit sheet
  const scale = Math.min(14, 210 / Math.max(width, 1), 165 / Math.max(depth, 1));
  const planW = width * scale;
  const planD = depth * scale;
  const px = (280 - planW) / 2;
  const py = (210 - planD) / 2 + 6;
  const liwanW = planW * liwanWidthRatio;
  const wingW = (planW - liwanW) / 2;
  const roomD = planD / effectiveRoomsPerWing;

  const eScale = Math.min(12, 220 / Math.max(width, 1), 125 / Math.max(totalHeight, 1));
  const eW = width * eScale;
  const ex = (280 - eW) / 2;
  const eBase = 178;
  const eFloorH = floorHeight * eScale;
  const eTotalH = stories * eFloorH;
  const eLiwanW = eW * liwanWidthRatio;
  const eWingW = (eW - eLiwanW) / 2;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181b20]/55 p-3 sm:p-5 overflow-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.a3Title}
    >
      <div className="w-full max-w-[1220px] flex flex-col gap-2.5 max-h-[94vh]">
        {/* Floating Print / Close Action Bar (hidden during print) */}
        <div className="no-print flex items-center justify-between bg-[#181b20] text-[#faf8f4] px-4 py-2.5 rounded-[2px] shadow-xl">
          <span className="font-display text-lg font-bold">{t.a3Title}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#b85d38] text-[#faf8f4] hover:bg-[#cf6c44] rounded-[2px] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.a3PrintPdf}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#c7c2b9] hover:text-white cursor-pointer"
              aria-label={t.a3Close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Formal Printable A3 Landscape Architectural Board */}
        <div
          id="a3-print-sheet"
          className="bg-[#fdfbf7] text-[#181b20] border border-[#181b20]/20 p-5 shadow-2xl overflow-y-auto studio-scroll flex flex-col gap-4"
        >
          {/* Top Row: 3D Perspective Render + Live Architectural Program Schedule */}
          <div className="grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-12 md:col-span-7 border border-[#181b20]/18 bg-[#f4f1ea] flex flex-col">
              {renderImageUrl ? (
                <img
                  src={renderImageUrl}
                  alt={houseName}
                  className="w-full h-[270px] object-cover"
                />
              ) : (
                <div className="w-full h-[270px] flex items-center justify-center text-xs text-[#636973]">
                  3D Perspective View
                </div>
              )}
              <div className="flex items-center justify-between px-3 py-1.5 border-t border-[#181b20]/12 text-[10px] font-mono-tabular text-[#4a505a] bg-[#faf8f4]">
                <span>
                  {copy.renderStyles[renderStyle].title} · {copy.environments[config.environment].title}
                </span>
                <span>
                  {timeStr} · {copy.seasons[config.topography === 'hillside' ? 'winter' : 'spring']}
                </span>
              </div>
            </div>

            {/* Architectural Area & Program Schedule */}
            <div className="col-span-12 md:col-span-5 border border-[#181b20]/18 bg-white p-3.5 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="border-b border-[#181b20]/14 pb-1.5">
                  <div className="font-display text-base font-bold text-[#181b20]">
                    {d.schedule.heading}
                  </div>
                  <div className="text-[10px] text-[#636973]">{d.schedule.subtitle}</div>
                </div>
                <div className="divide-y divide-[#181b20]/10 text-[11px]">
                  {[
                    [d.schedule.grossArea, `${Math.round(grossArea)} m²`],
                    [d.schedule.footprintArea, `${Math.round(footprintArea)} m²`],
                    [d.schedule.liwanArea, `${liwanArea.toFixed(1)} m² (${Math.round(liwanWidthRatio * 100)}%)`],
                    [d.schedule.flankingRooms, `${roomsPerFloor} (${effectiveRoomsPerWing} × 2)`],
                    [d.schedule.clearHeight, `${floorHeight.toFixed(1)} m · H=${totalHeight.toFixed(1)} m`],
                    [d.schedule.facadeRhythm, `${centralArchCount} · ${leftFrontWindows}L/${rightFrontWindows}R`],
                    [d.schedule.roofType, copy.roofs[roofStyle]],
                    [d.schedule.stoneFinish, copy.stones[config.stoneFinish]],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between py-1">
                      <span className="text-[#525862]">{k}</span>
                      <span className="font-mono-tabular font-semibold text-[#181b20]">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-[#4e545e] pt-2 mt-2 border-t border-[#181b20]/10 leading-relaxed">
                {d.schedule.climateNote(
                  Math.round(liwanWidthRatio * 100),
                  roofStyle === 'jerusalem-domes',
                )}
              </p>
            </div>
          </div>

          {/* Middle Row: 3 Vector Orthographic Plates (Floor Plan, Elevation, Section A–A) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Plate 1: Floor Plan */}
            <div className="border border-[#181b20]/18 bg-white p-2">
              <svg viewBox="0 0 280 218" direction="ltr" className="w-full h-auto">
                <text x="8" y="14" fontSize="9" fontWeight="700" fill="#181b20" fontFamily="sans-serif">
                  {d.svgPlanLabel(100)}
                </text>
                <rect x={px + wingW} y={py} width={liwanW} height={planD} fill="#f2e6d4" />
                <line
                  x1={px - 16}
                  y1={py + planD / 2}
                  x2={px + planW + 16}
                  y2={py + planD / 2}
                  stroke="#2a6f82"
                  strokeWidth="0.9"
                  strokeDasharray="5 3"
                />
                <rect x={px} y={py} width={planW} height={planD} fill="none" stroke="#181b20" strokeWidth="3.5" />
                <line x1={px + wingW} y1={py} x2={px + wingW} y2={py + planD} stroke="#181b20" strokeWidth="2.2" />
                <line
                  x1={px + wingW + liwanW}
                  y1={py}
                  x2={px + wingW + liwanW}
                  y2={py + planD}
                  stroke="#181b20"
                  strokeWidth="2.2"
                />
                {Array.from({ length: effectiveRoomsPerWing }).map((_, idx) => (
                  <g key={idx}>
                    {idx > 0 && (
                      <>
                        <line x1={px} y1={py + idx * roomD} x2={px + wingW} y2={py + idx * roomD} stroke="#181b20" strokeWidth="1.5" />
                        <line
                          x1={px + wingW + liwanW}
                          y1={py + idx * roomD}
                          x2={px + planW}
                          y2={py + idx * roomD}
                          stroke="#181b20"
                          strokeWidth="1.5"
                        />
                      </>
                    )}
                  </g>
                ))}
                <text x={px + planW / 2} y={py + planD / 2 + 3} textAnchor="middle" fontSize="9" fontWeight="700" fill="#8d4021">
                  {d.liwanLabel}
                </text>
                <text x={px + planW / 2} y={py + planD + 16} textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#4a505a">
                  {width.toFixed(1)} × {depth.toFixed(1)} m
                </text>
              </svg>
            </div>

            {/* Plate 2: Front Elevation */}
            <div className="border border-[#181b20]/18 bg-white p-2">
              <svg viewBox="0 0 280 218" direction="ltr" className="w-full h-auto">
                <text x="8" y="14" fontSize="9" fontWeight="700" fill="#181b20" fontFamily="sans-serif">
                  {d.svgElevationLabel}
                </text>
                <line x1={ex - 14} y1={eBase} x2={ex + eW + 14} y2={eBase} stroke="#181b20" strokeWidth="1.4" />
                {Array.from({ length: stories }).map((_, st) => {
                  const sy = eBase - (st + 1) * eFloorH;
                  const archSpan = eLiwanW / centralArchCount;
                  return (
                    <g key={st}>
                      <rect x={ex} y={sy} width={eW} height={eFloorH} fill="#f6f2ea" stroke="#181b20" strokeWidth="1.3" />
                      {Array.from({ length: centralArchCount }).map((__, a) => {
                        const ax = ex + eWingW + a * archSpan + archSpan * 0.14;
                        const aw = archSpan * 0.72;
                        const ah = eFloorH * 0.66;
                        return (
                          <rect
                            key={a}
                            x={ax}
                            y={sy + eFloorH - ah}
                            width={aw}
                            height={ah - 1}
                            rx={aw / 2}
                            fill="#d7e2e8"
                            stroke="#8d4021"
                            strokeWidth="1"
                          />
                        );
                      })}
                    </g>
                  );
                })}
                {roofStyle === 'marseilles-hip' || roofStyle === 'marseilles-gable' ? (
                  <polygon
                    points={`${ex - 6},${eBase - eTotalH} ${ex + eW / 2},${eBase - eTotalH - 26} ${ex + eW + 6},${eBase - eTotalH}`}
                    fill="#c2684b"
                    stroke="#181b20"
                    strokeWidth="1.3"
                  />
                ) : (
                  <rect
                    x={ex + eWingW}
                    y={eBase - eTotalH - 20}
                    width={eLiwanW}
                    height={20}
                    fill="#eae0cf"
                    stroke="#181b20"
                    strokeWidth="1.3"
                  />
                )}
                <text x={ex + eW / 2} y={eBase + 16} textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#4a505a">
                  H = {totalHeight.toFixed(1)} m ({d.storiesShort(stories)})
                </text>
              </svg>
            </div>

            {/* Plate 3: Structural Section A–A */}
            <div className="border border-[#181b20]/18 bg-white p-2">
              <svg viewBox="0 0 280 218" direction="ltr" className="w-full h-auto">
                <text x="8" y="14" fontSize="9" fontWeight="700" fill="#181b20" fontFamily="sans-serif">
                  {d.svgSectionLabel}
                </text>
                <rect x={ex - 16} y={eBase} width={eW + 32} height={10} fill="#dfd8ca" stroke="#181b20" strokeWidth="1" />
                {Array.from({ length: stories }).map((_, st) => {
                  const sy = eBase - (st + 1) * eFloorH;
                  return (
                    <g key={st}>
                      <rect x={ex} y={sy} width={eW} height={eFloorH} fill="#fbf8f2" />
                      <rect x={ex + eWingW} y={sy} width={eLiwanW} height={eFloorH} fill="#f2e6d4" />
                      <rect x={ex - 2.5} y={sy} width={5} height={eFloorH} fill="#181b20" />
                      <rect x={ex + eW - 2.5} y={sy} width={5} height={eFloorH} fill="#181b20" />
                      <rect x={ex + eWingW - 1.5} y={sy} width={3} height={eFloorH} fill="#2d323a" />
                      <rect x={ex + eWingW + eLiwanW - 1.5} y={sy} width={3} height={eFloorH} fill="#2d323a" />
                      <rect x={ex - 2.5} y={sy - 1.5} width={eW + 5} height={3.5} fill="#181b20" />
                    </g>
                  );
                })}
                {roofStyle === 'marseilles-hip' || roofStyle === 'marseilles-gable' ? (
                  <g>
                    <polygon
                      points={`${ex - 5},${eBase - eTotalH} ${ex + eW / 2},${eBase - eTotalH - 26} ${ex + eW + 5},${eBase - eTotalH}`}
                      fill="#f4ece0"
                      stroke="#8d4021"
                      strokeWidth="2"
                    />
                    <line x1={ex + eW / 2} y1={eBase - eTotalH - 25} x2={ex + eW / 2} y2={eBase - eTotalH} stroke="#6b442a" strokeWidth="1.1" />
                  </g>
                ) : (
                  <path
                    d={`M ${ex + eWingW} ${eBase - eTotalH} A ${eLiwanW / 2} 18 0 0 1 ${ex + eWingW + eLiwanW} ${eBase - eTotalH}`}
                    fill="#ede3d2"
                    stroke="#181b20"
                    strokeWidth="1.8"
                  />
                )}
                <text x={ex + eW / 2} y={eBase - eFloorH * 0.45} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#8d4021">
                  {d.liwanLabel}
                </text>
              </svg>
            </div>
          </div>

          {/* Formal Architectural Title Block */}
          <div className="border-2 border-[#181b20] bg-[#faf8f4] grid grid-cols-12 divide-y sm:divide-y-0 sm:divide-x divide-[#181b20]/20 text-xs">
            <div className="col-span-12 sm:col-span-5 p-3">
              <div className="text-[10px] font-mono-tabular text-[#8d4021] font-semibold">
                {t.a3SheetCode}
              </div>
              <div className="font-display text-xl font-bold text-[#181b20] mt-0.5">
                {houseName} — {city}
              </div>
            </div>
            <div className="col-span-6 sm:col-span-3 p-3 flex flex-col justify-center">
              <div className="text-[10px] text-[#636973]">{t.a3DrawnBy}</div>
              <div className="font-mono-tabular text-[11px] font-medium mt-0.5">
                {copy.viewport.paperCitationPrefix}
              </div>
            </div>
            <div className="col-span-4 sm:col-span-2 p-3 flex flex-col justify-center font-mono-tabular">
              <div className="text-[10px] text-[#636973]">{t.a3Scale}</div>
              <div className="text-[11px] font-semibold mt-0.5">{todayStr}</div>
            </div>
            <div className="col-span-2 p-2.5 flex items-center justify-center" dir="ltr">
              {/* Crisp North Arrow Emblem */}
              <svg viewBox="0 0 40 40" className="w-9 h-9" aria-label="North arrow">
                <circle cx="20" cy="20" r="15" fill="none" stroke="#181b20" strokeWidth="1" />
                <polygon points="20,6 24,20 16,20" fill="#b85d38" />
                <polygon points="20,34 23,20 17,20" fill="#181b20" fillOpacity="0.25" />
                <text x="20" y="5" textAnchor="middle" fontSize="6" fontWeight="700" fill="#181b20">
                  N
                </text>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
