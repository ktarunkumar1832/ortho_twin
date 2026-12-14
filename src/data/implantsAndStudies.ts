import {
  BiomechanicalForecast,
  CTAnalysisResult,
  ImplantArchetypeId,
  ImplantOption,
  ImplantPlacement,
  JointKinematics,
  SampleCTStudy,
} from '../types/clinical';

export interface ReferenceRadiographStudy {
  id: string;
  title: string;
  patientCode: string;
  jointType: 'shoulder' | 'knee' | 'forearm' | 'spine';
  laterality: 'Right' | 'Left';
  modality: string;
  imagePath: string;
  clinicalIndication: string;
  defaultImplantId: ImplantArchetypeId;
}

export const REFERENCE_RADIOGRAPHS: ReferenceRadiographStudy[] = [
  {
    id: 'ref-distal-radius-dual-plate',
    title: 'Distal Radius T-Plate & Ulnar LCP · Dual ORIF',
    patientCode: 'FRM-2026-401',
    jointType: 'forearm',
    laterality: 'Right',
    modality: '3D Dual-Plate ORIF',
    imagePath: '/assets/aistudio/download.jpg_78fba9e3.jpeg',
    clinicalIndication:
      'Combined distal radius metaphyseal fracture and ulnar diaphyseal fracture stabilized with anodized cobalt-blue distal radius T-plate and ulnar locking compression plate.',
    defaultImplantId: 'forearm-lcp-orif',
  },
  {
    id: 'ref-ulna-orif',
    title: 'Forearm Ulna Fracture · Pre-Op & LCP Plate ORIF',
    patientCode: 'FRM-2026-304',
    jointType: 'forearm',
    laterality: 'Left',
    modality: 'AP/Lat Radiograph',
    imagePath: '/assets/aistudio/Screenshot_2026-12-14_093040_2c33ef97.png',
    clinicalIndication:
      'Displaced mid-shaft ulna fracture with comparison post-ORIF 6-hole locking compression plate and cortical screw fixation.',
    defaultImplantId: 'forearm-lcp-orif',
  },
  {
    id: 'ref-distal-bothbone',
    title: 'Left Distal Radius & Ulna Displaced Fracture',
    patientCode: 'FRM-2026-310',
    jointType: 'forearm',
    laterality: 'Left',
    modality: 'AP Radiograph',
    imagePath: '/assets/aistudio/Screenshot_2026-12-14_093101_9432448b.png',
    clinicalIndication:
      'Acute displaced distal-third radius and ulna shaft fractures with dorsal/radial angulation requiring anatomic reduction.',
    defaultImplantId: 'forearm-lcp-orif',
  },
  {
    id: 'ref-forearm-hairline',
    title: 'Left Forearm Mid-Shaft Cortical Fracture',
    patientCode: 'FRM-2026-311',
    jointType: 'forearm',
    laterality: 'Left',
    modality: 'AP & Lateral X-Ray',
    imagePath: '/assets/aistudio/Screenshot_2026-12-14_093117_ef09f037.png',
    clinicalIndication:
      'Non-displaced mid-diaphyseal forearm fracture evaluated on orthogonal AP and lateral projections.',
    defaultImplantId: 'forearm-lcp-orif',
  },
  {
    id: 'ref-bothbone-butterfly',
    title: 'Both-Bone Forearm Fracture · Butterfly Fragment',
    patientCode: 'FRM-2026-371',
    jointType: 'forearm',
    laterality: 'Left',
    modality: 'AP & Lateral X-Ray',
    imagePath: '/assets/aistudio/Screenshot_2026-12-14_093712_4f94aa7a.png',
    clinicalIndication:
      'Comminuted mid-shaft radius and ulna fractures with free cortical butterfly fragment and axial shortening.',
    defaultImplantId: 'forearm-lcp-orif',
  },
  {
    id: 'ref-distal-humerus-orif',
    title: 'Distal Humerus Dual-Plate ORIF Construct',
    patientCode: 'HUM-2026-382',
    jointType: 'forearm',
    laterality: 'Left',
    modality: 'AP/Lat Post-Op',
    imagePath: '/assets/aistudio/Screenshot_2026-12-14_093824_ea581099.png',
    clinicalIndication:
      'Bicolumnar distal humerus fracture stabilized with orthogonal locking plates and interfragmentary screws.',
    defaultImplantId: 'humerus-distal-orif',
  },
  {
    id: 'ref-cervical-spine',
    title: 'Cervical Spine Anterior/Posterior Plate Fixation',
    patientCode: 'SPN-2026-390',
    jointType: 'spine',
    laterality: 'Left',
    modality: 'Lateral Cervical X-Ray',
    imagePath: '/assets/aistudio/Screenshot_2026-12-14_093900_3e46fb7c.png',
    clinicalIndication:
      'Cervical spine stabilization with anterior locking plate, interbody cage, and posterior lateral-mass screw-rod construct.',
    defaultImplantId: 'cervical-acdf-plate',
  },
];

