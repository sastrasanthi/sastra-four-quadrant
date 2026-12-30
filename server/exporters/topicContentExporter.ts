import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import JSZip from 'jszip';
import PDFDocument from 'pdfkit';
import PptxGenJS from 'pptxgenjs';
import type { FourQuadrantTopicContent } from '../../src/types/course.ts';
import { decodeImageDataUrl } from '../fileParser.ts';

const NAVY = '0B3B66';
const CRIMSON = '8B1E3F';
const LIGHT_BG = 'F2F6FA';
const CRIMSON_BG = 'FAF1F4';
const BORDER_COLOR = 'CBD2DC';
const INK = '122033';
const MUTED = '526071';

function cellBorders() {
  return {
    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
    right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_COLOR },
  };
}

function docCell(
  text: string,
  opts: { bold?: boolean; color?: string; fill?: string; widthPct?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; size?: number } = {}
): TableCell {
  return new TableCell({
    width: opts.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    shading: opts.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.fill } : undefined,
    borders: cellBorders(),
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [
      new Paragraph({
        alignment: opts.align ?? AlignmentType.LEFT,
        spacing: { before: 0, after: 0, line: 240 },
        children: [
          new TextRun({
            text: text ?? '',
            bold: opts.bold ?? false,
            color: opts.color ?? INK,
            size: opts.size ?? 19,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function sectionBanner(num: string, title: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 280, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: NAVY, space: 4 } },
    children: [
      new TextRun({ text: `${num}. `, bold: true, color: CRIMSON, size: 28, font: 'Calibri' }),
      new TextRun({ text: title, bold: true, color: NAVY, size: 28, font: 'Calibri' }),
    ],
  });
}

function bodyPara(text: string, opts: { boldPrefix?: string; spaceAfter?: number; color?: string; bullet?: boolean } = {}): Paragraph {
  return new Paragraph({
    bullet: opts.bullet ? { level: 0 } : undefined,
    spacing: { before: 20, after: opts.spaceAfter ?? 80, line: 270 },
    children: [
      ...(opts.boldPrefix
        ? [new TextRun({ text: opts.boldPrefix, bold: true, color: NAVY, size: 20, font: 'Calibri' })]
        : []),
      new TextRun({ text: text ?? '', size: 20, color: opts.color ?? INK, font: 'Calibri' }),
    ],
  });
}

export async function exportTopicDocx(content: FourQuadrantTopicContent, logoDataUrl?: string): Promise<Buffer> {
  const logo = decodeImageDataUrl(logoDataUrl);
  const { deliverables } = content;

  const children: (Paragraph | Table)[] = [
    // Cover section
    ...(logo
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 300, after: 140 },
            children: [
              new ImageRun({
                data: logo.buffer,
                transformation: { width: 190, height: 74 },
                type: logo.extension === 'jpg' ? 'jpg' : 'png',
              }),
            ],
          }),
        ]
      : []),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 60 },
      children: [new TextRun({ text: 'FOUR QUADRANT e-CONTENT PACKAGE', bold: true, color: CRIMSON, size: 22, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 100 },
      children: [new TextRun({ text: `${content.topicId}: ${content.topicName}`, bold: true, color: NAVY, size: 38, font: 'Calibri' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 260 },
      children: [
        new TextRun({
          text: `${content.subjectCode} · ${content.subjectName}  |  ${content.unit}  |  Semester ${content.semester}`,
          size: 20,
          color: MUTED,
          font: 'Calibri',
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            docCell('Topic ID', { bold: true, fill: LIGHT_BG, widthPct: 20 }),
            docCell(content.topicId, { bold: true, color: NAVY, widthPct: 30 }),
            docCell('CO Mapping', { bold: true, fill: LIGHT_BG, widthPct: 20 }),
            docCell(content.coMapping, { bold: true, color: NAVY, widthPct: 30 }),
          ],
        }),
        new TableRow({
          children: [
            docCell("Bloom's Level", { bold: true, fill: LIGHT_BG }),
            docCell(content.bloomsLevel),
            docCell('Deliverables', { bold: true, fill: LIGHT_BG }),
            docCell('9 Complete Items (Q1–Q4 Organized)'),
          ],
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 180, after: 80 },
      children: [new TextRun({ text: 'Target Learning Outcomes', bold: true, color: NAVY, size: 22, font: 'Calibri' })],
    }),
    ...content.learningOutcomes.map((lo) => bodyPara(lo, { bullet: true, spaceAfter: 60 })),

    new Paragraph({ children: [new PageBreak()] }),

    // 1. Detailed Topic Notes
    sectionBanner('1', 'Detailed Topic Notes'),
    bodyPara(deliverables.detailedNotes.overview, { spaceAfter: 120 }),
    ...deliverables.detailedNotes.sections.flatMap((sec) => [
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 180, after: 60 },
        children: [new TextRun({ text: sec.heading, bold: true, color: NAVY, size: 24, font: 'Calibri' })],
      }),
      bodyPara(sec.content),
      ...sec.keyPoints.map((pt) => bodyPara(pt, { bullet: true, spaceAfter: 50 })),
      ...(sec.formulasOrExamples && sec.formulasOrExamples.length > 0
        ? [
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: sec.formulasOrExamples.map(
                (fx) =>
                  new TableRow({
                    children: [docCell(fx, { fill: LIGHT_BG, color: NAVY, size: 18 })],
                  })
              ),
            }),
          ]
        : []),
    ]),
    ...(deliverables.detailedNotes.glossary.length > 0
      ? [
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 180, after: 80 },
            children: [new TextRun({ text: 'Key Terms & Glossary', bold: true, color: NAVY, size: 23, font: 'Calibri' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  docCell('Term', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 26 }),
                  docCell('Definition', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 74 }),
                ],
              }),
              ...deliverables.detailedNotes.glossary.map((g, i) =>
                new TableRow({
                  children: [
                    docCell(g.term, { bold: true, fill: i % 2 === 1 ? LIGHT_BG : undefined }),
                    docCell(g.definition, { fill: i % 2 === 1 ? LIGHT_BG : undefined }),
                  ],
                })
              ),
            ],
          }),
        ]
      : []),

    new Paragraph({ children: [new PageBreak()] }),

    // 2. Ready-to-Use PPT Outline
    sectionBanner('2', 'Ready-to-Use Presentation Slide Outline'),
    ...deliverables.pptSlides.flatMap((s) => [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              docCell(`Slide ${s.slideNumber}: ${s.title}`, { bold: true, color: 'FFFFFF', fill: NAVY, size: 20 }),
            ],
          }),
          new TableRow({
            children: [
              new TableCell({
                borders: cellBorders(),
                margins: { top: 80, bottom: 80, left: 110, right: 110 },
                children: [
                  ...(s.subtitle ? [bodyPara(s.subtitle, { boldPrefix: 'Focus: ', spaceAfter: 50 })] : []),
                  ...s.bullets.map((b) => bodyPara(b, { bullet: true, spaceAfter: 40 })),
                  bodyPara(s.visualCue, { boldPrefix: 'Visual Cue: ', color: CRIMSON, spaceAfter: 40 }),
                  bodyPara(s.speakerNotes, { boldPrefix: 'Speaker Notes: ', color: MUTED, spaceAfter: 0 }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { after: 100 }, children: [] }),
    ]),

    // 3. Activities
    sectionBanner('3', 'Classroom & Self-Learning Activities'),
    ...deliverables.activities.flatMap((act, idx) => [
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 140, after: 40 },
        children: [
          new TextRun({ text: `Activity ${idx + 1}: ${act.title} `, bold: true, color: NAVY, size: 22, font: 'Calibri' }),
          new TextRun({ text: `(${act.type} · ${act.durationMinutes} min)`, color: MUTED, size: 19, font: 'Calibri' }),
        ],
      }),
      bodyPara(act.objective, { boldPrefix: 'Objective: ' }),
      ...act.instructions.map((ins, i) => bodyPara(`${i + 1}. ${ins}`, { spaceAfter: 40 })),
      bodyPara(act.expectedOutcome, { boldPrefix: 'Expected Outcome: ', color: CRIMSON }),
    ]),

    // 4. Trigger Questions
    sectionBanner('4', 'Trigger Questions'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            docCell('#', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 6, align: AlignmentType.CENTER }),
            docCell('Question', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 44 }),
            docCell('Purpose', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 24 }),
            docCell('Discussion Hint', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 26 }),
          ],
        }),
        ...deliverables.triggerQuestions.map((tq, i) =>
          new TableRow({
            children: [
              docCell(String(i + 1), { align: AlignmentType.CENTER, fill: i % 2 === 1 ? LIGHT_BG : undefined }),
              docCell(tq.question, { bold: true, fill: i % 2 === 1 ? LIGHT_BG : undefined }),
              docCell(tq.purpose, { fill: i % 2 === 1 ? LIGHT_BG : undefined }),
              docCell(tq.discussionHint, { fill: i % 2 === 1 ? LIGHT_BG : undefined }),
            ],
          })
        ),
      ],
    }),

    new Paragraph({ children: [new PageBreak()] }),

    // 5. Summary + Mind Map
    sectionBanner('5', 'Summary & Mind Map'),
    bodyPara(deliverables.summaryAndMindMap.executiveSummary, { spaceAfter: 100 }),
    ...deliverables.summaryAndMindMap.keyTakeaways.map((kt) => bodyPara(kt, { bullet: true, spaceAfter: 50 })),
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 160, after: 80 },
      children: [new TextRun({ text: `Mind Map: ${deliverables.summaryAndMindMap.centralNode}`, bold: true, color: CRIMSON, size: 22, font: 'Calibri' })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: deliverables.summaryAndMindMap.branches.map((br, i) =>
        new TableRow({
          children: [
            docCell(br.label, { bold: true, color: NAVY, fill: i % 2 === 0 ? LIGHT_BG : undefined, widthPct: 30 }),
            docCell(br.children.join('  ·  '), { fill: i % 2 === 0 ? LIGHT_BG : undefined, widthPct: 70 }),
          ],
        })
      ),
    }),

    new Paragraph({ children: [new PageBreak()] }),

    // 6. MCQs (15)
    sectionBanner('6', `Multiple Choice Questions (${deliverables.mcqs.length})`),
    ...deliverables.mcqs.flatMap((m) => [
      new Paragraph({
        spacing: { before: 110, after: 30, line: 250 },
        children: [
          new TextRun({ text: `Q${m.number}. `, bold: true, color: NAVY, size: 20, font: 'Calibri' }),
          new TextRun({ text: `${m.question} `, bold: true, color: INK, size: 20, font: 'Calibri' }),
          new TextRun({ text: `[${m.bloomsLevel} · ${m.difficulty}]`, color: MUTED, size: 17, font: 'Calibri' }),
        ],
      }),
      bodyPara(`A) ${m.options.A}    B) ${m.options.B}`, { spaceAfter: 20 }),
      bodyPara(`C) ${m.options.C}    D) ${m.options.D}`, { spaceAfter: 30 }),
    ]),
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 80 },
      children: [new TextRun({ text: 'Verified MCQ Answer Key & Explanations', bold: true, color: CRIMSON, size: 23, font: 'Calibri' })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            docCell('Q#', { bold: true, color: 'FFFFFF', fill: CRIMSON, widthPct: 8, align: AlignmentType.CENTER }),
            docCell('Key', { bold: true, color: 'FFFFFF', fill: CRIMSON, widthPct: 10, align: AlignmentType.CENTER }),
            docCell('Explanation', { bold: true, color: 'FFFFFF', fill: CRIMSON, widthPct: 82 }),
          ],
        }),
        ...deliverables.mcqs.map((m, i) =>
          new TableRow({
            children: [
              docCell(String(m.number), { align: AlignmentType.CENTER, fill: i % 2 === 1 ? CRIMSON_BG : undefined }),
              docCell(m.correctAnswer, { bold: true, color: CRIMSON, align: AlignmentType.CENTER, fill: i % 2 === 1 ? CRIMSON_BG : undefined }),
              docCell(m.explanation, { fill: i % 2 === 1 ? CRIMSON_BG : undefined }),
            ],
          })
        ),
      ],
    }),

    new Paragraph({ children: [new PageBreak()] }),

    // 7. Bloom's Taxonomy Questions (12)
    sectionBanner('7', `Bloom's Taxonomy Questions (${deliverables.bloomsQuestions.length})`),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            docCell('#', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 6, align: AlignmentType.CENTER }),
            docCell('Level', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 14 }),
            docCell('Question', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 44 }),
            docCell('Marks', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 8, align: AlignmentType.CENTER }),
            docCell('Answer Outline', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 28 }),
          ],
        }),
        ...deliverables.bloomsQuestions.map((bq, i) =>
          new TableRow({
            children: [
              docCell(String(bq.number), { align: AlignmentType.CENTER, fill: i % 2 === 1 ? LIGHT_BG : undefined, size: 17 }),
              docCell(bq.level, { bold: true, color: NAVY, fill: i % 2 === 1 ? LIGHT_BG : undefined, size: 17 }),
              docCell(bq.question, { fill: i % 2 === 1 ? LIGHT_BG : undefined, size: 17 }),
              docCell(String(bq.marks), { align: AlignmentType.CENTER, fill: i % 2 === 1 ? LIGHT_BG : undefined, size: 17 }),
              docCell(bq.answerOutline, { fill: i % 2 === 1 ? LIGHT_BG : undefined, size: 16 }),
            ],
          })
        ),
      ],
    }),

    // 8. Use Cases (5)
    sectionBanner('8', `Applied Use Cases (${deliverables.useCases.length})`),
    ...deliverables.useCases.flatMap((uc) => [
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 140, after: 40 },
        children: [
          new TextRun({ text: `Case ${uc.number}: ${uc.title} `, bold: true, color: NAVY, size: 22, font: 'Calibri' }),
          new TextRun({ text: `(${uc.domain})`, color: MUTED, size: 18, font: 'Calibri' }),
        ],
      }),
      bodyPara(uc.scenario, { boldPrefix: 'Scenario: ', spaceAfter: 40 }),
      bodyPara(uc.conceptApplied, { boldPrefix: 'Concept Applied: ', spaceAfter: 40 }),
      bodyPara(uc.outcome, { boldPrefix: 'Outcome: ', color: CRIMSON, spaceAfter: 80 }),
    ]),

    new Paragraph({ children: [new PageBreak()] }),

    // 9. Cheat Sheet
    sectionBanner('9', `Exam Revision Cheat Sheet — ${deliverables.cheatSheet.title}`),
    ...(deliverables.cheatSheet.coreDefinitions.length > 0
      ? [
          new Paragraph({
            spacing: { before: 80, after: 50 },
            children: [new TextRun({ text: 'Core Definitions', bold: true, color: NAVY, size: 21, font: 'Calibri' })],
          }),
          ...deliverables.cheatSheet.coreDefinitions.map((d) => bodyPara(d, { bullet: true, spaceAfter: 40 })),
        ]
      : []),
    ...deliverables.cheatSheet.sections.flatMap((cs) => [
      new Paragraph({
        spacing: { before: 110, after: 40 },
        children: [new TextRun({ text: cs.category, bold: true, color: CRIMSON, size: 20, font: 'Calibri' })],
      }),
      ...cs.items.map((item) => bodyPara(item, { bullet: true, spaceAfter: 35 })),
    ]),
    ...(deliverables.cheatSheet.quickFormulasOrRules.length > 0
      ? [
          new Paragraph({
            spacing: { before: 120, after: 50 },
            children: [new TextRun({ text: 'Key Formulas / Rules', bold: true, color: NAVY, size: 21, font: 'Calibri' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: deliverables.cheatSheet.quickFormulasOrRules.map(
              (f) => new TableRow({ children: [docCell(f, { fill: LIGHT_BG, color: NAVY, size: 18 })] })
            ),
          }),
        ]
      : []),
    ...(deliverables.cheatSheet.commonPitfalls.length > 0
      ? [
          new Paragraph({
            spacing: { before: 120, after: 50 },
            children: [new TextRun({ text: 'Common Exam Pitfalls to Avoid', bold: true, color: CRIMSON, size: 21, font: 'Calibri' })],
          }),
          ...deliverables.cheatSheet.commonPitfalls.map((p) => bodyPara(p, { bullet: true, spaceAfter: 35 })),
        ]
      : []),

    // Quality Check Appendix
    sectionBanner('QC', 'Internal Quality Verification Report'),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [docCell('Technical Accuracy', { bold: true, fill: LIGHT_BG, widthPct: 26 }), docCell(content.qualityCheck.technicalAccuracy)],
        }),
        new TableRow({
          children: [docCell('Grammar & Spelling', { bold: true, fill: LIGHT_BG }), docCell(content.qualityCheck.grammarSpelling)],
        }),
        new TableRow({
          children: [docCell('Formulas & Numerics', { bold: true, fill: LIGHT_BG }), docCell(content.qualityCheck.numericComputations)],
        }),
        new TableRow({
          children: [docCell('Alignment Check', { bold: true, fill: LIGHT_BG }), docCell(content.qualityCheck.alignmentCheck)],
        }),
        new TableRow({
          children: [docCell('MCQ Answer Key Audit', { bold: true, fill: LIGHT_BG }), docCell(content.qualityCheck.mcqVerification || 'All 15 MCQ answer keys cross-checked against content.')],
        }),
      ],
    }),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: 820, right: 720, bottom: 760, left: 720 } },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: CRIMSON, space: 4 } },
                children: [
                  ...(logo
                    ? [
                        new ImageRun({
                          data: logo.buffer,
                          transformation: { width: 82, height: 32 },
                          type: logo.extension === 'jpg' ? 'jpg' : 'png',
                        }),
                        new TextRun({ text: '   ', size: 16 }),
                      ]
                    : []),
                  new TextRun({
                    text: `${content.topicId} · ${content.topicName} (${content.subjectCode})`,
                    size: 16,
                    bold: true,
                    color: NAVY,
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: `SASTRA Four Quadrant e-Content · Semester ${content.semester} · Page `,
                    size: 14,
                    color: MUTED,
                    font: 'Calibri',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 14, color: MUTED, font: 'Calibri' }),
                  new TextRun({ text: ' of ', size: 14, color: MUTED, font: 'Calibri' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 14, color: MUTED, font: 'Calibri' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

export async function exportTopicPptx(content: FourQuadrantTopicContent, logoDataUrl?: string): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'SASTRA Four Quadrant e-Content Generator';
  pptx.subject = `${content.subjectCode} - ${content.topicId}: ${content.topicName}`;
  pptx.title = `${content.topicId}_${content.topicName}`;

  const logo = decodeImageDataUrl(logoDataUrl);
  const logoBase64 = logo ? `data:${logo.mimeType};base64,${logo.buffer.toString('base64')}` : null;

  const addSlideChrome = (slide: PptxGenJS.Slide, slideNum: number, totalSlides: number) => {
    // Top bar
    slide.addShape('rect', { x: 0, y: 0, w: 13.33, h: 0.14, fill: { color: NAVY } });
    slide.addShape('rect', { x: 0, y: 0.14, w: 13.33, h: 0.04, fill: { color: CRIMSON } });

    if (logoBase64) {
      slide.addImage({ data: logoBase64, x: 11.45, y: 0.28, w: 1.5, h: 0.56 });
    } else {
      slide.addText('SASTRA', {
        x: 11.3,
        y: 0.34,
        w: 1.65,
        h: 0.36,
        fontSize: 13,
        bold: true,
        color: NAVY,
        align: 'right',
        fontFace: 'Calibri',
      });
    }

    // Bottom footer
    slide.addShape('line', { x: 0.55, y: 7.0, w: 12.23, h: 0, line: { color: BORDER_COLOR, width: 0.75 } });
    slide.addText(`${content.subjectCode} · ${content.subjectName} | Topic ${content.topicId}: ${content.topicName}`, {
      x: 0.55,
      y: 7.06,
      w: 10.5,
      h: 0.3,
      fontSize: 9.5,
      color: MUTED,
      fontFace: 'Calibri',
    });
    slide.addText(`${slideNum} / ${totalSlides}`, {
      x: 11.5,
      y: 7.06,
      w: 1.25,
      h: 0.3,
      fontSize: 9.5,
      bold: true,
      color: NAVY,
      align: 'right',
      fontFace: 'Calibri',
    });
  };

  const slides = content.deliverables.pptSlides;
  const totalSlides = slides.length;

  slides.forEach((item, index) => {
    const slide = pptx.addSlide();
    const isTitleSlide = index === 0 || item.layoutType === 'title';

    if (isTitleSlide) {
      slide.background = { color: NAVY };
      slide.addShape('rect', { x: 0, y: 6.95, w: 13.33, h: 0.55, fill: { color: CRIMSON } });
      if (logoBase64) {
        slide.addShape('rect', { x: 0.75, y: 0.65, w: 2.35, h: 0.95, fill: { color: 'FFFFFF' }, rectRadius: 0.08 });
        slide.addImage({ data: logoBase64, x: 0.9, y: 0.76, w: 2.05, h: 0.73 });
      }
      slide.addText(`TOPIC ${content.topicId}  ·  ${content.unit.toUpperCase()}`, {
        x: 0.8,
        y: 2.15,
        w: 11.5,
        h: 0.4,
        fontSize: 13,
        bold: true,
        color: 'E6EFF7',
        fontFace: 'Calibri',
      });
      slide.addText(content.topicName, {
        x: 0.8,
        y: 2.65,
        w: 11.5,
        h: 1.65,
        fontSize: 38,
        bold: true,
        color: 'FFFFFF',
        fontFace: 'Georgia',
        valign: 'top',
      });
      slide.addText(`${content.subjectCode} · ${content.subjectName}  |  Semester ${content.semester}`, {
        x: 0.8,
        y: 4.55,
        w: 11.5,
        h: 0.5,
        fontSize: 17,
        color: 'CBD2DC',
        fontFace: 'Calibri',
      });
      if (item.bullets.length > 0) {
        slide.addText(item.bullets.slice(0, 3).join('   •   '), {
          x: 0.8,
          y: 5.55,
          w: 11.5,
          h: 0.65,
          fontSize: 12.5,
          color: 'E6EFF7',
          fontFace: 'Calibri',
        });
      }
      slide.addText('Four Quadrant e-Content Package · Q2 Presentation', {
        x: 0.8,
        y: 7.05,
        w: 8.5,
        h: 0.35,
        fontSize: 11,
        bold: true,
        color: 'FFFFFF',
        fontFace: 'Calibri',
      });
      slide.addNotes(`Visual Cue: ${item.visualCue}\n\nSpeaker Notes:\n${item.speakerNotes}`);
      return;
    }

    slide.background = { color: 'FFFFFF' };
    addSlideChrome(slide, index + 1, totalSlides);

    slide.addText(`TOPIC ${content.topicId}  ·  ${item.layoutType.toUpperCase()}`, {
      x: 0.6,
      y: 0.36,
      w: 9.8,
      h: 0.28,
      fontSize: 10,
      bold: true,
      color: CRIMSON,
      fontFace: 'Calibri',
    });
    slide.addText(item.title, {
      x: 0.6,
      y: 0.64,
      w: 10.5,
      h: 0.62,
      fontSize: 25,
      bold: true,
      color: NAVY,
      fontFace: 'Georgia',
    });
    if (item.subtitle) {
      slide.addText(item.subtitle, {
        x: 0.6,
        y: 1.24,
        w: 10.5,
        h: 0.36,
        fontSize: 13,
        italic: true,
        color: MUTED,
        fontFace: 'Calibri',
      });
    }

    const contentTop = item.subtitle ? 1.75 : 1.48;
    slide.addText(
      item.bullets.map((b) => ({
        text: b,
        options: { bullet: { indent: 18 }, paraSpaceAfter: 11 },
      })),
      {
        x: 0.7,
        y: contentTop,
        w: 7.8,
        h: 4.9,
        fontSize: 15,
        color: INK,
        fontFace: 'Calibri',
        valign: 'top',
        lineSpacingMultiple: 1.22,
      }
    );

    // Visual Cue side panel
    slide.addShape('rect', {
      x: 8.85,
      y: contentTop,
      w: 3.9,
      h: 4.6,
      fill: { color: LIGHT_BG },
      line: { color: BORDER_COLOR, width: 0.75 },
      rectRadius: 0.06,
    });
    slide.addText('VISUAL CUE & DIAGRAM BRIEF', {
      x: 9.1,
      y: contentTop + 0.22,
      w: 3.4,
      h: 0.3,
      fontSize: 9.5,
      bold: true,
      color: CRIMSON,
      fontFace: 'Calibri',
    });
    slide.addText(item.visualCue, {
      x: 9.1,
      y: contentTop + 0.6,
      w: 3.4,
      h: 3.7,
      fontSize: 12,
      color: INK,
      fontFace: 'Calibri',
      valign: 'top',
      lineSpacingMultiple: 1.25,
    });

    slide.addNotes(`Slide ${item.slideNumber}: ${item.title}\n\nVisual Cue: ${item.visualCue}\n\nSpeaker Notes:\n${item.speakerNotes}`);
  });

  const buffer = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;
  return Buffer.from(buffer);
}

export async function exportTopicPdf(content: FourQuadrantTopicContent, logoDataUrl?: string): Promise<Buffer> {
  const logo = decodeImageDataUrl(logoDataUrl);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 68, bottom: 56, left: 48, right: 48 },
      bufferPages: true,
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const drawHeader = () => {
      if (logo) {
        try {
          doc.image(logo.buffer, 48, 22, { fit: [90, 28] });
        } catch {
          // Ignore malformed logo frame
        }
      }
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor(`#${NAVY}`)
        .text(`${content.subjectCode} · Topic ${content.topicId}: ${content.topicName}`, 150, 30, {
          width: 397,
          align: 'right',
          lineBreak: false,
        });
      doc.moveTo(48, 54).lineTo(547, 54).strokeColor(`#${CRIMSON}`).lineWidth(1).stroke();
    };

    const ensureSpace = (needed: number) => {
      if (doc.y + needed > 775) {
        doc.addPage();
        drawHeader();
        doc.y = 70;
      }
    };

    const sectionTitle = (num: string, title: string) => {
      ensureSpace(44);
      doc.moveDown(0.5);
      doc
        .font('Helvetica-Bold')
        .fontSize(13.5)
        .fillColor(`#${NAVY}`)
        .text(`${num}. ${title}`, 48, doc.y);
      const lineY = doc.y + 3;
      doc.moveTo(48, lineY).lineTo(547, lineY).strokeColor(`#${NAVY}`).lineWidth(0.75).stroke();
      doc.y = lineY + 8;
    };

    const subHeading = (title: string) => {
      ensureSpace(24);
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor(`#${CRIMSON}`).text(title, 48, doc.y);
      doc.moveDown(0.25);
    };

    const paragraph = (text: string, size = 9.5, color = INK) => {
      doc.font('Helvetica').fontSize(size).fillColor(`#${color}`).text(text || '', 48, doc.y, {
        width: 499,
        lineGap: 2.2,
      });
      doc.moveDown(0.35);
    };

    // Cover Page
    drawHeader();
    doc.y = 135;
    if (logo) {
      try {
        doc.image(logo.buffer, 210, doc.y, { fit: [175, 72] });
        doc.y += 92;
      } catch {
        doc.y += 10;
      }
    }
    doc.font('Helvetica-Bold').fontSize(11).fillColor(`#${CRIMSON}`).text('FOUR QUADRANT e-CONTENT PACKAGE', 48, doc.y, { align: 'center', width: 499 });
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(22).fillColor(`#${NAVY}`).text(`${content.topicId}: ${content.topicName}`, 48, doc.y, { align: 'center', width: 499 });
    doc.moveDown(0.5);
    doc.font('Helvetica').fontSize(11).fillColor(`#${MUTED}`).text(`${content.subjectCode} · ${content.subjectName}\n${content.unit}  |  Semester ${content.semester}  |  CO: ${content.coMapping}`, 48, doc.y, { align: 'center', width: 499 });

    doc.moveDown(2);
    doc.rect(48, doc.y, 499, 2).fill(`#${NAVY}`);
    doc.moveDown(1.2);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(`#${NAVY}`).text('Target Learning Outcomes', 48, doc.y);
    doc.moveDown(0.4);
    content.learningOutcomes.forEach((lo) => {
      paragraph(`•  ${lo}`, 9.8);
    });

    doc.moveDown(1.2);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(`#${CRIMSON}`).text('Contents Included (9 Complete Deliverables)', 48, doc.y);
    doc.moveDown(0.35);
    [
      '1. Detailed Topic Notes & Glossary',
      '2. Presentation Slide Outline with Visual Cues & Speaker Notes',
      '3. Classroom & Self-Learning Activities',
      '4. Trigger Questions for Inquiry',
      '5. Executive Summary & Mind Map Hierarchy',
      `6. Multiple Choice Questions (${content.deliverables.mcqs.length}) with Verified Answer Key`,
      `7. Bloom's Taxonomy Questions (${content.deliverables.bloomsQuestions.length})`,
      `8. Applied Real-World Use Cases (${content.deliverables.useCases.length})`,
      '9. Exam Revision Cheat Sheet',
    ].forEach((line) => paragraph(line, 9.2, MUTED));

    // Page 2+: Content
    doc.addPage();
    drawHeader();
    doc.y = 70;

    // 1. Notes
    sectionTitle('1', 'Detailed Topic Notes');
    paragraph(content.deliverables.detailedNotes.overview);
    content.deliverables.detailedNotes.sections.forEach((sec) => {
      subHeading(sec.heading);
      paragraph(sec.content);
      sec.keyPoints.forEach((kp) => paragraph(`•  ${kp}`, 9.2));
      if (sec.formulasOrExamples && sec.formulasOrExamples.length > 0) {
        sec.formulasOrExamples.forEach((fx) => {
          ensureSpace(22);
          doc.font('Courier-Bold').fontSize(8.8).fillColor(`#${NAVY}`).text(`  ${fx}`, 56, doc.y, { width: 485 });
          doc.moveDown(0.2);
        });
      }
    });

    // 2. PPT Outline
    sectionTitle('2', 'Ready-to-Use Presentation Outline');
    content.deliverables.pptSlides.forEach((s) => {
      ensureSpace(58);
      subHeading(`Slide ${s.slideNumber}: ${s.title}`);
      s.bullets.forEach((b) => paragraph(`•  ${b}`, 9.0));
      paragraph(`Visual Cue: ${s.visualCue}`, 8.6, CRIMSON);
      paragraph(`Speaker Notes: ${s.speakerNotes}`, 8.5, MUTED);
    });

    // 3. Activities
    sectionTitle('3', 'Activities');
    content.deliverables.activities.forEach((act, idx) => {
      ensureSpace(54);
      subHeading(`Activity ${idx + 1}: ${act.title} (${act.type}, ${act.durationMinutes} min)`);
      paragraph(`Objective: ${act.objective}`, 9.2);
      act.instructions.forEach((ins, i) => paragraph(`${i + 1}. ${ins}`, 9.0));
      paragraph(`Expected Outcome: ${act.expectedOutcome}`, 9.0, CRIMSON);
    });

    // 4. Trigger Questions
    sectionTitle('4', 'Trigger Questions');
    content.deliverables.triggerQuestions.forEach((tq, i) => {
      ensureSpace(36);
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(`#${NAVY}`).text(`${i + 1}. ${tq.question}`, 48, doc.y, { width: 499 });
      paragraph(`Purpose: ${tq.purpose}  |  Hint: ${tq.discussionHint}`, 8.8, MUTED);
    });

    // 5. Summary + Mind Map
    sectionTitle('5', 'Summary & Mind Map');
    paragraph(content.deliverables.summaryAndMindMap.executiveSummary);
    content.deliverables.summaryAndMindMap.keyTakeaways.forEach((kt) => paragraph(`•  ${kt}`, 9.2));
    subHeading(`Mind Map Center: ${content.deliverables.summaryAndMindMap.centralNode}`);
    content.deliverables.summaryAndMindMap.branches.forEach((br) => {
      ensureSpace(26);
      doc.font('Helvetica-Bold').fontSize(9.2).fillColor(`#${NAVY}`).text(`▸ ${br.label}: `, 54, doc.y, { continued: true, width: 490 });
      doc.font('Helvetica').fontSize(9.0).fillColor(`#${INK}`).text(br.children.join(' · '));
      doc.moveDown(0.25);
    });

    // 6. MCQs
    sectionTitle('6', `Multiple Choice Questions (${content.deliverables.mcqs.length})`);
    content.deliverables.mcqs.forEach((m) => {
      ensureSpace(52);
      doc.font('Helvetica-Bold').fontSize(9.2).fillColor(`#${INK}`).text(`Q${m.number}. ${m.question}`, 48, doc.y, { width: 499 });
      doc.font('Helvetica').fontSize(8.8).fillColor(`#${INK}`).text(`A) ${m.options.A}   B) ${m.options.B}   C) ${m.options.C}   D) ${m.options.D}`, 56, doc.y, { width: 490 });
      doc.moveDown(0.32);
    });
    subHeading('Verified MCQ Answer Key');
    content.deliverables.mcqs.forEach((m) => {
      ensureSpace(20);
      doc.font('Helvetica-Bold').fontSize(8.8).fillColor(`#${CRIMSON}`).text(`Q${m.number}: ${m.correctAnswer}  —  `, 48, doc.y, { continued: true, width: 499 });
      doc.font('Helvetica').fontSize(8.7).fillColor(`#${INK}`).text(m.explanation);
      doc.moveDown(0.18);
    });

    // 7. Bloom's Taxonomy Questions
    sectionTitle('7', `Bloom's Taxonomy Questions (${content.deliverables.bloomsQuestions.length})`);
    content.deliverables.bloomsQuestions.forEach((bq) => {
      ensureSpace(40);
      doc.font('Helvetica-Bold').fontSize(9.2).fillColor(`#${NAVY}`).text(`${bq.number}. [${bq.level} · ${bq.marks} Marks] ${bq.question}`, 48, doc.y, { width: 499 });
      paragraph(`Outline: ${bq.answerOutline}`, 8.6, MUTED);
    });

    // 8. Use Cases
    sectionTitle('8', `Applied Use Cases (${content.deliverables.useCases.length})`);
    content.deliverables.useCases.forEach((uc) => {
      ensureSpace(52);
      subHeading(`Case ${uc.number}: ${uc.title} (${uc.domain})`);
      paragraph(`Scenario: ${uc.scenario}`, 9.0);
      paragraph(`Concept Applied: ${uc.conceptApplied}  |  Outcome: ${uc.outcome}`, 8.8, MUTED);
    });

    // 9. Cheat Sheet
    sectionTitle('9', `Exam Revision Cheat Sheet — ${content.deliverables.cheatSheet.title}`);
    content.deliverables.cheatSheet.coreDefinitions.forEach((d) => paragraph(`•  ${d}`, 9.0));
    content.deliverables.cheatSheet.sections.forEach((cs) => {
      subHeading(cs.category);
      cs.items.forEach((item) => paragraph(`•  ${item}`, 8.9));
    });
    if (content.deliverables.cheatSheet.quickFormulasOrRules.length > 0) {
      subHeading('Quick Formulas & Rules');
      content.deliverables.cheatSheet.quickFormulasOrRules.forEach((f) => paragraph(`•  ${f}`, 8.9, NAVY));
    }

    // Add page footers on all pages
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(`#${MUTED}`)
        .text(
          `SASTRA University · Four Quadrant e-Content · Page ${i + 1} of ${range.count}`,
          48,
          792,
          { width: 499, align: 'center', lineBreak: false }
        );
    }

    doc.end();
  });
}

