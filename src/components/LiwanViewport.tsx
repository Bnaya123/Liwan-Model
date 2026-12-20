import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type {
  ActiveStretchFeedback,
  ArchitecturalPartId,
  Language,
  LiwanConfig,
  MeasurementReadout,
  StretchHandleAxis,
  ViewState,
} from '../types/liwan';
import { LiwanSceneManager } from '../three/LiwanSceneManager';

export interface LiwanViewportHandle {
  capturePng: () => string | null;
  exportGlb: () => Promise<Blob>;
  exportObj: () => Blob | null;
  nudgeCamera: (dAzimuth: number, dPolar: number, zoomScale?: number) => void;
  clearMeasurement: () => void;
  cancelActiveDrag: () => boolean;
}

interface LiwanViewportProps {
  config: LiwanConfig;
  viewState: ViewState;
  lang: Language;
  fallbackMessage: string;
  onSelectPart: (partId: ArchitecturalPartId | null) => void;
  onStretchChange: (
    patch: Partial<LiwanConfig>,
    feedback: ActiveStretchFeedback | null,
  ) => void;
  onAzimuthChange?: (deg: number) => void;
  onSunHourTick?: (hour: number) => void;
  onMeasureChange?: (readout: MeasurementReadout | null) => void;
  onHoverHandle?: (axis: StretchHandleAxis | null) => void;
}

export const LiwanViewport = forwardRef<LiwanViewportHandle, LiwanViewportProps>(
  function LiwanViewport(
    {
      config,
      viewState,
      lang,
      fallbackMessage,
      onSelectPart,
      onStretchChange,
      onAzimuthChange,
      onSunHourTick,
      onMeasureChange,
      onHoverHandle,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const managerRef = useRef<LiwanSceneManager | null>(null);
    const onSelectPartRef = useRef(onSelectPart);
    const onStretchChangeRef = useRef(onStretchChange);
    const onAzimuthChangeRef = useRef(onAzimuthChange);
    const onSunHourTickRef = useRef(onSunHourTick);
    const onMeasureChangeRef = useRef(onMeasureChange);
    const onHoverHandleRef = useRef(onHoverHandle);
    const prevCameraNonceRef = useRef(viewState.cameraNonce);
    const lastExternalConfigRef = useRef<LiwanConfig>(config);
    const [webglFailed, setWebglFailed] = useState(false);

    onSelectPartRef.current = onSelectPart;
    onStretchChangeRef.current = onStretchChange;
    onAzimuthChangeRef.current = onAzimuthChange;
    onSunHourTickRef.current = onSunHourTick;
    onMeasureChangeRef.current = onMeasureChange;
    onHoverHandleRef.current = onHoverHandle;

    useImperativeHandle(ref, () => ({
      capturePng: () => managerRef.current?.captureSnapshotDataUrl() ?? null,
      exportGlb: async () => {
        if (!managerRef.current) throw new Error('Scene not ready');
        return managerRef.current.exportGlb();
      },
      exportObj: () => managerRef.current?.exportObj() ?? null,
      nudgeCamera: (dAzimuth, dPolar, zoomScale = 1) => {
        managerRef.current?.nudgeCamera(dAzimuth, dPolar, zoomScale);
      },
      clearMeasurement: () => {
        managerRef.current?.clearMeasurement();
      },
      cancelActiveDrag: () => managerRef.current?.cancelActiveDrag() ?? false,
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      try {
        const manager = new LiwanSceneManager(
          container,
          config,
          viewState,
          (part) => onSelectPartRef.current(part),
          (patch, feedback) => {
            if (Object.keys(patch).length > 0) {
              lastExternalConfigRef.current = { ...lastExternalConfigRef.current, ...patch };
            }
            onStretchChangeRef.current(patch, feedback);
          },
          () => setWebglFailed(true),
          (deg) => onAzimuthChangeRef.current?.(deg),
          (hour) => onSunHourTickRef.current?.(hour),
          (readout) => onMeasureChangeRef.current?.(readout),
          lang,
          (axis) => onHoverHandleRef.current?.(axis),
        );
        managerRef.current = manager;
        return () => {
          manager.dispose();
          managerRef.current = null;
        };
      } catch {
        setWebglFailed(true);
        return undefined;
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const isFirstConfigRef = useRef(true);
    useEffect(() => {
      if (isFirstConfigRef.current) {
        isFirstConfigRef.current = false;
        lastExternalConfigRef.current = config;
        return;
      }
      const prev = lastExternalConfigRef.current;
      const sameAsDrag =
        prev.width === config.width &&
        prev.depth === config.depth &&
        prev.stories === config.stories &&
        prev.floorHeight === config.floorHeight &&
        prev.wallThickness === config.wallThickness &&
        prev.liwanWidthRatio === config.liwanWidthRatio &&
        prev.openingStyle === config.openingStyle &&
        prev.roofStyle === config.roofStyle &&
        prev.stoneFinish === config.stoneFinish &&
        prev.roomsPerWing === config.roomsPerWing &&
        prev.autoParametric === config.autoParametric &&
        prev.entryPattern === config.entryPattern &&
        prev.topography === config.topography &&
        prev.environment === config.environment &&
        prev.showLife === config.showLife &&
        prev.asymmetricWindows === config.asymmetricWindows &&
        prev.hasBalcony === config.hasBalcony &&
        prev.hasExternalStairs === config.hasExternalStairs &&
        prev.hasPorticoColumns === config.hasPorticoColumns &&
        prev.hasCourtyardTabun === config.hasCourtyardTabun &&
        prev.hasInteriorDiwan === config.hasInteriorDiwan &&
        prev.hasGroundRiwaq === config.hasGroundRiwaq &&
        prev.eraMode === config.eraMode &&
        prev.hasVegetableGarden === config.hasVegetableGarden &&
        prev.hasOrchardGroves === config.hasOrchardGroves &&
        prev.hasStream === config.hasStream &&
        prev.hasWellAndCistern === config.hasWellAndCistern &&
        prev.lockProportions === config.lockProportions &&
        JSON.stringify(prev.objectOffsets ?? {}) === JSON.stringify(config.objectOffsets ?? {});

      lastExternalConfigRef.current = config;
      if (!sameAsDrag) {
        managerRef.current?.rebuildHouse(config);
      }
    }, [config]);

    const isFirstViewRef = useRef(true);
    useEffect(() => {
      if (isFirstViewRef.current) {
        isFirstViewRef.current = false;
        prevCameraNonceRef.current = viewState.cameraNonce;
        return;
      }
      const cameraTriggered = viewState.cameraNonce !== prevCameraNonceRef.current;
      prevCameraNonceRef.current = viewState.cameraNonce;
      managerRef.current?.updateView(viewState, cameraTriggered);
    }, [viewState]);

    const isFirstLangRef = useRef(true);
    useEffect(() => {
      if (isFirstLangRef.current) {
        isFirstLangRef.current = false;
        return;
      }
      managerRef.current?.setLanguage(lang);
    }, [lang]);

    if (webglFailed) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#f4f1ea] text-[#181b20] p-8 text-center">
          <div className="max-w-md space-y-3">
            <h2 className="font-display text-2xl font-bold">Liwan Studio</h2>
            <p className="text-sm text-[#5f656f] leading-relaxed">{fallbackMessage}</p>
          </div>
        </div>
      );
    }

    return <div ref={mountRef} className="w-full h-full block select-none" />;
  },
);
