import { useMemo, useState } from 'react';
import {
  SAMPLE_CT_STUDIES,
  computeBiomechanics,
  getImplantById,
} from './data/implantsAndStudies';
import { CTIntakeView } from './components/CTIntakeView';
import { PostOpComparisonView } from './components/PostOpComparisonView';
import { SurgicalPlanningView } from './components/SurgicalPlanningView';
import { SurgicalReportView } from './components/SurgicalReportView';
import {
  AppSection,
  CTAnalysisResult,
  ImplantArchetypeId,
  ImplantPlacement,
  JointKinematics,
  PostOpComparisonResult,
} from './types/clinical';

function createInitialFallbackAnalysis(): CTAnalysisResult {
  const s = SAMPLE_CT_STUDIES[0];
  return {
    studyId: s.patientCode,
    analyzedAt: new Date().toISOString(),
    jointType: s.jointType,
    laterality: s.laterality,
    pathologyClassification: 'Walch B2 Biconcave Glenoid',
    severityGrade: 'Moderate-Severe Posterior Wear',
    boneQualityHU: s.presetConfig.boneDensityHU,
    osteophyteBurden: 'Moderate',
    measurements: {
      glenoidVersionDeg: s.presetConfig.versionDeg,
      glenoidInclinationDeg: s.presetConfig.inclinationDeg,
      humeralHeadDiameterMm: s.presetConfig.headDiameterMm,
      humeralRetroversionDeg: 28,
      acromiohumeralIntervalMm: s.presetConfig.ahiMm,
      posteriorSubluxationPct: s.presetConfig.subluxationPct,
      kneeHkaAngleDeg: 0,
      kneeMptaDeg: 87,
      kneeLdfaDeg: 88,
      tibialSlopeDeg: 5,
    },
    landmarks: [
      {
        id: 'lm-1',
        name: 'Glenoid Center',
        region: 'Scapula',
        confidence: 0.96,
        coordsMm: { x: -12, y: 2, z: 0 },
        notes: 'Biconcave neo-glenoid midpoint',
      },
      {
        id: 'lm-2',
        name: 'Friedman Axis Reference',
        region: 'Scapular Blade',
        confidence: 0.94,
        coordsMm: { x: -86, y: 14, z: -3 },
        notes: 'Trigonum scapulae medial axis',
      },
      {
        id: 'lm-3',
        name: 'Humeral Head Center',
        region: 'Proximal Humerus',
        confidence: 0.95,
        coordsMm: { x: 18, y: 3, z: -6 },
        notes: 'Posterior subluxation 64%',
      },
    ],
    recommendedImplantId: 'shoulder-anatomic-stemmed',
    recommendedSizeMm: 46,
    targetCorrection: {
      versionDeg: -4,
      inclinationDeg: 0,
      offsetMm: 2,
      resectionMm: 1,
    },
    radiologicalSummary:
      'Right shoulder demonstrating Walch B2 biconcave glenoid morphology with -14.2° retroversion and 64% posterior humeral head subluxation.',
    surgicalRationale:
      'Correcting glenoid retroversion toward -4° with an augmented pegged glenoid and stemmed CoCr head restores concentric joint kinematics.',
    cautionFlags: ['Posterior glenoid reaming depth requires vault preservation check'],
  };
}

