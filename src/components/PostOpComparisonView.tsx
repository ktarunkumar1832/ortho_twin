import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  GitCompare,
  Loader2,
  ScanLine,
  Upload,
} from 'lucide-react';
import { SAMPLE_CT_STUDIES } from '../data/implantsAndStudies';
import {
  BiomechanicalForecast,
  CTAnalysisResult,
  ImplantArchetypeId,
  ImplantPlacement,
  JointKinematics,
  PostOpComparisonResult,
} from '../types/clinical';
import { generatePostOpSampleBase64Png } from '../utils/ctRenderer';
import { DigitalTwinViewport } from './DigitalTwinViewport';

interface PostOpComparisonViewProps {
  analysis: CTAnalysisResult;
  implantId: ImplantArchetypeId;
  placement: ImplantPlacement;
  kinematics: JointKinematics;
  biomechanics: BiomechanicalForecast;
  comparisonResult: PostOpComparisonResult | null;
  onComparisonComplete: (result: PostOpComparisonResult) => void;
  onBackToPlanning: () => void;
}

export const PostOpComparisonView: React.FC<PostOpComparisonViewProps> = ({
  analysis,
  implantId,
  placement,
  kinematics,
  biomechanics,
  comparisonResult,
  onComparisonComplete,
  onBackToPlanning,
}) => {
  const [postOpImageUrl, setPostOpImageUrl] = useState<string | null>(null);
  const [postOpMimeType, setPostOpMimeType] = useState<string>('image/png');
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleLoadSamplePostOp = () => {
    const matchedStudy =
      SAMPLE_CT_STUDIES.find((s) => s.jointType === analysis.jointType) ??
      SAMPLE_CT_STUDIES[0];
    const dataUrl = generatePostOpSampleBase64Png(matchedStudy);
    setPostOpImageUrl(dataUrl);
    setPostOpMimeType('image/png');
    setErrorMsg(null);
  };

  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a PNG, JPEG, or WebP post-operative image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPostOpImageUrl(String(reader.result || ''));
      setPostOpMimeType(file.type || 'image/png');
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const runPostOpAudit = async () => {
    if (!postOpImageUrl) return;
    setIsComparing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/compare-postop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: postOpImageUrl,
          mimeType: postOpMimeType,
          plannedPlacement: placement,
          jointType: analysis.jointType,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.comparison) {
        throw new Error(data.error || 'Post-operative comparison failed.');
      }
      onComparisonComplete(data.comparison);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to evaluate post-operative scan.'
      );
    } finally {
      setIsComparing(false);
    }
  };

  const deviationRows = comparisonResult
    ? [
        {
          param:
            analysis.jointType === 'shoulder'
              ? 'Glenoid Version'
              : analysis.jointType === 'knee'
              ? 'Femoral Rotation'
              : 'Axial / Rotational Alignment',
          planned: `${placement.versionDeg}°`,
          achieved: `${comparisonResult.achievedVersionDeg}°`,
          delta: `${comparisonResult.versionDeltaDeg > 0 ? '+' : ''}${comparisonResult.versionDeltaDeg}°`,
          withinTol: Math.abs(comparisonResult.versionDeltaDeg) <= 3.0,
        },
        {
          param:
            analysis.jointType === 'shoulder'
              ? 'Glenoid Inclination'
              : analysis.jointType === 'knee'
              ? 'Tibial Slope'
              : 'Angulation / Tilt',
          planned: `${placement.inclinationDeg}°`,
          achieved: `${comparisonResult.achievedInclinationDeg}°`,
          delta: `${comparisonResult.inclinationDeltaDeg > 0 ? '+' : ''}${comparisonResult.inclinationDeltaDeg}°`,
          withinTol: Math.abs(comparisonResult.inclinationDeltaDeg) <= 3.0,
        },
        {
          param: 'Lateralization / Offset',
          planned: `${placement.offsetMm} mm`,
          achieved: `${comparisonResult.achievedOffsetMm} mm`,
          delta: `${comparisonResult.offsetDeltaMm > 0 ? '+' : ''}${comparisonResult.offsetDeltaMm} mm`,
          withinTol: Math.abs(comparisonResult.offsetDeltaMm) <= 2.5,
        },
        {
          param: 'Resection Depth',
          planned: `${placement.resectionMm} mm`,
          achieved: `${comparisonResult.achievedResectionMm} mm`,
          delta: `${comparisonResult.resectionDeltaMm > 0 ? '+' : ''}${comparisonResult.resectionDeltaMm} mm`,
          withinTol: Math.abs(comparisonResult.resectionDeltaMm) <= 2.0,
        },
      ]
    : [];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <p className="text-xs font-mono text-cyan-400">
            Post-Operative Verification · {analysis.studyId}
          </p>
          <h1 className="text-2xl font-semibold text-slate-50 mt-0.5">
            Planned vs. Achieved Implant Alignment Audit
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToPlanning}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0E131D] border border-slate-800 hover:border-slate-700 rounded-md"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to 3D Planning
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Post-Op Upload & Deviation Table */}
        <div className="lg:col-span-5 space-y-5">
          <div className="border border-slate-800 bg-[#0E131D] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                Post-Operative Imaging Input
              </h2>
              <span className="text-xs font-mono text-slate-400">CT / AP Radiograph</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
              }}
            />

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md"
              >
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                Upload Post-Op Scan
              </button>
              <button
                type="button"
                onClick={handleLoadSamplePostOp}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-cyan-300 bg-cyan-950/30 hover:bg-cyan-950/50 border border-cyan-800/60 rounded-md"
              >
                <GitCompare className="w-3.5 h-3.5" />
                Load Reference Post-Op Scan
              </button>
            </div>

            {postOpImageUrl ? (
              <div className="rounded-md overflow-hidden border border-slate-800 bg-black aspect-square max-h-[280px] flex items-center justify-center">
                <img
                  src={postOpImageUrl}
                  alt="Post-operative scan"
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-slate-800 bg-[#090D14] py-10 text-center text-xs text-slate-500">
                Load or upload a post-operative radiograph to quantify achieved alignment
              </div>
            )}

            <button
              type="button"
              disabled={!postOpImageUrl || isComparing}
              onClick={runPostOpAudit}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors"
            >
              {isComparing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  AI Measuring Post-Op Component Seating...
                </>
              ) : (
                <>
                  <ScanLine className="w-4 h-4" />
                  Run AI Post-Op Alignment Audit
                </>
              )}
            </button>

            {errorMsg && (
              <div className="p-3 rounded-md border border-rose-900/70 bg-rose-950/30 text-xs text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {comparisonResult && (
            <div className="border border-slate-800 bg-[#0E131D] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100">
                  Quantitative Alignment Deviation
                </h3>
                <span className="inline-flex items-center gap-1 text-xs font-mono text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {comparisonResult.seatingQuality}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-left">
                      <th className="py-2 pr-2 font-medium">Parameter</th>
                      <th className="py-2 px-2 font-medium">Planned</th>
                      <th className="py-2 px-2 font-medium">Achieved</th>
                      <th className="py-2 pl-2 text-right font-medium">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {deviationRows.map((row) => (
                      <tr key={row.param}>
                        <td className="py-2.5 pr-2 text-slate-200 font-sans">
                          {row.param}
                        </td>
                        <td className="py-2.5 px-2 text-slate-400">{row.planned}</td>
                        <td className="py-2.5 px-2 text-slate-100">{row.achieved}</td>
                        <td
                          className={`py-2.5 pl-2 text-right ${
                            row.withinTol ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {row.delta}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-3 border-t border-slate-800/80 space-y-1.5 text-xs">
                <p className="text-slate-400">
                  <span className="text-slate-200 font-medium">Radiolucent Interface: </span>
                  {comparisonResult.radiolucentLines}
                </p>
                <p className="text-slate-300 leading-relaxed">
                  {comparisonResult.clinicalVerdict}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: 3D Ghost Overlay Viewport */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              3D Overlay: Solid Titanium = Achieved Position · Cyan Wireframe = Pre-Op Plan
            </span>
          </div>
          <div className="h-[560px]">
            <DigitalTwinViewport
              analysis={analysis}
              implantId={implantId}
              placement={placement}
              kinematics={kinematics}
              biomechanics={biomechanics}
              postOpOverlay={
                comparisonResult
                  ? {
                      achievedVersionDeg: comparisonResult.achievedVersionDeg,
                      achievedInclinationDeg: comparisonResult.achievedInclinationDeg,
                      achievedOffsetMm: comparisonResult.achievedOffsetMm,
                      achievedResectionMm: comparisonResult.achievedResectionMm,
                    }
                  : null
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
};
