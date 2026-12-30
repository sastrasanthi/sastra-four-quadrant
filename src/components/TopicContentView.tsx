import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderArchive,
  Loader2,
  Presentation,
  RefreshCw,
} from 'lucide-react';
import type {
  CourseMetadata,
  FourQuadrantTopicContent,
  LessonPlanData,
  LogoAsset,
  UploadedDocument,
} from '../types/course';
import { downloadExportFile, suggestNextTopicId } from '../lib/api';
import { MindMapVisual } from './MindMapVisual';

interface TopicContentViewProps {
  metadata: CourseMetadata;
  onTopicIdChange: (id: string) => void;
  syllabusDoc: UploadedDocument | null;
  ebookDoc: UploadedDocument | null;
  logo: LogoAsset | null;
  lessonPlan: LessonPlanData | null;
  activeContent: FourQuadrantTopicContent | null;
  generatedTopics: Record<string, FourQuadrantTopicContent>;
  isGenerating: boolean;
  onGenerateTopic: (topicId: string, useSessionContinuity: boolean) => void;
  onSelectExistingTopic: (topicId: string) => void;
  onOpenQuadrantView: () => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

type DeliverableKey =
  | 'notes'
  | 'ppt'
  | 'activities'
  | 'triggers'
  | 'summary'
  | 'mcqs'
  | 'blooms'
  | 'usecases'
  | 'cheatsheet';

const DELIVERABLE_TABS: { key: DeliverableKey; label: string; shortLabel: string }[] = [
  { key: 'notes', label: '1. Detailed Notes', shortLabel: 'Notes' },
  { key: 'ppt', label: '2. Ready PPT', shortLabel: 'PPT' },
  { key: 'activities', label: '3. Activities', shortLabel: 'Activities' },
  { key: 'triggers', label: '4. Trigger Questions', shortLabel: 'Triggers' },
  { key: 'summary', label: '5. Summary & Mind Map', shortLabel: 'Mind Map' },
  { key: 'mcqs', label: '6. MCQs (15)', shortLabel: 'MCQs' },
  { key: 'blooms', label: "7. Bloom's (12)", shortLabel: "Bloom's" },
  { key: 'usecases', label: '8. Use Cases (5)', shortLabel: 'Use Cases' },
  { key: 'cheatsheet', label: '9. Cheat Sheet', shortLabel: 'Cheat Sheet' },
];

export function TopicContentView({
  metadata,
  onTopicIdChange,
  syllabusDoc,
  ebookDoc,
  logo,
  lessonPlan,
  activeContent,
  generatedTopics,
  isGenerating,
  onGenerateTopic,
  onSelectExistingTopic,
  onOpenQuadrantView,
  onNotify,
}: TopicContentViewProps) {
  const [activeDeliverable, setActiveDeliverable] = useState<DeliverableKey>('notes');
  const [slideIdx, setSlideIdx] = useState(0);
  const [showAnswerKeys, setShowAnswerKeys] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [bloomsFilter, setBloomsFilter] = useState<string>('All');
  const [exportingFormat, setExportingFormat] = useState<'docx' | 'pptx' | 'pdf' | 'zip' | null>(null);
  const [nextTopicDraft, setNextTopicDraft] = useState('');

  useEffect(() => {
    setSlideIdx(0);
    setSelectedAnswers({});
    setBloomsFilter('All');
    if (activeContent) {
      setNextTopicDraft(suggestNextTopicId(activeContent.topicId, lessonPlan));
    }
  }, [activeContent?.topicId, lessonPlan]);

  const currentTopicId = metadata.topicId.trim();
  const matchedLessonRow = lessonPlan?.rows.find(
    (r) => r.topicId.trim().toLowerCase() === currentTopicId.toLowerCase()
  );
  const canGenerate = Boolean(currentTopicId && (syllabusDoc || ebookDoc || matchedLessonRow));

  const handleExport = async (format: 'docx' | 'pptx' | 'pdf' | 'zip') => {
    if (!activeContent) return;
    setExportingFormat(format);
    try {
      const endpoint = `/api/export/topic/${format}`;
      const suffix = format === 'zip' ? '_4Q_Package.zip' : `.${format}`;
      await downloadExportFile(
        endpoint,
        { content: activeContent, logoDataUrl: logo?.dataUrl },
        `${activeContent.fileBaseName}${suffix}`
      );
      onNotify(`Downloaded ${activeContent.fileBaseName}${suffix}`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`, 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  const generatedKeys = Object.keys(generatedTopics);

  return (
    <div className="space-y-6">
      {/* Topic ID Lookup & Action Bar */}
      <div className="bg-surface border border-line rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-end gap-4 justify-between">
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-1">
            <div className="w-full sm:w-36 space-y-1">
              <label htmlFor="topic-id-input" className="text-[11px] font-semibold text-ink-muted">
                Topic ID
              </label>
              <input
                id="topic-id-input"
                type="text"
                value={metadata.topicId}
                onChange={(e) => onTopicIdChange(e.target.value)}
                placeholder="e.g., 2.3"
                className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-sm font-mono-tabular font-semibold text-navy-900 focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900"
              />
            </div>

            {lessonPlan?.rows?.length ? (
              <div className="w-full sm:flex-1 max-w-md space-y-1">
                <label htmlFor="topic-id-select" className="text-[11px] font-semibold text-ink-muted">
                  Pick from Lesson Plan
                </label>
                <select
                  id="topic-id-select"
                  value={matchedLessonRow?.topicId || ''}
                  onChange={(e) => {
                    if (e.target.value) onTopicIdChange(e.target.value);
                  }}
                  className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-xs text-ink focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900"
                >
                  <option value="">Select a topic from schedule...</option>
                  {lessonPlan.rows.map((r) => (
                    <option key={r.topicId} value={r.topicId}>
                      {r.topicId} — {r.topic} ({r.unit})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onGenerateTopic(currentTopicId, Boolean(activeContent?.previousInteractionId))}
              disabled={!canGenerate || isGenerating}
              className="px-4 py-2 text-xs font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : activeContent?.topicId === currentTopicId ? (
                <RefreshCw className="w-3.5 h-3.5" />
              ) : (
                <FileText className="w-3.5 h-3.5" />
              )}
              {isGenerating
                ? 'Generating 9 items...'
                : activeContent?.topicId === currentTopicId
                ? `Regenerate ${currentTopicId}`
                : `Generate Topic ${currentTopicId || ''}`}
            </button>

            {generatedKeys.length > 0 && (
              <button
                type="button"
                onClick={onOpenQuadrantView}
                className="px-3.5 py-2 text-xs font-medium text-navy-900 border border-line-strong rounded-md hover:bg-canvas transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <FolderArchive className="w-3.5 h-3.5" />
                Q1–Q4 Folders ({generatedKeys.length})
              </button>
            )}
          </div>
        </div>

        {/* Live Match Preview */}
        {matchedLessonRow ? (
          <div className="mt-4 pt-3.5 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="font-mono-tabular font-semibold text-crimson-700 mr-2">
                {matchedLessonRow.topicId}
              </span>
              <span className="font-semibold text-navy-900">{matchedLessonRow.topic}</span>
              <p className="text-ink-muted mt-0.5 leading-snug">
                Learning Outcome: {matchedLessonRow.learningOutcome}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-ink-muted whitespace-nowrap shrink-0">
              <span>{matchedLessonRow.unit}</span>
              <span aria-hidden="true">·</span>
              <span>{matchedLessonRow.coMapping}</span>
              <span aria-hidden="true">·</span>
              <span>{matchedLessonRow.bloomsLevel}</span>
            </div>
          </div>
        ) : (
          currentTopicId &&
          !isGenerating && (
            <p className="mt-3 pt-3 border-t border-line text-xs text-ink-muted">
              {lessonPlan
                ? `Topic ID ${currentTopicId} is not in the current Lesson Plan table. The generator will search the uploaded syllabus and ebook directly.`
                : 'Generate a Lesson Plan first for exact Learning Outcome matching, or generate directly from uploaded syllabus and ebook files.'}
            </p>
          )
        )}

        {/* Quick switch pills for already generated topics in this session */}
        {generatedKeys.length > 1 && (
          <div className="mt-3 pt-3 border-t border-line flex flex-wrap items-center gap-2 text-xs">
            <span className="text-ink-muted font-medium">Generated in session:</span>
            {generatedKeys.map((tid) => (
              <button
                key={tid}
                type="button"
                onClick={() => onSelectExistingTopic(tid)}
                className={`px-2.5 py-1 rounded-md font-mono-tabular text-[11px] font-medium transition-colors whitespace-nowrap ${
                  activeContent?.topicId === tid
                    ? 'bg-navy-900 text-white'
                    : 'bg-canvas text-ink hover:bg-navy-50'
                }`}
              >
                {tid}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Loading State */}
      {isGenerating && (
        <div className="bg-surface border border-line rounded-xl p-10 flex flex-col items-center justify-center text-center min-h-[420px]">
          <Loader2 className="w-8 h-8 text-navy-900 animate-spin mb-4" />
          <h3 className="font-display text-xl font-semibold text-navy-900">
            Generating All 9 Deliverables for Topic {currentTopicId}
          </h3>
          <p className="text-sm text-ink-muted max-w-lg mt-2 leading-relaxed">
            Creating Detailed Notes, Ready-to-use PPT slides with speaker notes, Activities, Trigger Questions,
            Summary & Mind Map, 15 verified MCQs, 12 Bloom&apos;s Questions, 5 Use Cases, and Exam Cheat Sheet
            strictly from your uploaded course materials.
          </p>
        </div>
      )}

      {/* Empty State */}
      {!isGenerating && !activeContent && (
        <div className="bg-surface border border-line rounded-xl p-8 md:p-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-crimson-700">Tab 2 · Four Quadrant Topic Content Generator</p>
            <h2 className="font-display text-2xl md:text-3xl font-semibold text-navy-900 mt-1.5 leading-tight">
              Produce all 9 faculty-ready deliverables for any single Topic ID
            </h2>
            <p className="text-sm text-ink-muted mt-3 leading-relaxed">
              Enter a Topic ID (such as <span className="font-mono-tabular font-semibold text-ink">2.3</span>) to
              match its Topic Name and Learning Outcomes from your Lesson Plan and generate a complete, verified
              package organized across Q1–Q4.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-2.5 text-xs text-ink border-t border-b border-line py-4">
              {DELIVERABLE_TABS.map((t) => (
                <div key={t.key} className="font-medium">
                  {t.label}
                </div>
              ))}
            </div>
            <p className="text-xs text-ink-muted mt-5">
              Exports are named automatically in the format <span className="font-mono-tabular font-medium text-ink">TopicID_TopicName</span> as editable{' '}
              <span className="font-mono-tabular font-medium text-ink">.docx</span>,{' '}
              <span className="font-mono-tabular font-medium text-ink">.pptx</span>, and{' '}
              <span className="font-mono-tabular font-medium text-ink">.pdf</span>.
            </p>
          </div>
        </div>
      )}

      {/* Active Generated Topic Content */}
      {!isGenerating && activeContent && (
        <div className="space-y-5">
          {/* Deliverable Export Header */}
          <div className="bg-surface border border-line rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              {logo && (
                <div className="hidden sm:flex h-11 px-2 items-center justify-center border border-line rounded-md bg-canvas shrink-0">
                  <img
                    src={logo.dataUrl}
                    alt="University logo"
                    referrerPolicy="no-referrer"
                    className="max-h-8 max-w-[96px] object-contain"
                  />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span className="font-mono-tabular font-semibold text-crimson-700">{activeContent.topicId}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeContent.unit}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeContent.coMapping}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular truncate">{activeContent.fileBaseName}</span>
                </div>
                <h2 className="font-display text-xl md:text-2xl font-semibold text-navy-900 mt-0.5 leading-snug">
                  {activeContent.topicName}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleExport('docx')}
                disabled={exportingFormat !== null}
                className="px-3 py-2 text-xs font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                {exportingFormat === 'docx' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                .docx
              </button>
              <button
                type="button"
                onClick={() => handleExport('pptx')}
                disabled={exportingFormat !== null}
                className="px-3 py-2 text-xs font-medium text-white bg-crimson-700 rounded-md hover:bg-crimson-600 disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                {exportingFormat === 'pptx' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Presentation className="w-3.5 h-3.5" />}
                .pptx
              </button>
              <button
                type="button"
                onClick={() => handleExport('pdf')}
                disabled={exportingFormat !== null}
                className="px-3 py-2 text-xs font-medium text-navy-900 bg-navy-50 border border-navy-900/20 rounded-md hover:bg-navy-100 disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                {exportingFormat === 'pdf' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                .pdf
              </button>
              <button
                type="button"
                onClick={() => handleExport('zip')}
                disabled={exportingFormat !== null}
                className="px-3 py-2 text-xs font-medium text-ink border border-line-strong rounded-md hover:bg-canvas disabled:opacity-60 transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                {exportingFormat === 'zip' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderArchive className="w-3.5 h-3.5" />}
                Q1–Q4 .zip
              </button>
            </div>
          </div>

          {/* 9-Deliverable Segmented Navigation */}
          <div className="bg-surface border border-line rounded-xl overflow-hidden">
            <div className="border-b border-line px-3 py-2 flex items-center gap-1 overflow-x-auto table-scroll bg-canvas/50">
              {DELIVERABLE_TABS.map((tab) => {
                const active = activeDeliverable === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveDeliverable(tab.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-navy-900 text-white'
                        : 'text-ink-muted hover:text-navy-900 hover:bg-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="p-6">
              {/* 1. Detailed Topic Notes */}
              {activeDeliverable === 'notes' && (
                <div className="space-y-6 max-w-4xl">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-navy-900">Detailed Topic Notes</h3>
                    <p className="text-sm text-ink mt-2 leading-relaxed">
                      {activeContent.deliverables.detailedNotes.overview}
                    </p>
                  </div>

                  {activeContent.deliverables.detailedNotes.sections.map((sec, idx) => (
                    <article key={idx} className="pt-5 border-t border-line space-y-3">
                      <h4 className="font-display text-lg font-semibold text-navy-900">
                        {idx + 1}. {sec.heading}
                      </h4>
                      <p className="text-sm text-ink leading-relaxed">{sec.content}</p>
                      <ul className="space-y-1.5 pl-4 list-disc text-sm text-ink leading-relaxed">
                        {sec.keyPoints.map((kp, kIdx) => (
                          <li key={kIdx}>{kp}</li>
                        ))}
                      </ul>
                      {sec.formulasOrExamples && sec.formulasOrExamples.length > 0 && (
                        <div className="bg-navy-50 border border-line rounded-lg p-3.5 space-y-1.5">
                          <p className="text-[11px] font-semibold text-navy-900">Formulas & Worked Examples</p>
                          {sec.formulasOrExamples.map((fx, fIdx) => (
                            <p key={fIdx} className="font-mono-tabular text-xs text-ink leading-relaxed">
                              {fx}
                            </p>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}

                  {activeContent.deliverables.detailedNotes.glossary.length > 0 && (
                    <div className="pt-5 border-t border-line">
                      <h4 className="font-display text-base font-semibold text-navy-900 mb-3">Key Terms & Glossary</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                        {activeContent.deliverables.detailedNotes.glossary.map((g, i) => (
                          <div key={i} className="text-xs leading-relaxed">
                            <span className="font-semibold text-navy-900">{g.term}: </span>
                            <span className="text-ink-muted">{g.definition}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. Ready-to-Use PPT Slides Preview */}
              {activeDeliverable === 'ppt' && (() => {
                const slides = activeContent.deliverables.pptSlides;
                const current = slides[slideIdx] || slides[0];
                if (!current) return <p className="text-sm text-ink-muted">No slides generated.</p>;
                const isTitle = slideIdx === 0 || current.layoutType === 'title';

                return (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-semibold text-navy-900">
                          Ready-to-Use Presentation Deck ({slides.length} Slides)
                        </h3>
                        <p className="text-xs text-ink-muted mt-0.5">
                          Exported as fully editable 16:9 PowerPoint (.pptx) with embedded logo and speaker notes.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                          disabled={slideIdx === 0}
                          className="p-2 border border-line-strong rounded-md hover:bg-canvas disabled:opacity-40"
                          aria-label="Previous slide"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-mono-tabular font-semibold text-navy-900 px-2">
                          Slide {slideIdx + 1} / {slides.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                          disabled={slideIdx >= slides.length - 1}
                          className="p-2 border border-line-strong rounded-md hover:bg-canvas disabled:opacity-40"
                          aria-label="Next slide"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* 16:9 Slide Frame */}
                    <div
                      className={`aspect-[16/9] max-w-4xl mx-auto rounded-lg border border-line-strong overflow-hidden flex flex-col justify-between ${
                        isTitle ? 'bg-navy-900 text-white' : 'bg-white text-ink'
                      }`}
                    >
                      {isTitle ? (
                        <>
                          <div className="p-8 md:p-10 flex-1 flex flex-col justify-between">
                            <div className="flex items-start justify-between">
                              {logo ? (
                                <div className="bg-white rounded px-3 py-1.5 inline-flex items-center">
                                  <img
                                    src={logo.dataUrl}
                                    alt="University logo"
                                    referrerPolicy="no-referrer"
                                    className="h-9 object-contain"
                                  />
                                </div>
                              ) : (
                                <span className="text-xs font-semibold tracking-wider text-navy-100">SASTRA UNIVERSITY</span>
                              )}
                              <span className="text-xs font-mono-tabular text-navy-100">
                                Topic {activeContent.topicId} · {activeContent.unit}
                              </span>
                            </div>
                            <div>
                              <h4 className="font-display text-2xl md:text-4xl font-semibold leading-tight">
                                {activeContent.topicName}
                              </h4>
                              <p className="text-sm text-navy-100 mt-3">
                                {activeContent.subjectCode} · {activeContent.subjectName} — Semester {activeContent.semester}
                              </p>
                            </div>
                          </div>
                          <div className="h-10 bg-crimson-700 px-8 flex items-center justify-between text-[11px] text-white font-medium">
                            <span>Four Quadrant e-Content Presentation</span>
                            <span className="font-mono-tabular">1 / {slides.length}</span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <div className="h-1.5 bg-navy-900" />
                            <div className="h-0.5 bg-crimson-700" />
                          </div>
                          <div className="p-6 md:p-8 flex-1 flex flex-col min-h-0">
                            <div className="flex items-start justify-between gap-4 mb-4">
                              <div>
                                <p className="text-[10px] font-semibold text-crimson-700 capitalize">
                                  Topic {activeContent.topicId} · {current.layoutType}
                                </p>
                                <h4 className="font-display text-xl md:text-2xl font-semibold text-navy-900 leading-snug mt-0.5">
                                  {current.title}
                                </h4>
                                {current.subtitle && (
                                  <p className="text-xs text-ink-muted mt-0.5 italic">{current.subtitle}</p>
                                )}
                              </div>
                              {logo && (
                                <img
                                  src={logo.dataUrl}
                                  alt="University logo"
                                  referrerPolicy="no-referrer"
                                  className="h-8 max-w-[100px] object-contain shrink-0"
                                />
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 flex-1 min-h-0">
                              <ul className="md:col-span-2 space-y-2.5 text-sm text-ink leading-relaxed pl-4 list-disc overflow-y-auto">
                                {current.bullets.map((b, bIdx) => (
                                  <li key={bIdx}>{b}</li>
                                ))}
                              </ul>
                              <div className="bg-navy-50 border border-line rounded-md p-3.5 text-xs overflow-y-auto">
                                <p className="font-semibold text-crimson-700 text-[10px] mb-1.5">Visual Cue</p>
                                <p className="text-ink leading-relaxed">{current.visualCue}</p>
                              </div>
                            </div>
                          </div>
                          <div className="border-t border-line px-6 py-2.5 flex items-center justify-between text-[11px] text-ink-muted">
                            <span className="truncate">
                              {activeContent.subjectCode} · {activeContent.topicId}: {activeContent.topicName}
                            </span>
                            <span className="font-mono-tabular font-semibold text-navy-900 shrink-0 ml-2">
                              {slideIdx + 1} / {slides.length}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Speaker Notes Panel */}
                    <div className="max-w-4xl mx-auto bg-canvas border border-line rounded-lg p-4">
                      <p className="text-[11px] font-semibold text-navy-900 mb-1">Speaker Notes — Slide {slideIdx + 1}</p>
                      <p className="text-xs text-ink leading-relaxed">{current.speakerNotes}</p>
                    </div>

                    {/* Thumbnail Strip */}
                    <div className="flex gap-2 overflow-x-auto table-scroll pb-1">
                      {slides.map((s, idx) => (
                        <button
                          key={s.slideNumber}
                          type="button"
                          onClick={() => setSlideIdx(idx)}
                          className={`px-3 py-2 rounded-md border text-left shrink-0 w-40 transition-colors ${
                            idx === slideIdx
                              ? 'border-navy-900 bg-navy-50'
                              : 'border-line bg-white hover:bg-canvas'
                          }`}
                        >
                          <p className="text-[10px] font-mono-tabular font-semibold text-crimson-700">
                            Slide {s.slideNumber}
                          </p>
                          <p className="text-[11px] font-medium text-ink truncate mt-0.5">{s.title}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* 3. Activities */}
              {activeDeliverable === 'activities' && (
                <div className="space-y-5 max-w-4xl">
                  <h3 className="font-display text-xl font-semibold text-navy-900">
                    Classroom & Self-Learning Activities ({activeContent.deliverables.activities.length})
                  </h3>
                  {activeContent.deliverables.activities.map((act, idx) => (
                    <div key={idx} className="border-t border-line pt-5 space-y-2.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h4 className="font-display text-base font-semibold text-navy-900">
                          Activity {idx + 1}: {act.title}
                        </h4>
                        <span className="text-xs font-mono-tabular text-ink-muted">
                          {act.type} · {act.durationMinutes} min
                        </span>
                      </div>
                      <p className="text-xs text-ink leading-relaxed">
                        <strong className="text-navy-900">Objective:</strong> {act.objective}
                      </p>
                      <ol className="list-decimal pl-5 space-y-1 text-xs text-ink leading-relaxed">
                        {act.instructions.map((ins, i) => (
                          <li key={i}>{ins}</li>
                        ))}
                      </ol>
                      <p className="text-xs text-crimson-700">
                        <strong>Expected Outcome:</strong> {act.expectedOutcome}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* 4. Trigger Questions */}
              {activeDeliverable === 'triggers' && (
                <div className="space-y-4 max-w-4xl">
                  <h3 className="font-display text-xl font-semibold text-navy-900">
                    Trigger Questions ({activeContent.deliverables.triggerQuestions.length})
                  </h3>
                  <div className="divide-y divide-line">
                    {activeContent.deliverables.triggerQuestions.map((tq, idx) => (
                      <div key={idx} className="py-4 space-y-1.5">
                        <p className="text-sm font-semibold text-navy-900 leading-snug">
                          {idx + 1}. {tq.question}
                        </p>
                        <p className="text-xs text-ink-muted">
                          <strong className="text-ink">Purpose:</strong> {tq.purpose}
                        </p>
                        <p className="text-xs text-ink-muted">
                          <strong className="text-crimson-700">Discussion Hint:</strong> {tq.discussionHint}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. Summary + Mind Map */}
              {activeDeliverable === 'summary' && (
                <div className="space-y-6">
                  <div className="max-w-4xl">
                    <h3 className="font-display text-xl font-semibold text-navy-900">Executive Summary</h3>
                    <p className="text-sm text-ink mt-2 leading-relaxed">
                      {activeContent.deliverables.summaryAndMindMap.executiveSummary}
                    </p>
                    <ul className="mt-3 pl-5 list-disc space-y-1.5 text-sm text-ink leading-relaxed">
                      {activeContent.deliverables.summaryAndMindMap.keyTakeaways.map((kt, i) => (
                        <li key={i}>{kt}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-display text-base font-semibold text-navy-900 mb-3">
                      Topic Concept Mind Map
                    </h4>
                    <MindMapVisual
                      centralNode={activeContent.deliverables.summaryAndMindMap.centralNode}
                      branches={activeContent.deliverables.summaryAndMindMap.branches}
                    />
                  </div>
                </div>
              )}

              {/* 6. MCQs (15) */}
              {activeDeliverable === 'mcqs' && (
                <div className="space-y-5 max-w-4xl">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-navy-900">
                        Multiple Choice Questions ({activeContent.deliverables.mcqs.length})
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Test any answer interactively or reveal the full verified answer key below.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAnswerKeys((v) => !v)}
                      className="px-3.5 py-2 text-xs font-medium text-navy-900 border border-line-strong rounded-md hover:bg-canvas flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {showAnswerKeys ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {showAnswerKeys ? 'Hide Answer Key' : 'Show Answer Key'}
                    </button>
                  </div>

                  <div className="divide-y divide-line">
                    {activeContent.deliverables.mcqs.map((m) => {
                      const picked = selectedAnswers[m.number];
                      const reveal = showAnswerKeys || Boolean(picked);
                      return (
                        <div key={m.number} className="py-4 space-y-2.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-sm font-semibold text-ink leading-snug">
                              <span className="font-mono-tabular text-navy-900 mr-1.5">Q{m.number}.</span>
                              {m.question}
                            </p>
                            <span className="text-[11px] text-ink-muted whitespace-nowrap">
                              {m.bloomsLevel} · {m.difficulty}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                              const isCorrect = m.correctAnswer === opt;
                              const isPicked = picked === opt;
                              let cls = 'border-line bg-white hover:bg-canvas text-ink';
                              if (reveal && isCorrect) cls = 'border-emerald-700 bg-emerald-50 text-emerald-950 font-medium';
                              else if (isPicked && !isCorrect) cls = 'border-crimson-700 bg-crimson-50 text-crimson-700';

                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setSelectedAnswers((prev) => ({ ...prev, [m.number]: opt }))}
                                  className={`text-left text-xs rounded-md border px-3 py-2 transition-colors ${cls}`}
                                >
                                  <span className="font-mono-tabular font-semibold mr-1.5">{opt})</span>
                                  {m.options[opt]}
                                </button>
                              );
                            })}
                          </div>
                          {reveal && (
                            <p className="text-xs text-ink-muted bg-canvas rounded-md px-3 py-2 border border-line">
                              <strong className="text-navy-900">Answer: {m.correctAnswer}</strong> — {m.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 7. Bloom's Taxonomy Questions (12) */}
              {activeDeliverable === 'blooms' && (() => {
                const levels = ['All', 'Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'];
                const filtered =
                  bloomsFilter === 'All'
                    ? activeContent.deliverables.bloomsQuestions
                    : activeContent.deliverables.bloomsQuestions.filter((q) => q.level === bloomsFilter);

                return (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="font-display text-xl font-semibold text-navy-900">
                        Bloom&apos;s Taxonomy Questions ({activeContent.deliverables.bloomsQuestions.length})
                      </h3>
                      <div className="flex flex-wrap items-center gap-1 p-1 bg-canvas border border-line rounded-lg">
                        {levels.map((lv) => (
                          <button
                            key={lv}
                            type="button"
                            onClick={() => setBloomsFilter(lv)}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                              bloomsFilter === lv
                                ? 'bg-white text-navy-900 shadow-xs'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {lv}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="overflow-x-auto table-scroll border border-line rounded-lg">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-navy-900 text-white text-left">
                            <th className="py-2.5 px-3 text-center w-12">#</th>
                            <th className="py-2.5 px-3 w-28">Level</th>
                            <th className="py-2.5 px-3">Question</th>
                            <th className="py-2.5 px-3 text-center w-16">Marks</th>
                            <th className="py-2.5 px-3 w-1/3">Answer Outline</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map((bq, i) => (
                            <tr
                              key={bq.number}
                              className={`border-b border-line ${i % 2 === 1 ? 'bg-canvas/50' : 'bg-white'}`}
                            >
                              <td className="py-2.5 px-3 text-center font-mono-tabular text-ink-muted">{bq.number}</td>
                              <td className="py-2.5 px-3 font-semibold text-crimson-700 whitespace-nowrap">
                                {bq.level}
                              </td>
                              <td className="py-2.5 px-3 font-medium text-ink leading-relaxed">{bq.question}</td>
                              <td className="py-2.5 px-3 text-center font-mono-tabular text-navy-900">{bq.marks}</td>
                              <td className="py-2.5 px-3 text-ink-muted leading-relaxed">{bq.answerOutline}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}

              {/* 8. Use Cases (5) */}
              {activeDeliverable === 'usecases' && (
                <div className="space-y-4 max-w-4xl">
                  <h3 className="font-display text-xl font-semibold text-navy-900">
                    Applied Use Cases ({activeContent.deliverables.useCases.length})
                  </h3>
                  <div className="divide-y divide-line">
                    {activeContent.deliverables.useCases.map((uc) => (
                      <article key={uc.number} className="py-4 space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="font-display text-base font-semibold text-navy-900">
                            Case {uc.number}: {uc.title}
                          </h4>
                          <span className="text-xs text-ink-muted">{uc.domain}</span>
                        </div>
                        <p className="text-xs text-ink leading-relaxed">
                          <strong>Scenario:</strong> {uc.scenario}
                        </p>
                        <p className="text-xs text-ink-muted leading-relaxed">
                          <strong className="text-navy-900">Concept Applied:</strong> {uc.conceptApplied}
                        </p>
                        <p className="text-xs text-crimson-700 leading-relaxed">
                          <strong>Outcome:</strong> {uc.outcome}
                        </p>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {/* 9. Cheat Sheet */}
              {activeDeliverable === 'cheatsheet' && (
                <div className="space-y-5 max-w-4xl">
                  <div>
                    <p className="text-xs font-semibold text-crimson-700">Exam Revision Sheet</p>
                    <h3 className="font-display text-xl font-semibold text-navy-900 mt-0.5">
                      {activeContent.deliverables.cheatSheet.title}
                    </h3>
                  </div>

                  {activeContent.deliverables.cheatSheet.coreDefinitions.length > 0 && (
                    <div className="border border-line rounded-lg p-4 bg-canvas/50">
                      <h4 className="text-xs font-semibold text-navy-900 mb-2">Core Definitions</h4>
                      <ul className="space-y-1.5 text-xs text-ink leading-relaxed pl-4 list-disc">
                        {activeContent.deliverables.cheatSheet.coreDefinitions.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeContent.deliverables.cheatSheet.sections.map((sec, idx) => (
                      <div key={idx} className="border border-line rounded-lg p-4 bg-white">
                        <h4 className="text-xs font-semibold text-crimson-700 mb-2">{sec.category}</h4>
                        <ul className="space-y-1.5 text-xs text-ink leading-relaxed pl-4 list-disc">
                          {sec.items.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  {activeContent.deliverables.cheatSheet.quickFormulasOrRules.length > 0 && (
                    <div className="bg-navy-50 border border-line rounded-lg p-4 space-y-1.5">
                      <h4 className="text-xs font-semibold text-navy-900">Quick Formulas & Rules</h4>
                      {activeContent.deliverables.cheatSheet.quickFormulasOrRules.map((f, i) => (
                        <p key={i} className="font-mono-tabular text-xs text-ink">
                          {f}
                        </p>
                      ))}
                    </div>
                  )}

                  {activeContent.deliverables.cheatSheet.commonPitfalls.length > 0 && (
                    <div className="border border-line rounded-lg p-4 bg-crimson-50/40">
                      <h4 className="text-xs font-semibold text-crimson-700 mb-2">Common Exam Pitfalls</h4>
                      <ul className="space-y-1 text-xs text-ink leading-relaxed pl-4 list-disc">
                        {activeContent.deliverables.cheatSheet.commonPitfalls.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quality Verification + Next Topic Action Strip */}
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 items-stretch">
            <div className="xl:col-span-3 bg-surface border border-line rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-4 h-4 text-navy-900 shrink-0" />
                <h3 className="font-display text-base font-semibold text-navy-900">Internal Quality Audit</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs leading-relaxed">
                <div>
                  <span className="font-semibold text-ink">Technical Accuracy: </span>
                  <span className="text-ink-muted">{activeContent.qualityCheck.technicalAccuracy}</span>
                </div>
                <div>
                  <span className="font-semibold text-ink">Grammar & Spelling: </span>
                  <span className="text-ink-muted">{activeContent.qualityCheck.grammarSpelling}</span>
                </div>
                <div>
                  <span className="font-semibold text-ink">Formulas & Numerics: </span>
                  <span className="text-ink-muted">{activeContent.qualityCheck.numericComputations}</span>
                </div>
                <div>
                  <span className="font-semibold text-ink">MCQ Key Audit: </span>
                  <span className="text-ink-muted">{activeContent.qualityCheck.mcqVerification}</span>
                </div>
              </div>
            </div>

            <div className="xl:col-span-2 bg-navy-900 text-white rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium text-navy-100">Session Continuity</p>
                <h3 className="font-display text-lg font-semibold mt-0.5">Generate Next Topic</h3>
                <p className="text-xs text-navy-100 mt-1 leading-relaxed">
                  Keeps the same course context and uploaded syllabus/ebook grounding.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={nextTopicDraft}
                  onChange={(e) => setNextTopicDraft(e.target.value)}
                  placeholder="e.g., 2.4"
                  aria-label="Next Topic ID"
                  className="w-28 rounded-md bg-white text-navy-900 font-mono-tabular font-semibold px-3 py-2 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!nextTopicDraft.trim() || isGenerating}
                  onClick={() => {
                    const nextId = nextTopicDraft.trim();
                    onTopicIdChange(nextId);
                    onGenerateTopic(nextId, true);
                  }}
                  className="flex-1 px-4 py-2 text-xs font-semibold bg-crimson-700 hover:bg-crimson-600 text-white rounded-md transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                >
                  Next Topic
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
