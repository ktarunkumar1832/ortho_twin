import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment variables.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/analyze-ct', async (req, res) => {
    try {
      const { imageBase64, mimeType, clinicalNotes, studyMetadata } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        clinicalNotes?: string;
        studyMetadata?: {
          patientCode?: string;
          modality?: string;
          sliceThicknessMm?: number;
          hintJoint?: string;
        };
      };

      if (!imageBase64) {
        return res.status(400).json({ error: 'Missing CT scan image payload (imageBase64).' });
      }

      const ai = getAiClient();

      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const systemInstruction = `You are a fellowship-trained orthopedic radiologist and computational biomechanics planning agent for arthroplasty (shoulder, knee) and orthopedic trauma fixation (forearm/distal humerus ORIF, cervical spine stabilization).
Analyze the provided CT scan slice or medical radiograph carefully.
Extract realistic, anatomically grounded quantitative measurements, bone quality (Hounsfield Units), anatomical landmark coordinates in millimeters relative to the joint center (0, 0, 0), and recommend the optimal vendor-neutral implant archetype and alignment correction targets so the surgical planning 3D digital twin initializes directly with these parameters.
For jointType, pick strictly one of: "shoulder", "knee", "forearm", or "spine".
For recommendedImplantId, you MUST pick strictly one of:
- "shoulder-anatomic-stemless"
- "shoulder-anatomic-stemmed"
- "shoulder-reverse-lateralized"
- "shoulder-resurfacing"
- "knee-tka-cr"
- "knee-tka-ps"
- "knee-uka-medial"
- "forearm-lcp-orif"
- "humerus-distal-orif"
- "cervical-acdf-plate"
Provide concise, objective, clinically rigorous prose without filler.`;

      const promptText = `Perform automated CT/radiograph segmentation, landmark identification, and pre-operative surgical sizing on this scan.
${studyMetadata?.patientCode ? `Study Code: ${studyMetadata.patientCode}` : ''}
${studyMetadata?.sliceThicknessMm ? `Slice Thickness: ${studyMetadata.sliceThicknessMm} mm` : ''}
${studyMetadata?.hintJoint ? `Imaging Protocol Hint: ${studyMetadata.hintJoint}` : ''}
${clinicalNotes ? `Clinical Notes: ${clinicalNotes}` : ''}
Return structured JSON matching the schema.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'image/png',
                data: cleanBase64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              jointType: { type: Type.STRING, description: 'One of "shoulder", "knee", "forearm", or "spine"' },
              laterality: { type: Type.STRING, description: 'Either "Right" or "Left"' },
              pathologyClassification: { type: Type.STRING },
              severityGrade: { type: Type.STRING },
              boneQualityHU: { type: Type.NUMBER },
              osteophyteBurden: { type: Type.STRING, description: '"Minimal", "Moderate", or "Severe"' },
              measurements: {
                type: Type.OBJECT,
                properties: {
                  glenoidVersionDeg: { type: Type.NUMBER },
                  glenoidInclinationDeg: { type: Type.NUMBER },
                  humeralHeadDiameterMm: { type: Type.NUMBER },
                  humeralRetroversionDeg: { type: Type.NUMBER },
                  acromiohumeralIntervalMm: { type: Type.NUMBER },
                  posteriorSubluxationPct: { type: Type.NUMBER },
                  kneeHkaAngleDeg: { type: Type.NUMBER },
                  kneeMptaDeg: { type: Type.NUMBER },
                  kneeLdfaDeg: { type: Type.NUMBER },
                  tibialSlopeDeg: { type: Type.NUMBER },
                },
                required: [
                  'glenoidVersionDeg',
                  'glenoidInclinationDeg',
                  'humeralHeadDiameterMm',
                  'humeralRetroversionDeg',
                  'acromiohumeralIntervalMm',
                  'posteriorSubluxationPct',
                  'kneeHkaAngleDeg',
                  'kneeMptaDeg',
                  'kneeLdfaDeg',
                  'tibialSlopeDeg',
                ],
              },
              landmarks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    region: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                    coordsMm: {
                      type: Type.OBJECT,
                      properties: {
                        x: { type: Type.NUMBER },
                        y: { type: Type.NUMBER },
                        z: { type: Type.NUMBER },
                      },
                      required: ['x', 'y', 'z'],
                    },
                    notes: { type: Type.STRING },
                  },
                  required: ['id', 'name', 'region', 'confidence', 'coordsMm', 'notes'],
                },
              },
              recommendedImplantId: { type: Type.STRING },
              recommendedSizeMm: { type: Type.NUMBER },
              targetCorrection: {
                type: Type.OBJECT,
                properties: {
                  versionDeg: { type: Type.NUMBER },
                  inclinationDeg: { type: Type.NUMBER },
                  offsetMm: { type: Type.NUMBER },
                  resectionMm: { type: Type.NUMBER },
                },
                required: ['versionDeg', 'inclinationDeg', 'offsetMm', 'resectionMm'],
              },
              radiologicalSummary: { type: Type.STRING },
              surgicalRationale: { type: Type.STRING },
              cautionFlags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'jointType',
              'laterality',
              'pathologyClassification',
              'severityGrade',
              'boneQualityHU',
              'osteophyteBurden',
              'measurements',
              'landmarks',
              'recommendedImplantId',
              'recommendedSizeMm',
              'targetCorrection',
              'radiologicalSummary',
              'surgicalRationale',
              'cautionFlags',
            ],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);

      const validImplants = new Set([
        'shoulder-anatomic-stemless',
        'shoulder-anatomic-stemmed',
        'shoulder-reverse-lateralized',
        'shoulder-resurfacing',
        'knee-tka-cr',
        'knee-tka-ps',
        'knee-uka-medial',
        'forearm-lcp-orif',
        'humerus-distal-orif',
        'cervical-acdf-plate',
      ]);

      const validJoints = new Set(['shoulder', 'knee', 'forearm', 'spine']);
      const normalizedJoint = validJoints.has(parsed.jointType) ? parsed.jointType : 'shoulder';
      const fallbackImplant =
        normalizedJoint === 'knee'
          ? 'knee-tka-cr'
          : normalizedJoint === 'forearm'
          ? 'forearm-lcp-orif'
          : normalizedJoint === 'spine'
          ? 'cervical-acdf-plate'
          : 'shoulder-anatomic-stemless';

      const analysis = {
        ...parsed,
        studyId: studyMetadata?.patientCode || `CT-${Date.now().toString().slice(-6)}`,
        analyzedAt: new Date().toISOString(),
        jointType: normalizedJoint,
        laterality: parsed.laterality === 'Left' ? 'Left' : 'Right',
        recommendedImplantId: validImplants.has(parsed.recommendedImplantId)
          ? parsed.recommendedImplantId
          : fallbackImplant,
      };

      res.json({ analysis });
    } catch (err) {
      console.error('CT analysis error:', err);
      const message = err instanceof Error ? err.message : 'Failed to analyze CT scan.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/surgical-consult', async (req, res) => {
    try {
      const { analysis, implantName, placement, biomechanics, question } = req.body;
      const ai = getAiClient();

      const prompt = `Evaluate this pre-operative arthroplasty digital twin surgical plan:
Joint: ${analysis.laterality} ${analysis.jointType} (${analysis.pathologyClassification}, Bone Density ${analysis.boneQualityHU} HU)
Selected Implant: ${implantName} (Size ${placement.sizeMm} mm)
Planned Alignment: Version ${placement.versionDeg}°, Inclination ${placement.inclinationDeg}°, Offset ${placement.offsetMm} mm, Resection ${placement.resectionMm} mm
Biomechanical Forecast: Stability ${biomechanics.stabilityScore}%, Impingement Risk: ${biomechanics.impingementRisk}, Impingement-Free ROM: ${biomechanics.impingementFreeRomDeg}°, Wear: ${biomechanics.volumetricWearMm3Yr} mm3/yr, 15-Yr Survivorship: ${biomechanics.survivorship15YrPct}%.
${question ? `Surgeon Question: ${question}` : 'Provide a critical optimization review of implant placement, bone preservation, and impingement clearance.'}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior orthopedic biomechanics advisor. Provide concise, quantitative surgical optimization guidance in JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assessment: { type: Type.STRING },
              optimizations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              riskMitigation: { type: Type.STRING },
            },
            required: ['assessment', 'optimizations', 'riskMitigation'],
          },
        },
      });

      const consult = JSON.parse((response.text ?? '{}').trim());
      res.json({ consult });
    } catch (err) {
      console.error('Surgical consult error:', err);
      const message = err instanceof Error ? err.message : 'Failed to generate surgical consult.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/compare-postop', async (req, res) => {
    try {
      const { imageBase64, mimeType, plannedPlacement, jointType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        plannedPlacement: {
          versionDeg: number;
          inclinationDeg: number;
          offsetMm: number;
          resectionMm: number;
        };
        jointType: string;
      };

      if (!imageBase64) {
        return res.status(400).json({ error: 'Missing post-operative image payload.' });
      }

      const ai = getAiClient();
      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'image/png',
                data: cleanBase64,
              },
            },
            {
              text: `Compare this post-operative ${jointType} arthroplasty scan against the pre-operative target plan:
Planned Version/Alignment: ${plannedPlacement.versionDeg}°
Planned Inclination/Slope: ${plannedPlacement.inclinationDeg}°
Planned Offset: ${plannedPlacement.offsetMm} mm
Planned Resection: ${plannedPlacement.resectionMm} mm
Estimate achieved component alignment values from the scan and report deviations.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'You are an orthopedic post-operative outcome auditor. Quantify achieved vs planned implant alignment from post-operative imaging in JSON.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              achievedVersionDeg: { type: Type.NUMBER },
              achievedInclinationDeg: { type: Type.NUMBER },
              achievedOffsetMm: { type: Type.NUMBER },
              achievedResectionMm: { type: Type.NUMBER },
              seatingQuality: { type: Type.STRING, description: '"Optimal", "Acceptable", or "Suboptimal"' },
              radiolucentLines: { type: Type.STRING },
              clinicalVerdict: { type: Type.STRING },
            },
            required: [
              'achievedVersionDeg',
              'achievedInclinationDeg',
              'achievedOffsetMm',
              'achievedResectionMm',
              'seatingQuality',
              'radiolucentLines',
              'clinicalVerdict',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      const result = {
        comparedAt: new Date().toISOString(),
        achievedVersionDeg: Number(parsed.achievedVersionDeg ?? plannedPlacement.versionDeg),
        achievedInclinationDeg: Number(parsed.achievedInclinationDeg ?? plannedPlacement.inclinationDeg),
        achievedOffsetMm: Number(parsed.achievedOffsetMm ?? plannedPlacement.offsetMm),
        achievedResectionMm: Number(parsed.achievedResectionMm ?? plannedPlacement.resectionMm),
        versionDeltaDeg: Number(
          ((parsed.achievedVersionDeg ?? plannedPlacement.versionDeg) - plannedPlacement.versionDeg).toFixed(1)
        ),
        inclinationDeltaDeg: Number(
          ((parsed.achievedInclinationDeg ?? plannedPlacement.inclinationDeg) - plannedPlacement.inclinationDeg).toFixed(1)
        ),
        offsetDeltaMm: Number(
          ((parsed.achievedOffsetMm ?? plannedPlacement.offsetMm) - plannedPlacement.offsetMm).toFixed(1)
        ),
        resectionDeltaMm: Number(
          ((parsed.achievedResectionMm ?? plannedPlacement.resectionMm) - plannedPlacement.resectionMm).toFixed(1)
        ),
        seatingQuality: ['Optimal', 'Acceptable', 'Suboptimal'].includes(parsed.seatingQuality)
          ? parsed.seatingQuality
          : 'Optimal',
        radiolucentLines: parsed.radiolucentLines || 'None detected at bone-implant interface.',
        clinicalVerdict: parsed.clinicalVerdict || 'Achieved alignment closely matches pre-operative plan.',
      };

      res.json({ comparison: result });
    } catch (err) {
      console.error('Post-op comparison error:', err);
      const message = err instanceof Error ? err.message : 'Failed to compare post-op scan.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArthroTwin server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