export const VENDOR_NEUTRAL_IMPLANTS: ImplantOption[] = [
  {
    id: 'shoulder-anatomic-stemless',
    jointType: 'shoulder',
    name: 'Anatomic TSA · Stemless Cage',
    category: 'Anatomic Total Shoulder',
    fixation: 'Uncemented Open-Porous Titanium Metaphyseal Anchor',
    bearingCouple: 'CoCr Humeral Head / Cross-Linked UHMWPE Pegged Glenoid',
    sizeRangeMm: [38, 52],
    defaultSizeMm: 44,
    stemLengthMm: 22,
    indications: 'Intact rotator cuff, adequate metaphyseal bone stock (>350 HU), mild-to-moderate glenoid retroversion.',
    wearCoefficient: 0.85,
    stabilityBaseline: 91,
  },
  {
    id: 'shoulder-anatomic-stemmed',
    jointType: 'shoulder',
    name: 'Anatomic TSA · Standard Stemmed',
    category: 'Anatomic Total Shoulder',
    fixation: 'Ti-6Al-4V Proximal Porous Coated Stem + Hybrid Glenoid',
    bearingCouple: 'Ceramicized CoCr Head / Augmented UHMWPE Glenoid',
    sizeRangeMm: [40, 54],
    defaultSizeMm: 46,
    stemLengthMm: 95,
    indications: 'Intact cuff with osteopenic metaphyseal bone (<350 HU) or Walch B2/B3 posterior glenoid wear.',
    wearCoefficient: 0.88,
    stabilityBaseline: 93,
  },
  {
    id: 'shoulder-reverse-lateralized',
    jointType: 'shoulder',
    name: 'Reverse TSA · Lateralized Glenosphere',
    category: 'Reverse Total Shoulder',
    fixation: 'Porous Trabecular Baseplate + Locking Screws + Humeral Stem',
    bearingCouple: 'CoCr Glenosphere / Highly Cross-Linked UHMWPE Inlay Cup',
    sizeRangeMm: [36, 44],
    defaultSizeMm: 40,
    stemLengthMm: 88,
    indications: 'Rotator cuff tear arthropathy (Hamada ≥2), severe Walch B2/B3 or C glenoid deformity, pseudoparalysis.',
    wearCoefficient: 1.05,
    stabilityBaseline: 95,
  },
  {
    id: 'shoulder-resurfacing',
    jointType: 'shoulder',
    name: 'Humeral Resurfacing · Hemiarthroplasty',
    category: 'Bone-Preserving Resurfacing',
    fixation: 'Hydroxyapatite-Coated Cruciform Central Peg',
    bearingCouple: 'CoCr Anatomical Cap on Native Reamed Glenoid',
    sizeRangeMm: [38, 52],
    defaultSizeMm: 44,
    stemLengthMm: 18,
    indications: 'Young active patient with concentric Walch A1 glenoid, focal AVN, preserved glenoid cartilage.',
    wearCoefficient: 0.65,
    stabilityBaseline: 87,
  },
  {
    id: 'knee-tka-cr',
    jointType: 'knee',
    name: 'Cruciate-Retaining (CR) TKA',
    category: 'Total Knee Arthroplasty',
    fixation: 'Cemented CoCr Femoral + Ti-6Al-4V Keel Tibial Tray',
    bearingCouple: 'CoCr Femoral Condyles / Vitamin-E UHMWPE Insert',
    sizeRangeMm: [58, 76],
    defaultSizeMm: 66,
    stemLengthMm: 38,
    indications: 'Tricompartmental OA with intact PCL, mild-to-moderate varus/valgus deformity (<12°).',
    wearCoefficient: 0.78,
    stabilityBaseline: 94,
  },
  {
    id: 'knee-tka-ps',
    jointType: 'knee',
    name: 'Posterior-Stabilized (PS) TKA',
    category: 'Total Knee Arthroplasty',
    fixation: 'Cemented Box-Cut Femoral + Stemmed Tibial Baseplate',
    bearingCouple: 'CoCr Cam-Post Femoral / High-Conformity UHMWPE',
    sizeRangeMm: [58, 76],
    defaultSizeMm: 68,
    stemLengthMm: 52,
    indications: 'Severe varus/valgus deformity, PCL insufficiency, inflammatory arthritis, prior high tibial osteotomy.',
    wearCoefficient: 0.86,
    stabilityBaseline: 96,
  },
  {
    id: 'knee-uka-medial',
    jointType: 'knee',
    name: 'Medial Unicompartmental (UKA)',
    category: 'Partial Knee Arthroplasty',
    fixation: 'Twin-Peg CoCr Femoral Sled + Medial Tibial Tray',
    bearingCouple: 'CoCr Condylar Sled / Fixed-Bearing UHMWPE',
    sizeRangeMm: [48, 62],
    defaultSizeMm: 54,
    stemLengthMm: 16,
    indications: 'Isolated anteromedial OA, intact ACL and lateral compartment, correctable varus <10°.',
    wearCoefficient: 0.72,
    stabilityBaseline: 92,
  },
  {
    id: 'forearm-lcp-orif',
    jointType: 'forearm',
    name: 'Distal Radius T-Plate + Ulnar LCP (Anodized Ti)',
    category: 'Forearm Dual-Plate Fixation',
    fixation: 'Anodized Cobalt-Blue Ti Volar T-Plate + Ulnar LCP & Locking Screws',
    bearingCouple: 'Anatomic Bridging Load-Sharing Cortical Construct',
    sizeRangeMm: [60, 120],
    defaultSizeMm: 88,
    stemLengthMm: 88,
    indications: 'Distal radius and ulnar shaft fractures requiring contoured T-plate buttress and bicortical locking fixation.',
    wearCoefficient: 0.55,
    stabilityBaseline: 95,
  },
  {
    id: 'humerus-distal-orif',
    jointType: 'forearm',
    name: 'Bicolumnar Distal Humerus Locking Plate',
    category: 'Distal Humerus / Elbow ORIF',
    fixation: 'Orthogonal Medial/Lateral Pre-Contoured Ti Plates + Locking Screws',
    bearingCouple: 'Dual-Column Subchondral Rafting Construct',
    sizeRangeMm: [65, 130],
    defaultSizeMm: 95,
    stemLengthMm: 95,
    indications: 'Intra-articular or supracondylar distal humerus fractures requiring early elbow mobilization.',
    wearCoefficient: 0.58,
    stabilityBaseline: 94,
  },
  {
    id: 'cervical-acdf-plate',
    jointType: 'spine',
    name: 'Anterior Cervical Locking Plate & Posterior Rod',
    category: 'Cervical Spine Stabilization',
    fixation: 'Ti-6Al-4V Variable-Angle Anterior Plate + Lateral Mass Screws',
    bearingCouple: 'PEEK Interbody Cage + Titanium Polyaxial Rod',
    sizeRangeMm: [24, 54],
    defaultSizeMm: 38,
    stemLengthMm: 38,
    indications: 'Cervical trauma, spondylotic myelopathy, or multi-level instability requiring circumferential fixation.',
    wearCoefficient: 0.52,
    stabilityBaseline: 96,
  },
];

