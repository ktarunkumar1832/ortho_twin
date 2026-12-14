import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Contrast,
  FileText,
  Layers,
  Loader2,
  Move,
  RotateCcw,
  ScanLine,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  REFERENCE_RADIOGRAPHS,
  ReferenceRadiographStudy,
  SAMPLE_CT_STUDIES,
  VENDOR_NEUTRAL_IMPLANTS,
  computeBiomechanics,
  getImplantById,
} from '../data/implantsAndStudies';
import {
  CTAnalysisResult,
  ImplantArchetypeId,
  ImplantPlacement,
  JointKinematics,
  SampleCTStudy,
} from '../types/clinical';
import { CTPlaneView, renderCTSliceToCanvas } from '../utils/ctRenderer';
import { renderEnhancedImageToCanvas } from '../utils/imageEnhancer';
import { DigitalTwinViewport } from './DigitalTwinViewport';

interface CTIntakeViewProps {
  onAnalysisComplete: (analysis: CTAnalysisResult, sourcePreviewUrl: string) => void;
  existingAnalysis: CTAnalysisResult | null;
  onGoToPlanning: () => void;
}

type AgentStage = 'idle' | 'ingesting' | 'segmenting' | 'measuring' | 'redirecting' | 'error';
type StageViewMode = '2d' | 'split-2d-3d' | 'overlay-3d-2d' | '3d';
type ShiftTarget = '3d' | '2d';