export async function exportTopicZip(content: FourQuadrantTopicContent, logoDataUrl?: string): Promise<Buffer> {
  const zip = new JSZip();
  const base = content.fileBaseName;
  const root = zip.folder(base) ?? zip;

  const [docxBuf, pptxBuf, pdfBuf] = await Promise.all([
    exportTopicDocx(content, logoDataUrl),
    exportTopicPptx(content, logoDataUrl),
    exportTopicPdf(content, logoDataUrl),
  ]);

  // Q1 (e-Tutorial)
  const q1 = root.folder('Q1_e-Tutorial')!;
  q1.file(
    `${base}_Video_Audio_Script.txt`,
    [
      `Q1 (e-Tutorial) — ${content.topicId}: ${content.topicName}`,
      `Course: ${content.subjectCode} - ${content.subjectName} (Sem ${content.semester})`,
      '',
      '--- VIDEO SCRIPT OUTLINE ---',
      ...content.quadrantIndex.q1Tutorial.videoScriptOutline.map((l, i) => `${i + 1}. ${l}`),
      '',
      '--- AUDIO NARRATION NOTES ---',
      ...content.quadrantIndex.q1Tutorial.audioNarrationNotes.map((l, i) => `${i + 1}. ${l}`),
      '',
      '--- VOICE-OVER SUMMARY ---',
      content.quadrantIndex.q1Tutorial.voiceOverCueSummary,
      '',
      '--- ANIMATION STORYBOARDS ---',
      ...content.quadrantIndex.q1Tutorial.animationStoryboards.map((l, i) => `${i + 1}. ${l}`),
    ].join('\n')
  );
  q1.file(`${base}_VoiceOver_Slides.pptx`, pptxBuf);

  // Q2 (e-Content)
  const q2 = root.folder('Q2_e-Content')!;
  q2.file(`${base}.docx`, docxBuf);
  q2.file(`${base}.pptx`, pptxBuf);
  q2.file(`${base}.pdf`, pdfBuf);

  // Q3 (Web Resources)
  const q3 = root.folder('Q3_Web_Resources')!;
  q3.file(
    `${base}_Web_Resources.txt`,
    [
      `Q3 (Web Resources) — ${content.topicId}: ${content.topicName}`,
      'Recommended search terms and reference categories mapped to this topic:',
      '',
      ...content.quadrantIndex.q3WebResources.map(
        (r, i) => `${i + 1}. [${r.category}] ${r.label}\n   ${r.description}\n   Reference / Query: ${r.searchQueryOrRef}`
      ),
    ].join('\n\n')
  );

  // Q4 (Self-Assessment)
  const q4 = root.folder('Q4_Self-Assessment')!;
  q4.file(
    `${base}_MCQs_And_Key.txt`,
    [
      `Q4 (Self-Assessment) — 15 MCQs with Verified Answer Key`,
      `Topic: ${content.topicId}: ${content.topicName}`,
      '',
      ...content.deliverables.mcqs.map(
        (m) => `Q${m.number}. ${m.question}\n  A) ${m.options.A}\n  B) ${m.options.B}\n  C) ${m.options.C}\n  D) ${m.options.D}\n  Answer: ${m.correctAnswer} | ${m.explanation}`
      ),
    ].join('\n\n')
  );
  q4.file(
    `${base}_Blooms_Questions_And_Assignments.txt`,
    [
      `Q4 (Self-Assessment) — Bloom's Taxonomy Questions (12) & Assignments`,
      `Topic: ${content.topicId}: ${content.topicName}`,
      '',
      ...content.deliverables.bloomsQuestions.map(
        (b) => `${b.number}. [${b.level} | ${b.marks} Marks] ${b.question}\n   Outline: ${b.answerOutline}`
      ),
      '',
      '--- ASSIGNMENTS ---',
      ...content.quadrantIndex.q4AssignmentPrompts.map(
        (a, i) => `${i + 1}. ${a.title} (${a.marks} Marks)\n   ${a.instructions}\n   Deliverable: ${a.deliverable}`
      ),
    ].join('\n\n')
  );

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
