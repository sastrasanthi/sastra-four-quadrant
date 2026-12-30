import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import type {
  FourQuadrantTopicContent,
  LessonPlanData,
  LessonPlanRow,
  UnitSummaryRow,
} from './src/types/course.ts';
import { exportLessonPlanDocx, exportLessonPlanXlsx } from './server/exporters/lessonPlanExporter.ts';
import {
  exportTopicDocx,
  exportTopicPdf,
  exportTopicPptx,
  exportTopicZip,
} from './server/exporters/topicContentExporter.ts';
import { parseUploadedDocument, sanitizeBaseName } from './server/fileParser.ts';
import {
  extractJsonFromText,
  extractRelevantContext,
  formatGeminiError,
  getGeminiClient,
  runWithRetry,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const app = express();
app.use(express.json({ limit: '25mb' }));

// Simple health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// 1. Parse uploaded Syllabus / Ebook (PDF, DOCX, TXT)
app.post('/api/parse-file', upload.single('file'), async (req: Request, res: Response) => {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file provided. Please select a PDF, DOCX, or TXT file.' });
      return;
    }

    const parsed = await parseUploadedDocument({
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      buffer: file.buffer,
    });

    res.json({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ...parsed,
      uploadedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to parse file.';
    res.status(400).json({ error: message });
  }
});

// --- Schemas ---
const LessonPlanRequestSchema = z.object({
  subjectName: z.string().max(200).optional().default(''),
  subjectCode: z.string().max(60).optional().default(''),
  credits: z.number().int().min(1).max(12),
  semester: z.string().max(60).optional().default(''),
  syllabusText: z.string().min(40, 'Please upload a syllabus file or paste syllabus content (at least 40 characters).').max(200000),
  syllabusFileName: z.string().max(200).optional().default('Uploaded Syllabus'),
  ebookText: z.string().max(300000).optional().default(''),
  ebookFileName: z.string().max(200).optional().default(''),
});

const TopicContentRequestSchema = z.object({
  topicId: z.string().min(1, 'Topic ID is required (e.g., 2.3).').max(30),
  subjectName: z.string().max(200).optional().default(''),
  subjectCode: z.string().max(60).optional().default(''),
  semester: z.string().max(60).optional().default(''),
  syllabusText: z.string().max(200000).optional().default(''),
  ebookText: z.string().max(400000).optional().default(''),
  sourceFiles: z.array(z.string()).optional().default([]),
  lessonPlan: z.any().optional(),
  previousInteractionId: z.string().optional(),
});

// Programmatically enforces 1 Credit = 15h (11 Theory + 2 Activity + 1 Testing + 1 Revision)
function reconcileLessonPlanHours(
  rows: LessonPlanRow[],
  credits: number
): {
  rows: LessonPlanRow[];
  unitSummary: UnitSummaryRow[];
  grandTotal: { theory: number; activity: number; testing: number; revision: number; total: number };
  corrections: string[];
} {
  const corrections: string[] = [];
  const targets = {
    theory: credits * 11,
    activity: credits * 2,
    testing: credits * 1,
    revision: credits * 1,
  };

  const normalizedRows: LessonPlanRow[] = rows.map((r, idx) => ({
    sNo: idx + 1,
    unit: String(r.unit || 'Unit 1').trim(),
    topicId: String(r.topicId || `1.${idx + 1}`).trim(),
    topic: String(r.topic || `Topic ${idx + 1}`).trim(),
    theory: Math.max(0, Math.round(Number(r.theory) || 0)),
    activity: Math.max(0, Math.round(Number(r.activity) || 0)),
    testing: Math.max(0, Math.round(Number(r.testing) || 0)),
    revision: Math.max(0, Math.round(Number(r.revision) || 0)),
    total: 0,
    learningOutcome: String(r.learningOutcome || '').trim(),
    bloomsLevel: String(r.bloomsLevel || 'Understand').trim(),
    coMapping: String(r.coMapping || 'CO1').trim(),
    teachingMethod: String(r.teachingMethod || 'Interactive Lecture').trim(),
    assessment: String(r.assessment || 'Quiz / Short Answer').trim(),
  }));

  if (normalizedRows.length === 0) {
    return {
      rows: [],
      unitSummary: [],
      grandTotal: { theory: 0, activity: 0, testing: 0, revision: 0, total: 0 },
      corrections: ['No topic rows were extracted.'],
    };
  }

  const fields: Array<'theory' | 'activity' | 'testing' | 'revision'> = [
    'theory',
    'activity',
    'testing',
    'revision',
  ];

  for (const field of fields) {
    const target = targets[field];
    let currentSum = normalizedRows.reduce((acc, r) => acc + r[field], 0);
    if (currentSum === target) continue;

    const diff = target - currentSum;
    corrections.push(
      `Adjusted ${field} hours by ${diff > 0 ? '+' : ''}${diff} hr(s) to match exact credit formula (${target} hrs required).`
    );

    if (diff > 0) {
      // Distribute extra hours evenly across rows (preferring rows with higher theory weight for theory, or unit-end rows for testing/revision)
      let remaining = diff;
      const stepIndices =
        field === 'testing' || field === 'revision'
          ? normalizedRows.map((_, i) => i).reverse()
          : normalizedRows.map((_, i) => i);
      let ptr = 0;
      while (remaining > 0) {
        const idx = stepIndices[ptr % stepIndices.length];
        normalizedRows[idx][field] += 1;
        remaining--;
        ptr++;
      }
    } else {
      // Reduce from largest rows while keeping theory >= 1 when possible
      let remaining = Math.abs(diff);
      const minFloor = field === 'theory' ? 1 : 0;
      let guard = 0;
      while (remaining > 0 && guard < 2000) {
        guard++;
        const sorted = normalizedRows
          .map((r, i) => ({ val: r[field], i }))
          .sort((a, b) => b.val - a.val);
        const candidate = sorted.find((c) => c.val > minFloor) ?? sorted.find((c) => c.val > 0);
        if (!candidate) break;
        normalizedRows[candidate.i][field] -= 1;
        remaining--;
      }
    }
  }

  // Recompute row totals
  normalizedRows.forEach((r) => {
    r.total = r.theory + r.activity + r.testing + r.revision;
  });

  // Compute unit-wise summary preserving appearance order
  const unitMap = new Map<string, UnitSummaryRow>();
  for (const r of normalizedRows) {
    const existing = unitMap.get(r.unit);
    if (existing) {
      existing.topicCount += 1;
      existing.theory += r.theory;
      existing.activity += r.activity;
      existing.testing += r.testing;
      existing.revision += r.revision;
      existing.total += r.total;
    } else {
      unitMap.set(r.unit, {
        unit: r.unit,
        topicCount: 1,
        theory: r.theory,
        activity: r.activity,
        testing: r.testing,
        revision: r.revision,
        total: r.total,
      });
    }
  }

  const grandTotal = {
    theory: normalizedRows.reduce((s, r) => s + r.theory, 0),
    activity: normalizedRows.reduce((s, r) => s + r.activity, 0),
    testing: normalizedRows.reduce((s, r) => s + r.testing, 0),
    revision: normalizedRows.reduce((s, r) => s + r.revision, 0),
    total: normalizedRows.reduce((s, r) => s + r.total, 0),
  };

  return {
    rows: normalizedRows,
    unitSummary: Array.from(unitMap.values()),
    grandTotal,
    corrections,
  };
}

// 2. Generate Lesson Plan strictly from uploaded syllabus
app.post('/api/generate/lesson-plan', async (req: Request, res: Response) => {
  try {
    const parsed = LessonPlanRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid lesson plan input.' });
      return;
    }

    const { subjectName, subjectCode, credits, semester, syllabusText, syllabusFileName, ebookText, ebookFileName } =
      parsed.data;

    const totalHours = credits * 15;
    const theoryHours = credits * 11;
    const activityHours = credits * 2;
    const testingHours = credits * 1;
    const revisionHours = credits * 1;

    const ai = getGeminiClient();

    const systemInstruction = `You are an expert university faculty member preparing an official University Lesson Plan for SASTRA Deemed University.
STRICT GROUNDING RULES:
- Use ONLY the uploaded Syllabus content (and optional reference notes provided). Do NOT hallucinate or invent external topics, external units, or unverified facts.
- Automatically extract Subject Name, Subject Code, Course Outcomes (COs), Units, and Topics directly from the syllabus text. If Subject Name, Code, or Semester are supplied by the user, prefer the user-supplied value when the syllabus lacks it.
- Enforce the EXACT Credit-to-Hour formula:
  1 Credit = 15 Hours (Theory: 11 hrs | Activities: 2 hrs | Testing: 1 hr | Revision: 1 hr).
  For ${credits} Credit(s): Total = ${totalHours} Hours (${theoryHours} Theory + ${activityHours} Activity + ${testingHours} Testing + ${revisionHours} Revision).
- Assign sequential Topic IDs (1.1, 1.2, 2.1, 2.2, 3.1, etc.) grouped cleanly by Unit (e.g., "Unit 1", "Unit 2", ...).
- Allot integer hours topic-wise so that the column sums match EXACTLY:
  Sum(Theory) = ${theoryHours}
  Sum(Activity) = ${activityHours}
  Sum(Testing) = ${testingHours}
  Sum(Revision) = ${revisionHours}
  Sum(Total) = ${totalHours}
- Ensure every row has: sNo, unit, topicId, topic, theory, activity, testing, revision, total, learningOutcome (measurable action verb aligned with Bloom's level), bloomsLevel (Remember/Understand/Apply/Analyze/Evaluate/Create), coMapping (e.g., CO1, CO2), teachingMethod, assessment.
- Before finalizing, perform an internal quality check for technical accuracy, grammar, spelling, credit-to-hour computation, and CO alignment. Record findings in qualityCheck.`;

    const prompt = [
      `Course Metadata Provided:`,
      `- Subject Name: ${subjectName || '(extract from syllabus)'}`,
      `- Subject Code: ${subjectCode || '(extract from syllabus)'}`,
      `- Credits: ${credits} (MUST equal ${totalHours} Total Hours: ${theoryHours} Theory + ${activityHours} Activity + ${testingHours} Testing + ${revisionHours} Revision)`,
      `- Semester: ${semester || '(extract from syllabus or use Not Specified)'}`,
      ``,
      `--- UPLOADED SYLLABUS (${syllabusFileName}) ---`,
      syllabusText.slice(0, 80000),
      ...(ebookText
        ? [
            ``,
            `--- REFERENCE EBOOK EXCERPT (${ebookFileName || 'Reference Material'}) ---`,
            extractRelevantContext(ebookText, ['unit', 'chapter', 'introduction', 'overview', 'contents'], 16000),
          ]
        : []),
    ].join('\n');

    const schema = {
      type: 'object',
      properties: {
        subjectName: { type: 'string' },
        subjectCode: { type: 'string' },
        semester: { type: 'string' },
        courseOutcomes: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              description: { type: 'string' },
            },
            required: ['code', 'description'],
          },
        },
        units: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              unit: { type: 'string' },
              title: { type: 'string' },
            },
            required: ['unit', 'title'],
          },
        },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              sNo: { type: 'integer' },
              unit: { type: 'string' },
              topicId: { type: 'string' },
              topic: { type: 'string' },
              theory: { type: 'integer' },
              activity: { type: 'integer' },
              testing: { type: 'integer' },
              revision: { type: 'integer' },
              total: { type: 'integer' },
              learningOutcome: { type: 'string' },
              bloomsLevel: { type: 'string' },
              coMapping: { type: 'string' },
              teachingMethod: { type: 'string' },
              assessment: { type: 'string' },
            },
            required: [
              'sNo',
              'unit',
              'topicId',
              'topic',
              'theory',
              'activity',
              'testing',
              'revision',
              'total',
              'learningOutcome',
              'bloomsLevel',
              'coMapping',
              'teachingMethod',
              'assessment',
            ],
          },
        },
        qualityCheck: {
          type: 'object',
          properties: {
            technicalAccuracy: { type: 'string' },
            grammarSpelling: { type: 'string' },
            numericComputations: { type: 'string' },
            alignmentCheck: { type: 'string' },
            correctionsApplied: { type: 'array', items: { type: 'string' } },
          },
          required: ['technicalAccuracy', 'grammarSpelling', 'numericComputations', 'alignmentCheck', 'correctionsApplied'],
        },
      },
      required: ['subjectName', 'subjectCode', 'semester', 'courseOutcomes', 'units', 'rows', 'qualityCheck'],
    };

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      })
    );

    const raw = extractJsonFromText<{
      subjectName: string;
      subjectCode: string;
      semester: string;
      courseOutcomes: { code: string; description: string }[];
      units: { unit: string; title: string }[];
      rows: LessonPlanRow[];
      qualityCheck: {
        technicalAccuracy: string;
        grammarSpelling: string;
        numericComputations: string;
        alignmentCheck: string;
        correctionsApplied: string[];
      };
    }>(interaction.output_text);

    const reconciled = reconcileLessonPlanHours(raw.rows, credits);

    const result: LessonPlanData = {
      subjectName: subjectName.trim() || raw.subjectName || 'Untitled Course',
      subjectCode: subjectCode.trim() || raw.subjectCode || 'COURSE',
      credits,
      semester: semester.trim() || raw.semester || 'N/A',
      totalHoursFormula: `${credits} Credits = ${totalHours} Hours (${theoryHours} Theory + ${activityHours} Activity + ${testingHours} Testing + ${revisionHours} Revision)`,
      courseOutcomes: raw.courseOutcomes || [],
      units: raw.units || [],
      rows: reconciled.rows,
      unitSummary: reconciled.unitSummary,
      grandTotal: reconciled.grandTotal,
      qualityCheck: {
        technicalAccuracy: raw.qualityCheck?.technicalAccuracy || 'Reviewed against uploaded syllabus terms and concepts.',
        grammarSpelling: raw.qualityCheck?.grammarSpelling || 'Checked for academic prose clarity and spelling.',
        numericComputations: `Verified exact match: ${reconciled.grandTotal.theory} Theory + ${reconciled.grandTotal.activity} Activity + ${reconciled.grandTotal.testing} Testing + ${reconciled.grandTotal.revision} Revision = ${reconciled.grandTotal.total} Hours.`,
        alignmentCheck: raw.qualityCheck?.alignmentCheck || 'All topics mapped sequentially to Unit IDs, COs, and Bloom’s taxonomy levels.',
        correctionsApplied: [...(raw.qualityCheck?.correctionsApplied || []), ...reconciled.corrections],
        verifiedAt: new Date().toISOString(),
      },
      sourceFiles: [syllabusFileName, ...(ebookFileName ? [ebookFileName] : [])].filter(Boolean),
      generatedAt: new Date().toISOString(),
    };

    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Generate Four Quadrant Content (all 9 deliverables) for a single Topic ID