export const CTIntakeView: React.FC<CTIntakeViewProps> = ({
  onAnalysisComplete,
  existingAnalysis,
  onGoToPlanning,
}) => {
  const [selectedStudy, setSelectedStudy] = useState<SampleCTStudy>(SAMPLE_CT_STUDIES[0]);
  const [selectedRef, setSelectedRef] = useState<ReferenceRadiographStudy | null>(
    REFERENCE_RADIOGRAPHS[0]
  );
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    dataUrl: string;
    mimeType: string;
    sizeKb: number;
  } | null>(null);

  const [plane, setPlane] = useState<CTPlaneView>('axial');
  const [sliceIndex, setSliceIndex] = useState<number>(50);
  const [windowLevel, setWindowLevel] = useState<number>(350);
  const [windowWidth, setWindowWidth] = useState<number>(1500);
  const [sharpen, setSharpen] = useState<number>(58);
  const [clarity, setClarity] = useState<number>(35);
  const [invertImage, setInvertImage] = useState<boolean>(false);

  const [viewMode, setViewMode] = useState<StageViewMode>('split-2d-3d');
  const [shiftTarget, setShiftTarget] = useState<ShiftTarget>('3d');
  const [shift2D, setShift2D] = useState({ x: 0, y: 0, tiltDeg: 0, zoom: 1 });
  const [shift3D, setShift3D] = useState({ x: 0, y: 0, tiltDeg: 0, zoom: 1 });
  const [overlayOpacity, setOverlayOpacity] = useState<number>(0.78);

  const [previewImplantId, setPreviewImplantId] =
    useState<ImplantArchetypeId>('forearm-lcp-orif');
  const [previewPlacement, setPreviewPlacement] = useState<ImplantPlacement>({
    sizeMm: 88,
    versionDeg: 0,
    inclinationDeg: 0,
    offsetMm: 0,
    resectionMm: 0,
    stemVarusValgusDeg: 0,
  });
  const [previewKinematics, setPreviewKinematics] = useState<JointKinematics>({
    abductionDeg: 22,
    flexionDeg: 10,
    rotationDeg: 0,
    elbowFlexionDeg: 15,
    explodedFactor: 0,
    autoSimulate: false,
  });

  const [clinicalNotes, setClinicalNotes] = useState<string>('');
  const [autoRedirect, setAutoRedirect] = useState<boolean>(true);
  const [agentStage, setAgentStage] = useState<AgentStage>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number; hu: number } | null>(
    null
  );
  const [showBriefModal, setShowBriefModal] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [loadedRasterImage, setLoadedRasterImage] = useState<HTMLImageElement | null>(null);

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCtCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pointerDragRef = useRef<{ active: boolean; startX: number; startY: number; baseX: number; baseY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  });

  // Sync preview implant defaults whenever selected source changes
  useEffect(() => {
    if (selectedRef && !uploadedFile) {
      const imp = getImplantById(selectedRef.defaultImplantId);
      setPreviewImplantId(imp.id);
      setPreviewPlacement({
        sizeMm: imp.defaultSizeMm,
        versionDeg: 0,
        inclinationDeg: 0,
        offsetMm: 0,
        resectionMm: 0,
        stemVarusValgusDeg: 0,
      });
    } else if (!selectedRef && !uploadedFile) {
      const fallbackId: ImplantArchetypeId =
        selectedStudy.jointType === 'knee'
          ? 'knee-tka-ps'
          : selectedStudy.presetConfig.cuffDeficient
          ? 'shoulder-reverse-lateralized'
          : 'shoulder-anatomic-stemmed';
      const imp = getImplantById(fallbackId);
      setPreviewImplantId(imp.id);
      setPreviewPlacement({
        sizeMm: imp.defaultSizeMm,
        versionDeg: selectedStudy.jointType === 'shoulder' ? -4 : 0,
        inclinationDeg: 0,
        offsetMm: 2,
        resectionMm: 1,
        stemVarusValgusDeg: 0,
      });
    }
  }, [selectedRef, selectedStudy, uploadedFile]);

  // Load raster image for uploaded file or selected reference radiograph
  useEffect(() => {
    const src = uploadedFile?.dataUrl || selectedRef?.imagePath || null;
    if (!src) {
      setLoadedRasterImage(null);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) {
        setLoadedRasterImage(img);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setLoadedRasterImage(null);
        setErrorMessage('Unable to decode selected scan image.');
      }
    };
    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [uploadedFile, selectedRef]);

  // Render enhanced 768x768 2D canvas whenever source, clarity, windowing, or 2D shift changes
  useEffect(() => {
    if (viewMode === '3d') return;
    const targetCanvas = stageCanvasRef.current;
    if (!targetCanvas) return;

    if (uploadedFile || selectedRef) {
      if (!loadedRasterImage) return;
      renderEnhancedImageToCanvas(loadedRasterImage, targetCanvas, {
        windowLevel,
        windowWidth,
        sharpen,
        clarity,
        invert: invertImage,
        shiftX: shift2D.x,
        shiftY: shift2D.y,
        zoom: shift2D.zoom,
        rotateDeg: shift2D.tiltDeg,
      });
      return;
    }

    if (!offscreenCtCanvasRef.current) {
      offscreenCtCanvasRef.current = document.createElement('canvas');
      offscreenCtCanvasRef.current.width = 512;
      offscreenCtCanvasRef.current.height = 512;
    }

    renderCTSliceToCanvas(offscreenCtCanvasRef.current, {
      study: selectedStudy,
      plane,
      sliceIndex,
      windowLevel: 350,
      windowWidth: 1500,
    });

    renderEnhancedImageToCanvas(offscreenCtCanvasRef.current, targetCanvas, {
      windowLevel,
      windowWidth,
      sharpen,
      clarity,
      invert: invertImage,
      shiftX: shift2D.x,
      shiftY: shift2D.y,
      zoom: shift2D.zoom,
      rotateDeg: shift2D.tiltDeg,
    });
  }, [
    viewMode,
    uploadedFile,
    selectedRef,
    loadedRasterImage,
    selectedStudy,
    plane,
    sliceIndex,
    windowLevel,
    windowWidth,
    sharpen,
    clarity,
    invertImage,
    shift2D,
  ]);

  const previewAnalysis: CTAnalysisResult = useMemo(() => {
    const activeJoint = selectedRef && !uploadedFile ? selectedRef.jointType : selectedStudy.jointType;
    const activeLat = selectedRef && !uploadedFile ? selectedRef.laterality : selectedStudy.laterality;
    const activeTitle =
      uploadedFile
        ? uploadedFile.name
        : selectedRef
        ? selectedRef.title
        : selectedStudy.title;

    return {
      studyId: uploadedFile
        ? 'UPL-PREVIEW'
        : selectedRef
        ? selectedRef.patientCode
        : selectedStudy.patientCode,
      analyzedAt: new Date().toISOString(),
      jointType: activeJoint,
      laterality: activeLat,
      pathologyClassification: activeTitle,
      severityGrade: 'Pre-Op Modeling',
      boneQualityHU: selectedStudy.presetConfig.boneDensityHU,
      osteophyteBurden: 'Moderate',
      measurements: {
        glenoidVersionDeg: selectedStudy.presetConfig.versionDeg,
        glenoidInclinationDeg: selectedStudy.presetConfig.inclinationDeg,
        humeralHeadDiameterMm: selectedStudy.presetConfig.headDiameterMm,
        humeralRetroversionDeg: 28,
        acromiohumeralIntervalMm: selectedStudy.presetConfig.ahiMm,
        posteriorSubluxationPct: selectedStudy.presetConfig.subluxationPct,
        kneeHkaAngleDeg: selectedStudy.presetConfig.hkaDeg,
        kneeMptaDeg: 87,
        kneeLdfaDeg: 88,
        tibialSlopeDeg: 5,
      },
      landmarks: [],
      recommendedImplantId: previewImplantId,
      recommendedSizeMm: previewPlacement.sizeMm,
      targetCorrection: {
        versionDeg: activeJoint === 'shoulder' ? -4 : 0,
        inclinationDeg: 0,
        offsetMm: activeJoint === 'shoulder' ? 2 : 0,
        resectionMm: 1,
      },
      radiologicalSummary: selectedRef
        ? selectedRef.clinicalIndication
        : selectedStudy.clinicalIndication,
      surgicalRationale: '2D-to-3D interactive modeling and alignment preview.',
      cautionFlags: [],
    };
  }, [uploadedFile, selectedRef, selectedStudy, previewImplantId, previewPlacement.sizeMm]);

  const previewBiomechanics = useMemo(
    () =>
      computeBiomechanics(
        previewAnalysis,
        getImplantById(previewImplantId),
        previewPlacement,
        previewKinematics
      ),
    [previewAnalysis, previewImplantId, previewPlacement, previewKinematics]
  );

  const matchingPreviewImplants = useMemo(
    () => VENDOR_NEUTRAL_IMPLANTS.filter((imp) => imp.jointType === previewAnalysis.jointType),
    [previewAnalysis.jointType]
  );

  const isEnhancedPresetActive = sharpen >= 65 && clarity >= 42;

  const applyClarityPreset = () => {
    if (isEnhancedPresetActive) {
      setSharpen(25);
      setClarity(15);
      setWindowLevel(350);
      setWindowWidth(1500);
    } else {
      setSharpen(74);
      setClarity(48);
      setWindowLevel(320);
      setWindowWidth(1150);
    }
  };

  const resetAllAlignment = () => {
    setShift2D({ x: 0, y: 0, tiltDeg: 0, zoom: 1 });
    setShift3D({ x: 0, y: 0, tiltDeg: 0, zoom: 1 });
  };

  const activeShiftState = shiftTarget === '3d' ? shift3D : shift2D;
  const setActiveShiftState = shiftTarget === '3d' ? setShift3D : setShift2D;

  const handleFileSelected = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please upload a PNG, JPEG, or WebP CT or radiograph image.');
      return;
    }
    setErrorMessage(null);
    setSelectedRef(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setUploadedFile({
        name: file.name,
        dataUrl,
        mimeType: file.type || 'image/png',
        sizeKb: Math.round(file.size / 1024),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelected(file);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = stageCanvasRef.current;
    if (!canvas) return;

    if (pointerDragRef.current.active) {
      const dx = e.clientX - pointerDragRef.current.startX;
      const dy = e.clientY - pointerDragRef.current.startY;
      setShift2D((prev) => ({
        ...prev,
        x: Math.max(-160, Math.min(160, Math.round(pointerDragRef.current.baseX + dx))),
        y: Math.max(-160, Math.min(160, Math.round(pointerDragRef.current.baseY + dy))),
      }));
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pixel = ctx.getImageData(
      Math.max(0, Math.min(canvas.width - 1, x)),
      Math.max(0, Math.min(canvas.height - 1, y)),
      1,
      1
    ).data[0];
    const minHu = windowLevel - windowWidth / 2;
    const hu = Math.round(minHu + (pixel / 255) * windowWidth);
    setCursorCoords({ x, y, hu });
  };

  const captureEnhancedDataUrl = (): string => {
    if (stageCanvasRef.current && viewMode !== '3d') {
      return stageCanvasRef.current.toDataURL('image/png');
    }
    const offscreen = document.createElement('canvas');
    offscreen.width = 768;
    offscreen.height = 768;
    if (loadedRasterImage) {
      renderEnhancedImageToCanvas(loadedRasterImage, offscreen, {
        windowLevel,
        windowWidth,
        sharpen,
        clarity,
        invert: invertImage,
        shiftX: shift2D.x,
        shiftY: shift2D.y,
        zoom: shift2D.zoom,
        rotateDeg: shift2D.tiltDeg,
      });
      return offscreen.toDataURL('image/png');
    }
    if (!offscreenCtCanvasRef.current) {
      offscreenCtCanvasRef.current = document.createElement('canvas');
      offscreenCtCanvasRef.current.width = 512;
      offscreenCtCanvasRef.current.height = 512;
    }
    renderCTSliceToCanvas(offscreenCtCanvasRef.current, {
      study: selectedStudy,
      plane,
      sliceIndex,
      windowLevel,
      windowWidth,
    });
    return offscreenCtCanvasRef.current.toDataURL('image/png');
  };

  const runAIAgentAnalysis = async () => {
    setErrorMessage(null);
    setAgentStage('ingesting');

    try {
      const imageBase64 = captureEnhancedDataUrl();
      const mimeType = 'image/png';

      const stageTimer1 = window.setTimeout(() => setAgentStage('segmenting'), 650);
      const stageTimer2 = window.setTimeout(() => setAgentStage('measuring'), 1450);

      const metadataPayload = uploadedFile
        ? { patientCode: `UPL-${Date.now().toString().slice(-5)}`, modality: 'CT / Radiograph' }
        : selectedRef
        ? {
            patientCode: selectedRef.patientCode,
            modality: selectedRef.modality,
            hintJoint: `${selectedRef.laterality} ${selectedRef.jointType} (${selectedRef.title})`,
          }
        : {
            patientCode: selectedStudy.patientCode,
            modality: 'CT',
            sliceThicknessMm: selectedStudy.sliceThicknessMm,
            hintJoint: `${selectedStudy.laterality} ${selectedStudy.jointType} (${selectedStudy.title})`,
          };

      const defaultNotes = uploadedFile
        ? undefined
        : selectedRef
        ? selectedRef.clinicalIndication
        : selectedStudy.clinicalIndication;

      const response = await fetch('/api/analyze-ct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType,
          clinicalNotes: clinicalNotes.trim() || defaultNotes,
          studyMetadata: metadataPayload,
        }),
      });

      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);

      const data = await response.json();
      if (!response.ok || !data.analysis) {
        throw new Error(data.error || 'AI scan analysis request failed.');
      }

      if (autoRedirect) {
        setAgentStage('redirecting');
        window.setTimeout(() => {
          onAnalysisComplete(data.analysis, imageBase64);
        }, 700);
      } else {
        setAgentStage('idle');
        onAnalysisComplete(data.analysis, imageBase64);
      }
    } catch (err) {
      setAgentStage('error');
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to complete AI CT analysis. Verify server configuration and try again.'
      );
    }
  };

  const isProcessing =
    agentStage === 'ingesting' ||
    agentStage === 'segmenting' ||
    agentStage === 'measuring' ||
    agentStage === 'redirecting';

  const agentStages: { key: AgentStage; label: string; detail: string }[] = [
    {
      key: 'ingesting',
      label: '01. Clarity Calibration & Slice Ingestion',
      detail: 'Normalizing cortical attenuation and enhanced edge profiles',
    },
    {
      key: 'segmenting',
      label: '02. Bone Segmentation & Landmarks',
      detail: 'Extracting fracture lines, articular margins, and fixation axes',
    },
    {
      key: 'measuring',
      label: '03. Quantitative Morphology & Sizing',
      detail: 'Computing version, angulation, bone density, and implant/plate fit',
    },
    {
      key: 'redirecting',
      label: '04. Redirecting to 3D Surgical Planning',
      detail: 'Initializing patient-specific 3D digital twin and biomechanical solver',
    },
  ];

  const activeStageIndex = agentStages.findIndex((s) => s.key === agentStage);

  const activeSourceLabel = uploadedFile
    ? `Upload · ${uploadedFile.name}`
    : selectedRef
    ? `${selectedRef.patientCode} · ${selectedRef.modality}`
    : `${selectedStudy.patientCode} · ${selectedStudy.laterality} ${
        selectedStudy.jointType === 'shoulder' ? 'Shoulder' : 'Knee'
      }`;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
      {/* Top Clinical Context Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-cyan-400 tracking-wide">
            Pre-Operative CT &amp; X-Ray Intake · 2D ↔ 3D Registration
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50 max-w-3xl [text-wrap:balance]">
            AI Scan Reader, Clarity Enhancer &amp; 2D↔3D Digital Twin
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Select a reference trauma radiograph, CT volume, or upload your own scan. Enhance bone clarity, shift and project 3D models onto 2D radiographs, and run AI planning.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowBriefModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-300 bg-[#0E131D] border border-slate-800 rounded-md hover:border-slate-700 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-cyan-400" />
            Clinical Protocol PDF
          </button>
          {existingAnalysis && (
            <button
              type="button"
              onClick={onGoToPlanning}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-cyan-300 bg-cyan-950/40 border border-cyan-800/60 rounded-md hover:bg-cyan-900/50 transition-colors whitespace-nowrap shrink-0"
            >
              Return to Active Plan ({existingAnalysis.studyId})
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Two-Column Workstation Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
        {/* Left Column: Study Input, Attached Radiographs, Upload & AI Agent Trigger */}
        <div className="lg:col-span-5 space-y-5">
          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border rounded-lg p-5 transition-colors ${
              isDragging
                ? 'border-cyan-400 bg-cyan-950/20'
                : 'border-slate-800 bg-[#0E131D]'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Upload Patient CT or X-Ray Slice
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  PNG, JPG, or WebP. Automatically enhanced before AI vision segmentation.
                </p>
              </div>
              {uploadedFile && (
                <button
                  type="button"
                  onClick={() => setUploadedFile(null)}
                  className="text-xs text-slate-400 hover:text-slate-200 underline whitespace-nowrap"
                >
                  Clear Upload
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
              }}
            />

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                {uploadedFile ? 'Replace Scan Image' : 'Select Scan File'}
              </button>
              {uploadedFile ? (
                <span className="text-xs font-mono text-cyan-300 truncate max-w-[240px]">
                  {uploadedFile.name} · {uploadedFile.sizeKb} KB
                </span>
              ) : (
                <span className="text-xs text-slate-500">
                  or drag &amp; drop scan file here
                </span>
              )}
            </div>
          </div>

          {/* Attached Orthopedic Reference Radiographs */}
          <div className="border border-slate-800 bg-[#0E131D] rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Reference Radiograph &amp; ORIF Cases
              </h2>
              <span className="text-xs font-mono text-cyan-400">
                {REFERENCE_RADIOGRAPHS.length} Studies
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {REFERENCE_RADIOGRAPHS.map((item) => {
                const isActive = !uploadedFile && selectedRef?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setUploadedFile(null);
                      setSelectedRef(item);
                      setErrorMessage(null);
                    }}
                    className={`text-left rounded-md border overflow-hidden transition-colors ${
                      isActive
                        ? 'border-cyan-400 bg-cyan-950/25'
                        : 'border-slate-800 bg-[#090D14] hover:border-slate-700'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full bg-black overflow-hidden">
                      <img
                        src={item.imagePath}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-2 space-y-0.5">
                      <p className="text-[11px] font-semibold text-slate-100 line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400 truncate">
                        {item.patientCode}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bundled Clinical CT Case Presets */}
          <div className="border border-slate-800 bg-[#0E131D] rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Multiplanar CT Volume Presets
              </h2>
              <span className="text-xs font-mono text-slate-500">
                0.625–1.0 mm ISO
              </span>
            </div>

            <div className="space-y-2">
              {SAMPLE_CT_STUDIES.map((study) => {
                const isActive = !uploadedFile && !selectedRef && selectedStudy.id === study.id;
                return (
                  <button
                    key={study.id}
                    type="button"
                    onClick={() => {
                      setUploadedFile(null);
                      setSelectedRef(null);
                      setSelectedStudy(study);
                      setPlane(study.jointType === 'knee' ? 'coronal' : 'axial');
                      setErrorMessage(null);
                    }}
                    className={`w-full text-left p-3 rounded-md border transition-colors ${
                      isActive
                        ? 'border-cyan-500/70 bg-cyan-950/25'
                        : 'border-slate-800/90 bg-[#090D14] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">
                        {study.title}
                      </span>
                      <span className="text-[11px] font-mono text-cyan-400 shrink-0">
                        {study.patientCode}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed line-clamp-2">
                      {study.clinicalIndication}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Optional Clinical Notes */}
            <div className="mt-4 pt-4 border-t border-slate-800/80">
              <label
                htmlFor="clinical-notes"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Surgeon Notes / Operative Context (Optional)
              </label>
              <textarea
                id="clinical-notes"
                rows={2}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="e.g. Evaluate diaphyseal fracture alignment and 3.5mm LCP plate screw trajectory..."
                className="w-full rounded-md bg-[#07090E] border border-slate-800 px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* AI Agent Action & Pipeline Progress */}
          <div className="border border-slate-800 bg-[#0E131D] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoRedirect}
                  onChange={(e) => setAutoRedirect(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-cyan-500"
                />
                Auto-redirect to 3D Planning after analysis
              </label>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={runAIAgentAnalysis}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 disabled:cursor-not-allowed rounded-md transition-colors"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {agentStage === 'redirecting'
                    ? 'Redirecting to 3D Surgical Planning...'
                    : 'AI Agent Reading Enhanced Scan...'}
                </>
              ) : (
                <>
                  <ScanLine className="w-4 h-4" />
                  Analyze Scan &amp; Open 3D Surgical Planning
                </>
              )}
            </button>

            {errorMessage && (
              <div className="p-3.5 rounded-md border border-rose-900/70 bg-rose-950/30 text-xs text-rose-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-rose-100">Scan Analysis Error</p>
                  <p className="mt-0.5 text-rose-200/90">{errorMessage}</p>
                </div>
              </div>
            )}

            {agentStage !== 'idle' && agentStage !== 'error' && (
              <div className="pt-2 space-y-2.5 border-t border-slate-800/80">
                {agentStages.map((stage, idx) => {
                  const isDone =
                    idx < activeStageIndex || (agentStage === 'redirecting' && idx === 3);
                  const isCurrent = idx === activeStageIndex && agentStage !== 'redirecting';
                  return (
                    <div
                      key={stage.key}
                      className={`flex items-start gap-2.5 text-xs ${
                        isCurrent
                          ? 'text-cyan-300'
                          : isDone
                          ? 'text-emerald-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : isCurrent ? (
                        <Loader2 className="w-4 h-4 shrink-0 mt-0.5 animate-spin" />
                      ) : (
                        <Activity className="w-4 h-4 shrink-0 mt-0.5 opacity-40" />
                      )}
                      <div>
                        <p className="font-medium">{stage.label}</p>
                        <p className="text-[11px] opacity-80">{stage.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Interactive Multiplanar, Clarity & 2D↔3D Modeling Viewport */}
        <div className="lg:col-span-7 border border-slate-800 bg-[#0E131D] rounded-lg overflow-hidden">
          {/* Viewport Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 border-b border-slate-800 bg-[#0A0E16]">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-300 min-w-0">
              <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">{activeSourceLabel}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* 2D <-> 3D Mode Switcher */}
              <div className="flex items-center gap-0.5 p-0.5 bg-[#07090E] border border-slate-800 rounded-md">
                {(
                  [
                    { id: '2d', label: '2D' },
                    { id: 'split-2d-3d', label: '2D ↔ 3D' },
                    { id: 'overlay-3d-2d', label: '3D → 2D' },
                    { id: '3d', label: '3D' },
                  ] as { id: StageViewMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                      viewMode === m.id
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Clarity Enhance Toggle */}
              <button
                type="button"
                onClick={applyClarityPreset}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                  isEnhancedPresetActive
                    ? 'border-cyan-400/70 bg-cyan-950/40 text-cyan-300'
                    : 'border-slate-800 bg-[#07090E] text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="w-3 h-3 text-cyan-400" />
                {isEnhancedPresetActive ? 'Clarity Boost On' : 'Enhance Clarity'}
              </button>

              {/* CT Plane selector for procedural volume */}
              {!uploadedFile && !selectedRef && viewMode !== '3d' && (
                <div className="flex items-center gap-0.5 p-0.5 bg-[#07090E] border border-slate-800 rounded-md">
                  {(['axial', 'coronal', 'sagittal'] as CTPlaneView[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPlane(p)}
                      className={`px-2 py-1 text-[11px] font-medium capitalize rounded transition-colors whitespace-nowrap ${
                        plane === p
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Selected Element: Image & 2D↔3D Modeling Stage */}
          <div className="relative bg-[#030508] flex items-center justify-center aspect-square max-h-[540px] w-full overflow-hidden">
            {/* 2D Enhanced Canvas (full stage in 2d / overlay-3d-2d, left half in split-2d-3d) */}
            {viewMode !== '3d' && (
              <div
                className={`relative h-full flex items-center justify-center bg-black overflow-hidden ${
                  viewMode === 'split-2d-3d' ? 'w-1/2 border-r border-slate-800' : 'w-full'
                }`}
              >
                <canvas
                  ref={stageCanvasRef}
                  width={768}
                  height={768}
                  onMouseDown={(e) => {
                    pointerDragRef.current = {
                      active: true,
                      startX: e.clientX,
                      startY: e.clientY,
                      baseX: shift2D.x,
                      baseY: shift2D.y,
                    };
                  }}
                  onMouseUp={() => {
                    pointerDragRef.current.active = false;
                  }}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseLeave={() => {
                    pointerDragRef.current.active = false;
                    setCursorCoords(null);
                  }}
                  className="w-full h-full object-contain cursor-move"
                />

                {/* 2D DICOM & Clarity Corner Readout */}
                <div className="pointer-events-none absolute top-3 left-3 text-[11px] font-mono text-slate-300/90 space-y-0.5 bg-black/55 px-2 py-1 rounded">
                  <p className="text-slate-100">
                    {uploadedFile
                      ? 'UPLOADED SCAN'
                      : selectedRef
                      ? selectedRef.modality.toUpperCase()
                      : `${plane.toUpperCase()} SLICE ${sliceIndex}/100`}
                  </p>
                  <p className="text-slate-400 tabular-nums">
                    Sharpen {sharpen}% · Clarity {clarity}% · WL {windowLevel} / WW {windowWidth}
                  </p>
                  <p className="text-cyan-400/90 tabular-nums">
                    2D Shift ({shift2D.x}, {shift2D.y}) px · Tilt {shift2D.tiltDeg}° · {shift2D.zoom.toFixed(2)}×
                  </p>
                </div>

                {cursorCoords && (
                  <div className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 bg-black/80 border border-slate-800 rounded text-[11px] font-mono text-cyan-300 tabular-nums">
                    X:{cursorCoords.x} Y:{cursorCoords.y} · Signal: {cursorCoords.hu} HU
                  </div>
                )}
              </div>
            )}

            {/* 3D Interactive Digital Twin Pane (right half in split, overlay in 3D->2D, full stage in 3D) */}
            {viewMode !== '2d' && (
              <div
                style={{
                  opacity: viewMode === 'overlay-3d-2d' ? overlayOpacity : 1,
                }}
                className={
                  viewMode === 'split-2d-3d'
                    ? 'w-1/2 h-full relative'
                    : viewMode === 'overlay-3d-2d'
                    ? 'absolute inset-0 z-10'
                    : 'w-full h-full relative'
                }
              >
                <DigitalTwinViewport
                  analysis={previewAnalysis}
                  implantId={previewImplantId}
                  placement={previewPlacement}
                  kinematics={previewKinematics}
                  onKinematicsChange={setPreviewKinematics}
                  biomechanics={previewBiomechanics}
                  transparentOverlay={viewMode === 'overlay-3d-2d'}
                  shiftTransform={{
                    shiftX: shift3D.x,
                    shiftY: shift3D.y,
                    tiltDeg: shift3D.tiltDeg,
                    zoom: shift3D.zoom,
                  }}
                  compactHud
                />

                <div className="pointer-events-none absolute top-3 right-3 z-20 px-2.5 py-1 rounded bg-black/75 border border-slate-800 text-[10px] font-mono text-cyan-300 tabular-nums">
                  {viewMode === 'overlay-3d-2d'
                    ? `3D→2D Projection (${Math.round(overlayOpacity * 100)}%)`
                    : 'Interactive 3D Twin'}
                </div>
              </div>
            )}
          </div>

          {/* Clarity Enhancement, 2D↔3D Shifting & Quick Planning Footer */}
          <div className="px-4 py-3.5 border-t border-slate-800 bg-[#0A0E16] space-y-3.5">
            {/* Row 1: Image Clarity & Windowing Controls */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-center">
              <div>
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                  <span>Sharpen</span>
                  <span className="text-cyan-300">{sharpen}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sharpen}
                  onChange={(e) => setSharpen(Number(e.target.value))}
                  className="clinical-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                  <span>Clarity</span>
                  <span className="text-cyan-300">{clarity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={clarity}
                  onChange={(e) => setClarity(Number(e.target.value))}
                  className="clinical-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                  <span>WL</span>
                  <span className="text-slate-200">{windowLevel}</span>
                </div>
                <input
                  type="range"
                  min={-100}
                  max={700}
                  step={10}
                  value={windowLevel}
                  onChange={(e) => setWindowLevel(Number(e.target.value))}
                  className="clinical-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                  <span>WW</span>
                  <span className="text-slate-200">{windowWidth}</span>
                </div>
                <input
                  type="range"
                  min={400}
                  max={2400}
                  step={50}
                  value={windowWidth}
                  onChange={(e) => setWindowWidth(Number(e.target.value))}
                  className="clinical-slider w-full"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                {!uploadedFile && !selectedRef && (
                  <div className="flex-1 min-w-[70px]">
                    <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1 tabular-nums">
                      <span>Slice</span>
                      <span>{sliceIndex}</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      value={sliceIndex}
                      onChange={(e) => setSliceIndex(Number(e.target.value))}
                      className="clinical-slider w-full"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setInvertImage((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                    invertImage
                      ? 'border-cyan-500/60 bg-cyan-950/40 text-cyan-300'
                      : 'border-slate-800 bg-[#07090E] text-slate-300 hover:text-white'
                  }`}
                  title="Invert grayscale polarity"
                >
                  <Contrast className="w-3 h-3" />
                  Invert
                </button>
              </div>
            </div>

            {/* Row 2: 2D <-> 3D Shifting, Tilt, Zoom & Overlay */}
            <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-300">
                  <Move className="w-3.5 h-3.5 text-cyan-400" />
                  <span>2D ↔ 3D Shifting &amp; Projection Alignment</span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5 p-0.5 bg-[#07090E] border border-slate-800 rounded">
                    <button
                      type="button"
                      onClick={() => setShiftTarget('3d')}
                      className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                        shiftTarget === '3d'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Shift 3D Model
                    </button>
                    <button
                      type="button"
                      onClick={() => setShiftTarget('2d')}
                      className={`px-2 py-0.5 text-[11px] font-mono rounded ${
                        shiftTarget === '2d'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Shift 2D Scan
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={resetAllAlignment}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-400 hover:text-slate-100 rounded border border-slate-800 bg-[#07090E]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Shift
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-center">
                <div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                    <span>Shift X</span>
                    <span className="text-slate-200">{activeShiftState.x} px</span>
                  </div>
                  <input
                    type="range"
                    min={-140}
                    max={140}
                    value={activeShiftState.x}
                    onChange={(e) =>
                      setActiveShiftState((p) => ({ ...p, x: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                    <span>Shift Y</span>
                    <span className="text-slate-200">{activeShiftState.y} px</span>
                  </div>
                  <input
                    type="range"
                    min={-140}
                    max={140}
                    value={activeShiftState.y}
                    onChange={(e) =>
                      setActiveShiftState((p) => ({ ...p, y: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                    <span>Tilt</span>
                    <span className="text-slate-200">{activeShiftState.tiltDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-25}
                    max={25}
                    value={activeShiftState.tiltDeg}
                    onChange={(e) =>
                      setActiveShiftState((p) => ({ ...p, tiltDeg: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                    <span>Zoom</span>
                    <span className="text-slate-200">{activeShiftState.zoom.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={2.2}
                    step={0.05}
                    value={activeShiftState.zoom}
                    onChange={(e) =>
                      setActiveShiftState((p) => ({ ...p, zoom: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                    <span>3D Overlay</span>
                    <span className="text-cyan-300">{Math.round(overlayOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={1}
                    step={0.05}
                    value={overlayOpacity}
                    onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                    className="clinical-slider w-full"
                  />
                </div>
              </div>
            </div>

            {/* Row 3: Quick Inline 3D Hardware / Implant Planning */}
            {viewMode !== '2d' && (
              <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    3D Implant / Fixation Model
                  </label>
                  <select
                    value={previewImplantId}
                    onChange={(e) => {
                      const next = getImplantById(e.target.value as ImplantArchetypeId);
                      setPreviewImplantId(next.id);
                      setPreviewPlacement((p) => ({ ...p, sizeMm: next.defaultSizeMm }));
                    }}
                    className="w-full rounded bg-[#07090E] border border-slate-800 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    {matchingPreviewImplants.map((imp) => (
                      <option key={imp.id} value={imp.id}>
                        {imp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                    <span>Rotational / Version Shift</span>
                    <span className="text-slate-200">{previewPlacement.versionDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    step={0.5}
                    value={previewPlacement.versionDeg}
                    onChange={(e) =>
                      setPreviewPlacement((p) => ({ ...p, versionDeg: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mb-1 tabular-nums">
                    <span>Plate / Fragment Offset</span>
                    <span className="text-slate-200">{previewPlacement.offsetMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={-6}
                    max={8}
                    step={0.5}
                    value={previewPlacement.offsetMm}
                    onChange={(e) =>
                      setPreviewPlacement((p) => ({ ...p, offsetMm: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Clinical Brief PDF Modal */}
      {showBriefModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#0E131D] border border-slate-700 rounded-lg w-full max-w-4xl h-[82vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <span className="text-sm font-semibold text-slate-100">
                Digital Twin of the Shoulder — Clinical Specification Brief
              </span>
              <button
                type="button"
                onClick={() => setShowBriefModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-100 rounded hover:bg-slate-800"
                aria-label="Close PDF viewer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe
              src="/assets/aistudio/Digital_Twin_of_the_Shoulder_ee28ae1d.pdf"
              title="Digital Twin of the Shoulder Clinical Brief"
              className="w-full flex-1 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