export const SAMPLE_CT_STUDIES: SampleCTStudy[] = [
  {
    id: 'study-walch-b2',
    title: 'Shoulder OA · Walch B2 Biconcave Glenoid',
    patientCode: 'SHD-2026-041',
    jointType: 'shoulder',
    laterality: 'Right',
    sliceThicknessMm: 0.625,
    kvp: 120,
    clinicalIndication: '64M · Progressive right shoulder pain, 14° posterior glenoid retroversion, 64% posterior humeral subluxation.',
    presetConfig: {
      versionDeg: -14.2,
      inclinationDeg: 3.8,
      headDiameterMm: 46.5,
      subluxationPct: 64,
      ahiMm: 8.2,
      hkaDeg: 0,
      boneDensityHU: 510,
      cuffDeficient: false,
    },
  },
  {
    id: 'study-cta-hamada',
    title: 'Cuff Tear Arthropathy · Hamada Grade 3',
    patientCode: 'SHD-2026-089',
    jointType: 'shoulder',
    laterality: 'Left',
    sliceThicknessMm: 0.625,
    kvp: 120,
    clinicalIndication: '72F · Massive supraspinatus/infraspinatus tear, superior humeral migration (AHI 4.1 mm), superior glenoid tilt.',
    presetConfig: {
      versionDeg: -5.4,
      inclinationDeg: 11.6,
      headDiameterMm: 42.0,
      subluxationPct: 52,
      ahiMm: 4.1,
      hkaDeg: 0,
      boneDensityHU: 365,
      cuffDeficient: true,
    },
  },
  {
    id: 'study-knee-varus',
    title: 'Knee Varus OA · Kellgren-Lawrence Grade IV',
    patientCode: 'KNE-2026-117',
    jointType: 'knee',
    laterality: 'Right',
    sliceThicknessMm: 1.0,
    kvp: 120,
    clinicalIndication: '68M · Severe medial compartment joint space loss, 8.4° varus mechanical axis deformity, marginal osteophytes.',
    presetConfig: {
      versionDeg: -2.0,
      inclinationDeg: 5.5,
      headDiameterMm: 68.0,
      subluxationPct: 50,
      ahiMm: 0,
      hkaDeg: -8.4,
      boneDensityHU: 580,
      cuffDeficient: false,
    },
  },
];