app.post('/api/generate/topic-content', async (req: Request, res: Response) => {
  try {
    const parsed = TopicContentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid topic content request.' });
      return;
    }

    const {
      topicId,
      subjectName,
      subjectCode,
      semester,
      syllabusText,
      ebookText,
      sourceFiles,
      lessonPlan,
      previousInteractionId,
    } = parsed.data;

    const cleanTopicId = topicId.trim();
    const planData = lessonPlan as LessonPlanData | undefined;
    const matchedRow = planData?.rows?.find(
      (r) => r.topicId.trim().toLowerCase() === cleanTopicId.toLowerCase()
    );

    const effectiveSubject = subjectName.trim() || planData?.subjectName || 'Course Subject';
    const effectiveCode = subjectCode.trim() || planData?.subjectCode || 'COURSE';
    const effectiveSemester = semester.trim() || planData?.semester || 'N/A';

    if (!syllabusText && !ebookText && !matchedRow) {
      res.status(400).json({
        error: 'Please generate a Lesson Plan or upload Syllabus / Ebook reference materials before generating topic content.',
      });
      return;
    }

    const topicKeywords = [
      cleanTopicId,
      matchedRow?.topic || '',
      matchedRow?.learningOutcome || '',
      matchedRow?.unit || '',
    ].filter(Boolean);

    const relevantEbook = ebookText ? extractRelevantContext(ebookText, topicKeywords, 42000) : '';
    const relevantSyllabus = syllabusText ? extractRelevantContext(syllabusText, topicKeywords, 18000) : '';

    const ai = getGeminiClient();

    const systemInstruction = `You are an expert university faculty content creator specializing in Four Quadrant e-Content for SASTRA Deemed University.
STRICT GROUNDING RULES:
- Use ONLY the uploaded Syllabus, Lesson Plan, and Ebook / Reference Material content. Do NOT fabricate unverified external statistics, formulas, or unsupported facts.
- Match the EXACT Topic Name and Learning Outcomes from the Lesson Plan for Topic ID ${cleanTopicId}.
- Generate ALL 9 mandatory deliverables for this ONE topic:
  1. Detailed Topic Notes (comprehensive overview, 3-5 structured sections with keyPoints and formulasOrExamples where relevant, plus glossary).
  2. Ready-to-use PPT (9-12 well-paced slides including title slide, learning outcomes, core concepts, formulas/examples, activity, trigger questions, summary, and quick quiz cues; EVERY slide must include visualCue and rich speakerNotes).
  3. Activities (3-4 structured classroom/self-learning activities with objective, step-by-step instructions, durationMinutes, and expectedOutcome).
  4. Trigger Questions (5-6 thought-provoking inquiry questions with purpose and discussionHint).
  5. Summary + Mind Map (executive summary, key takeaways, centralNode, and 4-6 branches each with 3-5 child nodes).
  6. MCQs (EXACTLY 15 high-quality multiple-choice questions with options A, B, C, D, verified correctAnswer "A"|"B"|"C"|"D", clear explanation, bloomsLevel, and difficulty).
  7. Bloom's Taxonomy Questions (EXACTLY 12 questions — 2 per level across Remember, Understand, Apply, Analyze, Evaluate, Create — each with marks and answerOutline).
  8. Use Cases (EXACTLY 5 real-world/applied cases grounded in the topic principles with title, domain, scenario, conceptApplied, and outcome).
  9. Cheat Sheet for Exam Revision (title, coreDefinitions, categorized sections, quickFormulasOrRules, commonPitfalls).
- Also include structured metadata for Quadrant folders:
  - q1Tutorial: videoScriptOutline, audioNarrationNotes, voiceOverCueSummary, animationStoryboards
  - q3WebResources: 5-6 recommended study resource references categorized strictly among Website, YouTube, NPTEL, SWAYAM, Paper (provide descriptive searchQueryOrRef phrases rather than fabricated fake URLs!)
  - q4AssignmentPrompts: 2 structured assignment prompts with marks
- QUALITY CHECK: Before returning JSON, carefully verify technical accuracy, grammar, spelling, formulas, numeric computations, LO alignment, and DOUBLE-CHECK every single one of the 15 MCQ answer keys so the correctAnswer letter matches the explanation 100%.`;

    const promptText = [
      `Generate the complete Four Quadrant e-Content package for ONE topic:`,
      `- Topic ID: ${cleanTopicId}`,
      matchedRow
        ? `- Exact Topic Name from Lesson Plan: ${matchedRow.topic}\n- Unit: ${matchedRow.unit}\n- Exact Learning Outcome: ${matchedRow.learningOutcome}\n- Bloom's Level: ${matchedRow.bloomsLevel}\n- CO Mapping: ${matchedRow.coMapping}\n- Allotted Hours: Theory ${matchedRow.theory}h, Activity ${matchedRow.activity}h, Testing ${matchedRow.testing}h, Revision ${matchedRow.revision}h`
        : `- Note: Topic ID ${cleanTopicId} was not found in a pre-generated Lesson Plan table; locate the exact matching topic from the uploaded syllabus text and state its learning outcomes clearly.`,
      `- Subject: ${effectiveSubject} (${effectiveCode})`,
      `- Semester: ${effectiveSemester}`,
      ``,
      ...(planData?.courseOutcomes?.length
        ? [
            `--- COURSE OUTCOMES ---`,
            ...planData.courseOutcomes.map((co) => `${co.code}: ${co.description}`),
            ``,
          ]
        : []),
      ...(relevantSyllabus ? [`--- UPLOADED SYLLABUS ---`, relevantSyllabus, ``] : []),
      ...(relevantEbook ? [`--- UPLOADED EBOOK / REFERENCE EXCERPTS ---`, relevantEbook, ``] : []),
    ].join('\n');

    const schema = {
      type: 'object',
      properties: {
        topicId: { type: 'string' },
        topicName: { type: 'string' },
        unit: { type: 'string' },
        learningOutcomes: { type: 'array', items: { type: 'string' } },
        coMapping: { type: 'string' },
        bloomsLevel: { type: 'string' },
        deliverables: {
          type: 'object',
          properties: {
            detailedNotes: {
              type: 'object',
              properties: {
                overview: { type: 'string' },
                sections: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      heading: { type: 'string' },
                      content: { type: 'string' },
                      keyPoints: { type: 'array', items: { type: 'string' } },
                      formulasOrExamples: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['heading', 'content', 'keyPoints'],
                  },
                },
                glossary: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      term: { type: 'string' },
                      definition: { type: 'string' },
                    },
                    required: ['term', 'definition'],
                  },
                },
              },
              required: ['overview', 'sections', 'glossary'],
            },
            pptSlides: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  slideNumber: { type: 'integer' },
                  title: { type: 'string' },
                  subtitle: { type: 'string' },
                  bullets: { type: 'array', items: { type: 'string' } },
                  visualCue: { type: 'string' },
                  speakerNotes: { type: 'string' },
                  layoutType: {
                    type: 'string',
                    enum: ['title', 'outcomes', 'content', 'formula', 'activity', 'summary', 'assessment'],
                  },
                },
                required: ['slideNumber', 'title', 'bullets', 'visualCue', 'speakerNotes', 'layoutType'],
              },
            },
            activities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  type: { type: 'string' },
                  durationMinutes: { type: 'integer' },
                  objective: { type: 'string' },
                  instructions: { type: 'array', items: { type: 'string' } },
                  expectedOutcome: { type: 'string' },
                },
                required: ['title', 'type', 'durationMinutes', 'objective', 'instructions', 'expectedOutcome'],
              },
            },
            triggerQuestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  purpose: { type: 'string' },
                  discussionHint: { type: 'string' },
                },
                required: ['question', 'purpose', 'discussionHint'],
              },
            },
            summaryAndMindMap: {
              type: 'object',
              properties: {
                executiveSummary: { type: 'string' },
                keyTakeaways: { type: 'array', items: { type: 'string' } },
                centralNode: { type: 'string' },
                branches: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      label: { type: 'string' },
                      children: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['label', 'children'],
                  },
                },
              },
              required: ['executiveSummary', 'keyTakeaways', 'centralNode', 'branches'],
            },
            mcqs: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  number: { type: 'integer' },
                  question: { type: 'string' },
                  options: {
                    type: 'object',
                    properties: {
                      A: { type: 'string' },
                      B: { type: 'string' },
                      C: { type: 'string' },
                      D: { type: 'string' },
                    },
                    required: ['A', 'B', 'C', 'D'],
                  },
                  correctAnswer: { type: 'string', enum: ['A', 'B', 'C', 'D'] },
                  explanation: { type: 'string' },
                  bloomsLevel: { type: 'string' },
                  difficulty: { type: 'string', enum: ['Easy', 'Medium', 'Hard'] },
                },
                required: ['number', 'question', 'options', 'correctAnswer', 'explanation', 'bloomsLevel', 'difficulty'],
              },
            },
            bloomsQuestions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  number: { type: 'integer' },
                  level: {
                    type: 'string',
                    enum: ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'],
                  },
                  question: { type: 'string' },
                  marks: { type: 'integer' },
                  answerOutline: { type: 'string' },
                },
                required: ['number', 'level', 'question', 'marks', 'answerOutline'],
              },
            },
            useCases: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  number: { type: 'integer' },
                  title: { type: 'string' },
                  domain: { type: 'string' },
                  scenario: { type: 'string' },
                  conceptApplied: { type: 'string' },
                  outcome: { type: 'string' },
                },
                required: ['number', 'title', 'domain', 'scenario', 'conceptApplied', 'outcome'],
              },
            },
            cheatSheet: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                coreDefinitions: { type: 'array', items: { type: 'string' } },
                sections: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      category: { type: 'string' },
                      items: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['category', 'items'],
                  },
                },
                quickFormulasOrRules: { type: 'array', items: { type: 'string' } },
                commonPitfalls: { type: 'array', items: { type: 'string' } },
              },
              required: ['title', 'coreDefinitions', 'sections', 'quickFormulasOrRules', 'commonPitfalls'],
            },
          },
          required: [
            'detailedNotes',
            'pptSlides',
            'activities',
            'triggerQuestions',
            'summaryAndMindMap',
            'mcqs',
            'bloomsQuestions',
            'useCases',
            'cheatSheet',
          ],
        },
        quadrantIndex: {
          type: 'object',
          properties: {
            q1Tutorial: {
              type: 'object',
              properties: {
                videoScriptOutline: { type: 'array', items: { type: 'string' } },
                audioNarrationNotes: { type: 'array', items: { type: 'string' } },
                voiceOverCueSummary: { type: 'string' },
                animationStoryboards: { type: 'array', items: { type: 'string' } },
              },
              required: ['videoScriptOutline', 'audioNarrationNotes', 'voiceOverCueSummary', 'animationStoryboards'],
            },
            q3WebResources: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  category: { type: 'string', enum: ['Website', 'YouTube', 'NPTEL', 'SWAYAM', 'Paper'] },
                  description: { type: 'string' },
                  searchQueryOrRef: { type: 'string' },
                },
                required: ['label', 'category', 'description', 'searchQueryOrRef'],
              },
            },
            q4AssignmentPrompts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  instructions: { type: 'string' },
                  deliverable: { type: 'string' },
                  marks: { type: 'integer' },
                },
                required: ['title', 'instructions', 'deliverable', 'marks'],
              },
            },
          },
          required: ['q1Tutorial', 'q3WebResources', 'q4AssignmentPrompts'],
        },
        qualityCheck: {
          type: 'object',
          properties: {
            technicalAccuracy: { type: 'string' },
            grammarSpelling: { type: 'string' },
            numericComputations: { type: 'string' },
            alignmentCheck: { type: 'string' },
            mcqVerification: { type: 'string' },
            correctionsApplied: { type: 'array', items: { type: 'string' } },
          },
          required: [
            'technicalAccuracy',
            'grammarSpelling',
            'numericComputations',
            'alignmentCheck',
            'mcqVerification',
            'correctionsApplied',
          ],
        },
      },
      required: ['topicId', 'topicName', 'unit', 'learningOutcomes', 'coMapping', 'bloomsLevel', 'deliverables', 'quadrantIndex', 'qualityCheck'],
    };

    let interaction;
    try {
      interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          input: previousInteractionId
            ? `Next Topic request in the same course session. Topic ID: ${cleanTopicId}. Generate all 9 items strictly grounded in the uploaded materials.\n\n${promptText}`
            : promptText,
          previous_interaction_id: previousInteractionId || undefined,
          system_instruction: systemInstruction,
          store: true,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
        })
      );
    } catch (chainErr) {
      // Fall back to stateless call if previous_interaction_id expired
      if (previousInteractionId) {
        interaction = await runWithRetry(() =>
          ai.interactions.create({
            model: MODEL_NAME,
            input: promptText,
            system_instruction: systemInstruction,
            store: true,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema,
            },
          })
        );
      } else {
        throw chainErr;
      }
    }

    const raw = extractJsonFromText<Omit<FourQuadrantTopicContent, 'subjectName' | 'subjectCode' | 'semester' | 'fileBaseName' | 'previousInteractionId' | 'sourceFiles' | 'generatedAt'>>(
      interaction.output_text
    );

    const finalTopicName = matchedRow?.topic || raw.topicName || `Topic ${cleanTopicId}`;
    const fileBaseName = sanitizeBaseName(`${cleanTopicId}_${finalTopicName}`, `Topic_${cleanTopicId}`);

    const result: FourQuadrantTopicContent = {
      topicId: cleanTopicId,
      topicName: finalTopicName,
      unit: matchedRow?.unit || raw.unit || 'Unit 1',
      subjectName: effectiveSubject,
      subjectCode: effectiveCode,
      semester: effectiveSemester,
      learningOutcomes:
        matchedRow?.learningOutcome && (!raw.learningOutcomes || raw.learningOutcomes.length === 0)
          ? [matchedRow.learningOutcome]
          : raw.learningOutcomes || [],
      coMapping: matchedRow?.coMapping || raw.coMapping || 'CO1',
      bloomsLevel: matchedRow?.bloomsLevel || raw.bloomsLevel || 'Understand',
      fileBaseName,
      previousInteractionId: interaction.id,
      deliverables: {
        ...raw.deliverables,
        pptSlides: (raw.deliverables.pptSlides || []).map((s, idx) => ({ ...s, slideNumber: idx + 1 })),
        mcqs: (raw.deliverables.mcqs || []).map((m, idx) => ({ ...m, number: idx + 1 })),
        bloomsQuestions: (raw.deliverables.bloomsQuestions || []).map((b, idx) => ({ ...b, number: idx + 1 })),
        useCases: (raw.deliverables.useCases || []).map((u, idx) => ({ ...u, number: idx + 1 })),
      },
      quadrantIndex: raw.quadrantIndex,
      qualityCheck: {
        ...raw.qualityCheck,
        verifiedAt: new Date().toISOString(),
      },
      sourceFiles: sourceFiles.length > 0 ? sourceFiles : planData?.sourceFiles || [],
      generatedAt: new Date().toISOString(),
    };

    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 4. Document Export Endpoints
