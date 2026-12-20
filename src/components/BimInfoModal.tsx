import { useMemo, useState } from 'react';
import { Building2, Download, FileSpreadsheet, Layers, Thermometer, X } from 'lucide-react';
import { computeBimReport } from '../utils/bimExport';
import type { Language, LiwanConfig } from '../types/liwan';

interface BimInfoModalProps {
  config: LiwanConfig;
  lang: Language;
  onChangeWallThickness: (wallThickness: number) => void;
  onExportIfc: () => void;
  onExportBoqCsv: () => void;
  onClose: () => void;
}

type BimTab = 'overview' | 'ifc-tree';

export function BimInfoModal({
  config,
  lang,
  onChangeWallThickness,
  onExportIfc,
  onExportBoqCsv,
  onClose,
}: BimInfoModalProps) {
  const [activeTab, setActiveTab] = useState<BimTab>('overview');
  const isHe = lang === 'he';
  const report = useMemo(() => computeBimReport(config), [config]);
  const houseName = isHe ? config.nameHe : config.nameEn;
  const cityName = isHe ? config.cityHe : config.cityEn;

  const totalLayersW = report.wallLayers.reduce((acc, l) => acc + l.thicknessM, 0) || 0.65;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isHe ? 'מידע על המבנה ומפרט BIM / IFC4' : 'Building Information & BIM / IFC4 Inspector'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14171c]/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[920px] max-h-[88vh] bg-[#faf8f4] border border-[#181b20]/20 rounded-[2px] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-white border-b border-[#181b20]/12 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Building2 className="w-4 h-4 text-[#b85d38] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[#181b20] truncate">
                {isHe ? 'מידע אדריכלי ומפרט BIM · IFC4' : 'Building Information & BIM · IFC4'}
              </h2>
              <p className="text-[11px] text-[#636973] truncate">
                {houseName} · {cityName} ·{' '}
                <span className="font-mono-tabular" dir="ltr">
                  {config.width.toFixed(1)} × {config.depth.toFixed(1)} m · {config.stories}F · t=
                  {report.wallThickness.toFixed(2)}m
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExportIfc}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#181b20] text-[#faf8f4] hover:bg-[#b85d38] rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isHe ? 'ייצוא BIM (.IFC)' : 'Export BIM (.IFC)'}</span>
            </button>
            <button
              type="button"
              onClick={onExportBoqCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#2a6f82] text-[#faf8f4] hover:bg-[#1f5666] rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isHe ? 'כתב כמויות (.CSV)' : 'Export BOQ (.CSV)'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isHe ? 'סגור חלון BIM' : 'Close BIM Inspector'}
              className="p-1.5 text-[#5c626c] hover:text-[#181b20] border border-[#181b20]/14 rounded-[2px] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex items-center justify-between gap-4 px-5 py-2 bg-[#f3efe7] border-b border-[#181b20]/10 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`px-3 py-1 text-xs font-medium rounded-[2px] border transition-colors cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#181b20] border-[#181b20] text-[#faf8f4]'
                  : 'bg-white border-[#181b20]/14 text-[#4a505a] hover:text-[#181b20]'
              }`}
            >
              {isHe ? 'חתך קיר, תרמיקה וכמויות' : 'Wall Section, Thermal & Quantities'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ifc-tree')}
              className={`px-3 py-1 text-xs font-medium rounded-[2px] border transition-colors cursor-pointer ${
                activeTab === 'ifc-tree'
                  ? 'bg-[#181b20] border-[#181b20] text-[#faf8f4]'
                  : 'bg-white border-[#181b20]/14 text-[#4a505a] hover:text-[#181b20]'
              }`}
            >
              {isHe
                ? `עץ אלמנטים IFC4 (${report.entities.length})`
                : `IFC4 Element Schedule (${report.entities.length})`}
            </button>
          </div>
          <span className="text-[10.5px] font-mono-tabular text-[#666c76] hidden sm:inline">
            ISO 16739-1 (IFC4) · ISO 6946 Thermal Mass
          </span>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 studio-scroll">
          {activeTab === 'overview' && (
            <>
              {/* Key KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-[#181b20]/12 rounded-[2px] p-3">
                  <div className="text-[11px] text-[#666c76]">
                    {isHe ? 'שטח בנוי / נטו' : 'Gross / Net Floor Area'}
                  </div>
                  <div className="font-mono-tabular text-lg font-bold text-[#181b20] mt-0.5" dir="ltr">
                    {report.grossFloorArea.toFixed(0)} m²
                  </div>
                  <div className="text-[10.5px] font-mono-tabular text-[#5c626c]" dir="ltr">
                    {isHe ? 'נטו פנימי' : 'Net'}: {report.netInteriorArea.toFixed(0)} m²
                  </div>
                </div>

                <div className="bg-white border border-[#181b20]/12 rounded-[2px] p-3">
                  <div className="text-[11px] text-[#666c76]">
                    {isHe ? 'עובי קיר אבן (t)' : 'Stone Wall Thickness (t)'}
                  </div>
                  <div className="font-mono-tabular text-lg font-bold text-[#b85d38] mt-0.5" dir="ltr">
                    {report.wallThickness.toFixed(2)} m
                  </div>
                  <div className="text-[10.5px] font-mono-tabular text-[#5c626c]" dir="ltr">
                    {Math.round(report.wallThickness * 100)} cm · 3-leaf masonry
                  </div>
                </div>

                <div className="bg-white border border-[#181b20]/12 rounded-[2px] p-3">
                  <div className="text-[11px] text-[#666c76]">
                    {isHe ? 'בידוד תרמי (U-Value)' : 'Envelope U-Value'}
                  </div>
                  <div className="font-mono-tabular text-lg font-bold text-[#2a6f82] mt-0.5" dir="ltr">
                    {report.uValueWm2K.toFixed(2)} <span className="text-xs font-normal">W/m²K</span>
                  </div>
                  <div className="text-[10.5px] font-mono-tabular text-[#5c626c]">
                    {isHe
                      ? `השהיית חום: ${report.thermalLagHours.toFixed(1)} שעות`
                      : `Thermal lag: ${report.thermalLagHours.toFixed(1)} hrs`}
                  </div>
                </div>

                <div className="bg-white border border-[#181b20]/12 rounded-[2px] p-3">
                  <div className="text-[11px] text-[#666c76]">
                    {isHe ? 'מסת אבן ומבנה' : 'Structural Masonry Mass'}
                  </div>
                  <div className="font-mono-tabular text-lg font-bold text-[#181b20] mt-0.5" dir="ltr">
                    {report.masonryMassTons.toFixed(0)} <span className="text-xs font-normal">t</span>
                  </div>
                  <div className="text-[10.5px] font-mono-tabular text-[#5c626c]">
                    {isHe
                      ? `~${report.estimatedAshlarBlocks.toLocaleString()} אבני גזית`
                      : `~${report.estimatedAshlarBlocks.toLocaleString()} ashlar blocks`}
                  </div>
                </div>
              </div>

              {/* Interactive Composite Masonry Wall Section Diagram + Live Thickness Slider */}
              <div className="bg-white border border-[#181b20]/12 rounded-[2px] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#b85d38]" />
                    <h3 className="text-xs font-bold text-[#181b20]">
                      {isHe
                        ? 'חתך שכבות קיר אבן מסורתי (גזית · דבש · טיח סיד)'
                        : 'Composite Levantine Masonry Wall Assembly (3-Leaf Section)'}
                    </h3>
                  </div>

                  {/* Live Parametric Wall Thickness Control synced directly with 3D model */}
                  <label className="flex items-center gap-2.5 text-xs">
                    <span className="text-[#5c626c] font-medium">
                      {isHe ? 'עובי חומר חי:' : 'Live Wall Thickness:'}
                    </span>
                    <input
                      type="range"
                      min={0.35}
                      max={1.1}
                      step={0.05}
                      value={config.wallThickness}
                      onChange={(e) => onChangeWallThickness(parseFloat(e.target.value))}
                      className="studio-slider w-32"
                    />
                    <span className="font-mono-tabular font-semibold text-[#b85d38] w-14 text-end" dir="ltr">
                      {config.wallThickness.toFixed(2)} m
                    </span>
                  </label>
                </div>

                {/* Scaled Visual Wall Assembly Bar */}
                <div className="space-y-2" dir="ltr">
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#666c76] px-1">
                    <span>{isHe ? 'חוץ (EXTERIOR)' : 'EXTERIOR FACE'}</span>
                    <span>t = {Math.round(report.wallThickness * 1000)} mm</span>
                    <span>{isHe ? 'פנים (INTERIOR)' : 'INTERIOR FACE'}</span>
                  </div>
                  <div className="flex w-full h-14 border border-[#181b20]/30 rounded-[2px] overflow-hidden">
                    {report.wallLayers.map((layer) => {
                      const pct = Math.max(8, (layer.thicknessM / totalLayersW) * 100);
                      return (
                        <div
                          key={layer.id}
                          style={{ width: `${pct}%`, backgroundColor: layer.colorHex }}
                          className="h-full border-r last:border-r-0 border-[#181b20]/25 flex flex-col items-center justify-center px-1.5 text-center"
                          title={`${isHe ? layer.nameHe : layer.nameEn} — ${Math.round(layer.thicknessM * 100)} cm`}
                        >
                          <span className="font-mono-tabular text-[11px] font-bold text-[#181b20]">
                            {Math.round(layer.thicknessM * 100)} cm
                          </span>
                          <span className="text-[9.5px] text-[#2d323a] truncate max-w-full">
                            λ={layer.lambdaWmK}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Detailed Layer Table */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {report.wallLayers.map((layer) => (
                    <div
                      key={layer.id}
                      className="flex items-start gap-2.5 p-2.5 bg-[#faf8f4] border border-[#181b20]/10 rounded-[2px]"
                    >
                      <span
                        className="w-3 h-3 rounded-[1px] border border-[#181b20]/25 mt-0.5 shrink-0"
                        style={{ backgroundColor: layer.colorHex }}
                      />
                      <div className="min-w-0 text-[11px]">
                        <div className="font-semibold text-[#181b20]">
                          {isHe ? layer.nameHe : layer.nameEn}
                        </div>
                        <div className="font-mono-tabular text-[#5c626c] mt-0.5" dir="ltr">
                          {Math.round(layer.thicknessM * 100)} cm · {layer.densityKgM3} kg/m³ · λ{' '}
                          {layer.lambdaWmK} W/mK
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Structural Quantities & Thermal Physics Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-white border border-[#181b20]/12 rounded-[2px] p-4 space-y-2.5">
                  <h3 className="text-xs font-bold text-[#181b20] pb-1.5 border-b border-[#181b20]/10">
                    {isHe ? 'חישוב כמויות ונפחים (BOQ)' : 'Material Takeoff & Volumes (BOQ)'}
                  </h3>
                  <dl className="space-y-1.5 text-xs">
                    {[
                      [
                        isHe ? 'נפח קירות חוץ נושאים' : 'Exterior Load-Bearing Walls',
                        `${report.exteriorWallVolume.toFixed(1)} m³`,
                      ],
                      [
                        isHe ? 'נפח מחיצות וקירות ליוואן' : 'Interior & Liwan Bearing Walls',
                        `${report.interiorWallVolume.toFixed(1)} m³`,
                      ],
                      [
                        isHe ? 'נפח יסודות אבן עוברים' : 'Strip Stone Foundations (Footings)',
                        `${report.footingVolume.toFixed(1)} m³`,
                      ],
                      [
                        isHe ? 'נפח תקרות ורצפות קמרונות' : 'Vaulted Floor & Ceiling Slabs',
                        `${report.slabVolume.toFixed(1)} m³`,
                      ],
                      [
                        isHe ? 'שטח קירוי וגג' : 'Roof Envelope Surface',
                        `${report.roofSurfaceArea.toFixed(1)} m²`,
                      ],
                      [
                        isHe ? 'פתחים (חלונות / דלתות)' : 'Fenestration (Windows / Doors)',
                        `${report.totalWindows} W · ${report.totalDoors} D`,
                      ],
                    ].map(([label, val]) => (
                      <div key={label} className="flex items-center justify-between gap-2">
                        <dt className="text-[#5c626c]">{label}</dt>
                        <dd className="font-mono-tabular font-semibold text-[#181b20]" dir="ltr">
                          {val}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="bg-white border border-[#181b20]/12 rounded-[2px] p-4 space-y-2.5">
                  <h3 className="text-xs font-bold text-[#181b20] pb-1.5 border-b border-[#181b20]/10 flex items-center gap-1.5">
                    <Thermometer className="w-3.5 h-3.5 text-[#2a6f82]" />
                    <span>
                      {isHe ? 'פיזיקה תרמית וקיימות פסיבית' : 'Thermal Mass Physics & Sustainability'}
                    </span>
                  </h3>
                  <dl className="space-y-1.5 text-xs">
                    {[
                      [
                        isHe ? 'התנגדות תרמית כוללת (R-Value)' : 'Total Thermal Resistance (R-Value)',
                        `${report.rValueM2KW.toFixed(2)} m²·K/W`,
                      ],
                      [
                        isHe ? 'מקדם מעבר חום (U-Value)' : 'Thermal Transmittance (U-Value)',
                        `${report.uValueWm2K.toFixed(2)} W/m²·K`,
                      ],
                      [
                        isHe ? 'השהיית גל חום (Thermal Lag)' : 'Diurnal Thermal Lag',
                        `${report.thermalLagHours.toFixed(1)} hrs`,
                      ],
                      [
                        isHe ? 'היקף מעטפת חיצונית' : 'Building Envelope Perimeter',
                        `${report.perimeterLength.toFixed(1)} m`,
                      ],
                      [
                        isHe ? 'פליטת פחמן גלומה (אבן מקומית)' : 'Embodied Carbon (Local Stone)',
                        `${report.embodiedCarbonTons.toFixed(1)} tCO₂e`,
                      ],
                      [
                        isHe ? 'צפיפות אבן גיר' : 'Stone Bulk Density',
                        `${report.stoneDensityKgM3} kg/m³`,
                      ],
                    ].map(([label, val]) => (
                      <div key={label} className="flex items-center justify-between gap-2">
                        <dt className="text-[#5c626c]">{label}</dt>
                        <dd className="font-mono-tabular font-semibold text-[#181b20]" dir="ltr">
                          {val}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </>
          )}

          {activeTab === 'ifc-tree' && (
            <div className="bg-white border border-[#181b20]/12 rounded-[2px] overflow-x-auto">
              <div className="px-3.5 py-2 bg-[#f6f3ec] border-b border-[#181b20]/10 text-[11px] font-mono-tabular text-[#4c525c]">
                IfcProject → IfcSite ({cityName}) → IfcBuilding ({houseName}) → IfcBuildingStorey (
                {config.stories})
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#181b20]/12 text-[#636973] text-[11px]">
                    <th className="text-start py-2 px-3 font-semibold">IFC4 Class</th>
                    <th className="text-start py-2 px-3 font-semibold">
                      {isHe ? 'אלמנט' : 'Element'}
                    </th>
                    <th className="text-start py-2 px-3 font-semibold">
                      {isHe ? 'חומר' : 'Material'}
                    </th>
                    <th className="text-start py-2 px-3 font-semibold">
                      {isHe ? 'מידות' : 'Dimensions'}
                    </th>
                    <th className="text-end py-2 px-3 font-semibold">
                      {isHe ? 'כמות' : 'Quantity'}
                    </th>
                    <th className="text-end py-2 px-3 font-semibold">GUID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#181b20]/8">
                  {report.entities.map((item) => (
                    <tr key={item.guid} className="hover:bg-[#faf8f4]">
                      <td className="py-2 px-3 font-mono-tabular text-[11px] text-[#2a6f82] font-semibold">
                        {item.ifcClass}
                      </td>
                      <td className="py-2 px-3 text-[#181b20] font-medium">
                        {isHe ? item.nameHe : item.nameEn}
                      </td>
                      <td className="py-2 px-3 text-[#545a64]">
                        {isHe ? item.materialHe : item.materialEn}
                      </td>
                      <td className="py-2 px-3 font-mono-tabular text-[11px] text-[#4c525c]" dir="ltr">
                        {item.dimensions}
                      </td>
                      <td
                        className="py-2 px-3 font-mono-tabular text-[11px] font-semibold text-[#181b20] text-end"
                        dir="ltr"
                      >
                        {item.quantityLabel}
                      </td>
                      <td
                        className="py-2 px-3 font-mono-tabular text-[10px] text-[#8a9099] text-end"
                        dir="ltr"
                      >
                        {item.guid.slice(0, 10)}…
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
