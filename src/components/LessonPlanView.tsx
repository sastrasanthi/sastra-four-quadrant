import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { CourseMetadata, LessonPlanData, LogoAsset, UploadedDocument } from '../types/course';
import { downloadExportFile } from '../lib/api';

interface LessonPlanViewProps {
  metadata: CourseMetadata;
  syllabusDoc: UploadedDocument | null;
  logo: LogoAsset | null;
  lessonPlan: LessonPlanData | null;
  isGenerating: boolean;
  onGenerate: () => void;
  onOpenTopic: (topicId: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function LessonPlanView({
  metadata,
  syllabusDoc,
  logo,
  lessonPlan,
  isGenerating,
  onGenerate,
  onOpenTopic,
  onNotify,
}: LessonPlanViewProps) {
  const [exportingFormat, setExportingFormat] = useState<'docx' | 'xlsx' | null>(null);

  const handleExport = async (format: 'docx' | 'xlsx') => {
    if (!lessonPlan) return;
    setExportingFormat(format);
    try {
      const endpoint = format === 'docx' ? '/api/export/lesson-plan/docx' : '/api/export/lesson-plan/xlsx';
      await downloadExportFile(
        endpoint,
        { plan: lessonPlan, logoDataUrl: logo?.dataUrl },
        `${lessonPlan.subjectCode}_Lesson_Plan.${format}`
      );
      onNotify(`Downloaded editable ${format.toUpperCase()} lesson plan.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`, 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  if (isGenerating) {
    return (
      <div className="bg-surface border border-line rounded-xl p-10 flex flex-col items-center justify-center text-center min-h-[420px]">
        <Loader2 className="w-8 h-8 text-navy-900 animate-spin mb-4" />
        <h3 className="font-display text-xl font-semibold text-navy-900">Building University Lesson Plan</h3>
        <p className="text-sm text-ink-muted max-w-md mt-2 leading-relaxed">
          Extracting Course Outcomes, Units, and Topics from your syllabus and balancing{' '}
          <span className="font-mono-tabular font-semibold text-ink">{metadata.credits * 15} hours</span>{' '}
          ({metadata.credits * 11} Theory · {metadata.credits * 2} Activity · {metadata.credits} Testing ·{' '}
          {metadata.credits} Revision).
        </p>
      </div>
    );
  }

  if (!lessonPlan) {
    return (
      <div className="bg-surface border border-line rounded-xl p-8 md:p-12">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-crimson-700">Tab 1 · Lesson Plan Generator</p>
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-navy-900 mt-1.5 leading-tight">
            Generate a credit-balanced university lesson plan from your syllabus
          </h2>
          <p className="text-sm text-ink-muted mt-3 leading-relaxed">
            Upload or paste your syllabus in the Course Materials panel on the left. The generator extracts
            Subject details, Course Outcomes, Units, and Topics strictly from your file, assigns sequential
            Topic IDs (1.1, 1.2, 2.1...), and enforces the exact 1 Credit = 15 Hours allocation.
          </p>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-b border-line py-4">
            <div>
              <p className="text-[11px] text-ink-muted">Theory / Credit</p>
              <p className="font-mono-tabular text-lg font-semibold text-navy-900 mt-0.5">11 hrs</p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">Activity / Credit</p>
              <p className="font-mono-tabular text-lg font-semibold text-navy-900 mt-0.5">2 hrs</p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">Testing / Credit</p>
              <p className="font-mono-tabular text-lg font-semibold text-navy-900 mt-0.5">1 hr</p>
            </div>
            <div>
              <p className="text-[11px] text-ink-muted">Revision / Credit</p>
              <p className="font-mono-tabular text-lg font-semibold text-navy-900 mt-0.5">1 hr</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onGenerate}
              disabled={!syllabusDoc}
              className="px-5 py-2.5 text-sm font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Generate Lesson Plan
            </button>
            {!syllabusDoc && (
              <span className="text-xs text-ink-muted">Upload or paste a syllabus file first to enable generation.</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Export Toolbar */}
      <div className="bg-surface border border-line rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            {logo && (
              <div className="hidden sm:flex h-12 px-2.5 items-center justify-center border border-line rounded-md bg-canvas shrink-0">
                <img
                  src={logo.dataUrl}
                  alt="University logo"
                  referrerPolicy="no-referrer"
                  className="max-h-9 max-w-[110px] object-contain"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span className="font-mono-tabular font-semibold text-crimson-700">{lessonPlan.subjectCode}</span>
                <span aria-hidden="true">·</span>
                <span>Semester {lessonPlan.semester}</span>
                <span aria-hidden="true">·</span>
                <span>{lessonPlan.rows.length} Topics</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-navy-900 mt-0.5 leading-snug">
                {lessonPlan.subjectName}
              </h2>
              <p className="text-xs font-mono-tabular text-ink-muted mt-1">{lessonPlan.totalHoursFormula}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGenerate}
              className="px-3 py-2 text-xs font-medium text-ink border border-line-strong rounded-md hover:bg-canvas transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Regenerate
            </button>
            <button
              type="button"
              onClick={() => handleExport('docx')}
              disabled={exportingFormat !== null}
              className="px-3.5 py-2 text-xs font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              {exportingFormat === 'docx' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Download .docx
            </button>
            <button
              type="button"
              onClick={() => handleExport('xlsx')}
              disabled={exportingFormat !== null}
              className="px-3.5 py-2 text-xs font-medium text-navy-900 bg-navy-50 border border-navy-900/20 rounded-md hover:bg-navy-100 disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              {exportingFormat === 'xlsx' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              Download .xlsx
            </button>
          </div>
        </div>

        {/* Course Outcomes */}
        {lessonPlan.courseOutcomes.length > 0 && (
          <div className="mt-5 pt-5 border-t border-line">
            <h3 className="text-xs font-semibold text-navy-900 mb-2.5">Extracted Course Outcomes (CO)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2">
              {lessonPlan.courseOutcomes.map((co) => (
                <div key={co.code} className="text-xs leading-relaxed flex gap-2">
                  <span className="font-mono-tabular font-semibold text-crimson-700 shrink-0">{co.code}</span>
                  <span className="text-ink-muted">{co.description}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Exact 14-Column Lesson Plan Table */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-navy-900">Topic-Wise Lesson Plan Schedule</h3>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Select any Topic ID to open Four Quadrant Content Generation for that topic.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-ink-muted">
            Source: {lessonPlan.sourceFiles.join(', ') || 'Uploaded Syllabus'}
          </span>
        </div>

        <div className="overflow-x-auto table-scroll">
          <table className="w-full min-w-[1380px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-navy-900 text-white">
                <th className="py-3 px-2.5 font-semibold text-center whitespace-nowrap">S.No</th>
                <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Unit</th>
                <th className="py-3 px-2.5 font-semibold text-center whitespace-nowrap">Topic ID</th>
                <th className="py-3 px-3 font-semibold min-w-[200px]">Topic</th>
                <th className="py-3 px-2 font-semibold text-center whitespace-nowrap">Theory</th>
                <th className="py-3 px-2 font-semibold text-center whitespace-nowrap">Activity</th>
                <th className="py-3 px-2 font-semibold text-center whitespace-nowrap">Testing</th>
                <th className="py-3 px-2 font-semibold text-center whitespace-nowrap">Revision</th>
                <th className="py-3 px-2 font-semibold text-center whitespace-nowrap">Total</th>
                <th className="py-3 px-3 font-semibold min-w-[220px]">Learning Outcome</th>
                <th className="py-3 px-2.5 font-semibold whitespace-nowrap">Bloom&apos;s Level</th>
                <th className="py-3 px-2.5 font-semibold text-center whitespace-nowrap">CO Mapping</th>
                <th className="py-3 px-3 font-semibold min-w-[130px]">Teaching Method</th>
                <th className="py-3 px-3 font-semibold min-w-[130px]">Assessment</th>
              </tr>
            </thead>
            <tbody>
              {lessonPlan.rows.map((row, idx) => (
                <tr
                  key={`${row.topicId}_${idx}`}
                  className={`border-b border-line hover:bg-navy-50/70 transition-colors ${
                    idx % 2 === 1 ? 'bg-canvas/45' : 'bg-white'
                  }`}
                >
                  <td className="py-2.5 px-2.5 text-center font-mono-tabular text-ink-muted">{row.sNo}</td>
                  <td className="py-2.5 px-2.5 font-medium text-ink whitespace-nowrap">{row.unit}</td>
                  <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenTopic(row.topicId)}
                      title={`Generate Four Quadrant content for Topic ${row.topicId}`}
                      className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-navy-900 hover:text-crimson-700 hover:underline transition-colors"
                    >
                      {row.topicId}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-ink leading-snug">{row.topic}</td>
                  <td className="py-2.5 px-2 text-center font-mono-tabular text-ink">{row.theory}</td>
                  <td className="py-2.5 px-2 text-center font-mono-tabular text-ink">{row.activity}</td>
                  <td className="py-2.5 px-2 text-center font-mono-tabular text-ink">{row.testing}</td>
                  <td className="py-2.5 px-2 text-center font-mono-tabular text-ink">{row.revision}</td>
                  <td className="py-2.5 px-2 text-center font-mono-tabular font-semibold text-navy-900">{row.total}</td>
                  <td className="py-2.5 px-3 text-ink-muted leading-snug">{row.learningOutcome}</td>
                  <td className="py-2.5 px-2.5 text-ink whitespace-nowrap">{row.bloomsLevel}</td>
                  <td className="py-2.5 px-2.5 text-center font-mono-tabular text-navy-900 whitespace-nowrap">
                    {row.coMapping}
                  </td>
                  <td className="py-2.5 px-3 text-ink-muted leading-snug">{row.teachingMethod}</td>
                  <td className="py-2.5 px-3 text-ink-muted leading-snug">{row.assessment}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-navy-50 border-t-2 border-navy-900 font-semibold text-navy-900">
                <td className="py-3 px-2.5" colSpan={4}>
                  Grand Total ({lessonPlan.credits} Credits × 15 Hours Formula)
                </td>
                <td className="py-3 px-2 text-center font-mono-tabular">{lessonPlan.grandTotal.theory}</td>
                <td className="py-3 px-2 text-center font-mono-tabular">{lessonPlan.grandTotal.activity}</td>
                <td className="py-3 px-2 text-center font-mono-tabular">{lessonPlan.grandTotal.testing}</td>
                <td className="py-3 px-2 text-center font-mono-tabular">{lessonPlan.grandTotal.revision}</td>
                <td className="py-3 px-2 text-center font-mono-tabular text-crimson-700">
                  {lessonPlan.grandTotal.total}
                </td>
                <td className="py-3 px-3 text-xs font-normal text-ink-muted" colSpan={5}>
                  Exact formula match verified ({lessonPlan.credits * 11}T + {lessonPlan.credits * 2}A +{' '}
                  {lessonPlan.credits}Te + {lessonPlan.credits}R = {lessonPlan.credits * 15} hrs)
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Unit-wise Summary Table & Quality Verification */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-stretch">
        <div className="xl:col-span-3 bg-surface border border-line rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-line">
            <h3 className="font-display text-base font-semibold text-navy-900">Unit-Wise Summary Table</h3>
          </div>
          <div className="overflow-x-auto table-scroll flex-1">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-crimson-700 text-white">
                  <th className="py-2.5 px-4 text-left font-semibold">Unit</th>
                  <th className="py-2.5 px-3 text-center font-semibold">Topics</th>
                  <th className="py-2.5 px-3 text-center font-semibold">Theory</th>
                  <th className="py-2.5 px-3 text-center font-semibold">Activity</th>
                  <th className="py-2.5 px-3 text-center font-semibold">Testing</th>
                  <th className="py-2.5 px-3 text-center font-semibold">Revision</th>
                  <th className="py-2.5 px-4 text-center font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {lessonPlan.unitSummary.map((u, idx) => (
                  <tr
                    key={u.unit}
                    className={`border-b border-line ${idx % 2 === 1 ? 'bg-crimson-50/40' : 'bg-white'}`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-ink">{u.unit}</td>
                    <td className="py-2.5 px-3 text-center font-mono-tabular text-ink-muted">{u.topicCount}</td>
                    <td className="py-2.5 px-3 text-center font-mono-tabular text-ink">{u.theory}</td>
                    <td className="py-2.5 px-3 text-center font-mono-tabular text-ink">{u.activity}</td>
                    <td className="py-2.5 px-3 text-center font-mono-tabular text-ink">{u.testing}</td>
                    <td className="py-2.5 px-3 text-center font-mono-tabular text-ink">{u.revision}</td>
                    <td className="py-2.5 px-4 text-center font-mono-tabular font-semibold text-navy-900">
                      {u.total}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-navy-50 font-semibold text-navy-900 border-t border-navy-900">
                  <td className="py-2.5 px-4">Total</td>
                  <td className="py-2.5 px-3 text-center font-mono-tabular">{lessonPlan.rows.length}</td>
                  <td className="py-2.5 px-3 text-center font-mono-tabular">{lessonPlan.grandTotal.theory}</td>
                  <td className="py-2.5 px-3 text-center font-mono-tabular">{lessonPlan.grandTotal.activity}</td>
                  <td className="py-2.5 px-3 text-center font-mono-tabular">{lessonPlan.grandTotal.testing}</td>
                  <td className="py-2.5 px-3 text-center font-mono-tabular">{lessonPlan.grandTotal.revision}</td>
                  <td className="py-2.5 px-4 text-center font-mono-tabular text-crimson-700">
                    {lessonPlan.grandTotal.total}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="xl:col-span-2 bg-surface border border-line rounded-xl p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="w-4 h-4 text-navy-900 shrink-0" />
            <h3 className="font-display text-base font-semibold text-navy-900">Internal Quality Check</h3>
          </div>
          <dl className="space-y-3 text-xs leading-relaxed flex-1">
            <div>
              <dt className="font-semibold text-ink">Technical Accuracy</dt>
              <dd className="text-ink-muted mt-0.5">{lessonPlan.qualityCheck.technicalAccuracy}</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Grammar & Spelling</dt>
              <dd className="text-ink-muted mt-0.5">{lessonPlan.qualityCheck.grammarSpelling}</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Credit-Hour Computation</dt>
              <dd className="text-ink-muted mt-0.5">{lessonPlan.qualityCheck.numericComputations}</dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">CO & Bloom&apos;s Alignment</dt>
              <dd className="text-ink-muted mt-0.5">{lessonPlan.qualityCheck.alignmentCheck}</dd>
            </div>
            {lessonPlan.qualityCheck.correctionsApplied.length > 0 && (
              <div className="pt-2 border-t border-line">
                <dt className="font-semibold text-crimson-700">Corrections Applied</dt>
                <dd className="mt-1 space-y-1">
                  {lessonPlan.qualityCheck.correctionsApplied.map((c, i) => (
                    <p key={i} className="text-ink-muted">
                      · {c}
                    </p>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>
  );
}