app.post('/api/export/lesson-plan/docx', async (req: Request, res: Response) => {
  try {
    const { plan, logoDataUrl } = req.body as { plan: LessonPlanData; logoDataUrl?: string };
    if (!plan || !Array.isArray(plan.rows)) {
      res.status(400).json({ error: 'Lesson plan data is required.' });
      return;
    }
    const buf = await exportLessonPlanDocx(plan, logoDataUrl);
    const fileName = `${sanitizeBaseName(`${plan.subjectCode}_Lesson_Plan`, 'Lesson_Plan')}.docx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export DOCX.' });
  }
});

app.post('/api/export/lesson-plan/xlsx', async (req: Request, res: Response) => {
  try {
    const { plan, logoDataUrl } = req.body as { plan: LessonPlanData; logoDataUrl?: string };
    if (!plan || !Array.isArray(plan.rows)) {
      res.status(400).json({ error: 'Lesson plan data is required.' });
      return;
    }
    const buf = await exportLessonPlanXlsx(plan, logoDataUrl);
    const fileName = `${sanitizeBaseName(`${plan.subjectCode}_Lesson_Plan`, 'Lesson_Plan')}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export XLSX.' });
  }
});

app.post('/api/export/topic/docx', async (req: Request, res: Response) => {
  try {
    const { content, logoDataUrl } = req.body as { content: FourQuadrantTopicContent; logoDataUrl?: string };
    if (!content?.deliverables) {
      res.status(400).json({ error: 'Topic content data is required.' });
      return;
    }
    const buf = await exportTopicDocx(content, logoDataUrl);
    const fileName = `${sanitizeBaseName(content.fileBaseName, 'Topic_Content')}.docx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export DOCX.' });
  }
});

app.post('/api/export/topic/pptx', async (req: Request, res: Response) => {
  try {
    const { content, logoDataUrl } = req.body as { content: FourQuadrantTopicContent; logoDataUrl?: string };
    if (!content?.deliverables?.pptSlides) {
      res.status(400).json({ error: 'Topic presentation slides data is required.' });
      return;
    }
    const buf = await exportTopicPptx(content, logoDataUrl);
    const fileName = `${sanitizeBaseName(content.fileBaseName, 'Topic_Slides')}.pptx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export PPTX.' });
  }
});

app.post('/api/export/topic/pdf', async (req: Request, res: Response) => {
  try {
    const { content, logoDataUrl } = req.body as { content: FourQuadrantTopicContent; logoDataUrl?: string };
    if (!content?.deliverables) {
      res.status(400).json({ error: 'Topic content data is required.' });
      return;
    }
    const buf = await exportTopicPdf(content, logoDataUrl);
    const fileName = `${sanitizeBaseName(content.fileBaseName, 'Topic_Content')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export PDF.' });
  }
});

app.post('/api/export/topic/zip', async (req: Request, res: Response) => {
  try {
    const { content, logoDataUrl } = req.body as { content: FourQuadrantTopicContent; logoDataUrl?: string };
    if (!content?.deliverables) {
      res.status(400).json({ error: 'Topic content data is required.' });
      return;
    }
    const buf = await exportTopicZip(content, logoDataUrl);
    const fileName = `${sanitizeBaseName(content.fileBaseName, 'Topic_Package')}_4Q_Package.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buf);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export ZIP.' });
  }
});

// Start Express with Vite middlewares (dev) or static dist (prod)
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SASTRA Four Quadrant e-Content Generator listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
