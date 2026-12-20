import type {
  BlueprintLayout,
  CameraPreset,
  CameraProjection,
  CutawayMode,
  EntryPattern,
  EnvironmentSetting,
  EraMode,
  GraphicsQuality,
  Language,
  OpeningStyle,
  RenderStyle,
  RoofStyle,
  SectionPlaneAxis,
  SiteTopography,
  StoneFinish,
  StretchHandleAxis,
  SunSeason,
  WeatherCondition,
} from '../types/liwan';

export interface StudioStrings {
  brand: string;
  nav: {
    ariaLabel: string;
    splitOff: string;
    splitOn: string;
    railsOff: string;
    railsOn: string;
    bimInfo: string;
    research: string;
    shortcuts: string;
    exportGlb: string;
    langToggle: string;
    langToggleAria: string;
  };
  viewport: {
    ariaLabel: string;
    webglFallback: string;
    partInspectorAria: string;
    closePartInspector: string;
    paperCitationPrefix: string;
    compassAria: string;
    north: string;
    south: string;
    east: string;
    west: string;
    top: string;
    iso: string;
    wide: string;
    cutaway: string;
    zoomIn: string;
    zoomOut: string;
    pauseMotion: string;
    resumeMotion: string;
    undo: string;
    redo: string;
    projection: Record<CameraProjection, string>;
    projectionShort: Record<CameraProjection, string>;
    scaleLabel: string;
    solarAltAz: (altDeg: number, azDeg: number) => string;
  };
  stretchAxis: Record<StretchHandleAxis, string>;
  toasts: {
    renderStyle: (label: string) => string;
    projectionSet: (label: string) => string;
    resetDone: string;
    exportedGlb: string;
    exportedGlbFail: string;
    exportedDxf: string;
    exportedObj: string;
    exportedIfc: string;
    exportedBoq: string;
    exportedJson: string;
    importedJson: string;
    capturedPng: string;
    savedPreset: string;
    undone: string;
    redone: string;
    dragCanceled: string;
    cameraLocked: string;
    cameraUnlocked: string;
    motionPaused: string;
    motionResumed: string;
    resetObjectPositions: string;
    loadedCaseStudy: (name: string) => string;
    languageChanged: string;
  };
  environments: Record<EnvironmentSetting, { title: string; sub: string }>;
  eras: Record<EraMode, { title: string; sub: string }>;
  topographies: Record<SiteTopography, { short: string; full: string }>;
  entryPatterns: Record<EntryPattern, string>;
  openings: Record<OpeningStyle, string>;
  roofs: Record<RoofStyle, string>;
  stones: Record<StoneFinish, string>;
  weathers: Record<WeatherCondition, string>;
  seasons: Record<SunSeason, string>;
  cutaways: Record<CutawayMode, string>;
  sectionPlanes: Record<SectionPlaneAxis, string>;
  cameras: Record<CameraPreset, string>;
  renderStyles: Record<RenderStyle, { title: string; sub: string }>;
  qualities: Record<GraphicsQuality, string>;
  blueprintLayouts: Record<BlueprintLayout, string>;
  dock: {
    showControls: string;
    hideControls: string;
    toggleTooltip: string;
    tablistAria: string;
    reset: string;
    tabs: {
      presets: string;
      context: string;
      view: string;
      structure: string;
      facade: string;
      display: string;
      export: string;
    };
    massing: {
      liveAdaptation: string;
      centralArches: (n: number) => string;
      windowsPerWing: (n: number) => string;
      asymmetricWindows: (l: number, r: number) => string;
      flankingRooms: (n: number) => string;
      totalHeight: (h: string) => string;
      autoAdaptOn: string;
      autoAdaptManual: string;
      lockProportionsOn: string;
      lockProportionsOff: string;
      uniformScale: string;
      proportionsLockedBadge: string;
      dimensionRails: string;
      stories: string;
      storyLabel: (n: number) => string;
      topography: string;
      entryPattern: string;
      roomsPerWing: string;
      width: string;
      depth: string;
      floorHeight: string;
      wallThickness: string;
      liwanRatio: string;
    };
    facade: {
      aperture: string;
      roofSystem: string;
      masonry: string;
      elements: string;
      balcony: string;
      externalStairs: string;
      portico: string;
      groundRiwaq: string;
      tabun: string;
      diwan: string;
      asymmetric: string;
    };
    site: {
      settingHeading: string;
      eraLabel: string;
      landscapeFeatures: string;
      vegetableGarden: string;
      orchardGroves: string;
      stream: string;
      wellCistern: string;
      topographyLabel: string;
      livingSceneOn: string;
      livingSceneOff: string;
      viewCourtyard: string;
    };
    sunView: {
      solarTime: string;
      playDay: string;
      pauseDay: string;
      speed: string;
      sunPath3d: string;
      airflow3d: string;
      measure3d: string;
      foundations3d: string;
      dims3d: string;
      roomLabels: string;
      pauseMotion: string;
      resumeMotion: string;
      moveObjects: string;
      resetObjects: string;
      lockCamera: string;
      unlockCamera: string;
      timePresets: { dawn: string; morning: string; noon: string; golden: string; dusk: string };
      weather: string;
      season: string;
      exploded: string;
      cutaway: string;
      edges: string;
      sectionSlicer: string;
      sliceHeight: string;
      flipSection: string;
      cutPresetFootings: string;
      cutPresetGround: string;
      cutPresetFloor: string;
      camera: string;
      projection: string;
    };
    display: {
      styleHeading: string;
      styleInspired: string;
      drawingsLabel: string;
      qualityLabel: string;
      a11yLabel: string;
      highContrast: string;
      largeText: string;
      reducedMotion: string;
      keyboardBtn: string;
    };
    exportTab: {
      exportGlb: string;
      exportIfc: string;
      exportBoq: string;
      bimInspector: string;
      exportDxf: string;
      exportObj: string;
      snapshotPng: string;
      saveJson: string;
      importJson: string;
      savePreset: string;
      floorPlanSvg: string;
      a3Board: string;
      compareOptions: string;
      referencePaper: string;
      savedModels: string;
      deleteSavedAria: string;
      customModelPrefix: string;
    };
  };
  tools: {
    measureBannerIdle: string;
    measureBannerFirst: string;
    measureClear: string;
    measureExit: string;
    measureTotal: string;
    measureHoriz: string;
    measureVert: string;
    moveBanner: string;
    moveExit: string;
    moveReset: string;
    dragCancelHint: string;
    hoverStretchCue: string;
    airflowBadge: string;
    compareTitle: string;
    compareSubtitle: string;
    captureA: string;
    captureB: string;
    optionA: string;
    optionB: string;
    emptySlotHint: string;
    wipeLabel: string;
    diffHeading: string;
    metricCol: string;
    a3Title: string;
    a3PrintPdf: string;
    a3SheetCode: string;
    a3DrawnBy: string;
    a3Scale: string;
    a3Close: string;
  };
  drawings: {
    splitTitle: string;
    modalTitle: string;
    exportSvgAria: string;
    expandAria: string;
    dockAria: string;
    expandTitle: string;
    dockTitle: string;
    closeAria: string;
    viewsAria: string;
    tabPlan: string;
    tabElevation: string;
    tabSection: string;
    tabSchedule: string;
    tabAll: string;
    svgPlanLabel: (scale: number) => string;
    svgElevationLabel: string;
    svgSectionLabel: string;
    liwanLabel: string;
    tabunLabel: string;
    syncedLive: string;
    archesUnit: string;
    storiesShort: (n: number) => string;
    roomsCount: (n: number) => string;
    sheetFooter: (rooms: number) => string;
    schedule: {
      heading: string;
      subtitle: string;
      grossArea: string;
      footprintArea: string;
      liwanArea: string;
      liwanShare: string;
      flankingRooms: string;
      avgRoomArea: string;
      wallThickness: string;
      clearHeight: string;
      facadeRhythm: string;
      roofType: string;
      stoneFinish: string;
      entryAxis: string;
      climateNoteTitle: string;
      climateNote: (ratio: number, isDomed: boolean) => string;
    };
  };
  shortcuts: {
    title: string;
    ariaLabel: string;
    closeAria: string;
    groups: Array<{
      title: string;
      items: Array<{ keys: string; desc: string }>;
    }>;
  };
  research: {
    title: string;
    source: string;
    glossaryTab: string;
    pdfTab: string;
    closeAria: string;
    contextHeading: string;
    contextBody: string;
    typologyHeading: string;
    typologyBody: string;
    vocabularyHeading: string;
    pdfTitle: string;
  };
}

