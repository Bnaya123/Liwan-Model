# Liwan Studio — Bilingual 3D Parametric Architectural CAD & BIM Studio

An interactive bilingual (**English LTR** & **Hebrew RTL**) 3D parametric architectural CAD & BIM studio for traditional Levantine **Central Hall (*Liwan*)** houses, built with **React**, **TypeScript**, **Three.js**, and **Tailwind CSS**.

Grounded in the architectural documentation and typological classifications of:
> Mumen Abuarkub & Taiseer Rawashdeh (2022). *"House with Central Hall (LIWAN) as an Important Element in the Palestinian Citys' Houses"*. International Journal of Advanced Research in Engineering and Technology (IJARET), Vol. 13, Issue 3, pp. 18–32.

---

## Key Capabilities

- **5 Historical Architectural Presets**:
  - **Khalaf Family House (Ramallah)** — Two-story three-wing limestone mansion with rose-and-white *Ablaq* triple-arched veranda, Marseilles hipped tiled roof, external stairs, and vaulted *Riwaq*.
  - **Ottoman Railway Station House I (Haifa)** — Divided central *Liwan*, projected triple-arched balcony, external stairs, and gabled Marseilles tiled roof with pediment oculus.
  - **Double-Arch House II (Haifa)** — Paired double-arch facade with asymmetrical flanking openings.
  - **Al-Sabe Family House (Qalqiliya)** — Single-story residence with columned front portico, stone balustrades, *Al-Alali* roof pavilion, and courtyard *Tabun* oven.
  - **Jerusalem Cross-Vaulted Hillside House** — Domed limestone vaults integrated into a terraced Mediterranean hillside.
- **60fps Direct-Manipulation 3D Parametric Stretching**:
  - Grab and drag any of the **4 diagonal corner grips** (with smooth GPU transform preview & proportional ratio lock) or side/height grips directly on the 3D building massing.
  - Real-time structural adaptation: central arcades scale (`2 → 3 → 5` arches), wing rooms & shuttered windows subdivide parametrically, stories adjust (`1–3F`), wall thickness (`0.40–1.10m`) updates live, and full **Undo / Redo (`Ctrl+Z` / `Ctrl+Y`)** tracks every drag as a single atomic step.
- **Physically Logical 4-Strata Geological Cutaway & Subsurface Foundations**:
  - Flush solid section-box geological plinth matched precisely to the courtyard footprint: compacted kurkar sub-base, **Terra Rossa**, **Hamra Clay**, **Nari Chalk**, and **Meleke Limestone Bedrock** with groundwater aquifer seam.
  - 3-tier stepped stone strip footings + concrete blinding pads + corner bedrock anchor piers under every load-bearing wall, plus cutaway vaulted rainwater cistern (*Bor Mayim*) and stone well shaft (*Bi'r*).
- **ISO/CAD 2D Architectural Drawings & BIM**:
  - Live synchronized **Floor Plan** (Then 1920 vs. Today 2026 comparison), **South Front Elevation** (ashlar coursing, voussoir keystones, louvered timber shutters), and **Cross-Section A–A** (synchronized 4-strata soil, stepped footings & cistern) with structural grid axes (`A–D`, `1–N`), elevation datum triangles, and ISO drawing title block.
  - Full **BIM Inspector & Bill of Quantities (BOQ)** with multi-format exports: **`.DXF` (AutoCAD / Rhino)**, **`.IFC` (BIM)**, **`.OBJ`**, **`.GLB`**, **`.SVG`**, **`.CSV` BOQ**, **`.PNG`**, and **`.JSON`**.
- **Rich Mediterranean Environment, Seasons & Render Styles**:
  - **7 Visual Styles**: Architectural Daylight, Clay Maquette, Ink Blueprint, Watercolor Gouache, Night Warmth, Graphite Sketch, and Warm Terracotta.
  - **4 Seasons & Weather**: Clear, Rain, Hail, and Snow with live solar time-lapse, live-rendered inhabitants & animals (with pause/freeze motion toggle), orchard, bustan vegetable garden, stream, olive/cypress trees, and interactive drag-to-move site objects with camera lock.

---

## Getting Started

```bash
# Install dependencies
npm install

# Run development server (port 3000)
npm run dev

# Type-check & build for production
npm run lint
npm run build
```

---

## Project Structure

```text
├── public/assets/aistudio/          # Reference architectural documentation
├── src/
│   ├── components/
│   │   ├── BimInspectorModal.tsx    # BIM element schedule, BOQ & IFC/CSV exports
│   │   ├── ControlDock.tsx          # Collapsible parametric, style, season & site dock
│   │   ├── FloorPlanModal.tsx       # ISO CAD 2D plans, elevations, sections & SVG export
│   │   ├── LiwanViewport.tsx        # Isolated React WebGL canvas mount
│   │   └── ResearchModal.tsx        # Architectural glossary & paper reference
│   ├── data/
│   │   ├── i18n.ts                  # Bilingual Hebrew (RTL) & English (LTR) dictionary
│   │   └── presets.ts               # 5 historical Liwan presets & 3D annotations
│   ├── three/
│   │   ├── buildLiwanHouse.ts       # Procedural 3D architectural & interior builder
│   │   ├── buildSubsurfaceAndDims.ts# 4-strata geological monolith, footings & 3D dims
│   │   ├── buildSiteEnvironment.ts  # Topography, orchard, bustan, stream, roads & life
│   │   ├── LiwanSceneManager.ts     # WebGL renderer, GPU drag preview, weather & sky
│   │   ├── parametricRules.ts       # Structural parametric & proportion engine
│   │   ├── cadExporters.ts          # DXF, OBJ & vector CAD exporters
│   │   ├── bimEngine.ts             # BIM quantities & IFC 4 exporter
│   │   └── textures.ts              # Procedural PBR canvas textures & materials
│   ├── types/liwan.ts               # Domain TypeScript types
│   └── App.tsx                      # Application shell, history & state orchestration
└── package.json
```

---

## License

MIT
