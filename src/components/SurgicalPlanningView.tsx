import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Cpu,
  FileSpreadsheet,
  GitCompare,
  Loader2,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  VENDOR_NEUTRAL_IMPLANTS,
  getImplantById,
} from '../data/implantsAndStudies';
import {
  BiomechanicalForecast,
  CTAnalysisResult,
  ImplantArchetypeId,
  ImplantPlacement,
  JointKinematics,
  SurgicalConsultResult,
} from '../types/clinical';
import { BiomechanicsCharts } from './BiomechanicsCharts';
import { DigitalTwinViewport } from './DigitalTwinViewport';

interface SurgicalPlanningViewProps {
  analysis: CTAnalysisResult;
  sourcePreviewUrl: string | null;
  implantId: ImplantArchetypeId;
  onImplantChange: (id: ImplantArchetypeId) => void;
  placement: ImplantPlacement;
  onPlacementChange: (updater: (prev: ImplantPlacement) => ImplantPlacement) => void;
  kinematics: JointKinematics;
  onKinematicsChange: (updater: (prev: JointKinematics) => JointKinematics) => void;
  biomechanics: BiomechanicalForecast;
  justRedirected: boolean;
  onDismissRedirectBanner: () => void;
  onNavigateComparison: () => void;
  onNavigateReport: () => void;
  onBackToIntake: () => void;
  onSelectModelPreset: (preset: 'shoulder' | 'forearm' | 'knee' | 'spine') => void;
}

type LeftTab = 'implant' | 'placement' | 'kinematics';