function createPresetAnalysis(
  preset: 'shoulder' | 'forearm' | 'knee' | 'spine'
): { analysis: CTAnalysisResult; previewUrl: string } {
  if (preset === 'forearm') {
    return {
      previewUrl: '/assets/aistudio/download.jpg_78fba9e3.jpeg',
      analysis: {
        studyId: 'FRM-2026-401',
        analyzedAt: new Date().toISOString(),
        jointType: 'forearm',
        laterality: 'Right',
        pathologyClassification: 'Distal Radius T-Plate & Ulnar LCP ORIF',
        severityGrade: 'Anatomic Dual-Plate Reconstruction',
        boneQualityHU: 540,
        osteophyteBurden: 'Minimal',
        measurements: {
          glenoidVersionDeg: 0,
          glenoidInclinationDeg: 11,
          humeralHeadDiameterMm: 0,
          humeralRetroversionDeg: 0,
          acromiohumeralIntervalMm: 0,
          posteriorSubluxationPct: 0,
          kneeHkaAngleDeg: 0,
          kneeMptaDeg: 87,
          kneeLdfaDeg: 88,
          tibialSlopeDeg: 11,
        },
        landmarks: [
          {
            id: 'lm-rad-t',
            name: 'Distal Radius Volar Plate Axis',
            region: 'Distal Radius',
            confidence: 0.97,
            coordsMm: { x: 11, y: -54, z: 8 },
            notes: 'Subchondral distal locking screw trajectory',
          },
          {
            id: 'lm-ulna-lcp',
            name: 'Ulnar Mid-Shaft LCP Axis',
            region: 'Ulna Diaphysis',
            confidence: 0.96,
            coordsMm: { x: -11, y: 14, z: 5 },
            notes: '5-hole bicortical compression fixation',
          },
          {
            id: 'lm-carpal',
            name: 'Radiocarpal Joint Center',
            region: 'Carpal Row',
            confidence: 0.95,
            coordsMm: { x: 1, y: -68, z: 2 },
            notes: 'Neutral radial height & volar tilt alignment',
          },
        ],
        recommendedImplantId: 'forearm-lcp-orif',
        recommendedSizeMm: 88,
        targetCorrection: {
          versionDeg: 0,
          inclinationDeg: 0,
          offsetMm: 0,
          resectionMm: 0,
        },
        radiologicalSummary:
          'Right forearm and hand 3D digital twin showing translucent cortical radius/ulna shafts stabilized with anodized cobalt-blue distal radius volar T-plate and ulnar shaft LCP.',
        surgicalRationale:
          'Dual-plate anodized titanium construct restores radial inclination, volar tilt, and ulnar rotational alignment for early wrist mobilization.',
        cautionFlags: ['Verify distal locking screws remain clear of radiocarpal joint space'],
      },
    };
  }

  if (preset === 'knee') {
    const k = SAMPLE_CT_STUDIES[2];
    return {
      previewUrl: '',
      analysis: {
        studyId: k.patientCode,
        analyzedAt: new Date().toISOString(),
        jointType: 'knee',
        laterality: k.laterality,
        pathologyClassification: 'Knee Varus OA · Kellgren-Lawrence IV',
        severityGrade: '8.4° Mechanical Varus',
        boneQualityHU: k.presetConfig.boneDensityHU,
        osteophyteBurden: 'Severe',
        measurements: {
          glenoidVersionDeg: 0,
          glenoidInclinationDeg: 0,
          humeralHeadDiameterMm: 0,
          humeralRetroversionDeg: 0,
          acromiohumeralIntervalMm: 0,
          posteriorSubluxationPct: 0,
          kneeHkaAngleDeg: k.presetConfig.hkaDeg,
          kneeMptaDeg: 84,
          kneeLdfaDeg: 89,
          tibialSlopeDeg: 5.5,
        },
        landmarks: [
          {
            id: 'lm-k1',
            name: 'Femoral Mechanical Center',
            region: 'Distal Femur',
            confidence: 0.96,
            coordsMm: { x: 0, y: 6, z: 0 },
            notes: 'Whiteside AP reference',
          },
          {
            id: 'lm-k2',
            name: 'Tibial Plateau Center',
            region: 'Proximal Tibia',
            confidence: 0.95,
            coordsMm: { x: 0, y: -6, z: 16 },
            notes: 'Neutral mechanical tibial cut',
          },
        ],
        recommendedImplantId: 'knee-tka-ps',
        recommendedSizeMm: 68,
        targetCorrection: {
          versionDeg: 0,
          inclinationDeg: 3,
          offsetMm: 0,
          resectionMm: 2,
        },
        radiologicalSummary: k.clinicalIndication,
        surgicalRationale:
          'Posterior-stabilized TKA restores neutral mechanical HKA alignment and balanced flexion-extension gap symmetry.',
        cautionFlags: [],
      },
    };
  }

  if (preset === 'spine') {
    return {
      previewUrl: '/assets/aistudio/Screenshot_2026-12-14_093900_3e46fb7c.png',
      analysis: {
        studyId: 'SPN-2026-390',
        analyzedAt: new Date().toISOString(),
        jointType: 'spine',
        laterality: 'Left',
        pathologyClassification: 'Cervical Spine Anterior/Posterior Stabilization',
        severityGrade: 'Multi-Level Circumferential Fixation',
        boneQualityHU: 460,
        osteophyteBurden: 'Moderate',
        measurements: {
          glenoidVersionDeg: 0,
          glenoidInclinationDeg: 8,
          humeralHeadDiameterMm: 0,
          humeralRetroversionDeg: 0,
          acromiohumeralIntervalMm: 0,
          posteriorSubluxationPct: 0,
          kneeHkaAngleDeg: 0,
          kneeMptaDeg: 87,
          kneeLdfaDeg: 88,
          tibialSlopeDeg: 5,
        },
        landmarks: [
          {
            id: 'lm-s1',
            name: 'Anterior Cervical Plate Axis',
            region: 'C4–C6 Anterior Cortex',
            confidence: 0.95,
            coordsMm: { x: 0, y: 14, z: 31 },
            notes: 'Variable-angle locking screw corridor',
          },
          {
            id: 'lm-s2',
            name: 'Posterior Lateral-Mass Rod',
            region: 'Posterior Elements',
            confidence: 0.94,
            coordsMm: { x: 11, y: 6, z: -12 },
            notes: 'Posterior tension-band construct',
          },
        ],
        recommendedImplantId: 'cervical-acdf-plate',
        recommendedSizeMm: 38,
        targetCorrection: {
          versionDeg: 0,
          inclinationDeg: 0,
          offsetMm: 0,
          resectionMm: 0,
        },
        radiologicalSummary:
          'Cervical spine stabilization with anterior titanium locking plate, interbody PEEK cage, and posterior lateral-mass rod.',
        surgicalRationale:
          'Circumferential anterior plate plus posterior rod maintains cervical lordosis and rigid segmental fusion stability.',
        cautionFlags: [],
      },
    };
  }

  return {
    previewUrl: '/assets/aistudio/Gemini_Generated_Image_uneyg1uneyg1uney_b02269a1.png',
    analysis: createInitialFallbackAnalysis(),
  };
}

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('ct-intake');
  const [analysis, setAnalysis] = useState<CTAnalysisResult | null>(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState<string | null>(null);
  const [justRedirected, setJustRedirected] = useState<boolean>(false);

  const [implantId, setImplantId] = useState<ImplantArchetypeId>('shoulder-anatomic-stemmed');
  const [placement, setPlacement] = useState<ImplantPlacement>({
    sizeMm: 46,
    versionDeg: -4,
    inclinationDeg: 0,
    offsetMm: 2,
    resectionMm: 1,
    stemVarusValgusDeg: 0,
  });
  const [kinematics, setKinematics] = useState<JointKinematics>({
    abductionDeg: 28,
    flexionDeg: 14,
    rotationDeg: 0,
    elbowFlexionDeg: 18,
    explodedFactor: 0,
    autoSimulate: false,
  });
  const [comparisonResult, setComparisonResult] = useState<PostOpComparisonResult | null>(null);

  const activeAnalysis = useMemo(
    () => analysis ?? createInitialFallbackAnalysis(),
    [analysis]
  );

  const activeImplant = useMemo(() => getImplantById(implantId), [implantId]);

  const biomechanics = useMemo(
    () => computeBiomechanics(activeAnalysis, activeImplant, placement, kinematics),
    [activeAnalysis, activeImplant, placement, kinematics]
  );

  const handleAnalysisComplete = (
    newAnalysis: CTAnalysisResult,
    previewUrl: string
  ) => {
    setAnalysis(newAnalysis);
    setSourcePreviewUrl(previewUrl);
    setImplantId(newAnalysis.recommendedImplantId);
    setPlacement({
      sizeMm: newAnalysis.recommendedSizeMm,
      versionDeg: newAnalysis.targetCorrection.versionDeg,
      inclinationDeg: newAnalysis.targetCorrection.inclinationDeg,
      offsetMm: newAnalysis.targetCorrection.offsetMm,
      resectionMm: newAnalysis.targetCorrection.resectionMm,
      stemVarusValgusDeg: 0,
    });
    setKinematics({
      abductionDeg: newAnalysis.jointType === 'shoulder' ? 28 : 0,
      flexionDeg: 14,
      rotationDeg: 0,
      elbowFlexionDeg: 18,
      explodedFactor: 0,
      autoSimulate: false,
    });
    setComparisonResult(null);
    setJustRedirected(true);
    setActiveSection('planning');
  };

  const handleSelectModelPreset = (
    preset: 'shoulder' | 'forearm' | 'knee' | 'spine'
  ) => {
    const next = createPresetAnalysis(preset);
    setAnalysis(next.analysis);
    if (next.previewUrl) {
      setSourcePreviewUrl(next.previewUrl);
    }
    setImplantId(next.analysis.recommendedImplantId);
    setPlacement({
      sizeMm: next.analysis.recommendedSizeMm,
      versionDeg: next.analysis.targetCorrection.versionDeg,
      inclinationDeg: next.analysis.targetCorrection.inclinationDeg,
      offsetMm: next.analysis.targetCorrection.offsetMm,
      resectionMm: next.analysis.targetCorrection.resectionMm,
      stemVarusValgusDeg: 0,
    });
    setKinematics({
      abductionDeg: preset === 'shoulder' ? 28 : 0,
      flexionDeg: preset === 'shoulder' ? 14 : 6,
      rotationDeg: 0,
      elbowFlexionDeg: 18,
      explodedFactor: 0,
      autoSimulate: false,
    });
    setComparisonResult(null);
    setJustRedirected(false);
  };

  const navItems: { id: AppSection; label: string }[] = [
    { id: 'ct-intake', label: 'CT Intake' },
    { id: 'planning', label: '3D Planning' },
    { id: 'comparison', label: 'Post-Op Compare' },
    { id: 'report', label: 'Surgical Report' },
  ];

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100 flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 bg-[#07090E]/95 border-b border-slate-800/90">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveSection('ct-intake')}
            className="text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            ArthroTwin
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id !== 'ct-intake') setJustRedirected(false);
                    setActiveSection(item.id);
                  }}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    isActive
                      ? 'text-cyan-300 border-cyan-400'
                      : 'text-slate-400 border-transparent hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            {activeSection === 'ct-intake' ? (
              <button
                type="button"
                onClick={() => setActiveSection('planning')}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Open 3D Planner
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveSection('ct-intake')}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                New CT Scan
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="flex md:hidden items-center justify-around border-t border-slate-800/80 px-2 py-1.5 text-xs">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`px-2 py-1 rounded whitespace-nowrap ${
                activeSection === item.id ? 'text-cyan-300 font-semibold' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1">
        {activeSection === 'ct-intake' && (
          <CTIntakeView
            onAnalysisComplete={handleAnalysisComplete}
            existingAnalysis={analysis}
            onGoToPlanning={() => setActiveSection('planning')}
          />
        )}

        {activeSection === 'planning' && (
          <SurgicalPlanningView
            analysis={activeAnalysis}
            sourcePreviewUrl={sourcePreviewUrl}
            implantId={implantId}
            onImplantChange={setImplantId}
            placement={placement}
            onPlacementChange={setPlacement}
            kinematics={kinematics}
            onKinematicsChange={setKinematics}
            biomechanics={biomechanics}
            justRedirected={justRedirected}
            onDismissRedirectBanner={() => setJustRedirected(false)}
            onNavigateComparison={() => setActiveSection('comparison')}
            onNavigateReport={() => setActiveSection('report')}
            onBackToIntake={() => setActiveSection('ct-intake')}
            onSelectModelPreset={handleSelectModelPreset}
          />
        )}

        {activeSection === 'comparison' && (
          <PostOpComparisonView
            analysis={activeAnalysis}
            implantId={implantId}
            placement={placement}
            kinematics={kinematics}
            biomechanics={biomechanics}
            comparisonResult={comparisonResult}
            onComparisonComplete={setComparisonResult}
            onBackToPlanning={() => setActiveSection('planning')}
          />
        )}

        {activeSection === 'report' && (
          <SurgicalReportView
            analysis={activeAnalysis}
            sourcePreviewUrl={sourcePreviewUrl}
            implantId={implantId}
            placement={placement}
            biomechanics={biomechanics}
            comparisonResult={comparisonResult}
            onBackToPlanning={() => setActiveSection('planning')}
          />
        )}
      </main>
    </div>
  );
}
