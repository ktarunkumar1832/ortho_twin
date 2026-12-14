export type AppSection = 'ct-intake' | 'planning' | 'comparison' | 'report';

export type JointType = 'shoulder' | 'knee' | 'forearm' | 'spine';

export type ImplantArchetypeId =
  | 'shoulder-anatomic-stemless'
  | 'shoulder-anatomic-stemmed'
  | 'shoulder-reverse-lateralized'
  | 'shoulder-resurfacing'
  | 'knee-tka-cr'
  | 'knee-tka-ps'
  | 'knee-uka-medial'
  | 'forearm-lcp-orif'
  | 'humerus-distal-orif'
  | 'cervical-acdf-plate';

export interface AnatomicalLandmark {
  id: string;
  name: string;
  region: string;
  confidence: number;
  coordsMm: { x: number; y: number; z: number };
  notes: string;
}

export interface AnatomicalMeasurements {
  glenoidVersionDeg: number;
  glenoidInclinationDeg: number;
  humeralHeadDiameterMm: number;
  humeralRetroversionDeg: number;
  acromiohumeralIntervalMm: number;
  posteriorSubluxationPct: number;
  kneeHkaAngleDeg: number;
  kneeMptaDeg: number;
  kneeLdfaDeg: number;
  tibialSlopeDeg: number;
}

export interface CTAnalysisResult {
  studyId: string;
  analyzedAt: string;
  jointType: JointType;
  laterality: 'Right' | 'Left';
  pathologyClassification: string;
  severityGrade: string;
  boneQualityHU: number;
  osteophyteBurden: 'Minimal' | 'Moderate' | 'Severe';
  measurements: AnatomicalMeasurements;
  landmarks: AnatomicalLandmark[];
  recommendedImplantId: ImplantArchetypeId;
  recommendedSizeMm: number;
  targetCorrection: {
    versionDeg: number;
    inclinationDeg: number;
    offsetMm: number;
    resectionMm: number;
  };
  radiologicalSummary: string;
  surgicalRationale: string;
  cautionFlags: string[];
}

export interface ImplantOption {
  id: ImplantArchetypeId;
  jointType: JointType;
  name: string;
  category: string;
  fixation: string;
  bearingCouple: string;
  sizeRangeMm: [number, number];
  defaultSizeMm: number;
  stemLengthMm: number;
  indications: string;
  wearCoefficient: number;
  stabilityBaseline: number;
}

export interface ImplantPlacement {
  sizeMm: number;
  versionDeg: number;
  inclinationDeg: number;
  offsetMm: number;
  resectionMm: number;
  stemVarusValgusDeg: number;
}

export interface JointKinematics {
  abductionDeg: number;
  flexionDeg: number;
  rotationDeg: number;
  elbowFlexionDeg: number;
  explodedFactor: number;
  autoSimulate: boolean;
}

export interface BiomechanicalForecast {
  stabilityScore: number;
  impingementRisk: 'None' | 'Borderline' | 'Active Impingement';
  impingementZones: string[];
  impingementFreeRomDeg: number;
  linearWearMmYr: number;
  volumetricWearMm3Yr: number;
  dislocationRiskPct: number;
  dislocationTier: 'Low' | 'Moderate' | 'Elevated';
  looseningRisk10YrPct: number;
  survivorship10YrPct: number;
  survivorship15YrPct: number;
  contactStressMPa: number;
  micromotionUm: number;
  survivorshipCurve: { year: number; survivalPct: number; cumulativeWearMm: number }[];
}

export interface PostOpComparisonResult {
  comparedAt: string;
  achievedVersionDeg: number;
  achievedInclinationDeg: number;
  achievedOffsetMm: number;
  achievedResectionMm: number;
  versionDeltaDeg: number;
  inclinationDeltaDeg: number;
  offsetDeltaMm: number;
  resectionDeltaMm: number;
  seatingQuality: 'Optimal' | 'Acceptable' | 'Suboptimal';
  radiolucentLines: string;
  clinicalVerdict: string;
}

export interface SurgicalConsultResult {
  assessment: string;
  optimizations: string[];
  riskMitigation: string;
}

export interface SampleCTStudy {
  id: string;
  title: string;
  patientCode: string;
  jointType: JointType;
  laterality: 'Right' | 'Left';
  sliceThicknessMm: number;
  kvp: number;
  clinicalIndication: string;
  presetConfig: {
    versionDeg: number;
    inclinationDeg: number;
    headDiameterMm: number;
    subluxationPct: number;
    ahiMm: number;
    hkaDeg: number;
    boneDensityHU: number;
    cuffDeficient: boolean;
  };
}