export const SurgicalPlanningView: React.FC<SurgicalPlanningViewProps> = ({
  analysis,
  sourcePreviewUrl,
  implantId,
  onImplantChange,
  placement,
  onPlacementChange,
  kinematics,
  onKinematicsChange,
  biomechanics,
  justRedirected,
  onDismissRedirectBanner,
  onNavigateComparison,
  onNavigateReport,
  onBackToIntake,
  onSelectModelPreset,
}) => {
  const [leftTab, setLeftTab] = useState<LeftTab>('placement');
  const [consultQuestion, setConsultQuestion] = useState<string>('');
  const [consultLoading, setConsultLoading] = useState<boolean>(false);
  const [consultResult, setConsultResult] = useState<SurgicalConsultResult | null>(null);
  const [consultError, setConsultError] = useState<string | null>(null);

  const activeImplant = getImplantById(implantId);
  const matchingImplants = VENDOR_NEUTRAL_IMPLANTS.filter(
    (imp) => imp.jointType === analysis.jointType
  );
  const isShoulder = analysis.jointType === 'shoulder';
  const isKnee = analysis.jointType === 'knee';
  const isForearm = analysis.jointType === 'forearm';
  const isSpine = analysis.jointType === 'spine';
  const jointLabel = isShoulder
    ? 'Shoulder'
    : isKnee
    ? 'Knee'
    : isForearm
    ? 'Forearm / Humerus'
    : 'Cervical Spine';

  const applyAiTargetCorrection = () => {
    onImplantChange(analysis.recommendedImplantId);
    onPlacementChange(() => ({
      sizeMm: analysis.recommendedSizeMm,
      versionDeg: analysis.targetCorrection.versionDeg,
      inclinationDeg: analysis.targetCorrection.inclinationDeg,
      offsetMm: analysis.targetCorrection.offsetMm,
      resectionMm: analysis.targetCorrection.resectionMm,
      stemVarusValgusDeg: 0,
    }));
  };

  const runSurgicalConsult = async () => {
    setConsultLoading(true);
    setConsultError(null);
    try {
      const res = await fetch('/api/surgical-consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis,
          implantName: activeImplant.name,
          placement,
          biomechanics,
          question: consultQuestion.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.consult) {
        throw new Error(data.error || 'Surgical consultation failed.');
      }
      setConsultResult(data.consult);
    } catch (err) {
      setConsultError(
        err instanceof Error ? err.message : 'Unable to reach AI surgical advisor.'
      );
    } finally {
      setConsultLoading(false);
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-4 space-y-4">
      {/* AI Redirect Confirmation Strip */}
      {justRedirected && (
        <div className="border border-cyan-500/40 bg-[#0A1622] rounded-lg px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-cyan-100">
                AI CT Agent Analysis Complete · Redirected to 3D Surgical Planning
              </p>
              <p className="text-slate-300">
                Detected {analysis.laterality} {jointLabel} ({analysis.pathologyClassification}, {analysis.boneQualityHU} HU). Pre-loaded{' '}
                <span className="text-cyan-300 font-medium">{activeImplant.name}</span> at {analysis.recommendedSizeMm} mm.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onBackToIntake}
              className="px-3 py-1.5 text-xs text-slate-300 hover:text-white border border-slate-700 rounded-md whitespace-nowrap"
            >
              Re-scan CT
            </button>
            <button
              type="button"
              onClick={onDismissRedirectBanner}
              className="px-3 py-1.5 text-xs font-medium text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md whitespace-nowrap"
            >
              Acknowledge
            </button>
          </div>
        </div>
      )}

      {/* Compact Study Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          {sourcePreviewUrl && (
            <img
              src={sourcePreviewUrl}
              alt="Analyzed CT Slice"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded border border-slate-700 object-cover bg-black shrink-0"
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400 tabular-nums">
              <span className="text-slate-100 font-semibold font-sans text-sm">
                {analysis.studyId}
              </span>
              <span aria-hidden="true">·</span>
              <span>{analysis.laterality} {jointLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="text-cyan-400">{analysis.pathologyClassification}</span>
              <span aria-hidden="true">·</span>
              <span>Bone Density: {analysis.boneQualityHU} HU</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
              {analysis.radiologicalSummary}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5 p-0.5 bg-[#090D14] border border-slate-800 rounded-md">
            {(
              [
                { id: 'shoulder', label: 'Full Arm 3D' },
                { id: 'forearm', label: 'Forearm & Hand Plates' },
                { id: 'knee', label: 'Knee 3D' },
                { id: 'spine', label: 'Spine 3D' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectModelPreset(m.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  analysis.jointType === m.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onNavigateComparison}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0E131D] border border-slate-800 hover:border-slate-700 rounded-md transition-colors whitespace-nowrap"
          >
            <GitCompare className="w-3.5 h-3.5 text-cyan-400" />
            Post-Op Compare
          </button>
          <button
            type="button"
            onClick={onNavigateReport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Surgical Report
          </button>
        </div>
      </div>

      {/* Main 3-Column Surgical Workstation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT COLUMN: Implant Library, Placement & ROM Controls */}
        <div className="lg:col-span-3 border border-slate-800 bg-[#0E131D] rounded-lg flex flex-col overflow-hidden">
          {/* Segmented Tab Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1.5 bg-[#090D14] border-b border-slate-800">
            {(
              [
                { id: 'implant', label: 'Implants' },
                { id: 'placement', label: 'Alignment' },
                { id: 'kinematics', label: 'ROM & Landmarks' },
              ] as { id: LeftTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLeftTab(tab.id)}
                className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap truncate ${
                  leftTab === tab.id
                    ? 'bg-slate-800 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-4 overflow-y-auto max-h-[640px] flex-1">
            {leftTab === 'implant' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Vendor-Neutral Library
                  </h3>
                  <span className="text-[11px] font-mono text-cyan-400">
                    {matchingImplants.length} Systems
                  </span>
                </div>

                {matchingImplants.map((imp) => {
                  const selected = imp.id === implantId;
                  const isRecommended = imp.id === analysis.recommendedImplantId;
                  return (
                    <button
                      key={imp.id}
                      type="button"
                      onClick={() => {
                        onImplantChange(imp.id);
                        onPlacementChange((prev) => ({
                          ...prev,
                          sizeMm: Math.max(
                            imp.sizeRangeMm[0],
                            Math.min(imp.sizeRangeMm[1], prev.sizeMm)
                          ),
                        }));
                      }}
                      className={`w-full text-left p-3 rounded-md border transition-colors ${
                        selected
                          ? 'border-cyan-500/70 bg-cyan-950/25'
                          : 'border-slate-800 bg-[#090D14] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {imp.name}
                        </span>
                        {isRecommended && (
                          <span className="text-[10px] font-mono text-cyan-400 shrink-0">
                            AI Pick
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {imp.bearingCouple}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        {imp.indications}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {leftTab === 'placement' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                    Virtual Implant Positioning
                  </h3>
                  <button
                    type="button"
                    onClick={applyAiTargetCorrection}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-400 hover:text-cyan-300"
                    title="Reset to AI CT target plan"
                  >
                    <RotateCcw className="w-3 h-3" />
                    AI Target
                  </button>
                </div>

                {/* Implant Size */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-slate-300">Component Size</span>
                    <span className="font-mono text-cyan-300">{placement.sizeMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={activeImplant.sizeRangeMm[0]}
                    max={activeImplant.sizeRangeMm[1]}
                    step={2}
                    value={placement.sizeMm}
                    onChange={(e) =>
                      onPlacementChange((p) => ({ ...p, sizeMm: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                {/* Version */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-slate-300">
                      {isShoulder
                        ? 'Glenoid Version'
                        : isKnee
                        ? 'Femoral Rotation'
                        : isForearm
                        ? 'Rotational Reduction'
                        : 'Plate Axial Alignment'}
                    </span>
                    <span className="font-mono text-slate-100">
                      {placement.versionDeg > 0 ? `+${placement.versionDeg}` : placement.versionDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-20}
                    max={15}
                    step={0.5}
                    value={placement.versionDeg}
                    onChange={(e) =>
                      onPlacementChange((p) => ({ ...p, versionDeg: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                    <span>-20° Retro</span>
                    <span>Target: {analysis.targetCorrection.versionDeg}°</span>
                    <span>+15° Ante</span>
                  </div>
                </div>

                {/* Inclination */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-slate-300">
                      {isShoulder
                        ? 'Glenoid Inclination'
                        : isKnee
                        ? 'Tibial Posterior Slope'
                        : isForearm
                        ? 'Angulation / Tilt Shift'
                        : 'Lordotic Tilt'}
                    </span>
                    <span className="font-mono text-slate-100">
                      {placement.inclinationDeg > 0
                        ? `+${placement.inclinationDeg}`
                        : placement.inclinationDeg}
                      °
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-15}
                    max={15}
                    step={0.5}
                    value={placement.inclinationDeg}
                    onChange={(e) =>
                      onPlacementChange((p) => ({
                        ...p,
                        inclinationDeg: Number(e.target.value),
                      }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                {/* Lateralization / Offset */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-slate-300">
                      {isShoulder
                        ? 'Lateralization Offset'
                        : isKnee
                        ? 'Joint Line Offset'
                        : 'Plate / Fragment Shift'}
                    </span>
                    <span className="font-mono text-slate-100">
                      {placement.offsetMm > 0 ? `+${placement.offsetMm}` : placement.offsetMm} mm
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-6}
                    max={10}
                    step={0.5}
                    value={placement.offsetMm}
                    onChange={(e) =>
                      onPlacementChange((p) => ({ ...p, offsetMm: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                {/* Resection Depth */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-slate-300">
                      {isForearm || isSpine ? 'Axial Compression / Shift' : 'Bone Resection Depth'}
                    </span>
                    <span className="font-mono text-slate-100">{placement.resectionMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={-4}
                    max={8}
                    step={0.5}
                    value={placement.resectionMm}
                    onChange={(e) =>
                      onPlacementChange((p) => ({ ...p, resectionMm: Number(e.target.value) }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                {/* Exploded View */}
                <div className="pt-3 border-t border-slate-800/80">
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-slate-300">Exploded Assembly View</span>
                    <span className="font-mono text-cyan-300">
                      {Math.round(kinematics.explodedFactor * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={kinematics.explodedFactor}
                    onChange={(e) =>
                      onKinematicsChange((k) => ({
                        ...k,
                        explodedFactor: Number(e.target.value),
                      }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                {/* CT Baseline Comparison Readout */}
                <div className="pt-3 border-t border-slate-800/80 space-y-1.5 text-[11px] font-mono">
                  <p className="text-slate-400 uppercase tracking-wider">
                    Pre-Op CT Baseline
                  </p>
                  {isShoulder ? (
                    <>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Native Glenoid Ver.</span>
                        <span>{analysis.measurements.glenoidVersionDeg}°</span>
                      </div>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Native Inclination</span>
                        <span>{analysis.measurements.glenoidInclinationDeg}°</span>
                      </div>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Humeral Head Dia.</span>
                        <span>{analysis.measurements.humeralHeadDiameterMm} mm</span>
                      </div>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Acromiohumeral Int.</span>
                        <span>{analysis.measurements.acromiohumeralIntervalMm} mm</span>
                      </div>
                    </>
                  ) : isKnee ? (
                    <>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Mechanical HKA</span>
                        <span>{analysis.measurements.kneeHkaAngleDeg}°</span>
                      </div>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>MPTA / LDFA</span>
                        <span>
                          {analysis.measurements.kneeMptaDeg}° / {analysis.measurements.kneeLdfaDeg}°
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Posterior Slope</span>
                        <span>{analysis.measurements.tibialSlopeDeg}°</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Cortical Bone HU</span>
                        <span>{analysis.boneQualityHU} HU</span>
                      </div>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Target Rotation</span>
                        <span>{analysis.targetCorrection.versionDeg}°</span>
                      </div>
                      <div className="flex justify-between text-slate-300 tabular-nums">
                        <span>Target Angulation</span>
                        <span>{analysis.targetCorrection.inclinationDeg}°</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {leftTab === 'kinematics' && (
              <div className="space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-cyan-400" />
                  Joint ROM Simulation
                </h3>

                {isShoulder && (
                  <div>
                    <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                      <span className="text-slate-300">Abduction</span>
                      <span className="font-mono text-slate-100">{kinematics.abductionDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={160}
                      value={kinematics.abductionDeg}
                      onChange={(e) =>
                        onKinematicsChange((k) => ({
                          ...k,
                          autoSimulate: false,
                          abductionDeg: Number(e.target.value),
                        }))
                      }
                      className="clinical-slider w-full"
                    />
                  </div>
                )}

                <div>
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-slate-300">Forward Flexion</span>
                    <span className="font-mono text-slate-100">{kinematics.flexionDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={isShoulder ? 170 : 140}
                    value={kinematics.flexionDeg}
                    onChange={(e) =>
                      onKinematicsChange((k) => ({
                        ...k,
                        autoSimulate: false,
                        flexionDeg: Number(e.target.value),
                      }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-slate-300">Internal / External Rotation</span>
                    <span className="font-mono text-slate-100">{kinematics.rotationDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min={-60}
                    max={75}
                    value={kinematics.rotationDeg}
                    onChange={(e) =>
                      onKinematicsChange((k) => ({
                        ...k,
                        autoSimulate: false,
                        rotationDeg: Number(e.target.value),
                      }))
                    }
                    className="clinical-slider w-full"
                  />
                </div>

                {isShoulder && (
                  <div>
                    <div className="flex justify-between text-xs mb-1.5 tabular-nums">
                      <span className="text-slate-300">Elbow Flexion (Full Arm)</span>
                      <span className="font-mono text-slate-100">{kinematics.elbowFlexionDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={135}
                      value={kinematics.elbowFlexionDeg}
                      onChange={(e) =>
                        onKinematicsChange((k) => ({
                          ...k,
                          autoSimulate: false,
                          elbowFlexionDeg: Number(e.target.value),
                        }))
                      }
                      className="clinical-slider w-full"
                    />
                  </div>
                )}

                {/* Extracted Anatomical Landmarks */}
                <div className="pt-3 border-t border-slate-800/80 space-y-2">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Segmented Landmarks ({analysis.landmarks.length})
                  </p>
                  <div className="space-y-2">
                    {analysis.landmarks.map((lm) => (
                      <div
                        key={lm.id}
                        className="p-2.5 rounded bg-[#090D14] border border-slate-800/80 text-xs"
                      >
                        <div className="flex justify-between items-center gap-2">
                          <span className="font-medium text-slate-200">{lm.name}</span>
                          <span className="font-mono text-[10px] text-cyan-400 tabular-nums">
                            {Math.round(lm.confidence * 100)}% conf
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                          ({lm.coordsMm.x}, {lm.coordsMm.y}, {lm.coordsMm.z}) mm
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CENTER STAGE: 3D Digital Twin WebGL Viewport */}
        <div className="lg:col-span-6 min-h-[520px] lg:h-[690px]">
          <DigitalTwinViewport
            analysis={analysis}
            implantId={implantId}
            placement={placement}
            kinematics={kinematics}
            onKinematicsChange={onKinematicsChange}
            biomechanics={biomechanics}
          />
        </div>

        {/* RIGHT COLUMN: Biomechanical Outcome Prediction & AI Consult */}
        <div className="lg:col-span-3 border border-slate-800 bg-[#0E131D] rounded-lg p-4 space-y-4 overflow-y-auto max-h-[690px]">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Biomechanical Forecast
            </h3>
            <span
              className={`text-[11px] font-mono ${
                biomechanics.dislocationTier === 'Low'
                  ? 'text-emerald-400'
                  : biomechanics.dislocationTier === 'Moderate'
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {biomechanics.dislocationTier === 'Low'
                ? '● Low Risk'
                : biomechanics.dislocationTier === 'Moderate'
                ? '▲ Moderate Risk'
                : '✖ Elevated Risk'}
            </span>
          </div>

          {/* Primary KPI Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-md bg-[#090D14] border border-slate-800/80">
              <p className="text-[10px] font-mono uppercase text-slate-400">
                Joint Stability
              </p>
              <p className="text-xl font-mono font-semibold text-slate-100 mt-1 tabular-nums">
                {biomechanics.stabilityScore}
                <span className="text-xs text-slate-400 ml-1">%</span>
              </p>
            </div>

            <div className="p-3 rounded-md bg-[#090D14] border border-slate-800/80">
              <p className="text-[10px] font-mono uppercase text-slate-400">
                15-Yr Survival
              </p>
              <p className="text-xl font-mono font-semibold text-cyan-300 mt-1 tabular-nums">
                {biomechanics.survivorship15YrPct}
                <span className="text-xs text-slate-400 ml-1">%</span>
              </p>
            </div>

            <div className="p-3 rounded-md bg-[#090D14] border border-slate-800/80">
              <p className="text-[10px] font-mono uppercase text-slate-400">
                PE Wear Rate
              </p>
              <p className="text-lg font-mono font-semibold text-slate-100 mt-1 tabular-nums">
                {biomechanics.volumetricWearMm3Yr}
                <span className="text-[10px] text-slate-400 ml-1">mm³/yr</span>
              </p>
            </div>

            <div className="p-3 rounded-md bg-[#090D14] border border-slate-800/80">
              <p className="text-[10px] font-mono uppercase text-slate-400">
                Clearance ROM
              </p>
              <p className="text-lg font-mono font-semibold text-slate-100 mt-1 tabular-nums">
                {biomechanics.impingementFreeRomDeg}
                <span className="text-xs text-slate-400 ml-0.5">°</span>
              </p>
            </div>
          </div>

          {/* Secondary Telemetry Rows */}
          <div className="border-t border-b border-slate-800/80 py-2.5 space-y-1.5 text-xs font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="text-slate-400">Contact Stress</span>
              <span className="text-slate-200">{biomechanics.contactStressMPa} MPa</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Interface Micromotion</span>
              <span className="text-slate-200">{biomechanics.micromotionUm} μm</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Dislocation Probability</span>
              <span className="text-slate-200">{biomechanics.dislocationRiskPct}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">10-Yr Loosening Risk</span>
              <span className="text-slate-200">{biomechanics.looseningRisk10YrPct}%</span>
            </div>
          </div>

          {/* Active Impingement Alert */}
          {biomechanics.impingementZones.length > 0 && (
            <div className="p-3 rounded-md border border-amber-500/40 bg-amber-950/25 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5" />
                Impingement Detected in Pose
              </div>
              <ul className="text-[11px] text-amber-100/90 space-y-0.5 list-disc list-inside">
                {biomechanics.impingementZones.map((zone) => (
                  <li key={zone}>{zone}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Charts */}
          <BiomechanicsCharts
            biomechanics={biomechanics}
            boneQualityHU={analysis.boneQualityHU}
          />

          {/* AI Surgical Optimization Advisor */}
          <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                AI Plan Optimization
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={consultQuestion}
                onChange={(e) => setConsultQuestion(e.target.value)}
                placeholder="Ask about version, offset, or fixation..."
                className="flex-1 min-w-0 rounded-md bg-[#07090E] border border-slate-800 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="button"
                disabled={consultLoading}
                onClick={runSurgicalConsult}
                className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {consultLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  'Evaluate'
                )}
              </button>
            </div>

            {consultError && (
              <p className="text-[11px] text-rose-400">{consultError}</p>
            )}

            {consultResult && (
              <div className="p-3 rounded-md bg-[#090D14] border border-slate-800 text-xs space-y-2">
                <p className="text-slate-200 leading-relaxed">{consultResult.assessment}</p>
                <ul className="space-y-1 text-[11px] text-cyan-300/90 list-disc list-inside">
                  {consultResult.optimizations.map((opt, idx) => (
                    <li key={idx}>{opt}</li>
                  ))}
                </ul>
                <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                  {consultResult.riskMitigation}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onNavigateReport}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-md transition-colors"
            >
              Generate Structured Surgical Report
              <ArrowRight className="w-3.5 h-3.5 text-cyan-400" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
