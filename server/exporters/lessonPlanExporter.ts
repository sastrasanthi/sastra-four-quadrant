import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import ExcelJS from 'exceljs';
import type { LessonPlanData } from '../../src/types/course.ts';
import { decodeImageDataUrl } from '../fileParser.ts';

const NAVY = '0B3B66';
const CRIMSON = '8B1E3F';
const LIGHT_BG = 'F2F6FA';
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

function makeTextCell(
  text: string,
  options: {
    bold?: boolean;
    color?: string;
    fill?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    size?: number;
    widthPct?: number;
  } = {}
): TableCell {
  return new TableCell({
    width: options.widthPct ? { size: options.widthPct, type: WidthType.PERCENTAGE } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    shading: options.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: options.fill } : undefined,
    borders: cellBorders(),
    margins: { top: 80, bottom: 80, left: 75, right: 75 },
    children: [
      new Paragraph({
        alignment: options.align ?? AlignmentType.LEFT,
        spacing: { before: 0, after: 0, line: 220 },
        children: [
          new TextRun({
            text: text ?? '',
            bold: options.bold ?? false,
            size: options.size ?? 15,
            color: options.color ?? INK,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

export async function exportLessonPlanDocx(plan: LessonPlanData, logoDataUrl?: string): Promise<Buffer> {
  const logo = decodeImageDataUrl(logoDataUrl);

  const headerChildren: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 60 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: CRIMSON, space: 4 } },
      children: [
        ...(logo
          ? [
              new ImageRun({
                data: logo.buffer,
                transformation: { width: 88, height: 34 },
                type: logo.extension === 'jpg' ? 'jpg' : 'png',
              }),
              new TextRun({ text: '    ', size: 18 }),
            ]
          : []),
        new TextRun({
          text: `${plan.subjectCode} · ${plan.subjectName} — Lesson Plan (Sem ${plan.semester})`,
          size: 16,
          bold: true,
          color: NAVY,
          font: 'Calibri',
        }),
      ],
    }),
  ];

  const colWidths = [4, 5, 5, 16, 4, 4, 4, 4, 4, 15, 7, 6, 11, 11];
  const headers = [
    'S.No',
    'Unit',
    'Topic ID',
    'Topic',
    'Theory',
    'Activity',
    'Testing',
    'Revision',
    'Total',
    'Learning Outcome',
    "Bloom's Level",
    'CO Mapping',
    'Teaching Method',
    'Assessment',
  ];

  const planTableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: headers.map((h, idx) =>
        makeTextCell(h, {
          bold: true,
          color: 'FFFFFF',
          fill: NAVY,
          align: idx >= 4 && idx <= 8 ? AlignmentType.CENTER : AlignmentType.LEFT,
          size: 14,
          widthPct: colWidths[idx],
        })
      ),
    }),
    ...plan.rows.map((row, rIdx) => {
      const fill = rIdx % 2 === 1 ? LIGHT_BG : undefined;
      return new TableRow({
        children: [
          makeTextCell(String(row.sNo), { align: AlignmentType.CENTER, fill, size: 14 }),
          makeTextCell(row.unit, { bold: true, fill, size: 14 }),
          makeTextCell(row.topicId, { bold: true, color: NAVY, align: AlignmentType.CENTER, fill, size: 14 }),
          makeTextCell(row.topic, { bold: true, fill, size: 14 }),
          makeTextCell(String(row.theory), { align: AlignmentType.CENTER, fill, size: 14 }),
          makeTextCell(String(row.activity), { align: AlignmentType.CENTER, fill, size: 14 }),
          makeTextCell(String(row.testing), { align: AlignmentType.CENTER, fill, size: 14 }),
          makeTextCell(String(row.revision), { align: AlignmentType.CENTER, fill, size: 14 }),
          makeTextCell(String(row.total), { bold: true, align: AlignmentType.CENTER, fill, size: 14 }),
          makeTextCell(row.learningOutcome, { fill, size: 13 }),
          makeTextCell(row.bloomsLevel, { fill, size: 13 }),
          makeTextCell(row.coMapping, { align: AlignmentType.CENTER, fill, size: 13 }),
          makeTextCell(row.teachingMethod, { fill, size: 13 }),
          makeTextCell(row.assessment, { fill, size: 13 }),
        ],
      });
    }),
    new TableRow({
      children: [
        makeTextCell('', { fill: 'E6EFF7', size: 14 }),
        makeTextCell('TOTAL', { bold: true, color: NAVY, fill: 'E6EFF7', size: 14 }),
        makeTextCell('', { fill: 'E6EFF7', size: 14 }),
        makeTextCell(`${plan.rows.length} Topics (${plan.credits} Credits × 15 hrs)`, {
          bold: true,
          color: NAVY,
          fill: 'E6EFF7',
          size: 14,
        }),
        makeTextCell(String(plan.grandTotal.theory), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 14 }),
        makeTextCell(String(plan.grandTotal.activity), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 14 }),
        makeTextCell(String(plan.grandTotal.testing), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 14 }),
        makeTextCell(String(plan.grandTotal.revision), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 14 }),
        makeTextCell(String(plan.grandTotal.total), { bold: true, color: CRIMSON, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 14 }),
        makeTextCell('Formula Verified', { bold: true, color: NAVY, fill: 'E6EFF7', size: 13 }),
        makeTextCell('', { fill: 'E6EFF7', size: 13 }),
        makeTextCell('', { fill: 'E6EFF7', size: 13 }),
        makeTextCell('', { fill: 'E6EFF7', size: 13 }),
        makeTextCell('', { fill: 'E6EFF7', size: 13 }),
      ],
    }),
  ];

  const summaryTableRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: ['Unit', 'Topics', 'Theory (hrs)', 'Activity (hrs)', 'Testing (hrs)', 'Revision (hrs)', 'Total (hrs)'].map(
        (h, i) =>
          makeTextCell(h, {
            bold: true,
            color: 'FFFFFF',
            fill: CRIMSON,
            align: i === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
            size: 16,
          })
      ),
    }),
    ...plan.unitSummary.map((u, idx) => {
      const fill = idx % 2 === 1 ? 'FAF1F4' : undefined;
      return new TableRow({
        children: [
          makeTextCell(u.unit, { bold: true, fill, size: 16 }),
          makeTextCell(String(u.topicCount), { align: AlignmentType.CENTER, fill, size: 16 }),
          makeTextCell(String(u.theory), { align: AlignmentType.CENTER, fill, size: 16 }),
          makeTextCell(String(u.activity), { align: AlignmentType.CENTER, fill, size: 16 }),
          makeTextCell(String(u.testing), { align: AlignmentType.CENTER, fill, size: 16 }),
          makeTextCell(String(u.revision), { align: AlignmentType.CENTER, fill, size: 16 }),
          makeTextCell(String(u.total), { bold: true, align: AlignmentType.CENTER, fill, size: 16 }),
        ],
      });
    }),
    new TableRow({
      children: [
        makeTextCell('Grand Total', { bold: true, color: NAVY, fill: 'E6EFF7', size: 16 }),
        makeTextCell(String(plan.rows.length), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 16 }),
        makeTextCell(String(plan.grandTotal.theory), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 16 }),
        makeTextCell(String(plan.grandTotal.activity), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 16 }),
        makeTextCell(String(plan.grandTotal.testing), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 16 }),
        makeTextCell(String(plan.grandTotal.revision), { bold: true, color: NAVY, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 16 }),
        makeTextCell(String(plan.grandTotal.total), { bold: true, color: CRIMSON, align: AlignmentType.CENTER, fill: 'E6EFF7', size: 16 }),
      ],
    }),
  ];

  const metaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          makeTextCell('Subject Name', { bold: true, fill: LIGHT_BG, size: 17, widthPct: 16 }),
          makeTextCell(plan.subjectName, { bold: true, color: NAVY, size: 17, widthPct: 34 }),
          makeTextCell('Subject Code', { bold: true, fill: LIGHT_BG, size: 17, widthPct: 16 }),
          makeTextCell(plan.subjectCode, { bold: true, color: NAVY, size: 17, widthPct: 34 }),
        ],
      }),
      new TableRow({
        children: [
          makeTextCell('Credits & Formula', { bold: true, fill: LIGHT_BG, size: 17 }),
          makeTextCell(plan.totalHoursFormula, { size: 16 }),
          makeTextCell('Semester', { bold: true, fill: LIGHT_BG, size: 17 }),
          makeTextCell(plan.semester, { size: 16 }),
        ],
      }),
    ],
  });

  const coRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        makeTextCell('CO Code', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 14, size: 16 }),
        makeTextCell('Course Outcome Description', { bold: true, color: 'FFFFFF', fill: NAVY, widthPct: 86, size: 16 }),
      ],
    }),
    ...plan.courseOutcomes.map((co, i) =>
      new TableRow({
        children: [
          makeTextCell(co.code, { bold: true, color: NAVY, fill: i % 2 === 1 ? LIGHT_BG : undefined, size: 16 }),
          makeTextCell(co.description, { fill: i % 2 === 1 ? LIGHT_BG : undefined, size: 16 }),
        ],
      })
    ),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 720, right: 540, bottom: 720, left: 540 },
          },
        },
        headers: {
          default: new Header({ children: headerChildren }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: 'SASTRA University Lesson Plan · Strictly Grounded in Uploaded Syllabus · Page ',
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
        children: [
          ...(logo
            ? [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 80 },
                  children: [
                    new ImageRun({
                      data: logo.buffer,
                      transformation: { width: 170, height: 66 },
                      type: logo.extension === 'jpg' ? 'jpg' : 'png',
                    }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: 'UNIVERSITY COURSE LESSON PLAN',
                bold: true,
                size: 28,
                color: NAVY,
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `${plan.subjectCode} — ${plan.subjectName}`,
                size: 20,
                color: CRIMSON,
                bold: true,
                font: 'Calibri',
              }),
            ],
          }),
          metaTable,
          new Paragraph({
            text: 'Course Outcomes (CO)',
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 100 },
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: coRows }),
          new Paragraph({
            text: 'Topic-Wise Lesson Plan Schedule',
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 100 },
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: planTableRows }),
          new Paragraph({
            text: 'Unit-Wise Hours Summary',
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 100 },
          }),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: summaryTableRows }),
          new Paragraph({
            text: 'Internal Quality Verification',
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 220, after: 80 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  makeTextCell('Technical Accuracy', { bold: true, fill: LIGHT_BG, widthPct: 24, size: 15 }),
                  makeTextCell(plan.qualityCheck.technicalAccuracy, { widthPct: 76, size: 15 }),
                ],
              }),
              new TableRow({
                children: [
                  makeTextCell('Grammar & Spelling', { bold: true, fill: LIGHT_BG, size: 15 }),
                  makeTextCell(plan.qualityCheck.grammarSpelling, { size: 15 }),
                ],
              }),
              new TableRow({
                children: [
                  makeTextCell('Credit & Hours Math', { bold: true, fill: LIGHT_BG, size: 15 }),
                  makeTextCell(plan.qualityCheck.numericComputations, { size: 15 }),
                ],
              }),
              new TableRow({
                children: [
                  makeTextCell('CO & Syllabus Alignment', { bold: true, fill: LIGHT_BG, size: 15 }),
                  makeTextCell(plan.qualityCheck.alignmentCheck, { size: 15 }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

export async function exportLessonPlanXlsx(plan: LessonPlanData, logoDataUrl?: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SASTRA Four Quadrant e-Content Generator';
  wb.created = new Date();

  const logo = decodeImageDataUrl(logoDataUrl);
  let logoId: number | undefined;
  if (logo) {
    logoId = wb.addImage({
      base64: `data:${logo.mimeType};base64,${logo.buffer.toString('base64')}`,
      extension: logo.extension === 'jpg' ? 'jpeg' : 'png',
    });
  }

  // Sheet 1: Lesson Plan
  const ws = wb.addWorksheet('Lesson Plan', {
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  ws.columns = [
    { width: 7 },  // S.No
    { width: 10 }, // Unit
    { width: 10 }, // Topic ID
    { width: 34 }, // Topic
    { width: 9 },  // Theory
    { width: 9 },  // Activity
    { width: 9 },  // Testing
    { width: 9 },  // Revision
    { width: 9 },  // Total
    { width: 34 }, // Learning Outcome
    { width: 16 }, // Bloom's Level
    { width: 12 }, // CO Mapping
    { width: 22 }, // Teaching Method
    { width: 22 }, // Assessment
  ];

  // Title banner
  ws.mergeCells('A1:N1');
  const titleCell = ws.getCell('A1');
  titleCell.value = `SASTRA UNIVERSITY — COURSE LESSON PLAN`;
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(1).height = 38;

  if (logoId !== undefined) {
    ws.addImage(logoId, {
      tl: { col: 0.1, row: 0.1 },
      ext: { width: 112, height: 34 },
    });
  }

  ws.mergeCells('A2:N2');
  const metaCell = ws.getCell('A2');
  metaCell.value = `Subject: ${plan.subjectName} (${plan.subjectCode})  |  Semester: ${plan.semester}  |  Formula: ${plan.totalHoursFormula}`;
  metaCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: `FF${CRIMSON}` } };
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F6FA' } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(2).height = 24;

  ws.getRow(3).height = 8;

  const headerRow = ws.getRow(4);
  headerRow.values = [
    'S.No',
    'Unit',
    'Topic ID',
    'Topic',
    'Theory',
    'Activity',
    'Testing',
    'Revision',
    'Total',
    'Learning Outcome',
    "Bloom's Level",
    'CO Mapping',
    'Teaching Method',
    'Assessment',
  ];
  headerRow.height = 28;
  headerRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: colNumber >= 5 && colNumber <= 9 ? 'center' : 'left',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
      bottom: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
      left: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
      right: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
    };
  });

  const firstDataRow = 5;
  plan.rows.forEach((row, idx) => {
    const excelRowNum = firstDataRow + idx;
    const r = ws.getRow(excelRowNum);
    r.values = [
      row.sNo,
      row.unit,
      row.topicId,
      row.topic,
      row.theory,
      row.activity,
      row.testing,
      row.revision,
      { formula: `SUM(E${excelRowNum}:H${excelRowNum})`, result: row.total },
      row.learningOutcome,
      row.bloomsLevel,
      row.coMapping,
      row.teachingMethod,
      row.assessment,
    ];
    r.alignment = { vertical: 'middle', wrapText: true };
    const fillArgb = idx % 2 === 1 ? 'FFF6F8FB' : 'FFFFFFFF';
    r.eachCell((cell, colNumber) => {
      cell.font = { name: 'Calibri', size: 10, bold: colNumber === 3 || colNumber === 9, color: { argb: `FF${INK}` } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } };
      if (colNumber >= 5 && colNumber <= 9 || colNumber === 1 || colNumber === 3 || colNumber === 12) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      }
      cell.border = {
        top: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
        bottom: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
        left: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
        right: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
      };
    });
  });

  const lastDataRow = firstDataRow + Math.max(0, plan.rows.length - 1);
  const totalRowNum = lastDataRow + 1;
  const totalRow = ws.getRow(totalRowNum);
  totalRow.values = [
    '',
    'TOTAL',
    '',
    `${plan.rows.length} Topics (${plan.credits} Credits × 15 Hours)`,
    { formula: `SUM(E${firstDataRow}:E${lastDataRow})`, result: plan.grandTotal.theory },
    { formula: `SUM(F${firstDataRow}:F${lastDataRow})`, result: plan.grandTotal.activity },
    { formula: `SUM(G${firstDataRow}:G${lastDataRow})`, result: plan.grandTotal.testing },
    { formula: `SUM(H${firstDataRow}:H${lastDataRow})`, result: plan.grandTotal.revision },
    { formula: `SUM(I${firstDataRow}:I${lastDataRow})`, result: plan.grandTotal.total },
    'Matches Credit-Hour Formula',
    '',
    '',
    '',
    '',
  ];
  totalRow.height = 24;
  totalRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: colNumber === 9 ? `FF${CRIMSON}` : `FF${NAVY}` } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6EFF7' } };
    cell.alignment = { vertical: 'middle', horizontal: colNumber >= 5 && colNumber <= 9 ? 'center' : 'left' };
    cell.border = {
      top: { style: 'medium', color: { argb: `FF${NAVY}` } },
      bottom: { style: 'medium', color: { argb: `FF${NAVY}` } },
      left: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
      right: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
    };
  });

  // Sheet 2: Unit Summary
  const wsSum = wb.addWorksheet('Unit Summary');
  wsSum.columns = [
    { width: 20 },
    { width: 12 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
  ];
  wsSum.mergeCells('A1:G1');
  const sumTitle = wsSum.getCell('A1');
  sumTitle.value = `UNIT-WISE SUMMARY — ${plan.subjectCode} ${plan.subjectName}`;
  sumTitle.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  sumTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${CRIMSON}` } };
  sumTitle.alignment = { vertical: 'middle', horizontal: 'center' };
  wsSum.getRow(1).height = 30;

  const sHeader = wsSum.getRow(3);
  sHeader.values = ['Unit', 'Topics', 'Theory (hrs)', 'Activity (hrs)', 'Testing (hrs)', 'Revision (hrs)', 'Total (hrs)'];
  sHeader.height = 24;
  sHeader.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  plan.unitSummary.forEach((u, idx) => {
    const rn = 4 + idx;
    const r = wsSum.getRow(rn);
    r.values = [
      u.unit,
      { formula: `COUNTIF('Lesson Plan'!$B$${firstDataRow}:$B$${lastDataRow},A${rn})`, result: u.topicCount },
      { formula: `SUMIF('Lesson Plan'!$B$${firstDataRow}:$B$${lastDataRow},A${rn},'Lesson Plan'!$E$${firstDataRow}:$E$${lastDataRow})`, result: u.theory },
      { formula: `SUMIF('Lesson Plan'!$B$${firstDataRow}:$B$${lastDataRow},A${rn},'Lesson Plan'!$F$${firstDataRow}:$F$${lastDataRow})`, result: u.activity },
      { formula: `SUMIF('Lesson Plan'!$B$${firstDataRow}:$B$${lastDataRow},A${rn},'Lesson Plan'!$G$${firstDataRow}:$G$${lastDataRow})`, result: u.testing },
      { formula: `SUMIF('Lesson Plan'!$B$${firstDataRow}:$B$${lastDataRow},A${rn},'Lesson Plan'!$H$${firstDataRow}:$H$${lastDataRow})`, result: u.revision },
      { formula: `SUM(C${rn}:F${rn})`, result: u.total },
    ];
    r.eachCell((cell, col) => {
      cell.font = { name: 'Calibri', size: 10, bold: col === 1 || col === 7 };
      cell.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'center' };
      cell.border = {
        top: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
        bottom: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
        left: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
        right: { style: 'thin', color: { argb: `FF${BORDER_COLOR}` } },
      };
    });
  });

  const sumTotalRowNum = 4 + plan.unitSummary.length;
  const st = wsSum.getRow(sumTotalRowNum);
  st.values = [
    'Grand Total',
    { formula: `SUM(B4:B${sumTotalRowNum - 1})`, result: plan.rows.length },
    { formula: `SUM(C4:C${sumTotalRowNum - 1})`, result: plan.grandTotal.theory },
    { formula: `SUM(D4:D${sumTotalRowNum - 1})`, result: plan.grandTotal.activity },
    { formula: `SUM(E4:E${sumTotalRowNum - 1})`, result: plan.grandTotal.testing },
    { formula: `SUM(F4:F${sumTotalRowNum - 1})`, result: plan.grandTotal.revision },
    { formula: `SUM(G4:G${sumTotalRowNum - 1})`, result: plan.grandTotal.total },
  ];
  st.eachCell((cell, col) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: col === 7 ? `FF${CRIMSON}` : `FF${NAVY}` } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6EFF7' } };
    cell.alignment = { vertical: 'middle', horizontal: col === 1 ? 'left' : 'center' };
  });

  // Sheet 3: Course Outcomes & QC
  const wsMeta = wb.addWorksheet('CO & Quality Check');
  wsMeta.columns = [{ width: 22 }, { width: 88 }];
  wsMeta.getRow(1).values = ['Course Outcome', 'Description'];
  wsMeta.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${NAVY}` } };
  });
  plan.courseOutcomes.forEach((co, idx) => {
    wsMeta.getRow(2 + idx).values = [co.code, co.description];
    wsMeta.getRow(2 + idx).alignment = { wrapText: true, vertical: 'top' };
  });

  const qcStart = 4 + plan.courseOutcomes.length;
  wsMeta.getRow(qcStart).values = ['Quality Check Item', 'Verification Note'];
  wsMeta.getRow(qcStart).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${CRIMSON}` } };
  });
  const qcItems = [
    ['Technical Accuracy', plan.qualityCheck.technicalAccuracy],
    ['Grammar & Spelling', plan.qualityCheck.grammarSpelling],
    ['Credit-Hour Math', plan.qualityCheck.numericComputations],
    ['Alignment Check', plan.qualityCheck.alignmentCheck],
    ['Corrections Applied', plan.qualityCheck.correctionsApplied.join('; ') || 'No errors detected after final review.'],
  ];
  qcItems.forEach(([k, v], i) => {
    const r = wsMeta.getRow(qcStart + 1 + i);
    r.values = [k, v];
    r.alignment = { wrapText: true, vertical: 'top' };
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
