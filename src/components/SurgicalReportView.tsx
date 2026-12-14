import React from 'react';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import { getImplantById } from '../data/implantsAndStudies';
import {
  BiomechanicalForecast,
  CTAnalysisResult,
  ImplantArchetypeId,
  ImplantPlacement,
  PostOpComparisonResult,
} from '../types/clinical';

interface SurgicalReportViewProps {
  analysis: CTAnalysisResult;
  sourcePreviewUrl: string | null;
  implantId: ImplantArchetypeId;
  placement: ImplantPlacement;
  biomechanics: BiomechanicalForecast;
  comparisonResult: PostOpComparisonResult | null;
  onBackToPlanning: () => void;
}

export const SurgicalReportView: React.FC<SurgicalReportViewProps> = ({
  analysis,
  sourcePreviewUrl,
  implantId,
  placement,
  biomechanics,
  comparisonResult,
  onBackToPlanning,
}) => {
  const implant = getImplantById(implantId);
  const isShoulder = analysis.jointType === 'shoulder';

  const exportDicomSrJson = () => {
    const payload = {
      schema: 'ArthroTwin-PACS-SurgicalPlan-v1',
      generatedAt: new Date().toISOString(),
      studyId: analysis.studyId,
      anatomy: {
        jointType: analysis.jointType,
        laterality: analysis.laterality,
        pathologyClassification: analysis.pathologyClassification,
        boneQualityHU: analysis.boneQualityHU,
        measurements: analysis.measurements,
        landmarks: analysis.landmarks,
      },
      plannedImplant: {
        archetypeId: implant.id,
        name: implant.name,
        category: implant.category,
        fixation: implant.fixation,
        bearingCouple: implant.bearingCouple,
        placement,
      },
      biomechanicalPrediction: biomechanics,
      postOpAudit: comparisonResult,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${analysis.studyId}_surgical_plan.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <button
          type="button"
          onClick={onBackToPlanning}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0E131D] border border-slate-800 hover:border-slate-700 rounded-md"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return to 3D Planning
        </button>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={exportDicomSrJson}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0E131D] border border-slate-700 hover:border-slate-600 rounded-md"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            Export PACS JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Clinical Report Sheet */}
      <div className="print-surface border border-slate-800 bg-[#0E131D] rounded-lg p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800">
          <div>
            <p className="text-xs font-mono text-cyan-400">
              ArthroTwin Structured Surgical Plan · PACS-Compatible Report
            </p>
            <h1 className="text-2xl font-semibold text-slate-50 mt-1">
              {analysis.laterality}{' '}
              {isShoulder
                ? 'Shoulder Arthroplasty'
                : analysis.jointType === 'knee'
                ? 'Knee Arthroplasty'
                : analysis.jointType === 'forearm'
                ? 'Forearm / Humerus ORIF'
                : 'Cervical Spine Fixation'}{' '}
              Digital Twin Plan
            </h1>
            <p className="text-xs font-mono text-slate-400 mt-1 tabular-nums">
              Study ID: {analysis.studyId} · Analyzed: {new Date(analysis.analyzedAt).toLocaleString()}
            </p>
          </div>
          {sourcePreviewUrl && (
            <img
              src={sourcePreviewUrl}
              alt="Pre-operative CT slice"
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded border border-slate-700 object-cover bg-black"
            />
          )}
        </div>

        {/* Section 1: CT Morphology & Diagnosis */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              01. AI CT Radiological Assessment
            </h2>
            <p className="text-sm font-semibold text-slate-100">
              {analysis.pathologyClassification} ({analysis.severityGrade})
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              {analysis.radiologicalSummary}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {analysis.surgicalRationale}
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              02. Measured Anatomical Parameters
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                <span className="text-slate-400 block text-[10px]">Bone Quality</span>
                <span className="text-slate-100">{analysis.boneQualityHU} HU</span>
              </div>
              <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                <span className="text-slate-400 block text-[10px]">Osteophyte Burden</span>
                <span className="text-slate-100">{analysis.osteophyteBurden}</span>
              </div>
              {isShoulder ? (
                <>
                  <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">Glenoid Version</span>
                    <span className="text-slate-100">{analysis.measurements.glenoidVersionDeg}°</span>
                  </div>
                  <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">Humeral Head</span>
                    <span className="text-slate-100">{analysis.measurements.humeralHeadDiameterMm} mm</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">Mechanical HKA</span>
                    <span className="text-slate-100">{analysis.measurements.kneeHkaAngleDeg}°</span>
                  </div>
                  <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">MPTA / LDFA</span>
                    <span className="text-slate-100">
                      {analysis.measurements.kneeMptaDeg}° / {analysis.measurements.kneeLdfaDeg}°
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Selected Implant & Planned Alignment */}
        <div className="pt-4 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              03. Vendor-Neutral Implant Selection
            </h2>
            <p className="text-sm font-semibold text-cyan-300">{implant.name}</p>
            <div className="text-xs text-slate-300 space-y-1">
              <p>Category: {implant.category}</p>
              <p>Fixation: {implant.fixation}</p>
              <p>Bearing Couple: {implant.bearingCouple}</p>
              <p className="font-mono text-slate-200 tabular-nums">
                Planned Size: {placement.sizeMm} mm · Version: {placement.versionDeg}° · Inclination:{' '}
                {placement.inclinationDeg}° · Offset: {placement.offsetMm} mm
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              04. Biomechanical Outcome Prediction
            </h2>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
              <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                <span className="text-slate-400 block text-[10px]">Stability / Dislocation</span>
                <span className="text-slate-100">
                  {biomechanics.stabilityScore}% / {biomechanics.dislocationRiskPct}% ({biomechanics.dislocationTier})
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                <span className="text-slate-400 block text-[10px]">Impingement-Free ROM</span>
                <span className="text-slate-100">{biomechanics.impingementFreeRomDeg}°</span>
              </div>
              <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                <span className="text-slate-400 block text-[10px]">10-Yr / 15-Yr Survival</span>
                <span className="text-cyan-300">
                  {biomechanics.survivorship10YrPct}% / {biomechanics.survivorship15YrPct}%
                </span>
              </div>
              <div className="p-2.5 rounded bg-[#090D14] border border-slate-800">
                <span className="text-slate-400 block text-[10px]">PE Volumetric Wear</span>
                <span className="text-slate-100">{biomechanics.volumetricWearMm3Yr} mm³/yr</span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Post-Op Verification Summary */}
        {comparisonResult && (
          <div className="pt-4 border-t border-slate-800 space-y-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              05. Post-Operative Alignment Verification
            </h2>
            <p className="text-xs text-slate-200">
              Seating Quality: <span className="font-semibold text-emerald-400">{comparisonResult.seatingQuality}</span> · Version Error: {comparisonResult.versionDeltaDeg}° · Inclination Error: {comparisonResult.inclinationDeltaDeg}° · Offset Error: {comparisonResult.offsetDeltaMm} mm
            </p>
            <p className="text-xs text-slate-400">{comparisonResult.clinicalVerdict}</p>
          </div>
        )}
      </div>
    </div>
  );
};