export const STUDIO_COPY: Record<Language, StudioStrings> = {
  en: {
    brand: 'Liwan Studio',
    nav: {
      ariaLabel: 'Primary studio workspace navigation',
      splitOff: '2D + 3D Split',
      splitOn: '2D + 3D Split: On',
      railsOff: 'Dimension Rails',
      railsOn: 'Dimension Rails: On',
      bimInfo: 'BIM & Info',
      research: 'Research',
      shortcuts: 'Shortcuts',
      exportGlb: 'Export GLB',
      langToggle: 'עברית',
      langToggleAria: 'Switch interface language to Hebrew',
    },
    viewport: {
      ariaLabel: 'Interactive 3D Liwan architectural viewport',
      webglFallback:
        'WebGL is unavailable in this browser. Open 2D + 3D Split or Full Sheet to inspect live parametric architectural drawings.',
      partInspectorAria: 'Selected architectural element details',
      closePartInspector: 'Close part inspector',
      paperCitationPrefix: 'Abuarkub & Rawashdeh (2022)',
      compassAria: 'Architectural ViewCube and North Compass',
      north: 'N',
      south: 'S',
      east: 'E',
      west: 'W',
      top: 'TOP',
      iso: 'ISO',
      wide: 'WIDE',
      cutaway: 'CUT',
      zoomIn: 'Zoom In',
      zoomOut: 'Zoom Out',
      pauseMotion: 'Freeze Motion',
      resumeMotion: 'Resume Motion',
      undo: 'Undo',
      redo: 'Redo',
      projection: {
        perspective: 'Perspective',
        orthographic: 'Parallel Axonometric',
      },
      projectionShort: {
        perspective: 'Persp',
        orthographic: 'Axon',
      },
      scaleLabel: 'Scale 1:100 · m',
      solarAltAz: (altDeg, azDeg) => `Sun ${altDeg}° alt · ${azDeg}° az`,
    },
    stretchAxis: {
      'width-pos': 'Stretching Width',
      'width-neg': 'Stretching Width',
      'depth-pos': 'Stretching Depth',
      'depth-neg': 'Stretching Depth',
      height: 'Stretching Height & Stories',
      liwan: 'Stretching Liwan Span',
      'diagonal-fl': 'Diagonal Proportional Stretch',
      'diagonal-fr': 'Diagonal Proportional Stretch',
      'diagonal-bl': 'Diagonal Proportional Stretch',
      'diagonal-br': 'Diagonal Proportional Stretch',
    },
    toasts: {
      renderStyle: (label) => `Render style: ${label}`,
      projectionSet: (label) => `Projection: ${label}`,
      resetDone: 'Preset & view reset',
      exportedGlb: 'Exported 3D model (.GLB)',
      exportedGlbFail: 'GLB export failed',
      exportedDxf: 'Exported Vector CAD / Rhino (.DXF)',
      exportedObj: 'Exported Rhino 3D Mesh (.OBJ)',
      exportedIfc: 'Exported BIM IFC4 Model (.IFC)',
      exportedBoq: 'Exported BIM Quantities (.CSV)',
      exportedJson: 'Saved configuration (.JSON)',
      importedJson: 'Configuration loaded',
      capturedPng: 'Snapshot saved (.PNG)',
      savedPreset: 'Saved to local presets',
      undone: 'Undid last change',
      redone: 'Redid change',
      dragCanceled: 'Drag canceled — restored previous dimensions',
      cameraLocked: 'Screen & Camera Locked (L)',
      cameraUnlocked: 'Screen & Camera Unlocked (L)',
      motionPaused: 'Live Scene Motion Paused (K)',
      motionResumed: 'Live Scene Motion Resumed (K)',
      resetObjectPositions: 'Site objects reset to default layout',
      loadedCaseStudy: (name) => `Loaded case study: ${name}`,
      languageChanged: 'Interface language set to English',
    },
    environments: {
      'galilee-jerusalem': {
        title: 'Galilee & Jerusalem',
        sub: 'Olive groves, cypress & stone terraces',
      },
      'coastal-sea': {
        title: 'Mediterranean Sea',
        sub: 'Harbor quay, palms & sailing ships',
      },
      'citrus-orchard': {
        title: 'Citrus Orchard',
        sub: 'Orange & lemon groves, irrigation pool',
      },
      'old-city': {
        title: 'Old City Quarter',
        sub: 'Cobblestones, domes & souq stall',
      },
      'open-field': {
        title: 'Pastoral Field',
        sub: 'Wheat meadow, dry walls & flock',
      },
    },
    eras: {
      then: {
        title: 'Then · 1900s',
        sub: 'Historic stone life, donkeys & clay jars',
      },
      today: {
        title: 'Today · Restored',
        sub: 'Solar heater, pergola, car & heritage living',
      },
    },
    topographies: {
      flat: { short: 'Flat', full: 'Flat Plot' },
      hillside: { short: 'Hillside', full: 'Hillside Slope' },
      'coastal-cliff': { short: 'Coastal Ridge', full: 'Coastal Ridge' },
    },
    entryPatterns: {
      'rear-direct': 'Rear Direct',
      'side-corridor': 'Side Corridor',
      'dual-side': 'Dual Side',
    },
    openings: {
      'triple-arch': 'Arched Arcade',
      'double-arch': 'Double Arch',
      'jerusalem-door': 'Jerusalem Door',
      'open-portico': 'Open Portico',
    },
    roofs: {
      'marseilles-hip': 'Marseilles Hip',
      'marseilles-gable': 'Marseilles Gable',
      'jerusalem-domes': 'Jerusalem Domes',
      'flat-alali': 'Flat + Al-Alali',
    },
    stones: {
      'ablaq-rose': 'Rose Ablaq',
      'jerusalem-gold': 'Jerusalem Gold',
      'coastal-kurkar': 'Coastal Kurkar',
    },
    weathers: {
      clear: 'Clear Sun',
      'partly-cloudy': 'Partly Cloudy',
      overcast: 'Overcast',
      rainy: 'Winter Rain',
      hail: 'Hail Storm',
      snow: 'Jerusalem Snow',
      hamsin: 'Hamsin Haze',
    },
    seasons: {
      spring: 'Spring (Blossoms)',
      summer: 'Summer (High Sun)',
      autumn: 'Autumn (Golden)',
      winter: 'Winter (Bare & Green)',
    },
    cutaways: {
      full: 'Full',
      'no-roof': 'Roof Off',
      'section-z': 'Section',
      'floor-cut': 'Floor Slice',
    },
    sectionPlanes: {
      off: 'Off',
      horizontal: 'Plan Cut (Y)',
      longitudinal: 'Front Cut (Z)',
      transverse: 'Cross Cut (X)',
    },
    cameras: {
      hero: '3/4',
      facade: 'South',
      plan: 'Plan',
      interior: 'Liwan',
      courtyard: 'Yard',
      north: 'North',
      east: 'East',
      west: 'West',
      wide: 'Wide Site',
      cutaway: 'Soil Cut',
    },
    renderStyles: {
      realistic: {
        title: 'Mediterranean PBR',
        sub: 'Full sunlit stone, water & organic textures',
      },
      'storybook-painted': {
        title: 'Painterly Gouache',
        sub: 'Soft organic cel-shaded storybook artwork',
      },
      'watercolor-soft': {
        title: 'Watercolor Wash',
        sub: 'Soft luminous pastel paper & sepia ink',
      },
      'cinematic-dusk': {
        title: 'Cinema Twilight',
        sub: 'Dramatic golden dusk & glowing lanterns',
      },
      'clay-maquette': {
        title: 'Clay Maquette',
        sub: 'Matte museum plaster for pure massing',
      },
      'architectural-pen': {
        title: 'Ink & Paper Sketch',
        sub: 'Drafting paper white with ink contours',
      },
      'blueprint-cad': {
        title: 'Technical Blueprint',
        sub: 'Prussian cyanotype volumes & CAD lines',
      },
    },
    qualities: {
      high: 'High',
      standard: 'Balanced',
      eco: 'Eco',
    },
    blueprintLayouts: {
      hidden: '3D Only',
      split: '2D + 3D Split',
      modal: 'Full Sheet',
    },
    dock: {
      showControls: 'Show Studio Controls',
      hideControls: 'Hide Controls',
      toggleTooltip: 'Toggle controls (H)',
      tablistAria: 'Architectural studio controls',
      reset: 'Reset',
      tabs: {
        presets: 'Presets',
        context: 'Site',
        view: 'Sun & Section',
        structure: 'Massing',
        facade: 'Facade',
        display: 'Graphics & Access',
        export: 'Export',
      },
      massing: {
        liveAdaptation: 'Live Adaptation',
        centralArches: (n) => `${n} central arches`,
        windowsPerWing: (n) => `${n} windows/wing`,
        asymmetricWindows: (l, r) => `${l}L / ${r}R windows`,
        flankingRooms: (n) => `${n} flanking rooms`,
        totalHeight: (h) => `${h} m height`,
        autoAdaptOn: 'Auto-Adapt Bays: On',
        autoAdaptManual: 'Auto-Adapt Bays: Manual',
        lockProportionsOn: 'Proportions: Locked',
        lockProportionsOff: 'Proportions: Free',
        uniformScale: 'Proportional Scale',
        proportionsLockedBadge: 'Proportional Stretch Active',
        dimensionRails: 'Dimension Rails',
        stories: 'Stories',
        storyLabel: (n) => `${n} ${n === 1 ? 'Story' : 'Stories'}`,
        topography: 'Site Topography',
        entryPattern: 'Entry Pattern (Ragette)',
        roomsPerWing: 'Rooms / Wing',
        width: 'Total Width',
        depth: 'Total Depth',
        floorHeight: 'Floor Height',
        wallThickness: 'Wall / Material Thickness',
        liwanRatio: 'Liwan Span Ratio',
      },
      facade: {
        aperture: 'Central Hall Aperture',
        roofSystem: 'Roof & Vault System',
        masonry: 'Stone Masonry',
        elements: 'Elements:',
        balcony: 'Projected Balcony',
        externalStairs: 'External Stairs',
        portico: 'Front Portico',
        groundRiwaq: 'Ground Riwaq',
        tabun: 'Courtyard Tabun',
        diwan: 'Interior Diwan',
        asymmetric: 'Asymmetric Windows',
      },
      site: {
        settingHeading: 'Geographic Setting & Landscape',
        eraLabel: 'Historical Era:',
        landscapeFeatures: 'Bustan, Water & Groves:',
        vegetableGarden: 'Vegetable Garden',
        orchardGroves: 'Orchard & Groves',
        stream: 'Flowing Stream',
        wellCistern: 'Well & Water Cistern',
        topographyLabel: 'Topography:',
        livingSceneOn: 'People, Animals & Birds: On',
        livingSceneOff: 'People, Animals & Birds: Off',
        viewCourtyard: 'View Courtyard',
      },
      sunView: {
        solarTime: 'Solar Shading & Time of Day',
        playDay: 'Run Day Cycle',
        pauseDay: 'Pause Sun',
        speed: 'Speed',
        sunPath3d: '3D Sun-Path Dome',
        airflow3d: 'Cross-Ventilation Flow',
        measure3d: '3D Tape Measure',
        foundations3d: 'Soil & Foundations Cut',
        dims3d: 'Live 3D Dimensions',
        roomLabels: 'Room & Site Labels',
        pauseMotion: 'Freeze Motion',
        resumeMotion: 'Motion Paused',
        moveObjects: 'Move Objects Live',
        resetObjects: 'Reset Layout',
        lockCamera: 'Lock Screen',
        unlockCamera: 'Screen Locked',
        timePresets: {
          dawn: 'Dawn',
          morning: 'Morning',
          noon: 'Noon',
          golden: 'Golden',
          dusk: 'Dusk',
        },
        weather: 'Weather:',
        season: 'Season & Flora:',
        exploded: 'Exploded View',
        cutaway: 'Cutaway:',
        edges: 'Edges',
        sectionSlicer: '3D Section (incl. Ground):',
        sliceHeight: 'Cut Level',
        flipSection: 'Flip Side',
        cutPresetFootings: 'Footings -1.8m',
        cutPresetGround: 'Ground ±0.0m',
        cutPresetFloor: 'Floor +1.5m',
        camera: 'Camera',
        projection: 'Projection:',
      },
      display: {
        styleHeading: '3D Visual Style (Shortcut: R)',
        styleInspired: 'Inspired by Rhino · SketchUp · Archicad',
        drawingsLabel: '2D Drawings:',
        qualityLabel: 'Quality:',
        a11yLabel: 'Accessibility:',
        highContrast: 'High Contrast',
        largeText: 'Larger Text',
        reducedMotion: 'Reduced Motion',
        keyboardBtn: 'Keyboard Controls (?)',
      },
      exportTab: {
        exportGlb: 'Export 3D (.GLB)',
        exportIfc: 'BIM IFC4 (.IFC)',
        exportBoq: 'BIM BOQ (.CSV)',
        bimInspector: 'BIM & Building Info',
        exportDxf: 'CAD / Rhino Vector (.DXF)',
        exportObj: 'Rhino 3D Mesh (.OBJ)',
        snapshotPng: 'Render Snapshot (.PNG)',
        saveJson: 'Save Config (.JSON)',
        importJson: 'Import JSON',
        savePreset: 'Save Preset',
        floorPlanSvg: '2D Sheet (.SVG)',
        a3Board: 'A3 Crit Sheet (Print / PDF)',
        compareOptions: 'A / B Option Compare',
        referencePaper: 'Reference Paper',
        savedModels: 'Saved Models:',
        deleteSavedAria: 'Delete saved model',
        customModelPrefix: 'Custom Liwan',
      },
    },
    tools: {
      measureBannerIdle: '3D Tape Measure: Click first point on the house',
      measureBannerFirst: '3D Tape Measure: Click second point to measure distance',
      measureClear: 'Clear',
      measureExit: 'Exit Tool',
      measureTotal: 'Distance',
      measureHoriz: 'Horizontal',
      measureVert: 'Vertical ΔH',
      moveBanner: 'Live Move Mode: Drag well, trees, garden, pergola, car, animals or rocks across the terrain',
      moveExit: 'Done Moving',
      moveReset: 'Reset Positions',
      dragCancelHint: 'Esc to cancel · Shift to toggle ratio lock',
      hoverStretchCue: 'Drag to resize · Shift: ratio · Esc: cancel',
      airflowBadge: 'Active Cross-Ventilation & Stack Effect (Sea Breeze → Liwan → Upper Vents)',
      compareTitle: 'Architectural A / B Option Comparison',
      compareSubtitle: 'Capture two parametric iterations, drag the split wipe, and inspect metric deltas',
      captureA: 'Capture Current as A',
      captureB: 'Capture Current as B',
      optionA: 'Option A',
      optionB: 'Option B',
      emptySlotHint: 'Capture a render snapshot of the current model to populate this slot',
      wipeLabel: 'Interactive Split Wipe',
      diffHeading: 'Parametric Specification Comparison',
      metricCol: 'Parameter',
      a3Title: 'A3 Architectural Presentation Board',
      a3PrintPdf: 'Print / Save PDF (A3)',
      a3SheetCode: 'SHEET A-101 · PARAMETRIC HERITAGE DOCUMENTATION',
      a3DrawnBy: 'Liwan Studio · Levantine Architectural Lab',
      a3Scale: 'SCALE 1:100 (METRIC)',
      a3Close: 'Close board',
    },
    drawings: {
      splitTitle: 'Live 2D Architectural Drawings',
      modalTitle: 'Parametric Architectural Sheet',
      exportSvgAria: 'Export architectural drawings as SVG',
      expandAria: 'Expand to full architectural sheet',
      dockAria: 'Dock to split view',
      expandTitle: 'Expand Full Sheet',
      dockTitle: 'Dock Side-by-Side',
      closeAria: 'Close drawings panel',
      viewsAria: '2D drawing views',
      tabPlan: 'Floor Plan',
      tabElevation: 'Elevation',
      tabSection: 'Section A–A',
      tabSchedule: 'Schedule',
      tabAll: 'All 3 Sheets',
      svgPlanLabel: (scale) => `FLOOR PLAN · 1:${scale}`,
      svgElevationLabel: 'FRONT ELEVATION',
      svgSectionLabel: 'SECTION A–A (STRUCTURAL)',
      liwanLabel: 'LIWAN',
      tabunLabel: 'TABUN',
      syncedLive: 'Synced live with 3D model',
      archesUnit: 'arches',
      storiesShort: (n) => `${n}F`,
      roomsCount: (n) => `${n} rooms`,
      sheetFooter: (rooms) =>
        `LIVE SYNCED SHEET · LIWAN: Central Hall · R1–R${rooms}: Flanking Rooms · A–A: Structural Section · Scale Bar: 5.0 m`,
      schedule: {
        heading: 'Architectural Program & Area Schedule',
        subtitle: 'Calculated live from current parametric geometry',
        grossArea: 'Gross Floor Area (GFA)',
        footprintArea: 'Building Footprint',
        liwanArea: 'Central Liwan Area / Floor',
        liwanShare: 'Central Hall Proportion',
        flankingRooms: 'Flanking Chambers / Floor',
        avgRoomArea: 'Avg. Flanking Room Area',
        wallThickness: 'Load-Bearing Wall Mass',
        clearHeight: 'Story Clear Height',
        facadeRhythm: 'Facade Arch / Bay Rhythm',
        roofType: 'Structural Roof System',
        stoneFinish: 'Ashlar Stone Finish',
        entryAxis: 'Ragette Entry Typology',
        climateNoteTitle: 'Passive Climatic Performance',
        climateNote: (ratio, isDomed) =>
          `Thick 0.65 m limestone masonry stabilizes diurnal heat swings, while the ${ratio}% central Liwan channel drives cross-ventilation${
            isDomed ? ' and domed stone vaults reduce direct summer zenith radiation.' : '.'
          }`,
      },
    },
    shortcuts: {
      title: 'Keyboard & Accessibility Guide',
      ariaLabel: 'Keyboard Navigation and Accessibility Guide',
      closeAria: 'Close shortcuts guide',
      groups: [
        {
          title: '3D Camera & Projection Navigation',
          items: [
            { keys: '← / → or A / D', desc: 'Orbit camera horizontally around the Liwan house' },
            { keys: '↑ / ↓ or W / S', desc: 'Tilt camera elevation up or down' },
            { keys: '+ / -', desc: 'Zoom camera in or out smoothly' },
            { keys: 'P', desc: 'Toggle Perspective vs. Parallel Axonometric projection' },
            { keys: '1 – 5', desc: 'Jump to presets: 3/4 Hero, Facade, Roof Plan, Interior, Courtyard' },
          ],
        },
        {
          title: 'Drawings, Editing & Workspace',
          items: [
            { keys: 'Space', desc: 'Play or pause continuous solar day-cycle time-lapse' },
            { keys: 'M', desc: 'Toggle interactive 3D Tape Measure (point-to-point ΔH & distance)' },
            { keys: 'Ctrl+Z / Ctrl+Y', desc: 'Undo / Redo parametric architectural edits' },
            { keys: 'B', desc: 'Toggle Live 2D + 3D Split-Screen Architectural Drawings' },
            { keys: 'R', desc: 'Cycle 3D Render Style (Daylight, Clay Maquette, Ink Sketch, Blueprint)' },
            { keys: 'H', desc: 'Toggle Cinema Mode (hide / show studio controls)' },
            { keys: 'Esc', desc: 'Close open dialogs, exit tape measure, or clear part inspector' },
            { keys: '?', desc: 'Open or close this keyboard & accessibility reference' },
          ],
        },
      ],
    },
    research: {
      title: 'Architectural Research & Typology',
      source: 'Source: Abuarkub & Rawashdeh (2022), IJARET Vol. 13(3), pp. 18–32',
      glossaryTab: 'Glossary & Notes',
      pdfTab: 'Reference PDF',
      closeAria: 'Close research dialog',
      contextHeading: 'Historical & Climatic Context',
      contextBody:
        'The Central Hall (Al-Liwan) residence flourished across Levantine cities—including Haifa, Jerusalem, Ramallah, Nazareth, Jaffa, and Qalqiliya—from the 18th century through the 1940s. Combining high-thermal-mass limestone ashlar walls, a lofty central hall driving cross-ventilation, and symmetrical flanking rooms, it unites vernacular climate craft with 19th-century Mediterranean architectural trade.',
      typologyHeading: 'Parametric Typologies (Ragette 1974 · Fuchs 1996)',
      typologyBody:
        'Liwan residences are classified by entry axis (direct rear entry, side corridor, or dual side entries), story count and terrain (one-story, flat or hillside two-story with upper-slope access, and three-story), and regional tectonics—such as Marseilles tiled roofs over Anatolian timber, five-vaulted grand central halls, and Jerusalem cross-vaulted limestone domes.',
      vocabularyHeading: 'Architectural Vocabulary',
      pdfTitle: 'House with Central Hall (Liwan) Research Paper PDF',
    },
  },
  he: {
    brand: 'סטודיו ליוואן',
    nav: {
      ariaLabel: 'ניווט ראשי בסטודיו האדריכלי',
      splitOff: 'דו-ממד + תלת-ממד',
      splitOn: 'דו-ממד + תלת-ממד: פעיל',
      railsOff: 'צירי מתיחה',
      railsOn: 'צירי מתיחה: פעיל',
      bimInfo: 'מידע ו-BIM',
      research: 'מחקר',
      shortcuts: 'קיצורים',
      exportGlb: 'ייצוא GLB',
      langToggle: 'EN',
      langToggleAria: 'החלף שפת ממשק לאנגלית',
    },
    viewport: {
      ariaLabel: 'תצוגת תלת-ממד אינטראקטיבית של בית ליוואן',
      webglFallback:
        'WebGL אינו זמין בדפדפן זה. ניתן לפתוח את שרטוטי הדו-ממד כדי לבחון את התוכניות הפרמטריות בזמן אמת.',
      partInspectorAria: 'פירוט רכיב אדריכלי נבחר',
      closePartInspector: 'סגור חלון מידע לרכיב',
      paperCitationPrefix: 'אבו-ארכוב ורוואשדה (2022)',
      compassAria: 'מצפן אדריכלי וקוביית תצוגה',
      north: 'צ',
      south: 'ד',
      east: 'מז',
      west: 'מע',
      top: 'על',
      iso: 'אקסו',
      wide: 'רחב',
      cutaway: 'חתך',
      zoomIn: 'התקרב',
      zoomOut: 'התרחק (זום אאוט)',
      pauseMotion: 'עצור תנועה',
      resumeMotion: 'חדש תנועה',
      undo: 'ביטול',
      redo: 'חזרה',
      projection: {
        perspective: 'פרספקטיבה',
        orthographic: 'אקסונומטריה מקבילה',
      },
      projectionShort: {
        perspective: 'פרספ׳',
        orthographic: 'אקסו׳',
      },
      scaleLabel: 'קנ״מ 1:100 · מ׳',
      solarAltAz: (altDeg, azDeg) => `שמש גובה ${altDeg}° · אזימוט ${azDeg}°`,
    },
    stretchAxis: {
      'width-pos': 'מתיחת רוחב המבנה',
      'width-neg': 'מתיחת רוחב המבנה',
      'depth-pos': 'מתיחת עומק המבנה',
      'depth-neg': 'מתיחת עומק המבנה',
      height: 'מתיחת גובה וקומות',
      liwan: 'מתיחת מפתח הליוואן',
      'diagonal-fl': 'מתיחה באלכסון (פרופורציה)',
      'diagonal-fr': 'מתיחה באלכסון (פרופורציה)',
      'diagonal-bl': 'מתיחה באלכסון (פרופורציה)',
      'diagonal-br': 'מתיחה באלכסון (פרופורציה)',
    },
    toasts: {
      renderStyle: (label) => `סגנון תצוגה: ${label}`,
      projectionSet: (label) => `היטל מצלמה: ${label}`,
      resetDone: 'הדגם והתצוגה אופסו',
      exportedGlb: 'מודל תלת-ממד יוצא (.GLB)',
      exportedGlbFail: 'ייצוא GLB נכשל',
      exportedDxf: 'קובץ וקטורי CAD / ריינו (.DXF) יוצא בהצלחה',
      exportedObj: 'מודל ריינו 3D (.OBJ) יוצא בהצלחה',
      exportedIfc: 'קובץ BIM IFC4 (.IFC) יוצא בהצלחה',
      exportedBoq: 'כתב כמויות BIM (.CSV) יוצא בהצלחה',
      exportedJson: 'תצורת המבנה נשמרה (.JSON)',
      importedJson: 'תצורת המבנה נטענה',
      capturedPng: 'תמונת הדמיה נשמרה (.PNG)',
      savedPreset: 'נשמר בדגמים המקומיים',
      undone: 'בוטל השינוי האחרון',
      redone: 'שוחזר השינוי',
      dragCanceled: 'המתיחה בוטלה — המידות הקודמות שוחזרו',
      cameraLocked: 'המסך והמצלמה ננעלו (L)',
      cameraUnlocked: 'נעילת המסך שוחררה (L)',
      motionPaused: 'התנועה בסצנה הושהתה (K)',
      motionResumed: 'התנועה בסצנה חודשה (K)',
      resetObjectPositions: 'מיקומי האובייקטים אופסו',
      loadedCaseStudy: (name) => `נטען מקרה מבחן: ${name}`,
      languageChanged: 'שפת הממשק הוחלפה לעברית',
    },
    environments: {
      'galilee-jerusalem': {
        title: 'הגליל וירושלים',
        sub: 'מטעי זיתים, ברושים וטרסות אבן',
      },
      'coastal-sea': {
        title: 'חוף הים התיכון',
        sub: 'מזח נמל, דקלים וספינות מפרש',
      },
      'citrus-orchard': {
        title: 'פרדס הדרים',
        sub: 'עצי תפוז ולימון ובריכת השקיה',
      },
      'old-city': {
        title: 'סמטאות העיר העתיקה',
        sub: 'ריצוף אבן, כיפות ודוכן שוק',
      },
      'open-field': {
        title: 'שדה וכפר פתוח',
        sub: 'שדה חיטה, גדרות אבן ועדר כבשים',
      },
    },
    eras: {
      then: {
        title: 'אז · המאה ה-19–20',
        sub: 'חיים מסורתיים, חמורים, כדי חרס ובאר',
      },
      today: {
        title: 'היום · שימור עכשווי',
        sub: 'דוד שמש, פרגולת עץ, רכב וחצר משומרת',
      },
    },
    topographies: {
      flat: { short: 'מישורי', full: 'מגרש מישורי' },
      hillside: { short: 'מדרון הררי', full: 'מדרון הררי' },
      'coastal-cliff': { short: 'רכס חופי', full: 'מצוק / רכס חופי' },
    },
    entryPatterns: {
      'rear-direct': 'כניסה אחורית ישירה',
      'side-corridor': 'מסדרון צדדי',
      'dual-side': 'שתי כניסות צד',
    },
    openings: {
      'triple-arch': 'קשתות חזית',
      'double-arch': 'קשת כפולה',
      'jerusalem-door': 'פתח ירושלמי',
      'open-portico': 'אכסדרה פתוחה',
    },
    roofs: {
      'marseilles-hip': 'רעפי מרסיי (ארבע-שיפועי)',
      'marseilles-gable': 'רעפי מרסיי (גמלון)',
      'jerusalem-domes': 'כיפות אבן ירושלמיות',
      'flat-alali': 'גג שטוח + אל-עלאלי',
    },
    stones: {
      'ablaq-rose': 'אבלק ורוד-לבן',
      'jerusalem-gold': 'אבן ירושלמית זהובה',
      'coastal-kurkar': 'כורכר חופי',
    },
    weathers: {
      clear: 'שמש בהירה',
      'partly-cloudy': 'מעונן חלקית',
      overcast: 'מעונן מלא',
      rainy: 'גשם חורפי',
      hail: 'סופת ברד',
      snow: 'שלג ירושלמי',
      hamsin: 'אובך חמסין',
    },
    seasons: {
      spring: 'אביב (פריחה)',
      summer: 'קיץ (שמש גבוהה)',
      autumn: 'סתיו (שלכת)',
      winter: 'חורף (ירוק וגשום)',
    },
    cutaways: {
      full: 'מלא',
      'no-roof': 'ללא גג',
      'section-z': 'חתך חזיתי',
      'floor-cut': 'חשיפת קומה',
    },
    sectionPlanes: {
      off: 'כבוי',
      horizontal: 'חתך אופקי (תוכנית)',
      longitudinal: 'חתך חזיתי (Z)',
      transverse: 'חתך רוחבי (X)',
    },
    cameras: {
      hero: '3/4',
      facade: 'חזית ד׳',
      plan: 'תוכנית',
      interior: 'ליוואן',
      courtyard: 'חצר',
      north: 'צפון',
      east: 'מזרח',
      west: 'מערב',
      wide: 'מבט רחב',
      cutaway: 'חתך קרקע',
    },
    renderStyles: {
      realistic: {
        title: 'אור יום ים-תיכוני',
        sub: 'אבן מציאותית, מים וצמחייה אורגנית',
      },
      'storybook-painted': {
        title: 'ציור ידני / גואש',
        sub: 'הצללה רכה ועשירה בסגנון איור קולנועי',
      },
      'watercolor-soft': {
        title: 'צבעי מים (אקוורל)',
        sub: 'שטיפת צבע פסטלית רכה ודיו ספיה עדין',
      },
      'cinematic-dusk': {
        title: 'קולנועי · בין ערביים',
        sub: 'שקיעה דרמטית, קונטרסט ופנסים זוהרים',
      },
      'clay-maquette': {
        title: 'מאקט גבס (Clay)',
        sub: 'דגם פיסולי מט לבחינת נפחים ואור',
      },
      'architectural-pen': {
        title: 'סקיצת דיו ונייר',
        sub: 'נייר שרטוט לבן עם קווי קונטור חדים',
      },
      'blueprint-cad': {
        title: 'שרטוט כחול (CAD)',
        sub: 'נפחי ציאנוטיפ וקווי שרטוט מדויקים',
      },
    },
    qualities: {
      high: 'גבוהה',
      standard: 'מאוזנת',
      eco: 'חסכונית',
    },
    blueprintLayouts: {
      hidden: 'תלת-ממד בלבד',
      split: 'פיצול דו + תלת-ממד',
      modal: 'גיליון מלא',
    },
    dock: {
      showControls: 'הצג לוח בקרה אדריכלי',
      hideControls: 'הסתר לוח בקרה',
      toggleTooltip: 'הסתרה / הצגה (H)',
      tablistAria: 'לשוניות כלי הסטודיו האדריכלי',
      reset: 'איפוס',
      tabs: {
        presets: 'דגמים היסטוריים',
        context: 'אתר וסביבה',
        view: 'שמש וחתך',
        structure: 'נפח ומידות',
        facade: 'חזית וחומר',
        display: 'גרפיקה ונגישות',
        export: 'ייצוא ושמירה',
      },
      massing: {
        liveAdaptation: 'הסתגלות פרמטרית חיה',
        centralArches: (n) => `${n} קשתות מרכזיות`,
        windowsPerWing: (n) => `${n} חלונות לאגף`,
        asymmetricWindows: (l, r) => `${l} משמאל / ${r} מימין`,
        flankingRooms: (n) => `${n} חדרי אגפים`,
        totalHeight: (h) => `גובה ${h} מ׳`,
        autoAdaptOn: 'התאמת מפתחים אוטומטית: פעיל',
        autoAdaptManual: 'התאמת מפתחים: ידני',
        lockProportionsOn: 'שמירת פרופורציות: נעול',
        lockProportionsOff: 'שמירת פרופורציות: חופשי',
        uniformScale: 'קנה מידה פרופורציוני',
        proportionsLockedBadge: 'מתיחה בשמירת פרופורציות',
        dimensionRails: 'צירי מתיחה בתלת-ממד',
        stories: 'מספר קומות',
        storyLabel: (n) => (n === 1 ? 'קומה 1' : `${n} קומות`),
        topography: 'טופוגרפיית המגרש',
        entryPattern: 'טיפולוגיית כניסה (ראגט)',
        roomsPerWing: 'חדרים בכל אגף',
        width: 'רוחב כולל',
        depth: 'עומק כולל',
        floorHeight: 'גובה קומה',
        wallThickness: 'עובי קיר / חומר',
        liwanRatio: 'יחס רוחב הליוואן',
      },
      facade: {
        aperture: 'פתח האולם המרכזי',
        roofSystem: 'מערכת קירוי וקמרונות',
        masonry: 'סוג אבן ובנייה',
        elements: 'רכיבים אדריכליים:',
        balcony: 'מרפסת תלויה',
        externalStairs: 'מדרגות חיצוניות',
        portico: 'אכסדרת עמודים',
        groundRiwaq: 'ריוואק מקומר',
        tabun: 'טאבון בחצר',
        diwan: 'ריהוט אל-דיוואן',
        asymmetric: 'חלונות א-סימטריים',
      },
      site: {
        settingHeading: 'מיקום גיאוגרפי ונוף מקומי',
        eraLabel: 'תקופה (אז והיום):',
        landscapeFeatures: 'בוסתן, מים ומטעים:',
        vegetableGarden: 'גן ירק',
        orchardGroves: 'פרדס ומטעים',
        stream: 'נחל זורם',
        wellCistern: 'באר ובור מים',
        topographyLabel: 'טופוגרפיה:',
        livingSceneOn: 'אנשים, בעלי חיים וציפורים: פעיל',
        livingSceneOff: 'אנשים, בעלי חיים וציפורים: כבוי',
        viewCourtyard: 'מבט אל החצר',
      },
      sunView: {
        solarTime: 'הצללה לפי שעת היום',
        playDay: 'הרץ מהלך יום',
        pauseDay: 'השהה שמש',
        speed: 'מהירות',
        sunPath3d: 'מסלול שמש בתלת-ממד',
        airflow3d: 'סימולציית אוורור מפולש',
        measure3d: 'סרט מדידה בתלת-ממד',
        foundations3d: 'חתך קרקע ויסודות',
        dims3d: 'מידות חיות בתלת-ממד',
        roomLabels: 'שמות חדרים ואתר',
        pauseMotion: 'עצור תנועה',
        resumeMotion: 'תנועה מושהית',
        moveObjects: 'הזזת אובייקטים בלייב',
        resetObjects: 'איפוס מיקומים',
        lockCamera: 'נעילת מסך',
        unlockCamera: 'מסך נעול',
        timePresets: {
          dawn: 'שחר',
          morning: 'בוקר',
          noon: 'צהריים',
          golden: 'אחה״צ',
          dusk: 'שקיעה',
        },
        weather: 'מזג אוויר:',
        season: 'עונה וצמחייה:',
        exploded: 'מבט מפורק (Exploded)',
        cutaway: 'חיתוך מבנה:',
        edges: 'קווי מתאר',
        sectionSlicer: 'חתך חי בתלת-ממד (כולל קרקע):',
        sliceHeight: 'מפלס / מיקום החתך',
        flipSection: 'הפוך כיוון',
        cutPresetFootings: 'יסודות 1.8- מ׳',
        cutPresetGround: 'קרקע 0.0± מ׳',
        cutPresetFloor: 'קומה 1.5+ מ׳',
        camera: 'מצלמה',
        projection: 'היטל:',
      },
      display: {
        styleHeading: 'סגנון תצוגה תלת-ממדי (קיצור: R)',
        styleInspired: 'בהשראת Rhino · SketchUp · Archicad',
        drawingsLabel: 'שרטוטי דו-ממד:',
        qualityLabel: 'איכות גרפיקה:',
        a11yLabel: 'נגישות:',
        highContrast: 'ניגודיות גבוהה',
        largeText: 'הגדלת טקסט',
        reducedMotion: 'הפחתת תנועה',
        keyboardBtn: 'שליטה במקלדת (?)',
      },
      exportTab: {
        exportGlb: 'ייצוא מודל 3D (.GLB)',
        exportIfc: 'ייצוא BIM IFC4 (.IFC)',
        exportBoq: 'כתב כמויות (.CSV)',
        bimInspector: 'מידע על המבנה ו-BIM',
        exportDxf: 'וקטורי CAD / ריינו (.DXF)',
        exportObj: 'מודל ריינו 3D (.OBJ)',
        snapshotPng: 'צילום הדמיה (.PNG)',
        saveJson: 'שמירת פרמטרים (.JSON)',
        importJson: 'טעינת JSON',
        savePreset: 'שמור כדגם מקומי',
        floorPlanSvg: 'גיליון שרטוטים (.SVG)',
        a3Board: 'גיליון הגשה A3 (הדפסה / PDF)',
        compareOptions: 'השוואת חלופות A / B',
        referencePaper: 'מאמר המחקר',
        savedModels: 'דגמים שמורים:',
        deleteSavedAria: 'מחק דגם שמור',
        customModelPrefix: 'בית ליוואן מותאם',
      },
    },
    tools: {
      measureBannerIdle: 'סרט מדידה 3D: לחץ על נקודה ראשונה על המבנה',
      measureBannerFirst: 'סרט מדידה 3D: לחץ על נקודה שנייה למדידת המרחק',
      measureClear: 'נקה',
      measureExit: 'סיום מדידה',
      measureTotal: 'מרחק',
      measureHoriz: 'אופקי',
      measureVert: 'הפרש גובה ΔH',
      moveBanner: 'מצב הזזה חיה: גרור באר, עצים, גן ירק, פרגולה, רכב, חיות או סלעים על פני הטופוגרפיה',
      moveExit: 'סיום הזזה',
      moveReset: 'איפוס מיקומים',
      dragCancelHint: 'Esc לביטול · Shift לפרופורציה',
      hoverStretchCue: 'גרור לשינוי מידה · Shift: פרופורציה · Esc: ביטול',
      airflowBadge: 'סימולציית אוורור מפולש ואפקט ארובה (בריזה ← ליוואן ← פתחי עליון)',
      compareTitle: 'השוואת חלופות תכנון A / B',
      compareSubtitle: 'שמור שתי גרסאות פרמטריות, גרור את מחיצת ההשוואה ובחן הבדלי שטחים ומידות',
      captureA: 'צלם מצב נוכחי כחלופה A',
      captureB: 'צלם מצב נוכחי כחלופה B',
      optionA: 'חלופה A',
      optionB: 'חלופה B',
      emptySlotHint: 'לחץ על צילום מצב נוכחי כדי לשמור חלופה להשוואה',
      wipeLabel: 'מחיצת השוואה אינטראקטיבית',
      diffHeading: 'השוואת פרמטרים ושטחים',
      metricCol: 'פרמטר',
      a3Title: 'גיליון הגשה אדריכלי A3',
      a3PrintPdf: 'הדפסה / שמירת PDF (A3)',
      a3SheetCode: 'גיליון A-101 · תיעוד אדריכלי פרמטרי',
      a3DrawnBy: 'סטודיו ליוואן · מעבדה לאדריכלות לבנטינית',
      a3Scale: 'קנ״מ 1:100 (מטרי)',
      a3Close: 'סגור גיליון הגשה',
    },
    drawings: {
      splitTitle: 'שרטוטים אדריכליים בזמן אמת',
      modalTitle: 'גיליון שרטוט פרמטרי',
      exportSvgAria: 'ייצוא השרטוטים כקובץ SVG',
      expandAria: 'הרחב לגיליון שרטוט מלא',
      dockAria: 'עגון לתצוגה מפוצלת לצד התלת-ממד',
      expandTitle: 'הרחב לגיליון מלא',
      dockTitle: 'עגון לצד המודל',
      closeAria: 'סגור חלונית שרטוטים',
      viewsAria: 'תצוגות שרטוט דו-ממדי',
      tabPlan: 'תוכנית קומה',
      tabElevation: 'חזית',
      tabSection: 'חתך A–A',
      tabSchedule: 'טבלת שטחים',
      tabAll: 'כל הגיליון',
      svgPlanLabel: (scale) => `תוכנית קומה · 1:${scale}`,
      svgElevationLabel: 'חזית ראשית',
      svgSectionLabel: 'חתך מבני A–A',
      liwanLabel: 'ליוואן',
      tabunLabel: 'טאבון',
      syncedLive: 'מסונכרן בזמן אמת עם המודל',
      archesUnit: 'קשתות',
      storiesShort: (n) => `${n} ק׳`,
      roomsCount: (n) => `${n} חדרים`,
      sheetFooter: (rooms) =>
        `גיליון מסונכרן חי · ליוואן: אולם מרכזי · R1–R${rooms}: חדרי אגפים · A–A: חתך מבני · קנ״מ: 5.0 מ׳`,
      schedule: {
        heading: 'פרוגרמה וטבלת שטחים אדריכלית',
        subtitle: 'מחושב בזמן אמת מהגיאומטריה הפרמטרית',
        grossArea: 'שטח בנוי כולל (GFA)',
        footprintArea: 'תכסית קרקע',
        liwanArea: 'שטח הליוואן לקומה',
        liwanShare: 'יחס שטח האולם המרכזי',
        flankingRooms: 'חדרי אגפים בקומה',
        avgRoomArea: 'שטח חדר אגף ממוצע',
        wallThickness: 'עובי קיר אבן נושא',
        clearHeight: 'גובה קומה נטו',
        facadeRhythm: 'קצב פתחי החזית',
        roofType: 'מערכת קירוי',
        stoneFinish: 'חיפוי אבן וגזית',
        entryAxis: 'ציר כניסה (ראגט)',
        climateNoteTitle: 'ביצועים אקלימיים פסיביים',
        climateNote: (ratio, isDomed) =>
          `קירות אבן גיר בעובי 0.65 מ׳ מאזנים תנודות חום יומיות, בעוד ציר הליוואן (${ratio}% מרוחב הבית) מייצר אוורור מפולש טבעי${
            isDomed ? ' וכיפות האבן מפחיתות קרינת שמש ישירה בקיץ.' : '.'
          }`,
      },
    },
    shortcuts: {
      title: 'מדריך מקלדת ונגישות',
      ariaLabel: 'מדריך קיצורי מקלדת ונגישות',
      closeAria: 'סגור מדריך קיצורים',
      groups: [
        {
          title: 'ניווט מצלמה והיטלים בתלת-ממד',
          items: [
            { keys: '← / → או A / D', desc: 'סיבוב אופקי של המצלמה סביב בית הליוואן' },
            { keys: '↑ / ↓ או W / S', desc: 'הטיית גובה המצלמה מעלה או מטה' },
            { keys: '+ / -', desc: 'התקרבות או התרחקות הדרגתית (זום)' },
            { keys: 'P', desc: 'מעבר בין פרספקטיבה לאקסונומטריה מקבילה (Orthographic)' },
            { keys: '1 – 5', desc: 'מעבר למבטים: 3/4, חזית, תוכנית גג, פנים הליוואן, חצר' },
          ],
        },
        {
          title: 'שרטוטים, עריכה וסביבת עבודה',
          items: [
            { keys: 'Space', desc: 'הפעלה או השהיה של ריצת מהלך השמש במהלך היום' },
            { keys: 'M', desc: 'הפעלה/כיבוי של סרט המדידה התלת-ממדי (מרחק ו-ΔH)' },
            { keys: 'Ctrl+Z / Ctrl+Y', desc: 'ביטול (Undo) / חזרה (Redo) של שינויים פרמטריים' },
            { keys: 'B', desc: 'פתיחה/סגירה של תצוגת פיצול דו-ממד + תלת-ממד' },
            { keys: 'R', desc: 'החלפת סגנון תצוגה (אור יום, מאקט גבס, דיו, שרטוט כחול)' },
            { keys: 'H', desc: 'מצב תצוגה נקי — הסתרת/הצגת לוח הבקרה' },
            { keys: 'Esc', desc: 'סגירת חלונות פתוחים, יציאה ממדידה או ניקוי בחירת רכיב' },
            { keys: '?', desc: 'פתיחה/סגירה של מדריך קיצורי המקלדת' },
          ],
        },
      ],
    },
    research: {
      title: 'מחקר אדריכלי וטיפולוגיה',
      source: 'מקור: אבו-ארכוב ורוואשדה (2022), IJARET כרך 13(3), עמ׳ 18–32',
      glossaryTab: 'מילון מונחים והערות',
      pdfTab: 'מאמר המקור (PDF)',
      closeAria: 'סגור חלון מחקר',
      contextHeading: 'הקשר היסטורי ואקלימי',
      contextBody:
        'בית האולם המרכזי (אל-ליוואן) פרח בערי הלבנט — בהן חיפה, ירושלים, רמאללה, נצרת, יפו וקלקיליה — מהמאה ה-18 ועד שנות ה-40 של המאה ה-20. הבית משלב קירות אבן גיר עבים בעלי מסה תרמית גבוהה, אולם מרכזי גבוה המייצר אוורור מפולש וחדרים סימטריים סביבו, כמפגש בין בנייה מסורתית לסחר האדריכלי הים-תיכוני.',
      typologyHeading: 'טיפולוגיות פרמטריות (Ragette 1974 · Fuchs 1996)',
      typologyBody:
        'בתי הליוואן מסווגים לפי ציר הכניסה (כניסה אחורית ישירה, מסדרון צדדי או שתי כניסות), מספר הקומות והטופוגרפיה (קומה אחת, דו-קומתי מישורי או על מדרון הררי עם כניסה עילית, ותלת-קומתי), וטקטוניקה אזורית — מגגות רעפי מרסיי על עץ אנטולי ועד כיפות וקמרונות צלב ירושלמיים.',
      vocabularyHeading: 'מילון מונחים אדריכלי',
      pdfTitle: 'מאמר מחקר — בית הליוואן (PDF)',
    },
  },
};
