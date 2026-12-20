import { useRef, useState } from 'react';
import { Columns2, Download, Maximize2, Minimize2, X } from 'lucide-react';
import { STUDIO_COPY } from '../data/i18n';
import { deriveParametricSpecs } from '../three/parametricRules';
import type { EraMode, Language, LiwanConfig } from '../types/liwan';

type DrawingView = 'sheet' | 'plan' | 'compare' | 'elevation' | 'section' | 'schedule';
type PlanEraSelection = 'sync' | EraMode;

interface BlueprintSheetProps {
  config: LiwanConfig;
  lang: Language;
  mode: 'split' | 'modal';
  split3dPercent?: number;
  onChangeSplitPercent?: (pct: number) => void;
  onToggleExpand?: () => void;
  onClose: () => void;
}

export function BlueprintSheet({
  config,
  lang,
  mode,
  split3dPercent,
  onChangeSplitPercent,
  onToggleExpand,
  onClose,
}: BlueprintSheetProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drawingView, setDrawingView] = useState<DrawingView>(mode === 'split' ? 'plan' : 'sheet');
  const [planEra, setPlanEra] = useState<PlanEraSelection>('sync');
  const derived = deriveParametricSpecs(config);
  const copy = STUDIO_COPY[lang];
  const t = copy.drawings;
  const isHe = lang === 'he';

  const {
    width,
    depth,
    stories,
    floorHeight,
    liwanWidthRatio,
    hasBalcony,
    hasExternalStairs,
    hasPorticoColumns,
    hasCourtyardTabun,
    hasVegetableGarden,
    hasWellAndCistern,
    roofStyle,
    stoneFinish,
    entryPattern,
    topography,
    eraMode,
  } = config;

  const {
    effectiveRoomsPerWing,
    centralArchCount,
    leftFrontWindows,
    rightFrontWindows,
    totalHeight,
    liwanWidth,
    wingWidth,
  } = derived;

  const activeEra: EraMode = planEra === 'sync' ? eraMode : planEra;
  const houseName = isHe ? config.nameHe : config.nameEn;
  const isSplit = mode === 'split';
  const activeView: DrawingView = drawingView;

  // Live architectural program calculations (Revit/Archicad style schedule)
  const footprintArea = width * depth;
  const grossArea = footprintArea * stories;
  const liwanAreaPerFloor = liwanWidth * depth;
  const roomsPerFloor = effectiveRoomsPerWing * 2;
  const avgRoomArea = (wingWidth * depth) / effectiveRoomsPerWing;

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `liwan-plan-${config.id}-${activeView}-${activeEra}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Helper: Draw CAD Architectural Dimension Line with 45-degree slashes
  const renderDimH = (x1: number, x2: number, y: number, label: string, color = '#4a505a') => {
    const mid = (x1 + x2) * 0.5;
    return (
      <g>
        <line x1={x1} y1={y} x2={x2} y2={y} stroke={color} strokeWidth="0.75" />
        <line x1={x1} y1={y - 3.5} x2={x1} y2={y + 3.5} stroke={color} strokeWidth="0.65" />
        <line x1={x2} y1={y - 3.5} x2={x2} y2={y + 3.5} stroke={color} strokeWidth="0.65" />
        <line x1={x1 - 2.4} y1={y + 2.4} x2={x1 + 2.4} y2={y - 2.4} stroke={color} strokeWidth="1.05" />
        <line x1={x2 - 2.4} y1={y + 2.4} x2={x2 + 2.4} y2={y - 2.4} stroke={color} strokeWidth="1.05" />
        <rect x={mid - 15} y={y - 5.5} width={30} height={10} fill="#fdfbf7" />
        <text
          x={mid}
          y={y + 2.5}
          textAnchor="middle"
          fontSize="7.5"
          fontFamily="monospace"
          fontWeight="600"
          fill={color}
        >
          {label}
        </text>
      </g>
    );
  };

  const renderDimV = (x: number, y1: number, y2: number, label: string, color = '#4a505a') => {
    const mid = (y1 + y2) * 0.5;
    return (
      <g>
        <line x1={x} y1={y1} x2={x} y2={y2} stroke={color} strokeWidth="0.75" />
        <line x1={x - 3.5} y1={y1} x2={x + 3.5} y2={y1} stroke={color} strokeWidth="0.65" />
        <line x1={x - 3.5} y1={y2} x2={x + 3.5} y2={y2} stroke={color} strokeWidth="0.65" />
        <line x1={x - 2.4} y1={y1 + 2.4} x2={x + 2.4} y2={y1 - 2.4} stroke={color} strokeWidth="1.05" />
        <line x1={x - 2.4} y1={y2 + 2.4} x2={x + 2.4} y2={y2 - 2.4} stroke={color} strokeWidth="1.05" />
        <text
          x={x - 4.5}
          y={mid}
          textAnchor="middle"
          fontSize="7.5"
          fontFamily="monospace"
          fontWeight="600"
          fill={color}
          transform={`rotate(-90 ${x - 4.5} ${mid})`}
        >
          {label}
        </text>
      </g>
    );
  };

  // Helper: ISO Structural Grid Axis Bubble (A-D, 1-N)
  const renderGridBubble = (cx: number, cy: number, label: string, accent = '#3d4551') => (
    <g>
      <circle cx={cx} cy={cy} r="5.6" fill="#fdfbf7" stroke={accent} strokeWidth="0.85" />
      <text
        x={cx}
        y={cy + 2.3}
        textAnchor="middle"
        fontSize="6.4"
        fontFamily="monospace"
        fontWeight="700"
        fill={accent}
      >
        {label}
      </text>
    </g>
  );

  // Helper: ISO 128 Architectural Elevation Datum Triangle Marker (±0.00, +3.80, -2.55)
  const renderDatumMarker = (
    x: number,
    y: number,
    label: string,
    side: 'left' | 'right' = 'right',
    color = '#242930',
  ) => {
    const dir = side === 'right' ? 1 : -1;
    const triX = x + dir * 8;
    return (
      <g>
        <line x1={x} y1={y} x2={x + dir * 32} y2={y} stroke={color} strokeWidth="0.65" />
        {/* Half-filled ISO elevation triangle resting on datum line */}
        <polygon
          points={`${triX},${y} ${triX - 3.6},${y - 4.6} ${triX},${y - 4.6}`}
          fill={color}
          stroke={color}
          strokeWidth="0.55"
        />
        <polygon
          points={`${triX},${y} ${triX + 3.6},${y - 4.6} ${triX},${y - 4.6}`}
          fill="#fdfbf7"
          stroke={color}
          strokeWidth="0.55"
        />
        <text
          x={x + dir * 13}
          y={y - 2.4}
          textAnchor={side === 'right' ? 'start' : 'end'}
          fontSize="6.6"
          fontFamily="monospace"
          fontWeight="600"
          fill={color}
        >
          {label}
        </text>
      </g>
    );
  };

  // Helper: ISO Architectural Drawing Title Block (Cartouche)
  const renderTitleBlock = (x: number, y: number, w: number, h: number, sheetCode: string, scaleText: string) => (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#faf6ee" stroke="#181b20" strokeWidth="1.05" />
      <line x1={x + w * 0.62} y1={y} x2={x + w * 0.62} y2={y + h} stroke="#181b20" strokeWidth="0.7" />
      <line x1={x} y1={y + h * 0.52} x2={x + w} y2={y + h * 0.52} stroke="#181b20" strokeWidth="0.6" />
      <text x={x + 5} y={y + 9.5} fontSize="6.8" fontWeight="700" fill="#181b20" fontFamily="sans-serif">
        {houseName.slice(0, 26)}
      </text>
      <text x={x + 5} y={y + h - 4} fontSize="5.8" fontFamily="monospace" fill="#525862">
        {Math.round(grossArea)}m² · t={(config.wallThickness ?? 0.65).toFixed(2)}m · {activeEra === 'today' ? '2026' : '1920'}
      </text>
      <text x={x + w * 0.62 + 5} y={y + 9.5} fontSize="7.2" fontWeight="700" fontFamily="monospace" fill="#8d4021">
        {sheetCode}
      </text>
      <text x={x + w * 0.62 + 5} y={y + h - 4} fontSize="5.8" fontFamily="monospace" fill="#4a505a">
        {scaleText}
      </text>
    </g>
  );

  // --- Authentic Architectural CAD Floor Plan (Era-Aware: Then 1920 vs. Today 2026) ---
  const renderFloorPlan = (
    originX: number,
    originY: number,
    boxW: number,
    boxH: number,
    era: EraMode,
    customTitle?: string,
  ) => {
    const isToday = era === 'today';
    const scale = Math.min(
      19.5,
      (boxW - 104) / Math.max(width, 1),
      (boxH - 122) / Math.max(depth, 1),
    );
    const planW = width * scale;
    const planD = depth * scale;
    const ox = originX + (boxW - planW) * 0.5;
    const oy = originY + (boxH - planD) * 0.43;
    const liwanW = planW * liwanWidthRatio;
    const wingW = (planW - liwanW) / 2;
    const roomD = planD / effectiveRoomsPerWing;
    const wallT = Math.max(4.2, (config.wallThickness ?? 0.65) * scale); // parametric load-bearing limestone wall
    const partT = Math.max(2.6, 0.34 * scale); // interior masonry partition

    const eraTag = isToday
      ? isHe
        ? 'תוכנית היום · 2026 (שימור מוסב)'
        : 'TODAY · 2026 (ADAPTED HERITAGE)'
      : isHe
        ? 'תוכנית אז · 1920 (ליוואן מסורתי)'
        : 'THEN · 1920 (TRADITIONAL LIWAN)';

    const eraAccent = isToday ? '#1f6178' : '#8d4021';

    return (
      <g>
        {/* Plan Title & Era Badge */}
        <text
          x={originX + 10}
          y={originY + 15}
          fontSize="9.8"
          fontWeight="700"
          fill="#181b20"
          fontFamily="sans-serif"
        >
          {customTitle ?? t.svgPlanLabel(Math.round(1000 / Math.max(scale, 1)))}
        </text>
        <rect
          x={originX + 10}
          y={originY + 20}
          width={Math.min(boxW - 76, 178)}
          height={14}
          fill={isToday ? '#e4f1f5' : '#f5e8dc'}
          stroke={eraAccent}
          strokeWidth="0.7"
        />
        <text
          x={originX + 15}
          y={originY + 29.8}
          fontSize="7.5"
          fontWeight="700"
          fill={eraAccent}
          fontFamily="sans-serif"
        >
          {eraTag}
        </text>

        {/* North Arrow (Top-Right of plan box) */}
        <g transform={`translate(${originX + boxW - 24}, ${originY + 22})`}>
          <circle cx="0" cy="0" r="10.5" fill="#fdfbf7" stroke="#181b20" strokeWidth="0.8" />
          <polygon points="0,-9 3.5,1 0,-1.5 -3.5,1" fill="#b85d38" />
          <polygon points="0,9 3,1 0,2.5 -3,1" fill="#181b20" fillOpacity="0.25" />
          <text
            x="0"
            y="-12.5"
            textAnchor="middle"
            fontSize="6.5"
            fontWeight="700"
            fill="#b85d38"
            fontFamily="monospace"
          >
            {isHe ? 'צ' : 'N'}
          </text>
        </g>

        {/* EXTERIOR SITE: Roads, Pathways, Well, Tabun & Garden */}
        <g>
          {/* Front Approach Road (Asphalt + Crosswalk in Today; Cobblestone Village Lane in Then) */}
          {isToday ? (
            <g>
              <rect
                x={originX + 10}
                y={oy + planD + 44}
                width={boxW - 20}
                height={18}
                fill="#dadde1"
                stroke="#6b7280"
                strokeWidth="0.8"
              />
              <line
                x1={originX + 16}
                y1={oy + planD + 53}
                x2={originX + boxW - 16}
                y2={oy + planD + 53}
                stroke="#ffffff"
                strokeWidth="1"
                strokeDasharray="6 4"
              />
              {/* Zebra crosswalk aligned with Liwan entrance */}
              {[-8, -4, 0, 4, 8].map((dx) => (
                <rect
                  key={dx}
                  x={ox + planW * 0.5 + dx - 1.2}
                  y={oy + planD + 46}
                  width={2.4}
                  height={14}
                  fill="#faf8f4"
                  opacity="0.9"
                />
              ))}
              {/* Paved Entrance Walkway + Driveway + Parked Car Symbol */}
              <rect
                x={ox + wingW + liwanW * 0.34}
                y={oy + planD + (hasBalcony || hasPorticoColumns ? 16 : 0)}
                width={liwanW * 0.32}
                height={44 - (hasBalcony || hasPorticoColumns ? 16 : 0)}
                fill="#ece8df"
                stroke="#8a8478"
                strokeWidth="0.7"
              />
              <rect
                x={ox + planW + 8}
                y={oy + planD + 16}
                width={26}
                height={28}
                fill="#e4e6e9"
                stroke="#7f8690"
                strokeWidth="0.65"
                strokeDasharray="2 1.5"
              />
              {/* CAD Car top-view symbol */}
              <rect
                x={ox + planW + 13}
                y={oy + planD + 20}
                width={14}
                height={20}
                rx="3"
                fill="#d7e3eb"
                stroke="#2c4454"
                strokeWidth="0.8"
              />
              <rect
                x={ox + planW + 15}
                y={oy + planD + 24}
                width={10}
                height={4.5}
                fill="#8fb2c9"
              />
              <text
                x={originX + 16}
                y={oy + planD + 56}
                fontSize="6"
                fontWeight="700"
                fill="#374151"
                fontFamily="sans-serif"
              >
                {isHe ? 'כביש אספלט ומעבר חציה' : 'ASPHALT ROAD & CROSSWALK'}
              </text>
            </g>
          ) : (
            <g>
              {/* Cobblestone historic lane */}
              <rect
                x={originX + 10}
                y={oy + planD + 44}
                width={boxW - 20}
                height={15}
                fill="#ede5d6"
                stroke="#8b7b65"
                strokeWidth="0.8"
                strokeDasharray="4 2"
              />
              {/* Stepping stone garden path to entry */}
              {[0, 1, 2, 3].map((step) => (
                <ellipse
                  key={step}
                  cx={ox + planW * 0.5 + (step % 2 === 0 ? -3 : 3)}
                  cy={oy + planD + 20 + step * 6.2}
                  rx="4.5"
                  ry="2.3"
                  fill="#e4d8c3"
                  stroke="#7e6f5b"
                  strokeWidth="0.7"
                />
              ))}
              <text
                x={originX + 16}
                y={oy + planD + 54}
                fontSize="6"
                fontWeight="700"
                fill="#6e5c47"
                fontFamily="sans-serif"
              >
                {isHe ? 'דרך אבן כפרית ושבילי גינה' : 'COBBLESTONE LANE & FOOTPATH'}
              </text>
            </g>
          )}

          {/* Courtyard Tabun (Historic oven) */}
          {(hasCourtyardTabun || !isToday) && (
            <g>
              <circle
                cx={ox - 24}
                cy={oy + planD * 0.78}
                r="10"
                fill="#ebd8bd"
                stroke="#8d4021"
                strokeWidth="1.2"
              />
              <circle cx={ox - 24} cy={oy + planD * 0.78} r="4.5" fill="none" stroke="#8d4021" strokeWidth="0.7" strokeDasharray="2 1" />
              <text
                x={ox - 24}
                y={oy + planD * 0.78 + 16}
                textAnchor="middle"
                fontSize="5.8"
                fontWeight="700"
                fill="#8d4021"
              >
                {isHe ? 'טאבון' : 'TABUN'}
              </text>
            </g>
          )}

          {/* Stone Well & Underground Cistern Symbol */}
          {hasWellAndCistern && (
            <g>
              <circle
                cx={ox + planW + 24}
                cy={oy + planD * 0.22}
                r="8.5"
                fill="#dcecf2"
                stroke="#1f6178"
                strokeWidth="1.1"
              />
              <circle cx={ox + planW + 24} cy={oy + planD * 0.22} r="4.5" fill="#7fb9ce" stroke="#1f6178" strokeWidth="0.7" />
              <text
                x={ox + planW + 24}
                y={oy + planD * 0.22 + 15}
                textAnchor="middle"
                fontSize="5.8"
                fontWeight="700"
                fill="#1f6178"
              >
                {isHe ? 'באר מים' : 'WELL'}
              </text>
            </g>
          )}

          {/* Vegetable Garden Bustan */}
          {hasVegetableGarden && (
            <g>
              <rect
                x={ox - 36}
                y={oy + planD * 0.16}
                width={22}
                height={34}
                fill="#e6f0df"
                stroke="#4d7a42"
                strokeWidth="0.8"
              />
              {[0, 1, 2, 3, 4].map((row) => (
                <line
                  key={row}
                  x1={ox - 33}
                  y1={oy + planD * 0.16 + 5 + row * 6}
                  x2={ox - 17}
                  y2={oy + planD * 0.16 + 5 + row * 6}
                  stroke="#4d7a42"
                  strokeWidth="0.9"
                  strokeDasharray="2 2"
                />
              ))}
              <text
                x={ox - 25}
                y={oy + planD * 0.16 - 3}
                textAnchor="middle"
                fontSize="5.6"
                fontWeight="700"
                fill="#3a6332"
              >
                {isHe ? 'גן ירק' : 'BUSTAN'}
              </text>
            </g>
          )}
        </g>

        {/* FLOOR FINISHES: Warm plaster rooms + Balat patterned tile Liwan */}
        <rect x={ox} y={oy} width={planW} height={planD} fill="#faf6ee" stroke="none" />
        <rect x={ox + wingW} y={oy} width={liwanW} height={planD} fill="url(#balatGrid)" stroke="none" />
        <rect x={ox + wingW} y={oy} width={liwanW} height={planD} fill="#e8d6bc" fillOpacity="0.34" stroke="none" />

        {/* ISO STRUCTURAL GRID AXES (A–D vertical bearing walls, 1–N horizontal partitions) */}
        <g opacity="0.72">
          {[
            { x: ox + wallT * 0.5, label: 'A' },
            { x: ox + wingW, label: 'B' },
            { x: ox + wingW + liwanW, label: 'C' },
            { x: ox + planW - wallT * 0.5, label: 'D' },
          ].map((axis) => (
            <g key={`gx-${axis.label}`}>
              <line
                x1={axis.x}
                y1={oy - 12}
                x2={axis.x}
                y2={oy + planD + 14}
                stroke="#6b7280"
                strokeWidth="0.5"
                strokeDasharray="6 2 1.5 2"
              />
              {renderGridBubble(axis.x, oy - 17, axis.label)}
            </g>
          ))}
          {Array.from({ length: effectiveRoomsPerWing + 1 }).map((_, idx) => {
            const gy = idx === 0 ? oy + wallT * 0.5 : idx === effectiveRoomsPerWing ? oy + planD - wallT * 0.5 : oy + idx * roomD;
            const bx = hasExternalStairs ? ox + planW + 25 : ox + planW + 14;
            return (
              <g key={`gy-${idx}`}>
                <line
                  x1={ox - 6}
                  y1={gy}
                  x2={bx - 6}
                  y2={gy}
                  stroke="#6b7280"
                  strokeWidth="0.45"
                  strokeDasharray="6 2 1.5 2"
                />
                {renderGridBubble(bx, gy, String(idx + 1))}
              </g>
            );
          })}
        </g>

        {/* === INTERIOR CAD FURNITURE & PLUMBING FIXTURES === */}
        {/* 1. CENTRAL LIWAN: Salon/Diwan + Coffee Table + Dining Table (Today) or Brass Tray (Then) */}
        <g>
          {/* U-shaped Diwan Lounge at rear of Liwan */}
          <rect
            x={ox + wingW + liwanW * 0.14}
            y={oy + wallT + 4}
            width={liwanW * 0.72}
            height={Math.max(8, planD * 0.1)}
            fill="#e8cbb6"
            stroke="#7d3b20"
            strokeWidth="0.75"
          />
          <rect
            x={ox + wingW + liwanW * 0.14}
            y={oy + wallT + 4}
            width={Math.max(7, liwanW * 0.15)}
            height={planD * 0.28}
            fill="#e8cbb6"
            stroke="#7d3b20"
            strokeWidth="0.75"
          />
          <rect
            x={ox + wingW + liwanW * 0.71}
            y={oy + wallT + 4}
            width={Math.max(7, liwanW * 0.15)}
            height={planD * 0.28}
            fill="#e8cbb6"
            stroke="#7d3b20"
            strokeWidth="0.75"
          />
          {/* Central Coffee Table / Brass Siniya */}
          <circle
            cx={ox + planW * 0.5}
            cy={oy + wallT + planD * 0.2}
            r={Math.min(7, liwanW * 0.11)}
            fill="#f5e3c2"
            stroke="#8d4021"
            strokeWidth="0.8"
          />

          {/* Front-Center Dining Table + 4 Chairs (Today) or Carpet & Cushions (Then) */}
          {isToday ? (
            <g>
              <rect
                x={ox + planW * 0.5 - liwanW * 0.22}
                y={oy + planD * 0.58}
                width={liwanW * 0.44}
                height={planD * 0.19}
                fill="#ecdcc8"
                stroke="#5b4330"
                strokeWidth="0.8"
              />
              {/* 4 Dining Chairs */}
              {[-0.12, 0.12].map((fx, ci) => (
                <g key={ci}>
                  <rect
                    x={ox + planW * 0.5 + liwanW * fx - 3}
                    y={oy + planD * 0.58 - 4.5}
                    width={6}
                    height={3.5}
                    fill="#d7c2a8"
                    stroke="#5b4330"
                    strokeWidth="0.6"
                  />
                  <rect
                    x={ox + planW * 0.5 + liwanW * fx - 3}
                    y={oy + planD * 0.77 + 1}
                    width={6}
                    height={3.5}
                    fill="#d7c2a8"
                    stroke="#5b4330"
                    strokeWidth="0.6"
                  />
                </g>
              ))}
            </g>
          ) : (
            <rect
              x={ox + wingW + liwanW * 0.22}
              y={oy + planD * 0.54}
              width={liwanW * 0.56}
              height={planD * 0.26}
              fill="none"
              stroke="#b85d38"
              strokeWidth="0.9"
              strokeDasharray="3 2"
            />
          )}

          {/* Liwan Label & Area */}
          <rect
            x={ox + planW * 0.5 - 30}
            y={oy + planD * 0.42 - 7}
            width={60}
            height={17}
            fill="#faf5eb"
            fillOpacity="0.86"
          />
          <text
            x={ox + planW * 0.5}
            y={oy + planD * 0.42 + 1}
            textAnchor="middle"
            fontSize="7.4"
            fontWeight="700"
            fill="#8d4021"
            fontFamily="sans-serif"
          >
            {isToday ? (isHe ? 'ליוואן · סלון' : 'LIWAN · SALON') : isHe ? 'אולם הליוואן' : 'CENTRAL LIWAN'}
          </text>
          <text
            x={ox + planW * 0.5}
            y={oy + planD * 0.42 + 8.5}
            textAnchor="middle"
            fontSize="6.2"
            fontFamily="monospace"
            fill="#5e646e"
          >
            {liwanAreaPerFloor.toFixed(0)} m²
          </text>
        </g>

        {/* 2. FLANKING ROOMS: Kitchen, Bathroom, Bedrooms / Traditional Chambers */}
        {Array.from({ length: effectiveRoomsPerWing }).map((_, idx) => {
          const ry = oy + idx * roomD;
          const isRear = idx === 0;
          const isFront = idx === effectiveRoomsPerWing - 1;
          const lx = ox + wallT * 0.5;
          const rx = ox + wingW + liwanW + partT * 0.5;
          const innerW = wingW - wallT * 0.5 - partT * 0.5;
          const innerH = roomD - partT;

          // Left room label & CAD furniture
          const leftLabel = isToday
            ? isRear
              ? isHe
                ? 'מטבח'
                : 'KITCHEN'
              : isFront
                ? isHe
                  ? 'ח. שינה הורים'
                  : 'MASTER BED'
                : isHe
                  ? 'ח. שינה'
                  : 'BEDROOM'
            : isRear
              ? isHe
                ? 'חדר משפחה'
                : 'FAMILY RM'
              : isHe
                ? 'חדר מגורים'
                : 'CHAMBER';

          // Right room label & CAD furniture
          const rightLabel = isToday
            ? isRear
              ? isHe
                ? 'אמבטיה ושירותים'
                : 'BATH & WC'
              : isFront
                ? isHe
                  ? 'ח. שינה'
                  : 'BEDROOM'
                : isHe
                  ? 'ח. עבודה'
                  : 'STUDY'
            : isRear
              ? isHe
                ? 'מטבחון ורחצה'
                : 'HEARTH/WASH'
              : isHe
                ? 'חדר אורחים'
                : 'GUEST RM';

          const doorGap = Math.min(14, roomD * 0.25);
          const doorY = ry + roomD * 0.5;

          return (
            <g key={idx}>
              {/* LEFT ROOM CAD FURNITURE */}
              {isToday && isRear ? (
                /* Modern Kitchen: L-counter + double sink + 4-burner stove + fridge */
                <g stroke="#2a4858" fill="#eef4f7" strokeWidth="0.7">
                  <rect x={lx + 2} y={ry + wallT * 0.5 + 2} width={innerW - 6} height={9} />
                  <rect x={lx + 2} y={ry + wallT * 0.5 + 11} width={9} height={innerH * 0.52} />
                  {/* Double Sink */}
                  <rect x={lx + 14} y={ry + wallT * 0.5 + 3.5} width={11} height={6} fill="#d6ebf5" />
                  <line x1={lx + 19.5} y1={ry + wallT * 0.5 + 3.5} x2={lx + 19.5} y2={ry + wallT * 0.5 + 9.5} />
                  {/* 4-Burner Stove */}
                  <rect x={lx + 3.5} y={ry + wallT * 0.5 + 16} width={6} height={10} fill="#ffffff" />
                  <circle cx={lx + 5.2} cy={ry + wallT * 0.5 + 18.8} r="1.1" fill="none" />
                  <circle cx={lx + 8.1} cy={ry + wallT * 0.5 + 18.8} r="1.1" fill="none" />
                  <circle cx={lx + 5.2} cy={ry + wallT * 0.5 + 23.2} r="1.1" fill="none" />
                  <circle cx={lx + 8.1} cy={ry + wallT * 0.5 + 23.2} r="1.1" fill="none" />
                  {/* Fridge */}
                  <rect x={lx + innerW - 14} y={ry + wallT * 0.5 + 2} width={10} height={10} fill="#dce4e8" />
                </g>
              ) : isToday ? (
                /* Modern Bedroom: Double Bed + 2 Pillows + Wardrobe */
                <g stroke="#4b5563" fill="#f3eee6" strokeWidth="0.7">
                  <rect
                    x={lx + 4}
                    y={ry + roomD * 0.24}
                    width={Math.min(26, innerW * 0.56)}
                    height={Math.min(24, innerH * 0.54)}
                  />
                  <rect x={lx + 6} y={ry + roomD * 0.24 + 2} width={6} height={6} fill="#ffffff" />
                  <rect x={lx + 6} y={ry + roomD * 0.24 + Math.min(24, innerH * 0.54) - 8} width={6} height={6} fill="#ffffff" />
                  <line
                    x1={lx + 14}
                    y1={ry + roomD * 0.24}
                    x2={lx + 14}
                    y2={ry + roomD * 0.24 + Math.min(24, innerH * 0.54)}
                    strokeDasharray="2 1.5"
                  />
                  {/* Wardrobe */}
                  <rect x={lx + 4} y={ry + roomD - 11} width={innerW * 0.52} height={6} fill="#e7dfd2" />
                </g>
              ) : (
                /* Historic Traditional Chamber: Floor Farsha Mattress + Sanduq Chest */
                <g stroke="#7d4a2b" fill="#f2e4d2" strokeWidth="0.7">
                  <rect x={lx + 5} y={ry + roomD * 0.22} width={innerW * 0.52} height={innerH * 0.28} strokeDasharray="2.5 1.5" />
                  <rect x={lx + 5} y={ry + roomD - 13} width={14} height={7} fill="#dfc39d" />
                </g>
              )}

              {/* RIGHT ROOM CAD FURNITURE */}
              {isToday && isRear ? (
                /* Modern Bathroom & WC: Bathtub + Porcelain Toilet + Vanity Sink */
                <g stroke="#1f5970" fill="#e6f3f8" strokeWidth="0.75">
                  {/* Bathtub */}
                  <rect x={rx + innerW - 14} y={ry + wallT * 0.5 + 3} width={11} height={Math.min(28, innerH * 0.62)} rx="1.5" />
                  <rect x={rx + innerW - 12} y={ry + wallT * 0.5 + 5} width={7} height={Math.min(24, innerH * 0.62 - 4)} rx="3" fill="#cfe9f5" />
                  <circle cx={rx + innerW - 8.5} cy={ry + wallT * 0.5 + 9} r="1.2" fill="#1f5970" />
                  {/* Toilet WC */}
                  <rect x={rx + 6} y={ry + wallT * 0.5 + 3} width={7} height={3.2} fill="#ffffff" />
                  <ellipse cx={rx + 9.5} cy={ry + wallT * 0.5 + 9.2} rx="3.4" ry="4.4" fill="#ffffff" />
                  {/* Vanity Sink */}
                  <rect x={rx + 4} y={ry + roomD - 13} width={14} height={7} fill="#f4f8fa" />
                  <ellipse cx={rx + 11} cy={ry + roomD - 9.5} rx="4" ry="2.3" fill="#cfe9f5" />
                </g>
              ) : isToday ? (
                /* Modern Second Bedroom / Study */
                <g stroke="#4b5563" fill="#f3eee6" strokeWidth="0.7">
                  <rect
                    x={rx + innerW - Math.min(24, innerW * 0.54) - 4}
                    y={ry + roomD * 0.24}
                    width={Math.min(24, innerW * 0.54)}
                    height={Math.min(20, innerH * 0.48)}
                  />
                  <rect
                    x={rx + innerW - 11}
                    y={ry + roomD * 0.24 + 2}
                    width={5.5}
                    height={5.5}
                    fill="#ffffff"
                  />
                  {/* Desk */}
                  <rect x={rx + 5} y={ry + roomD - 12} width={16} height={6.5} fill="#e8dfd2" />
                </g>
              ) : isRear ? (
                /* Traditional Hearth & Stone Kurna Wash Basin */
                <g stroke="#7d4a2b" fill="#f0dfcb" strokeWidth="0.75">
                  <polygon points={`${rx + innerW - 3},${ry + 5} ${rx + innerW - 15},${ry + 5} ${rx + innerW - 3},${ry + 17}`} fill="#e4c3a4" />
                  <circle cx={rx + 11} cy={ry + roomD - 11} r="4.5" fill="#d9edf4" stroke="#2c6678" />
                </g>
              ) : (
                /* Traditional Guest Room Diwan */
                <g stroke="#7d4a2b" fill="#f2e4d2" strokeWidth="0.7">
                  <rect x={rx + innerW - 13} y={ry + roomD * 0.22} width={9} height={innerH * 0.52} />
                  <circle cx={rx + innerW * 0.42} cy={ry + roomD * 0.5} r="4" fill="#f6e3be" />
                </g>
              )}

              {/* Room Labels + m² */}
              <text
                x={ox + wingW * 0.5}
                y={ry + roomD * 0.53}
                textAnchor="middle"
                fontSize="6.3"
                fontWeight="700"
                fill="#1f242b"
                fontFamily="sans-serif"
              >
                {leftLabel}
              </text>
              <text
                x={ox + wingW * 0.5}
                y={ry + roomD * 0.53 + 7.5}
                textAnchor="middle"
                fontSize="5.6"
                fontFamily="monospace"
                fill="#626872"
              >
                {avgRoomArea.toFixed(0)} m²
              </text>

              <text
                x={ox + wingW + liwanW + wingW * 0.5}
                y={ry + roomD * 0.53}
                textAnchor="middle"
                fontSize="6.3"
                fontWeight="700"
                fill="#1f242b"
                fontFamily="sans-serif"
              >
                {rightLabel}
              </text>
              <text
                x={ox + wingW + liwanW + wingW * 0.5}
                y={ry + roomD * 0.53 + 7.5}
                textAnchor="middle"
                fontSize="5.6"
                fontFamily="monospace"
                fill="#626872"
              >
                {avgRoomArea.toFixed(0)} m²
              </text>

              {/* Partition walls between wing rooms */}
              {idx > 0 && (
                <>
                  <rect x={ox + wallT * 0.4} y={ry - partT * 0.5} width={wingW - wallT * 0.4} height={partT} fill="url(#masonryHatch)" stroke="#181b20" strokeWidth="0.8" />
                  <rect x={ox + wingW + liwanW} y={ry - partT * 0.5} width={wingW - wallT * 0.4} height={partT} fill="url(#masonryHatch)" stroke="#181b20" strokeWidth="0.8" />
                </>
              )}

              {/* 90-Degree Architectural Door Swing Arcs from Liwan into Left & Right Rooms */}
              <g>
                {/* Left door opening cutout & swing into left room */}
                <rect x={ox + wingW - partT} y={doorY - doorGap * 0.5} width={partT * 2} height={doorGap} fill="#faf6ee" />
                <line x1={ox + wingW} y1={doorY - doorGap * 0.5} x2={ox + wingW - doorGap} y2={doorY - doorGap * 0.5} stroke="#181b20" strokeWidth="1" />
                <path
                  d={`M ${ox + wingW - doorGap} ${doorY - doorGap * 0.5} A ${doorGap} ${doorGap} 0 0 0 ${ox + wingW} ${doorY + doorGap * 0.5}`}
                  fill="none"
                  stroke="#68707a"
                  strokeWidth="0.65"
                  strokeDasharray="2 1.5"
                />

                {/* Right door opening cutout & swing into right room */}
                <rect x={ox + wingW + liwanW - partT} y={doorY - doorGap * 0.5} width={partT * 2} height={doorGap} fill="#faf6ee" />
                <line x1={ox + wingW + liwanW} y1={doorY - doorGap * 0.5} x2={ox + wingW + liwanW + doorGap} y2={doorY - doorGap * 0.5} stroke="#181b20" strokeWidth="1" />
                <path
                  d={`M ${ox + wingW + liwanW + doorGap} ${doorY - doorGap * 0.5} A ${doorGap} ${doorGap} 0 0 1 ${ox + wingW + liwanW} ${doorY + doorGap * 0.5}`}
                  fill="none"
                  stroke="#68707a"
                  strokeWidth="0.65"
                  strokeDasharray="2 1.5"
                />
              </g>
            </g>
          );
        })}

        {/* LOAD-BEARING MASONRY POCHÉ WALLS (ISO heavy cut 1.35px + 45° stone cross-hatch) */}
        <g>
          {/* Outer Perimeter Wall Segments */}
          <rect x={ox} y={oy} width={planW} height={wallT} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1.35" />
          <rect x={ox} y={oy + planD - wallT} width={wingW} height={wallT} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1.35" />
          <rect x={ox + wingW + liwanW} y={oy + planD - wallT} width={wingW} height={wallT} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1.35" />
          <rect x={ox} y={oy} width={wallT} height={planD} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1.35" />
          <rect x={ox + planW - wallT} y={oy} width={wallT} height={planD} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1.35" />

          {/* Internal Liwan Bearing Walls */}
          <line x1={ox + wingW} y1={oy + wallT} x2={ox + wingW} y2={oy + planD - wallT} stroke="#111317" strokeWidth="2.6" strokeOpacity="0.92" />
          <line x1={ox + wingW + liwanW} y1={oy + wallT} x2={ox + wingW + liwanW} y2={oy + planD - wallT} stroke="#111317" strokeWidth="2.6" strokeOpacity="0.92" />

          {/* Central Liwan Front Arched Arcade Threshold + Stone Piers + Overhead Arch Projection */}
          <line
            x1={ox + wingW}
            y1={oy + planD - wallT * 0.5}
            x2={ox + wingW + liwanW}
            y2={oy + planD - wallT * 0.5}
            stroke="#8d4021"
            strokeWidth="0.85"
            strokeDasharray="3 2"
          />
          {Array.from({ length: centralArchCount + 1 }).map((_, pIdx) => {
            const px = ox + wingW + (liwanW * pIdx) / centralArchCount;
            return (
              <rect
                key={pIdx}
                x={px - 2.3}
                y={oy + planD - wallT}
                width={4.6}
                height={wallT}
                fill="#111317"
              />
            );
          })}

          {/* Front Facade Window Symbols: Double-line Glazing + Projecting Stone Sill */}
          {Array.from({ length: leftFrontWindows }).map((_, wIdx) => {
            const bayW = (wingW - wallT) / leftFrontWindows;
            const wx = ox + wallT * 0.5 + bayW * (wIdx + 0.5) - 6.5;
            return (
              <g key={`wl-${wIdx}`}>
                <rect x={wx} y={oy + planD - wallT} width={13} height={wallT} fill="#ffffff" stroke="#111317" strokeWidth="0.75" />
                <line x1={wx} y1={oy + planD - wallT * 0.62} x2={wx + 13} y2={oy + planD - wallT * 0.62} stroke="#1f6178" strokeWidth="0.7" />
                <line x1={wx} y1={oy + planD - wallT * 0.35} x2={wx + 13} y2={oy + planD - wallT * 0.35} stroke="#1f6178" strokeWidth="0.7" />
                <line x1={wx - 1.5} y1={oy + planD + 1.4} x2={wx + 14.5} y2={oy + planD + 1.4} stroke="#5a606a" strokeWidth="0.55" />
              </g>
            );
          })}
          {Array.from({ length: rightFrontWindows }).map((_, wIdx) => {
            const bayW = (wingW - wallT) / rightFrontWindows;
            const wx = ox + wingW + liwanW + bayW * (wIdx + 0.5) - 6.5;
            return (
              <g key={`wr-${wIdx}`}>
                <rect x={wx} y={oy + planD - wallT} width={13} height={wallT} fill="#ffffff" stroke="#111317" strokeWidth="0.75" />
                <line x1={wx} y1={oy + planD - wallT * 0.62} x2={wx + 13} y2={oy + planD - wallT * 0.62} stroke="#1f6178" strokeWidth="0.7" />
                <line x1={wx} y1={oy + planD - wallT * 0.35} x2={wx + 13} y2={oy + planD - wallT * 0.35} stroke="#1f6178" strokeWidth="0.7" />
                <line x1={wx - 1.5} y1={oy + planD + 1.4} x2={wx + 14.5} y2={oy + planD + 1.4} stroke="#5a606a" strokeWidth="0.55" />
              </g>
            );
          })}
        </g>

        {/* Balcony / Front Portico */}
        {(hasBalcony || hasPorticoColumns) && (
          <g>
            <rect
              x={ox + wingW - 5}
              y={oy + planD}
              width={liwanW + 10}
              height={15}
              fill="#f0eadf"
              stroke="#181b20"
              strokeWidth="1.1"
            />
            <circle cx={ox + wingW} cy={oy + planD + 12} r="2.2" fill="#181b20" />
            <circle cx={ox + wingW + liwanW} cy={oy + planD + 12} r="2.2" fill="#181b20" />
          </g>
        )}

        {/* External Stone Staircase */}
        {hasExternalStairs && (
          <g>
            <rect
              x={ox + planW}
              y={oy + planD * 0.2}
              width={16}
              height={planD * 0.6}
              fill="#ede7dc"
              stroke="#181b20"
              strokeWidth="1.1"
            />
            {Array.from({ length: 8 }).map((_, s) => (
              <line
                key={s}
                x1={ox + planW}
                y1={oy + planD * 0.2 + ((s + 1) * planD * 0.6) / 9}
                x2={ox + planW + 16}
                y2={oy + planD * 0.2 + ((s + 1) * planD * 0.6) / 9}
                stroke="#5f6670"
                strokeWidth="0.75"
              />
            ))}
          </g>
        )}

        {/* Section A-A Cut Line */}
        <line
          x1={ox - 18}
          y1={oy + planD * 0.5}
          x2={ox + planW + 18}
          y2={oy + planD * 0.5}
          stroke="#2a6f82"
          strokeWidth="0.9"
          strokeDasharray="6 3"
        />
        <circle cx={ox - 18} cy={oy + planD * 0.5} r="5.5" fill="#2a6f82" />
        <text x={ox - 18} y={oy + planD * 0.5 + 2.5} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#ffffff" fontFamily="monospace">
          A
        </text>
        <circle cx={ox + planW + 18} cy={oy + planD * 0.5} r="5.5" fill="#2a6f82" />
        <text x={ox + planW + 18} y={oy + planD * 0.5 + 2.5} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#ffffff" fontFamily="monospace">
          A
        </text>

        {/* Ragette Entry Axis Arrow */}
        {entryPattern === 'rear-direct' && (
          <g stroke="#b85d38" fill="#b85d38" strokeWidth="1.3">
            <line x1={ox + planW / 2} y1={oy - 15} x2={ox + planW / 2} y2={oy - 4} />
            <polygon points={`${ox + planW / 2},${oy - 1} ${ox + planW / 2 - 3.5},${oy - 7} ${ox + planW / 2 + 3.5},${oy - 7}`} />
          </g>
        )}
        {(entryPattern === 'side-corridor' || entryPattern === 'dual-side') && (
          <g stroke="#b85d38" fill="#b85d38" strokeWidth="1.3">
            <line x1={ox - 17} y1={oy + planD * 0.35} x2={ox - 4} y2={oy + planD * 0.35} />
            <polygon points={`${ox - 1},${oy + planD * 0.35} ${ox - 7},${oy + planD * 0.35 - 3.5} ${ox - 7},${oy + planD * 0.35 + 3.5}`} />
          </g>
        )}

        {/* CAD DIMENSION CHAINS (Wing + Liwan + Wing & Total Width / Depth) */}
        {renderDimH(ox, ox + wingW, oy + planD + 25, `${wingWidth.toFixed(1)}m`, '#666d77')}
        {renderDimH(ox + wingW, ox + wingW + liwanW, oy + planD + 25, `${liwanWidth.toFixed(1)}m`, '#b85d38')}
        {renderDimH(ox + wingW + liwanW, ox + planW, oy + planD + 25, `${wingWidth.toFixed(1)}m`, '#666d77')}
        {renderDimH(ox, ox + planW, oy + planD + 36, `${width.toFixed(1)} m`, '#181b20')}
        {renderDimV(ox - 10, oy, oy + planD, `${depth.toFixed(1)} m`, '#181b20')}

        {/* Metric Graphic Scale Bar (0 — 2 — 5m) */}
        <g transform={`translate(${originX + boxW - 74}, ${oy + planD + 66})`}>
          <rect x="0" y="0" width={2 * scale * 0.48} height="3.5" fill="#181b20" />
          <rect x={2 * scale * 0.48} y="0" width={3 * scale * 0.48} height="3.5" fill="#fdfbf7" stroke="#181b20" strokeWidth="0.6" />
          <text x="0" y="10" fontSize="6" fontFamily="monospace" fill="#4a505a">0</text>
          <text x={2 * scale * 0.48} y="10" textAnchor="middle" fontSize="6" fontFamily="monospace" fill="#4a505a">2m</text>
          <text x={5 * scale * 0.48} y="10" textAnchor="middle" fontSize="6" fontFamily="monospace" fill="#4a505a">5m</text>
        </g>
      </g>
    );
  };

  // --- Architectural Legend Block (bottom of SVG sheet) ---
  const renderLegendBar = (x: number, y: number, w: number) => {
    const wtLabel = (config.wallThickness ?? 0.65).toFixed(2);
    const items: Array<{ label: string; icon: 'wall' | 'door' | 'liwan' | 'plumb' | 'road' | 'section' }> = [
      { label: isHe ? `קיר אבן נושא ${wtLabel}מ׳` : `${wtLabel}m Stone Wall`, icon: 'wall' },
      { label: isHe ? 'פתיחת דלת 90°' : '90° Door Swing', icon: 'door' },
      { label: isHe ? 'ליוואן / ריצוף בלאט' : 'Liwan Balat Tile', icon: 'liwan' },
      { label: isHe ? 'מטבח / אמבטיה / WC' : 'Kitchen & Bath CAD', icon: 'plumb' },
      { label: isHe ? 'כביש / שביל / באר' : 'Road, Walk & Well', icon: 'road' },
      { label: isHe ? 'קו חתך מבני A–A' : 'Section Cut A–A', icon: 'section' },
    ];
    const colW = (w - 64) / items.length;
    return (
      <g>
        <rect x={x} y={y} width={w} height={24} fill="#f5f1e8" stroke="#181b20" strokeOpacity="0.18" strokeWidth="0.8" />
        <text x={x + 8} y={y + 14.5} fontSize="7.4" fontWeight="700" fill="#181b20" fontFamily="sans-serif">
          {isHe ? 'מקרא:' : 'LEGEND:'}
        </text>
        {items.map((item, idx) => {
          const ix = x + 54 + idx * colW;
          return (
            <g key={item.icon}>
              {item.icon === 'wall' && (
                <rect x={ix} y={y + 7.5} width={12} height={8} fill="url(#masonryHatch)" stroke="#181b20" strokeWidth="0.9" />
              )}
              {item.icon === 'door' && (
                <g>
                  <line x1={ix} y1={y + 15} x2={ix} y2={y + 7} stroke="#181b20" strokeWidth="1" />
                  <path d={`M ${ix} ${y + 7} A 8 8 0 0 1 ${ix + 8} ${y + 15}`} fill="none" stroke="#68707a" strokeWidth="0.8" strokeDasharray="2 1" />
                </g>
              )}
              {item.icon === 'liwan' && (
                <rect x={ix} y={y + 7.5} width={12} height={8} fill="#e8d6bc" stroke="#8d4021" strokeWidth="0.8" />
              )}
              {item.icon === 'plumb' && (
                <rect x={ix} y={y + 7.5} width={12} height={8} fill="#dceef5" stroke="#1f6178" strokeWidth="0.8" />
              )}
              {item.icon === 'road' && (
                <g>
                  <rect x={ix} y={y + 8} width={12} height={7} fill="#dadde1" stroke="#6b7280" strokeWidth="0.7" />
                  <line x1={ix + 2} y1={y + 11.5} x2={ix + 10} y2={y + 11.5} stroke="#ffffff" strokeWidth="0.9" strokeDasharray="2 1.5" />
                </g>
              )}
              {item.icon === 'section' && (
                <line x1={ix} y1={y + 11.5} x2={ix + 12} y2={y + 11.5} stroke="#2a6f82" strokeWidth="1.2" strokeDasharray="4 2" />
              )}
              <text x={ix + 16} y={y + 14.5} fontSize="6.8" fill="#3a404a" fontFamily="sans-serif">
                {item.label}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  // --- Front Elevation drawing (ISO Architectural Facade with Ashlar Coursing, Keystones, Shutters & Elevation Datums) ---
  const renderElevation = (originX: number, originY: number, boxW: number, boxH: number) => {
    const elevScale = Math.min(
      14.5,
      (boxW - 88) / Math.max(width, 1),
      (boxH - 118) / Math.max(totalHeight, 1),
    );
    const eW = width * elevScale;
    const elevOx = originX + (boxW - eW) * 0.44;
    const elevBaseY = originY + boxH - 42;
    const eFloorH = floorHeight * elevScale;
    const eTotalH = stories * eFloorH;
    const eLiwanW = eW * liwanWidthRatio;
    const eWingW = (eW - eLiwanW) / 2;
    const roofPeakH =
      roofStyle === 'marseilles-hip' || roofStyle === 'marseilles-gable'
        ? Math.min(36, eW * 0.16 + 12)
        : roofStyle === 'jerusalem-domes'
          ? 24
          : 32;

    return (
      <g>
        <text
          x={originX + 12}
          y={originY + 18}
          fontSize="10.2"
          fontWeight="700"
          fill="#181b20"
          fontFamily="sans-serif"
        >
          {t.svgElevationLabel}
        </text>
        <text
          x={originX + 12}
          y={originY + 29}
          fontSize="6.8"
          fontFamily="monospace"
          fill="#626872"
        >
          {isHe ? 'חזית דרומית · אבן גיר מסותתת ותריסי עץ' : 'SOUTH FACADE · ASHLAR LIMESTONE & TIMBER SHUTTERS'}
        </text>

        {/* Structural Grid Axes A–D */}
        <g opacity="0.65">
          {[
            { x: elevOx, label: 'A' },
            { x: elevOx + eWingW, label: 'B' },
            { x: elevOx + eWingW + eLiwanW, label: 'C' },
            { x: elevOx + eW, label: 'D' },
          ].map((ax) => (
            <g key={`el-ax-${ax.label}`}>
              <line
                x1={ax.x}
                y1={elevBaseY - eTotalH - roofPeakH - 12}
                x2={ax.x}
                y2={elevBaseY + 6}
                stroke="#7a828f"
                strokeWidth="0.45"
                strokeDasharray="5 2 1.2 2"
              />
              {renderGridBubble(ax.x, elevBaseY - eTotalH - roofPeakH - 18, ax.label)}
            </g>
          ))}
        </g>

        {/* Ground Plinth + Heavy Ground Line */}
        <rect
          x={elevOx - 6}
          y={elevBaseY - 4}
          width={eW + 12}
          height={4}
          fill="#dfd7c8"
          stroke="#181b20"
          strokeWidth="0.85"
        />
        <line
          x1={elevOx - 22}
          y1={elevBaseY}
          x2={elevOx + eW + 22}
          y2={elevBaseY}
          stroke="#111317"
          strokeWidth="1.9"
        />

        {Array.from({ length: stories }).map((_, st) => {
          const sy = elevBaseY - (st + 1) * eFloorH;
          const archSpan = eLiwanW / centralArchCount;
          const courseCount = Math.max(4, Math.round(eFloorH / 7));

          return (
            <g key={st}>
              {/* Ashlar Stone Wall Mass */}
              <rect
                x={elevOx}
                y={sy}
                width={eW}
                height={eFloorH}
                fill="#f6f2ea"
                stroke="#111317"
                strokeWidth="1.35"
              />

              {/* Subtle Ashlar Stone Coursing Hairlines */}
              {Array.from({ length: courseCount - 1 }).map((__, cIdx) => {
                const cy = sy + ((cIdx + 1) * eFloorH) / courseCount;
                return (
                  <line
                    key={`cs-${cIdx}`}
                    x1={elevOx + 1}
                    y1={cy}
                    x2={elevOx + eW - 1}
                    y2={cy}
                    stroke="#d8cfc0"
                    strokeWidth="0.45"
                  />
                );
              })}

              {/* Inter-story Belt Course Cornice */}
              <rect
                x={elevOx - 2}
                y={sy - 1.5}
                width={eW + 4}
                height={3}
                fill="#e9e0d0"
                stroke="#181b20"
                strokeWidth="0.7"
              />

              {/* Corner Stone Quoins */}
              {[0, 2, 4].map((q) => {
                const qy = sy + 4 + q * (eFloorH / 6);
                if (qy + 4 > sy + eFloorH) return null;
                return (
                  <g key={`qn-${q}`} fill="#e6dccb" stroke="#8e8373" strokeWidth="0.45">
                    <rect x={elevOx} y={qy} width={4.2} height={4.2} />
                    <rect x={elevOx + eW - 4.2} y={qy} width={4.2} height={4.2} />
                  </g>
                );
              })}

              {/* Central Liwan Arched Arcade with Voussoir Keystones & Fanlight Mullions */}
              {Array.from({ length: centralArchCount }).map((__, a) => {
                const ax = elevOx + eWingW + a * archSpan + archSpan * 0.13;
                const aw = archSpan * 0.74;
                const ah = eFloorH * 0.7;
                const ay = sy + eFloorH - ah;
                const archMidX = ax + aw / 2;
                const springY = ay + aw / 2;
                return (
                  <g key={a}>
                    {/* Outer stone arch ring */}
                    <path
                      d={`M ${ax - 1.4} ${sy + eFloorH - 1} L ${ax - 1.4} ${springY} A ${aw / 2 + 1.4} ${
                        aw / 2 + 1.4
                      } 0 0 1 ${ax + aw + 1.4} ${springY} L ${ax + aw + 1.4} ${sy + eFloorH - 1} Z`}
                      fill="#ede4d4"
                      stroke="#8d4021"
                      strokeWidth="0.9"
                    />
                    {/* Glazed arched opening */}
                    <path
                      d={`M ${ax} ${sy + eFloorH - 1} L ${ax} ${springY} A ${aw / 2} ${
                        aw / 2
                      } 0 0 1 ${ax + aw} ${springY} L ${ax + aw} ${sy + eFloorH - 1} Z`}
                      fill="#d2e2eb"
                      stroke="#2b333d"
                      strokeWidth="0.95"
                    />
                    {/* Fanlight transom + radial mullion */}
                    <line x1={ax} y1={springY} x2={ax + aw} y2={springY} stroke="#5a4332" strokeWidth="0.7" />
                    <line x1={archMidX} y1={ay} x2={archMidX} y2={sy + eFloorH - 1} stroke="#5a4332" strokeWidth="0.65" />
                    {/* Keystone accent */}
                    <polygon
                      points={`${archMidX - 1.8},${ay - 2.6} ${archMidX + 1.8},${ay - 2.6} ${archMidX + 1.2},${ay + 0.6} ${archMidX - 1.2},${ay + 0.6}`}
                      fill="#b85d38"
                    />
                  </g>
                );
              })}

              {/* Left & Right Wing Windows with Louvered Timber Shutters + Stone Sill & Lintel */}
              {Array.from({ length: leftFrontWindows }).map((__, wIdx) => {
                const bayW = eWingW / leftFrontWindows;
                const ww = Math.min(12.5, bayW * 0.42);
                const wh = eFloorH * 0.46;
                const wx = elevOx + bayW * (wIdx + 0.5) - ww / 2;
                const wy = sy + eFloorH * 0.26;
                const shW = Math.min(4.2, ww * 0.34);
                return (
                  <g key={`l-${wIdx}`}>
                    <rect x={wx - shW - 0.5} y={wy} width={shW} height={wh} fill="#4b6352" stroke="#243028" strokeWidth="0.55" />
                    <rect x={wx + ww + 0.5} y={wy} width={shW} height={wh} fill="#4b6352" stroke="#243028" strokeWidth="0.55" />
                    <rect x={wx} y={wy} width={ww} height={wh} fill="#d2e2eb" stroke="#181b20" strokeWidth="0.95" />
                    <line x1={wx + ww / 2} y1={wy} x2={wx + ww / 2} y2={wy + wh} stroke="#2d323a" strokeWidth="0.65" />
                    <line x1={wx} y1={wy + wh * 0.36} x2={wx + ww} y2={wy + wh * 0.36} stroke="#2d323a" strokeWidth="0.6" />
                    <rect x={wx - 1.6} y={wy - 2.2} width={ww + 3.2} height={2.2} fill="#dfd4c1" stroke="#5a5248" strokeWidth="0.5" />
                    <rect x={wx - 1.8} y={wy + wh} width={ww + 3.6} height={2} fill="#d4c8b4" stroke="#5a5248" strokeWidth="0.5" />
                  </g>
                );
              })}

              {Array.from({ length: rightFrontWindows }).map((__, wIdx) => {
                const bayW = eWingW / rightFrontWindows;
                const ww = Math.min(12.5, bayW * 0.42);
                const wh = eFloorH * 0.46;
                const wx = elevOx + eWingW + eLiwanW + bayW * (wIdx + 0.5) - ww / 2;
                const wy = sy + eFloorH * 0.26;
                const shW = Math.min(4.2, ww * 0.34);
                return (
                  <g key={`r-${wIdx}`}>
                    <rect x={wx - shW - 0.5} y={wy} width={shW} height={wh} fill="#4b6352" stroke="#243028" strokeWidth="0.55" />
                    <rect x={wx + ww + 0.5} y={wy} width={shW} height={wh} fill="#4b6352" stroke="#243028" strokeWidth="0.55" />
                    <rect x={wx} y={wy} width={ww} height={wh} fill="#d2e2eb" stroke="#181b20" strokeWidth="0.95" />
                    <line x1={wx + ww / 2} y1={wy} x2={wx + ww / 2} y2={wy + wh} stroke="#2d323a" strokeWidth="0.65" />
                    <line x1={wx} y1={wy + wh * 0.36} x2={wx + ww} y2={wy + wh * 0.36} stroke="#2d323a" strokeWidth="0.6" />
                    <rect x={wx - 1.6} y={wy - 2.2} width={ww + 3.2} height={2.2} fill="#dfd4c1" stroke="#5a5248" strokeWidth="0.5" />
                    <rect x={wx - 1.8} y={wy + wh} width={ww + 3.6} height={2} fill="#d4c8b4" stroke="#5a5248" strokeWidth="0.5" />
                  </g>
                );
              })}

              {/* Floor-level Elevation Datum */}
              {renderDatumMarker(elevOx + eW + 4, sy, `+${((st + 1) * floorHeight).toFixed(2)}`, 'right')}
            </g>
          );
        })}

        {/* Roof silhouette with eaves shadow & tile hatching */}
        {roofStyle === 'marseilles-hip' || roofStyle === 'marseilles-gable' ? (
          <g>
            <rect x={elevOx} y={elevBaseY - eTotalH} width={eW} height={3} fill="#181b20" fillOpacity="0.14" />
            <polygon
              points={`${elevOx - 7},${elevBaseY - eTotalH} ${elevOx + eW / 2},${
                elevBaseY - eTotalH - roofPeakH
              } ${elevOx + eW + 7},${elevBaseY - eTotalH}`}
              fill="url(#roofTileHatch)"
              stroke="#111317"
              strokeWidth="1.45"
            />
          </g>
        ) : roofStyle === 'jerusalem-domes' ? (
          <g>
            <path
              d={`M ${elevOx + eWingW} ${elevBaseY - eTotalH} A ${eLiwanW / 2} 22 0 0 1 ${
                elevOx + eWingW + eLiwanW
              } ${elevBaseY - eTotalH}`}
              fill="#eae0cf"
              stroke="#111317"
              strokeWidth="1.45"
            />
            <rect
              x={elevOx}
              y={elevBaseY - eTotalH - 9}
              width={eW}
              height={9}
              fill="#f4eee2"
              stroke="#111317"
              strokeWidth="1.25"
            />
          </g>
        ) : (
          <g>
            <rect
              x={elevOx}
              y={elevBaseY - eTotalH - 9}
              width={eW}
              height={9}
              fill="#f4eee2"
              stroke="#111317"
              strokeWidth="1.25"
            />
            <rect
              x={elevOx + eWingW}
              y={elevBaseY - eTotalH - 32}
              width={eLiwanW}
              height={23}
              fill="#f6f2ea"
              stroke="#111317"
              strokeWidth="1.35"
            />
          </g>
        )}

        {/* Ground & Ridge Elevation Datums + Horizontal Width Dimension */}
        {renderDatumMarker(elevOx + eW + 4, elevBaseY, '±0.00', 'right', '#8d4021')}
        {renderDatumMarker(elevOx + eW + 4, elevBaseY - eTotalH - roofPeakH, `+${totalHeight.toFixed(2)}`, 'right')}
        {renderDimH(elevOx, elevOx + eW, elevBaseY + 17, `${width.toFixed(1)} m`, '#181b20')}
      </g>
    );
  };

  // --- Cross Section A–A drawing (Synchronized with 3D 4-Strata Geological Cutaway, Stepped Footings & Vaulted Cistern) ---
  const renderSectionAA = (originX: number, originY: number, boxW: number, boxH: number) => {
    const subsurfaceDepthM = 4.94;
    const secScale = Math.min(
      13.2,
      (boxW - 92) / Math.max(width, 1),
      (boxH - 102) / Math.max(totalHeight + subsurfaceDepthM, 1),
    );
    const sW = width * secScale;
    const sx = originX + (boxW - sW) * 0.43;
    const sFloorH = floorHeight * secScale;
    const sTotalH = stories * sFloorH;
    const sLiwanW = sW * liwanWidthRatio;
    const sWingW = (sW - sLiwanW) / 2;
    const sSubH = subsurfaceDepthM * secScale;
    const baseY = originY + boxH - Math.max(58, sSubH + 22);
    const wallPx = Math.max(4.5, (config.wallThickness ?? 0.65) * secScale);

    // 4 geological strata heights matching buildSubsurfaceAndDims.ts (-0.46, -1.15, -2.15, -3.40, -4.94m)
    const kurkarH = Math.max(3, 0.46 * secScale);
    const terraH = Math.max(7, 0.69 * secScale);
    const hamraH = Math.max(9, 1.0 * secScale);
    const nariH = Math.max(11, 1.25 * secScale);
    const bedrockH = Math.max(13, 1.54 * secScale);

    const yKurkar = baseY;
    const yTerra = yKurkar + kurkarH;
    const yHamra = yTerra + terraH;
    const yNari = yHamra + hamraH;
    const yBedrock = yNari + nariH;
    const yBottom = yBedrock + bedrockH;

    const soilPadL = 22;
    const soilPadR = 22;
    const soilX = sx - soilPadL;
    const soilW = sW + soilPadL + soilPadR;

    const bearingXs = [sx, sx + sWingW, sx + sWingW + sLiwanW, sx + sW];
    const footDepth = kurkarH + terraH + hamraH + nariH * 0.35;

    return (
      <g>
        <text
          x={originX + 12}
          y={originY + 18}
          fontSize="10.2"
          fontWeight="700"
          fill="#181b20"
          fontFamily="sans-serif"
        >
          {t.svgSectionLabel}
        </text>
        <text
          x={originX + 12}
          y={originY + 29}
          fontSize="6.5"
          fontFamily="monospace"
          fill="#626872"
        >
          {isHe
            ? 'חתך קרקע מלא · יסודות אבן מדורגים, 4 שכבות גאולוגיות ובור מים'
            : 'GEOLOGICAL SECTION · STEPPED FOOTINGS, 4 STRATA & CISTERN'}
        </text>

        {/* Structural Grid Axes A–D */}
        <g opacity="0.65">
          {bearingXs.map((bx, idx) => {
            const lbl = ['A', 'B', 'C', 'D'][idx];
            return (
              <g key={`sec-ax-${lbl}`}>
                <line
                  x1={bx}
                  y1={baseY - sTotalH - 42}
                  x2={bx}
                  y2={yBottom + 4}
                  stroke="#7a828f"
                  strokeWidth="0.45"
                  strokeDasharray="5 2 1.2 2"
                />
                {renderGridBubble(bx, baseY - sTotalH - 48, lbl)}
              </g>
            );
          })}
        </g>

        {/* 4 STRATIFIED GEOLOGICAL LAYERS + KURKAR SUB-BASE */}
        <g>
          {/* Compacted Kurkar sub-base under courtyard & floor slab */}
          <rect x={soilX} y={yKurkar} width={soilW} height={kurkarH} fill="#e8dfc9" stroke="#8a7e6b" strokeWidth="0.6" />
          {/* Layer 1: Terra Rossa */}
          <rect x={soilX} y={yTerra} width={soilW} height={terraH} fill="url(#terraRossaHatch)" stroke="#6d4b37" strokeWidth="0.6" />
          {/* Layer 2: Hamra Clay */}
          <rect x={soilX} y={yHamra} width={soilW} height={hamraH} fill="url(#hamraHatch)" stroke="#75553e" strokeWidth="0.6" />
          {/* Layer 3: Nari Chalky Crust */}
          <rect x={soilX} y={yNari} width={soilW} height={nariH} fill="url(#nariHatch)" stroke="#7c7568" strokeWidth="0.6" />
          {/* Layer 4: Meleke Limestone Bedrock */}
          <rect x={soilX} y={yBedrock} width={soilW} height={bedrockH} fill="url(#bedrockHatch)" stroke="#555b62" strokeWidth="0.7" />

          {/* Groundwater Aquifer Seam in Bedrock */}
          <line
            x1={soilX + 2}
            y1={yBedrock + bedrockH * 0.56}
            x2={soilX + soilW - 2}
            y2={yBedrock + bedrockH * 0.56}
            stroke="#2a7f9c"
            strokeWidth="1.25"
            strokeDasharray="5 3"
          />

          {/* Outer Monolith Section Cut Outline */}
          <rect x={soilX} y={yKurkar} width={soilW} height={yBottom - yKurkar} fill="none" stroke="#111317" strokeWidth="1.25" />

          {/* Hillside retaining terrace on left if hillside topography */}
          {topography === 'hillside' && (
            <path
              d={`M ${soilX} ${baseY - sFloorH * 0.58} L ${sx - wallPx * 0.5} ${baseY - sFloorH * 0.58} L ${sx - wallPx * 0.5} ${baseY} L ${soilX} ${baseY} Z`}
              fill="url(#terraRossaHatch)"
              stroke="#111317"
              strokeWidth="1.05"
            />
          )}

          {/* Strata geological labels on left edge */}
          <text x={soilX + 3} y={yTerra + terraH * 0.68} fontSize="4.8" fontFamily="monospace" fill="#4f2d1b" fontWeight="700">
            {isHe ? 'טרה רוסה' : 'TERRA ROSSA'}
          </text>
          <text x={soilX + 3} y={yHamra + hamraH * 0.66} fontSize="4.8" fontFamily="monospace" fill="#5b3b24" fontWeight="700">
            {isHe ? 'חמרה' : 'HAMRA CLAY'}
          </text>
          <text x={soilX + 3} y={yNari + nariH * 0.64} fontSize="4.8" fontFamily="monospace" fill="#4c473e" fontWeight="700">
            {isHe ? 'נארי' : 'NARI CHALK'}
          </text>
          <text x={soilX + 3} y={yBedrock + bedrockH * 0.44} fontSize="4.8" fontFamily="monospace" fill="#323840" fontWeight="700">
            {isHe ? 'סלע גיר' : 'LIMESTONE BEDROCK'}
          </text>
        </g>

        {/* 3-TIER STEPPED STONE STRIP FOOTINGS + BLINDING CONCRETE PADS (Walls A, B, C, D) */}
        {bearingXs.map((bx, idx) => {
          const isOuter = idx === 0 || idx === 3;
          const w1 = isOuter ? wallPx * 1.35 : wallPx * 1.1;
          const w2 = w1 + 4;
          const w3 = w2 + 4;
          const t1 = footDepth * 0.32;
          const t2 = footDepth * 0.34;
          const t3 = footDepth * 0.34;
          return (
            <g key={`ft-${idx}`}>
              {/* Tier 1 upper foundation stem */}
              <rect x={bx - w1 / 2} y={baseY} width={w1} height={t1} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="0.85" />
              {/* Tier 2 stepped stone course */}
              <rect x={bx - w2 / 2} y={baseY + t1} width={w2} height={t2} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="0.85" />
              {/* Tier 3 wide bearing footing */}
              <rect x={bx - w3 / 2} y={baseY + t1 + t2} width={w3} height={t3} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="0.95" />
              {/* Blinding concrete pad */}
              <rect x={bx - (w3 + 3) / 2} y={baseY + footDepth} width={w3 + 3} height={2.5} fill="#8a8f96" stroke="#111317" strokeWidth="0.65" />
              {/* Bedrock anchor pier under outer walls */}
              {isOuter && (
                <rect
                  x={bx - w1 * 0.42}
                  y={baseY + footDepth + 2.5}
                  width={w1 * 0.84}
                  height={Math.max(4, yBedrock + 5 - (baseY + footDepth + 2.5))}
                  fill="#9ca2aa"
                  stroke="#111317"
                  strokeWidth="0.7"
                />
              )}
            </g>
          );
        })}

        {/* VAULTED UNDERGROUND RAINWATER CISTERN (BOR MAYIM) UNDER CENTRAL LIWAN */}
        {hasWellAndCistern && (
          <g>
            {(() => {
              const cx = sx + sWingW + sLiwanW * 0.5;
              const cw = Math.min(sLiwanW * 0.68, 42);
              const ch = Math.max(18, terraH + hamraH + nariH * 0.58);
              const cTop = yTerra + 2;
              const cBot = cTop + ch;
              const waterY = cBot - ch * 0.44;
              return (
                <g>
                  {/* Cistern intake neck from floor slab */}
                  <rect x={cx - 3} y={baseY} width={6} height={cTop - baseY + 2} fill="#e6d6c7" stroke="#181b20" strokeWidth="0.75" />
                  {/* Vaulted cistern chamber lined in pink hydraulic plaster */}
                  <path
                    d={`M ${cx - cw / 2} ${cBot} L ${cx - cw / 2} ${cTop + 7} Q ${cx} ${cTop - 3} ${cx + cw / 2} ${cTop + 7} L ${cx + cw / 2} ${cBot} Z`}
                    fill="#ebd4c8"
                    stroke="#7a3c28"
                    strokeWidth="1.2"
                  />
                  {/* Stored turquoise rainwater */}
                  <rect
                    x={cx - cw / 2 + 1}
                    y={waterY}
                    width={cw - 2}
                    height={cBot - waterY - 0.8}
                    fill="#68b7cf"
                    fillOpacity="0.68"
                  />
                  <line
                    x1={cx - cw / 2 + 1}
                    y1={waterY}
                    x2={cx + cw / 2 - 1}
                    y2={waterY}
                    stroke="#1c647d"
                    strokeWidth="1"
                  />
                  <text
                    x={cx}
                    y={cBot - 3.5}
                    textAnchor="middle"
                    fontSize="5.2"
                    fontWeight="700"
                    fill="#124557"
                    fontFamily="sans-serif"
                  >
                    {isHe ? 'בור מים' : 'CISTERN'}
                  </text>
                </g>
              );
            })()}
          </g>
        )}

        {/* ABOVE-GRADE SUPERSTRUCTURE CUT SECTION */}
        {Array.from({ length: stories }).map((_, st) => {
          const sy = baseY - (st + 1) * sFloorH;
          return (
            <g key={st}>
              {/* Interior Room & Central Liwan Background */}
              <rect x={sx} y={sy} width={sW} height={sFloorH} fill="#fbf8f2" stroke="none" />
              <rect x={sx + sWingW} y={sy} width={sLiwanW} height={sFloorH} fill="#f2e6d4" stroke="none" />

              {/* Cut Masonry Walls (ISO heavy poché) */}
              <rect x={sx - wallPx * 0.5} y={sy} width={wallPx} height={sFloorH} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1.2" />
              <rect x={sx + sW - wallPx * 0.5} y={sy} width={wallPx} height={sFloorH} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1.2" />
              <rect x={sx + sWingW - wallPx * 0.35} y={sy} width={wallPx * 0.7} height={sFloorH} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1" />
              <rect x={sx + sWingW + sLiwanW - wallPx * 0.35} y={sy} width={wallPx * 0.7} height={sFloorH} fill="url(#masonryHatch)" stroke="#111317" strokeWidth="1" />

              {/* Liwan Transverse Vault Arch */}
              <path
                d={`M ${sx + sWingW + wallPx * 0.4} ${sy + sFloorH * 0.42} A ${sLiwanW * 0.44} ${
                  sFloorH * 0.3
                } 0 0 1 ${sx + sWingW + sLiwanW - wallPx * 0.4} ${sy + sFloorH * 0.42}`}
                fill="none"
                stroke="#b85d38"
                strokeWidth="1.45"
              />

              {/* Structural Floor / Ceiling Slab */}
              <rect x={sx - wallPx * 0.5} y={sy - 2.2} width={sW + wallPx} height={4.4} fill="#20242b" />

              {/* Story Elevation Datum Triangle */}
              {renderDatumMarker(sx + sW + soilPadR - 2, sy, `+${((st + 1) * floorHeight).toFixed(2)}`, 'right')}
            </g>
          );
        })}

        {/* Ground Slab Cut */}
        <rect x={sx - wallPx * 0.5} y={baseY - 2.5} width={sW + wallPx} height={4.5} fill="#20242b" />

        {/* Roof Structure Cut (Timber King-Post Truss / Masonry Cross-Vault Domes / Al-Alali) */}
        {roofStyle === 'marseilles-hip' || roofStyle === 'marseilles-gable' ? (
          <g>
            <polygon
              points={`${sx - 6},${baseY - sTotalH} ${sx + sW / 2},${baseY - sTotalH - 30} ${
                sx + sW + 6
              },${baseY - sTotalH}`}
              fill="#f4ece0"
              stroke="#8d4021"
              strokeWidth="2.1"
            />
            <line x1={sx + sW / 2} y1={baseY - sTotalH - 28} x2={sx + sW / 2} y2={baseY - sTotalH} stroke="#6b442a" strokeWidth="1.3" />
            <line x1={sx + sW / 2} y1={baseY - sTotalH - 12} x2={sx + sW * 0.24} y2={baseY - sTotalH} stroke="#6b442a" strokeWidth="1.05" />
            <line x1={sx + sW / 2} y1={baseY - sTotalH - 12} x2={sx + sW * 0.76} y2={baseY - sTotalH} stroke="#6b442a" strokeWidth="1.05" />
          </g>
        ) : roofStyle === 'jerusalem-domes' ? (
          <g>
            <path d={`M ${sx + 3} ${baseY - sTotalH} A ${sWingW / 2} 14 0 0 1 ${sx + sWingW - 2} ${baseY - sTotalH}`} fill="#ede3d2" stroke="#111317" strokeWidth="1.8" />
            <path d={`M ${sx + sWingW} ${baseY - sTotalH} A ${sLiwanW / 2} 22 0 0 1 ${sx + sWingW + sLiwanW} ${baseY - sTotalH}`} fill="#ede3d2" stroke="#111317" strokeWidth="2" />
            <path d={`M ${sx + sWingW + sLiwanW + 2} ${baseY - sTotalH} A ${sWingW / 2} 14 0 0 1 ${sx + sW - 3} ${baseY - sTotalH}`} fill="#ede3d2" stroke="#111317" strokeWidth="1.8" />
          </g>
        ) : (
          <rect x={sx + sWingW} y={baseY - sTotalH - 28} width={sLiwanW} height={28} fill="#fbf8f2" stroke="#111317" strokeWidth="1.7" />
        )}

        {/* Liwan Space Label + Elevation Datums (±0.00, Footings -2.55, Bedrock -4.94) */}
        <text
          x={sx + sW / 2}
          y={baseY - sFloorH * 0.42}
          textAnchor="middle"
          fontSize="8.2"
          fontWeight="700"
          fill="#8d4021"
          fontFamily="sans-serif"
        >
          {t.liwanLabel}
        </text>
        {renderDatumMarker(sx + sW + soilPadR - 2, baseY, '±0.00', 'right', '#8d4021')}
        {renderDatumMarker(sx + sW + soilPadR - 2, baseY + footDepth, '-2.55', 'right', '#5a5248')}
        {renderDatumMarker(sx + sW + soilPadR - 2, yBottom, '-4.94', 'right', '#3a404a')}
      </g>
    );
  };

  const svgViewBox =
    activeView === 'sheet'
      ? '0 0 1000 475'
      : activeView === 'compare'
        ? '0 0 880 465'
        : '0 0 460 445';

  const scheduleRows = [
    { label: t.schedule.grossArea, value: `${Math.round(grossArea)} m²` },
    { label: t.schedule.footprintArea, value: `${Math.round(footprintArea)} m²` },
    { label: t.schedule.liwanArea, value: `${liwanAreaPerFloor.toFixed(1)} m²` },
    { label: t.schedule.liwanShare, value: `${Math.round(liwanWidthRatio * 100)}% (${liwanWidth.toFixed(1)} m)` },
    { label: t.schedule.flankingRooms, value: `${roomsPerFloor} (${effectiveRoomsPerWing} × 2)` },
    { label: t.schedule.avgRoomArea, value: `${avgRoomArea.toFixed(1)} m²` },
    { label: t.schedule.wallThickness, value: `${(config.wallThickness ?? 0.65).toFixed(2)} m` },
    { label: t.schedule.clearHeight, value: `${floorHeight.toFixed(1)} m (${totalHeight.toFixed(1)} m)` },
    { label: t.schedule.facadeRhythm, value: `${centralArchCount} · ${leftFrontWindows}L / ${rightFrontWindows}R` },
    { label: t.schedule.roofType, value: copy.roofs[roofStyle] },
    { label: t.schedule.stoneFinish, value: copy.stones[stoneFinish] },
    { label: t.schedule.entryAxis, value: copy.entryPatterns[entryPattern] },
  ];

  const viewTabs: Array<{ id: DrawingView; label: string }> = [
    { id: 'plan', label: t.tabPlan },
    { id: 'compare', label: isHe ? 'אז מול היום' : 'Then vs Today' },
    { id: 'elevation', label: t.tabElevation },
    { id: 'section', label: t.tabSection },
    { id: 'schedule', label: t.tabSchedule },
    { id: 'sheet', label: t.tabAll },
  ];

  const sheetBody = (
    <div className="flex flex-col h-full bg-[#faf8f4] text-[#181b20] studio-surface">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#181b20]/12 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold text-[#181b20] truncate leading-tight">
            {isSplit ? t.splitTitle : t.modalTitle}
          </h2>
          <p className="text-[11px] text-[#636973] font-mono-tabular truncate">
            {houseName} · {width.toFixed(1)} × {depth.toFixed(1)}m · {t.storiesShort(stories)} ·{' '}
            {centralArchCount} {t.archesUnit}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSplit && onChangeSplitPercent && typeof split3dPercent === 'number' && (
            <div
              className="hidden sm:inline-flex items-center border border-[#181b20]/16 rounded-[2px] bg-[#f4f1ea] p-0.5 text-[10px] font-mono-tabular"
              role="group"
              aria-label={isHe ? 'יחס מסכים 3D מול 2D' : '3D / 2D Split Ratio'}
            >
              {[
                { pct: 70, label: isHe ? '3D גדול' : '70/30' },
                { pct: 50, label: '50/50' },
                { pct: 30, label: isHe ? '2D גדול' : '30/70' },
              ].map((preset) => {
                const active = Math.abs(split3dPercent - preset.pct) <= 5;
                return (
                  <button
                    key={preset.pct}
                    type="button"
                    onClick={() => onChangeSplitPercent(preset.pct)}
                    className={`px-1.5 py-0.5 rounded-[1px] transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#b85d38] text-[#faf8f4] font-semibold'
                        : 'text-[#525862] hover:text-[#181b20]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          )}
          {activeView !== 'schedule' && (
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#181b20] text-[#faf8f4] rounded-[2px] hover:bg-[#b85d38] transition-colors cursor-pointer whitespace-nowrap"
              aria-label={t.exportSvgAria}
            >
              <Download className="w-3 h-3" />
              <span>SVG</span>
            </button>
          )}
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className="p-1.5 text-[#5a606a] hover:text-[#181b20] border border-[#181b20]/14 rounded-[2px] cursor-pointer"
              aria-label={isSplit ? t.expandAria : t.dockAria}
              title={isSplit ? t.expandTitle : t.dockTitle}
            >
              {isSplit ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#5a606a] hover:text-[#181b20] cursor-pointer"
            aria-label={t.closeAria}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sub-view Switcher + Era Floor-Plan Mode Toggle (available in both Split & Full Modal) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[#181b20]/10 bg-[#f4f1ea] shrink-0">
        <div
          className="flex items-center gap-1 overflow-x-auto studio-scroll"
          role="tablist"
          aria-label={t.viewsAria}
        >
          {viewTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={drawingView === item.id}
              onClick={() => setDrawingView(item.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                drawingView === item.id
                  ? 'bg-[#181b20] text-[#faf8f4]'
                  : 'text-[#555b65] hover:text-[#181b20] hover:bg-[#181b20]/6'
              }`}
            >
              {item.id === 'compare' && <Columns2 className="w-3 h-3" />}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {(activeView === 'plan' || activeView === 'sheet') && (
          <div className="flex items-center gap-1 text-[11px]">
            {(
              [
                { id: 'sync', label: isHe ? 'מסונכרן' : 'Sync 3D' },
                { id: 'then', label: isHe ? 'אז (1920)' : 'Then (1920)' },
                { id: 'today', label: isHe ? 'היום (2026)' : 'Today (2026)' },
              ] as Array<{ id: PlanEraSelection; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPlanEra(opt.id)}
                className={`px-2 py-0.5 rounded-[2px] border text-[10.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  planEra === opt.id
                    ? 'bg-[#b85d38] border-[#b85d38] text-[#faf8f4]'
                    : 'bg-white border-[#181b20]/14 text-[#4c525c] hover:text-[#181b20]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Synchronized Drafting Canvas OR Architectural Schedule */}
      <div className="flex-1 overflow-auto studio-scroll bg-[#f1eee7] p-3 flex flex-col justify-center">
        {activeView === 'schedule' ? (
          <div className="bg-[#fdfbf7] border border-[#181b20]/16 p-4 space-y-4 my-auto">
            <div>
              <h3 className="font-display text-base font-bold text-[#181b20]">
                {t.schedule.heading}
              </h3>
              <p className="text-[11px] text-[#636973]">{t.schedule.subtitle}</p>
            </div>

            <div className="divide-y divide-[#181b20]/10 border-y border-[#181b20]/14">
              {scheduleRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-3 py-1.5 text-xs"
                >
                  <span className="text-[#4e545e]">{row.label}</span>
                  <span className="font-mono-tabular font-medium text-[#181b20] text-end">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="bg-[#f4f1ea] border border-[#181b20]/10 p-3 space-y-1">
              <div className="text-[11px] font-semibold text-[#8d4021]">
                {t.schedule.climateNoteTitle}
              </div>
              <p className="text-[11px] text-[#4a505a] leading-relaxed">
                {t.schedule.climateNote(
                  Math.round(liwanWidthRatio * 100),
                  roofStyle === 'jerusalem-domes',
                )}
              </p>
            </div>
          </div>
        ) : (
          <svg
            ref={svgRef}
            viewBox={svgViewBox}
            xmlns="http://www.w3.org/2000/svg"
            direction="ltr"
            role="img"
            aria-label={`${houseName} — ${width.toFixed(1)} × ${depth.toFixed(1)} m, ${t.storiesShort(stories)}`}
            className="w-full h-auto bg-[#fdfbf7] text-[#181b20] border border-[#181b20]/16 shadow-sm"
          >
            <title>
              {houseName} ({width.toFixed(1)}m × {depth.toFixed(1)}m)
            </title>
            <defs>
              <pattern id="draftGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#ebe6dc" strokeWidth="0.7" />
              </pattern>
              <pattern id="masonryHatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="5" height="5" fill="#d4cdc0" />
                <line x1="0" y1="0" x2="0" y2="5" stroke="#1c2026" strokeWidth="1.25" />
              </pattern>
              <pattern id="balatGrid" width="12" height="12" patternUnits="userSpaceOnUse">
                <path d="M 12 0 L 0 0 0 12" fill="none" stroke="#c8b397" strokeWidth="0.6" />
                <circle cx="6" cy="6" r="1.1" fill="#b89872" fillOpacity="0.45" />
              </pattern>
              <pattern id="roofTileHatch" width="7" height="6" patternUnits="userSpaceOnUse">
                <rect width="7" height="6" fill="#c76e50" />
                <line x1="0" y1="5.5" x2="7" y2="5.5" stroke="#8d3f25" strokeWidth="0.7" />
                <line x1="3.5" y1="0" x2="3.5" y2="6" stroke="#a45136" strokeWidth="0.45" />
              </pattern>
              <pattern id="terraRossaHatch" width="10" height="10" patternUnits="userSpaceOnUse">
                <rect width="10" height="10" fill="#d7b39b" />
                <line x1="1" y1="3" x2="5" y2="7" stroke="#8b5539" strokeWidth="0.55" />
                <line x1="5" y1="3" x2="9" y2="7" stroke="#8b5539" strokeWidth="0.55" />
                <circle cx="8" cy="2" r="0.6" fill="#7c4b32" />
              </pattern>
              <pattern id="hamraHatch" width="9" height="8" patternUnits="userSpaceOnUse">
                <rect width="9" height="8" fill="#dfb996" />
                <line x1="0" y1="4" x2="9" y2="4" stroke="#a06c44" strokeWidth="0.5" strokeDasharray="3 2" />
                <circle cx="3" cy="2" r="0.55" fill="#8d5d39" />
                <circle cx="7" cy="6.5" r="0.55" fill="#8d5d39" />
              </pattern>
              <pattern id="nariHatch" width="12" height="9" patternUnits="userSpaceOnUse">
                <rect width="12" height="9" fill="#e5decb" />
                <ellipse cx="4" cy="4" rx="2.1" ry="1.2" fill="none" stroke="#8e8674" strokeWidth="0.55" />
                <circle cx="9.5" cy="6.5" r="1.1" fill="none" stroke="#8e8674" strokeWidth="0.55" />
              </pattern>
              <pattern id="bedrockHatch" width="14" height="10" patternUnits="userSpaceOnUse">
                <rect width="14" height="10" fill="#d1d0ca" />
                <line x1="0" y1="5" x2="14" y2="5" stroke="#6d7176" strokeWidth="0.65" />
                <line x1="7" y1="0" x2="7" y2="5" stroke="#6d7176" strokeWidth="0.6" />
                <line x1="1" y1="5" x2="1" y2="10" stroke="#6d7176" strokeWidth="0.6" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#draftGrid)" />
            {/* Architectural ISO Double Drawing Sheet Frame */}
            <rect
              x="5"
              y="5"
              width={activeView === 'sheet' ? 990 : activeView === 'compare' ? 870 : 450}
              height={activeView === 'sheet' ? 465 : activeView === 'compare' ? 455 : 435}
              fill="none"
              stroke="#181b20"
              strokeOpacity="0.28"
              strokeWidth="0.9"
            />

            {activeView === 'sheet' && (
              <>
                {renderFloorPlan(12, 12, 415, 405, activeEra)}
                <line x1="436" y1="16" x2="436" y2="420" stroke="#cfc8ba" strokeWidth="1" />
                {renderElevation(444, 14, 272, 396)}
                <line x1="722" y1="16" x2="722" y2="420" stroke="#cfc8ba" strokeWidth="1" />
                {renderSectionAA(728, 14, 260, 396)}
                {renderLegendBar(14, 424, 756)}
                {renderTitleBlock(778, 424, 208, 26, 'A-001', '1:100')}
                <text x="16" y="463" fontSize="8.2" fontFamily="monospace" fill="#525862">
                  {t.sheetFooter(roomsPerFloor)}
                </text>
              </>
            )}

            {activeView === 'compare' && (
              <>
                {renderFloorPlan(
                  10,
                  10,
                  425,
                  412,
                  'then',
                  isHe ? 'תוכנית היסטורית · אז (1920)' : 'HISTORIC FLOOR PLAN · THEN (1920)',
                )}
                <line x1="440" y1="16" x2="440" y2="420" stroke="#c7bfb0" strokeWidth="1.2" strokeDasharray="5 3" />
                {renderFloorPlan(
                  445,
                  10,
                  425,
                  412,
                  'today',
                  isHe ? 'תוכנית שימור עכשווית · היום (2026)' : 'ADAPTED HERITAGE PLAN · TODAY (2026)',
                )}
                {renderLegendBar(12, 428, 650)}
                {renderTitleBlock(668, 428, 200, 24, 'A-102', '1:100')}
              </>
            )}

            {activeView === 'plan' && (
              <>
                {renderFloorPlan(12, 10, 436, 396, activeEra)}
                {renderLegendBar(12, 412, 436)}
              </>
            )}
            {activeView === 'elevation' && (
              <>
                {renderElevation(14, 14, 432, 386)}
                {renderTitleBlock(244, 408, 202, 26, 'A-201', '1:100')}
              </>
            )}
            {activeView === 'section' && (
              <>
                {renderSectionAA(14, 14, 432, 386)}
                {renderTitleBlock(244, 408, 202, 26, 'A-301', '1:100')}
              </>
            )}
          </svg>
        )}

        {isSplit && (
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#5e646e] font-mono-tabular px-1">
            <span>{t.syncedLive}</span>
            <span>
              {t.roomsCount(roomsPerFloor)} · {Math.round(grossArea)} m²
            </span>
          </div>
        )}
      </div>
    </div>
  );

  if (isSplit) {
    return (
      <aside
        aria-label={t.splitTitle}
        className="h-full border-s border-[#181b20]/15 bg-[#faf8f4] shadow-xl overflow-hidden"
      >
        {sheetBody}
      </aside>
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#181b20]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.modalTitle}
    >
      <div className="w-full max-w-6xl border border-[#181b20]/16 rounded-[2px] shadow-2xl overflow-hidden max-h-[92vh]">
        {sheetBody}
      </div>
    </div>
  );
}

interface FloorPlanModalProps {
  config: LiwanConfig;
  lang: Language;
  onClose: () => void;
  onDockSplit?: () => void;
}

export function FloorPlanModal({ config, lang, onClose, onDockSplit }: FloorPlanModalProps) {
  return (
    <BlueprintSheet
      config={config}
      lang={lang}
      mode="modal"
      onToggleExpand={onDockSplit}
      onClose={onClose}
    />
  );
}