export function getImplantById(id: ImplantArchetypeId): ImplantOption {
  return VENDOR_NEUTRAL_IMPLANTS.find((imp) => imp.id === id) ?? VENDOR_NEUTRAL_IMPLANTS[0];
}

export function computeBiomechanics(
  analysis: CTAnalysisResult,
  implant: ImplantOption,
  placement: ImplantPlacement,
  kinematics: JointKinematics
): BiomechanicalForecast {
  const isShoulder = analysis.jointType === 'shoulder';
  const isKnee = analysis.jointType === 'knee';
  const boneHU = Math.max(200, Math.min(900, analysis.boneQualityHU));
  const boneFactor = Math.min(1.15, Math.max(0.75, boneHU / 520));

  const targetVer = analysis.targetCorrection.versionDeg;
  const targetInc = analysis.targetCorrection.inclinationDeg;
  const versionErr = Math.abs(placement.versionDeg - targetVer);
  const inclErr = Math.abs(placement.inclinationDeg - targetInc);
  const offsetErr = Math.abs(placement.offsetMm - analysis.targetCorrection.offsetMm);
  const sizeMismatch = Math.abs(placement.sizeMm - analysis.recommendedSizeMm);

  const impingementZones: string[] = [];
  let impingementPenalty = 0;

  if (isShoulder) {
    const isReverse = implant.id === 'shoulder-reverse-lateralized';
    const latBonus = placement.offsetMm * 2.1;

    if (isReverse && kinematics.abductionDeg < 14 - placement.offsetMm * 0.8 + placement.inclinationDeg * 0.4) {
      impingementZones.push('Inferior Scapular Neck Notching');
      impingementPenalty += 14;
    }

    const subacromialThreshold = isReverse ? 142 + latBonus : 132 + latBonus - Math.max(0, placement.inclinationDeg) * 1.4;
    if (kinematics.abductionDeg > subacromialThreshold && kinematics.rotationDeg < -10) {
      impingementZones.push('Subacromial Greater Tuberosity Contact');
      impingementPenalty += 12;
    }

    if (placement.versionDeg < -10 && kinematics.rotationDeg < -35) {
      impingementZones.push('Posterior Glenoid Rim Edge-Loading');
      impingementPenalty += 11;
    }

    if (kinematics.flexionDeg > 138 && kinematics.rotationDeg > 45) {
      impingementZones.push('Anterior Coracoid Clearance Limit');
      impingementPenalty += 9;
    }
  } else if (isKnee) {
    if (kinematics.flexionDeg > 128 - Math.max(0, placement.resectionMm) * 1.8) {
      impingementZones.push('Posterior Femoral Condyle Cam Contact');
      impingementPenalty += 10;
    }
    if (Math.abs(placement.versionDeg) > 6 && kinematics.flexionDeg > 90) {
      impingementZones.push('Patellofemoral Maltracking Stress');
      impingementPenalty += 12;
    }
    if (Math.abs(placement.stemVarusValgusDeg) > 4) {
      impingementZones.push('Medial-Lateral Lift-Off Asymmetry');
      impingementPenalty += 14;
    }
  } else {
    // Forearm / Spine ORIF fixation stress checks
    if (Math.abs(placement.versionDeg) > 10) {
      impingementZones.push('Rotational Malalignment (>10° Pronation/Supination Deficit)');
      impingementPenalty += 12;
    }
    if (Math.abs(placement.offsetMm) > 5) {
      impingementZones.push('Fracture Gap / Plate Lift-Off Stress');
      impingementPenalty += 10;
    }
  }

  const impingementRisk: BiomechanicalForecast['impingementRisk'] =
    impingementZones.length > 0
      ? impingementPenalty >= 12
        ? 'Active Impingement'
        : 'Borderline'
      : 'None';

  const stabilityRaw =
    implant.stabilityBaseline -
    versionErr * 1.25 -
    inclErr * 1.15 -
    offsetErr * 1.0 -
    sizeMismatch * 0.45 -
    impingementPenalty * 0.45 +
    (boneFactor - 1) * 8;

  const stabilityScore = Math.round(Math.max(52, Math.min(99, stabilityRaw)));

  const impingementFreeRomDeg = Math.round(
    Math.max(
      85,
      Math.min(
        165,
        (isShoulder ? 138 : isKnee ? 132 : 145) +
          placement.offsetMm * 1.2 -
          versionErr * 1.2 -
          inclErr * 1.1
      )
    )
  );

  const contactStressMPa = Number(
    Math.max(
      9.5,
      Math.min(
        34.0,
        14.2 + versionErr * 0.65 + inclErr * 0.6 + (impingementZones.length > 0 ? 3.4 : 0)
      )
    ).toFixed(1)
  );

  const linearWearMmYr = Number(
    (0.036 * implant.wearCoefficient * (contactStressMPa / 15.0) * (1 + versionErr * 0.03)).toFixed(3)
  );
  const volumetricWearMm3Yr = Number((linearWearMmYr * 400 * (Math.min(70, placement.sizeMm) / 44)).toFixed(1));

  const micromotionUm = Math.round(
    Math.max(16, Math.min(185, 38 / boneFactor + versionErr * 2.8 + Math.abs(placement.resectionMm) * 2.2))
  );

  const dislocationRiskPct = Number(
    Math.max(
      0.8,
      Math.min(18.5, (100 - stabilityScore) * 0.22 + (isShoulder && placement.offsetMm < -2 ? 2.8 : 0))
    ).toFixed(1)
  );

  const dislocationTier: BiomechanicalForecast['dislocationTier'] =
    dislocationRiskPct < 3.5 ? 'Low' : dislocationRiskPct < 7.5 ? 'Moderate' : 'Elevated';

  const looseningRisk10YrPct = Number(
    Math.max(1.2, Math.min(22.0, micromotionUm / 26 + volumetricWearMm3Yr * 0.12)).toFixed(1)
  );

  const survivorship10YrPct = Number(Math.max(74, Math.min(99.1, 100 - looseningRisk10YrPct * 0.78)).toFixed(1));
  const survivorship15YrPct = Number(
    Math.max(64, Math.min(97.2, survivorship10YrPct - (2.8 + volumetricWearMm3Yr * 0.08))).toFixed(1)
  );

  const survivorshipCurve = [0, 2, 5, 8, 10, 12, 15].map((year) => {
    const t = year / 15;
    const drop = (100 - survivorship15YrPct) * Math.pow(t, 1.35);
    return {
      year,
      survivalPct: Number(Math.max(55, 100 - drop).toFixed(1)),
      cumulativeWearMm: Number((linearWearMmYr * year).toFixed(2)),
    };
  });

  return {
    stabilityScore,
    impingementRisk,
    impingementZones,
    impingementFreeRomDeg,
    linearWearMmYr,
    volumetricWearMm3Yr,
    dislocationRiskPct,
    dislocationTier,
    looseningRisk10YrPct,
    survivorship10YrPct,
    survivorship15YrPct,
    contactStressMPa,
    micromotionUm,
    survivorshipCurve,
  };
}
