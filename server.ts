import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CIVIC_CATEGORIES = [
  'Road Damage',
  'Traffic Problems',
  'Water Leakage',
  'Garbage and Waste',
  'Streetlight Problems',
  'Drainage Problems',
  'Public Safety',
  'Air Pollution',
  'Water Pollution',
  'Public Infrastructure',
  'Other',
];

const SEVERITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'];

const DEPARTMENTS = [
  'Public Works & Roads',
  'Water & Sanitation',
  'Traffic & Mobility',
  'Electrical & Streetlights',
  'Stormwater & Drainage',
  'Public Safety & Parks',
  'Environmental Protection',
];

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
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

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const data = match[2];
  if (data.length > 4_000_000) return null;
  return { mimeType, data };
}

function clampScore(val: unknown, fallback = 50): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeCategory(val: unknown): string {
  if (typeof val === 'string' && CIVIC_CATEGORIES.includes(val)) return val;
  return 'Other';
}

function normalizeSeverity(val: unknown): string {
  if (typeof val === 'string' && SEVERITY_LEVELS.includes(val)) return val;
  return 'Medium';
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'AI analysis service is unavailable because GEMINI_API_KEY is not configured in Settings > Secrets.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota exceeded. Please try again shortly or verify your API quota.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Please verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: `AI analysis service error: ${msg}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/maps-config', (_req, res) => {
    const key =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({
      apiKey: key && key !== 'MY_GOOGLE_MAPS_API_KEY' ? key : '',
    });
  });

  // 1. AI Civic Report Analysis Engine (Text + optional Image)
  app.post('/api/ai/analyze-report', async (req, res) => {
    try {
      const { title, description, category, locationName, neighborhood, imageDataUrl } = req.body ?? {};
      if (typeof title !== 'string' || title.trim().length < 3 || typeof description !== 'string' || description.trim().length < 10) {
        return res.status(400).json({ error: 'Valid report title and description are required for AI analysis.' });
      }

      const ai = getGeminiClient();
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:image/')) {
        const parsed = parseDataUrl(imageDataUrl);
        if (parsed) {
          parts.push({ inlineData: parsed });
        }
      }

      parts.push({
        text: `Analyze this civic issue report for municipal triage.
Citizen Title: ${title.slice(0, 140)}
Citizen Selected Category: ${typeof category === 'string' ? category : 'Unspecified'}
Location: ${typeof locationName === 'string' ? locationName.slice(0, 160) : 'Unspecified'} (${typeof neighborhood === 'string' ? neighborhood.slice(0, 80) : 'City'})
Citizen Description: ${description.slice(0, 2000)}

Instructions:
- Classify into one of: ${CIVIC_CATEGORIES.join(', ')}.
- Assign severityLevel: Low, Medium, High, or Critical.
- Assign priorityScore from 0 to 100 based on public safety risk, traffic/utility disruption, and urgency.
- Recommend one municipal department from: ${DEPARTMENTS.join(', ')}.
- If an image was provided, describe ONLY what is visibly observed in the image in imageObservation; do not invent details not visible. If no image was provided, set imageObservation to "No photograph attached; assessment based on citizen text report."
- Return valid structured JSON.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            'You are PulseCity AI, a municipal civic intelligence triage analyst. Always provide accurate, objective, structured civic triage assessments without fabricating unverified facts.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedCategory: { type: Type.STRING, description: 'Detected civic issue category' },
              summary: { type: Type.STRING, description: 'Concise 1-2 sentence executive summary of the civic problem' },
              severityLevel: { type: Type.STRING, description: 'Low, Medium, High, or Critical' },
              priorityScore: { type: Type.INTEGER, description: 'Urgency score from 0 to 100' },
              communityImpact: { type: Type.STRING, description: 'Potential impact on residents, commuters, or safety' },
              recommendedAction: { type: Type.STRING, description: 'Specific municipal inspection or repair action' },
              suggestedDepartment: { type: Type.STRING, description: 'Best municipal department to handle this issue' },
              keywords: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'Up to 6 relevant civic keywords' },
              confidenceScore: { type: Type.INTEGER, description: 'Model confidence percentage 0-100' },
              imageObservation: { type: Type.STRING, description: 'Objective observation strictly from attached image, if any' },
            },
            required: [
              'detectedCategory',
              'summary',
              'severityLevel',
              'priorityScore',
              'communityImpact',
              'recommendedAction',
              'suggestedDepartment',
              'keywords',
              'confidenceScore',
              'imageObservation',
            ],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{}').trim());
      const validated = {
        detectedCategory: normalizeCategory(raw.detectedCategory),
        summary: String(raw.summary || title).slice(0, 580),
        severityLevel: normalizeSeverity(raw.severityLevel),
        priorityScore: clampScore(raw.priorityScore, 65),
        communityImpact: String(raw.communityImpact || 'Local civic disruption reported by resident.').slice(0, 480),
        recommendedAction: String(raw.recommendedAction || 'Schedule field inspection by municipal team.').slice(0, 480),
        suggestedDepartment: DEPARTMENTS.includes(raw.suggestedDepartment) ? raw.suggestedDepartment : 'Public Works & Roads',
        keywords: Array.isArray(raw.keywords)
          ? raw.keywords.filter((k: unknown): k is string => typeof k === 'string').slice(0, 8)
          : [],
        confidenceScore: clampScore(raw.confidenceScore, 80),
        imageObservation: String(raw.imageObservation || 'No photograph attached.').slice(0, 580),
        verifiedByAdmin: false,
      };

      res.json({ analysis: validated });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. AI Image Vision Analysis (Pre-submission photo inspection)
  app.post('/api/ai/analyze-image', async (req, res) => {
    try {
      const { imageDataUrl } = req.body ?? {};
      const parsed = parseDataUrl(imageDataUrl);
      if (!parsed) {
        return res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP photograph under 3MB.' });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: parsed },
            {
              text: `Examine this uploaded civic photograph carefully.
Rules:
1. Identify ONLY issues that are clearly and unambiguously visible in the photograph (e.g. asphalt potholes, overflowing waste bins, water leaks/flooding, damaged streetlights, obstructed sidewalks, traffic signals/congestion).
2. NEVER claim to detect something that is not clearly visible in the photograph. If the photo does not show a clear civic problem or is too blurry, state that honestly.
3. Map suggestedCategory to one of: ${CIVIC_CATEGORIES.join(', ')}.
4. Map estimatedSeverity to Low, Medium, High, or Critical.
5. Map suggestedDepartment to one of: ${DEPARTMENTS.join(', ')}.`,
            },
          ],
        },
        config: {
          systemInstruction:
            'You are a strict municipal computer vision inspector. Describe strictly what is visually verifiable in the image.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedIssue: { type: Type.STRING, description: 'Short label of the visible civic issue' },
              explanation: { type: Type.STRING, description: 'Visual evidence explanation citing visible objects/conditions' },
              estimatedSeverity: { type: Type.STRING, description: 'Low, Medium, High, or Critical' },
              suggestedCategory: { type: Type.STRING, description: 'Matching PulseCity category' },
              suggestedDepartment: { type: Type.STRING, description: 'Responsible municipal department' },
              recommendedNextAction: { type: Type.STRING, description: 'Immediate municipal next step' },
              confidenceScore: { type: Type.INTEGER, description: 'Visual confidence 0-100' },
            },
            required: [
              'detectedIssue',
              'explanation',
              'estimatedSeverity',
              'suggestedCategory',
              'suggestedDepartment',
              'recommendedNextAction',
              'confidenceScore',
            ],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{}').trim());
      res.json({
        vision: {
          detectedIssue: String(raw.detectedIssue || 'Visual Inspection Completed').slice(0, 140),
          explanation: String(raw.explanation || 'Evaluated uploaded photograph.').slice(0, 600),
          estimatedSeverity: normalizeSeverity(raw.estimatedSeverity),
          suggestedCategory: normalizeCategory(raw.suggestedCategory),
          suggestedDepartment: DEPARTMENTS.includes(raw.suggestedDepartment) ? raw.suggestedDepartment : 'Public Works & Roads',
          recommendedNextAction: String(raw.recommendedNextAction || 'Attach photo and submit for municipal review.').slice(0, 400),
          confidenceScore: clampScore(raw.confidenceScore, 75),
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. City-Wide AI Insights Engine (Real Report Data Synthesis)
  app.post('/api/ai/city-insights', async (req, res) => {
    try {
      const { reports } = req.body ?? {};
      if (!Array.isArray(reports) || reports.length === 0) {
        return res.status(400).json({ error: 'At least one civic report is required to generate AI insights.' });
      }

      const compactReports = reports.slice(0, 60).map((r: Record<string, unknown>) => ({
        id: String(r.reportCode || r.id || ''),
        title: String(r.title || '').slice(0, 100),
        category: String(r.category || ''),
        severity: String(r.severity || ''),
        status: String(r.status || ''),
        neighborhood: String(r.neighborhood || ''),
        priorityScore: Number(r.priorityScore || 50),
        supportCount: Number(r.supportCount || 1),
        createdAt: String(r.createdAt || ''),
      }));

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze these actual civic problem reports and generate 6 structured, explainable municipal intelligence insights covering:
1. trend (increasing/decreasing problem pattern)
2. hotspot (concentrated neighborhood cluster)
3. priority (highest-urgency actionable items)
4. impact (community safety/mobility impact)
5. department (departmental workload/routing recommendation)
6. prediction (forward-looking risk estimate — MUST set isPrediction: true and clearly frame as an estimate based on observed patterns; set isPrediction: false for all verified factual insights 1-5)

Every insight MUST cite exact report codes from the input data in relatedReportCodes and name the real neighborhoods from the input.

Reports JSON:
${JSON.stringify(compactReports)}`,
        config: {
          systemInstruction:
            'You are PulseCity AI Urban Intelligence Director. Never invent neighborhoods, report IDs, or statistics not present in the provided Reports JSON. Clearly distinguish predictive estimates from verified facts.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveBrief: { type: Type.STRING, description: '2-sentence overview of current city civic conditions' },
              insights: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    insightType: { type: Type.STRING, description: 'trend, hotspot, priority, impact, department, or prediction' },
                    title: { type: Type.STRING },
                    category: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    recommendation: { type: Type.STRING },
                    affectedNeighborhoods: { type: Type.ARRAY, items: { type: Type.STRING } },
                    relatedReportCodes: { type: Type.ARRAY, items: { type: Type.STRING } },
                    confidence: { type: Type.INTEGER },
                    isPrediction: { type: Type.BOOLEAN },
                  },
                  required: [
                    'insightType',
                    'title',
                    'category',
                    'summary',
                    'recommendation',
                    'affectedNeighborhoods',
                    'relatedReportCodes',
                    'confidence',
                    'isPrediction',
                  ],
                },
              },
            },
            required: ['executiveBrief', 'insights'],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{}').trim());
      const allowedTypes = ['trend', 'hotspot', 'priority', 'impact', 'department', 'prediction'];
      const insights = Array.isArray(raw.insights)
        ? raw.insights.slice(0, 8).map((item: Record<string, unknown>) => {
            const iType = typeof item.insightType === 'string' && allowedTypes.includes(item.insightType) ? item.insightType : 'trend';
            return {
              insightType: iType,
              title: String(item.title || 'Civic Pattern Detected').slice(0, 150),
              category: normalizeCategory(item.category),
              summary: String(item.summary || '').slice(0, 900),
              recommendation: String(item.recommendation || '').slice(0, 550),
              affectedNeighborhoods: Array.isArray(item.affectedNeighborhoods)
                ? item.affectedNeighborhoods.filter((n: unknown): n is string => typeof n === 'string').slice(0, 8)
                : [],
              relatedReportCodes: Array.isArray(item.relatedReportCodes)
                ? item.relatedReportCodes.filter((c: unknown): c is string => typeof c === 'string').slice(0, 12)
                : [],
              confidence: clampScore(item.confidence, 82),
              isPrediction: iType === 'prediction' ? true : Boolean(item.isPrediction),
            };
          })
        : [];

      res.json({
        executiveBrief: String(raw.executiveBrief || 'City intelligence synthesis completed from active civic records.').slice(0, 600),
        insights,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Semantic Duplicate Detection Assist
  app.post('/api/ai/check-duplicates', async (req, res) => {
    try {
      const { title, description, category, candidates } = req.body ?? {};
      if (typeof title !== 'string' || !Array.isArray(candidates) || candidates.length === 0) {
        return res.json({ matches: [] });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Compare this proposed civic issue against nearby existing reports and return similarity scores (0-100) for genuine duplicates or closely related reports.
Proposed Report:
Title: ${title.slice(0, 140)}
Category: ${String(category || '')}
Description: ${String(description || '').slice(0, 800)}

Nearby Existing Reports:
${JSON.stringify(candidates.slice(0, 10))}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    similarityScore: { type: Type.INTEGER },
                    reason: { type: Type.STRING },
                  },
                  required: ['id', 'similarityScore', 'reason'],
                },
              },
            },
            required: ['matches'],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{}').trim());
      const matches = Array.isArray(raw.matches)
        ? raw.matches
            .filter((m: Record<string, unknown>) => Number(m.similarityScore) >= 55)
            .map((m: Record<string, unknown>) => ({
              id: String(m.id || ''),
              similarityScore: clampScore(m.similarityScore, 60),
              reason: String(m.reason || 'Similar description and proximity').slice(0, 220),
            }))
        : [];
      res.json({ matches });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Vite integration in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PulseCity AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PulseCity AI server:', err);
  process.exit(1);
});
