import React, { useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Download,
  Folder,
  FolderArchive,
  Globe,
  Loader2,
  Video,
} from 'lucide-react';
import type { FourQuadrantTopicContent, LogoAsset } from '../types/course';
import { downloadExportFile } from '../lib/api';

interface QuadrantViewProps {
  generatedTopics: Record<string, FourQuadrantTopicContent>;
  selectedTopicId: string | null;
  onSelectTopic: (topicId: string) => void;
  onJumpToTopicGenerator: () => void;
  logo: LogoAsset | null;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function QuadrantView({
  generatedTopics,
  selectedTopicId,
  onSelectTopic,
  onJumpToTopicGenerator,
  logo,
  onNotify,
}: QuadrantViewProps) {
  const [exporting, setExporting] = useState<string | null>(null);
  const topicIds = Object.keys(generatedTopics);

  const active =
    (selectedTopicId && generatedTopics[selectedTopicId]) ||
    (topicIds.length > 0 ? generatedTopics[topicIds[0]] : null);

  const handleDownload = async (format: 'docx' | 'pptx' | 'pdf' | 'zip') => {
    if (!active) return;
    setExporting(format);
    try {
      const suffix = format === 'zip' ? '_4Q_Package.zip' : `.${format}`;
      await downloadExportFile(
        `/api/export/topic/${format}`,
        { content: active, logoDataUrl: logo?.dataUrl },
        `${active.fileBaseName}${suffix}`
      );
      onNotify(`Downloaded ${active.fileBaseName}${suffix}`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Export failed.', 'error');
    } finally {
      setExporting(null);
    }
  };

  if (!active) {
    return (
      <div className="bg-surface border border-line rounded-xl p-8 md:p-12">
        <div className="max-w-xl">
          <p className="text-xs font-semibold text-crimson-700">Quadrant Organization View</p>
          <h2 className="font-display text-2xl font-semibold text-navy-900 mt-1.5">
            Four Quadrant folders appear here once you generate a topic
          </h2>
          <p className="text-sm text-ink-muted mt-3 leading-relaxed">
            Every generated Topic ID is automatically organized into Q1 (e-Tutorial), Q2 (e-Content), Q3 (Web
            Resources), and Q4 (Self-Assessment) folders ready for direct download.
          </p>
          <button
            type="button"
            onClick={onJumpToTopicGenerator}
            className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 transition-colors"
          >
            Open Topic Content Generator
          </button>
        </div>
      </div>
    );
  }

  const { deliverables, quadrantIndex } = active;

  return (
    <div className="space-y-6">
      {/* Header & Topic Folder Selector */}
      <div className="bg-surface border border-line rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-crimson-700">Four Quadrant Folder Archive</p>
          <h2 className="font-display text-2xl font-semibold text-navy-900 mt-0.5">
            {active.topicId}: {active.topicName}
          </h2>
          <p className="text-xs text-ink-muted mt-1">
            {active.subjectCode} · {active.subjectName} · Semester {active.semester} · Folder:{' '}
            <span className="font-mono-tabular text-ink">{active.fileBaseName}/</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleDownload('zip')}
            className="px-4 py-2 text-xs font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
          >
            {exporting === 'zip' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderArchive className="w-3.5 h-3.5" />}
            Download Q1–Q4 Folder (.zip)
          </button>
        </div>
      </div>

      {/* Topic ID Folders Strip */}
      {topicIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {topicIds.map((tid) => {
            const item = generatedTopics[tid];
            const isSel = tid === active.topicId;
            return (
              <button
                key={tid}
                type="button"
                onClick={() => onSelectTopic(tid)}
                className={`px-3.5 py-2 rounded-lg border text-left transition-colors flex items-center gap-2 ${
                  isSel
                    ? 'border-navy-900 bg-navy-50 text-navy-900'
                    : 'border-line bg-surface text-ink hover:bg-canvas'
                }`}
              >
                <Folder className={`w-4 h-4 shrink-0 ${isSel ? 'text-navy-900' : 'text-ink-muted'}`} />
                <span className="font-mono-tabular text-xs font-semibold">{tid}</span>
                <span className="text-xs truncate max-w-[180px] text-ink-muted">{item.topicName}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 4 Standard Quadrant Folders Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Q1 (e-Tutorial) */}
        <section className="bg-surface border border-line rounded-xl p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-line">
            <div className="flex items-center gap-2.5">
              <Video className="w-5 h-5 text-navy-900 shrink-0" />
              <div>
                <h3 className="font-display text-lg font-semibold text-navy-900">Q1 · e-Tutorial</h3>
                <p className="text-xs text-ink-muted">Video, Audio, PPT with voice-over, Animation</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleDownload('pptx')}
              disabled={exporting !== null}
              className="px-2.5 py-1.5 text-[11px] font-medium text-navy-900 border border-line-strong rounded hover:bg-canvas flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Download className="w-3 h-3" />
              .pptx
            </button>
          </div>
          <div className="pt-4 space-y-4 text-xs leading-relaxed flex-1">
            <div>
              <h4 className="font-semibold text-ink mb-1">Video Script Outline</h4>
              <ul className="pl-4 list-disc space-y-1 text-ink-muted">
                {quadrantIndex.q1Tutorial.videoScriptOutline.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-ink mb-1">Audio Narration & Voice-Over Notes</h4>
              <p className="text-ink-muted mb-1">{quadrantIndex.q1Tutorial.voiceOverCueSummary}</p>
              <ul className="pl-4 list-disc space-y-1 text-ink-muted">
                {quadrantIndex.q1Tutorial.audioNarrationNotes.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-ink mb-1">Animation Storyboard Cues</h4>
              <ul className="pl-4 list-disc space-y-1 text-ink-muted">
                {quadrantIndex.q1Tutorial.animationStoryboards.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Q2 (e-Content) */}
        <section className="bg-surface border border-line rounded-xl p-6 flex flex-col">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-line">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-crimson-700 shrink-0" />
              <div>
                <h3 className="font-display text-lg font-semibold text-navy-900">Q2 · e-Content</h3>
                <p className="text-xs text-ink-muted">Topic Notes, Ready PPT, Summary, Use Cases, Cheat Sheet</p>
              </div>
            </div>
          </div>
          <div className="pt-4 space-y-2.5 flex-1">
            {[
              {
                name: `${active.fileBaseName}.docx`,
                desc: `Detailed Notes (${deliverables.detailedNotes.sections.length} sections), Summary, ${deliverables.useCases.length} Use Cases, Cheat Sheet`,
                action: () => handleDownload('docx'),
                label: 'DOCX',
              },
              {
                name: `${active.fileBaseName}.pptx`,
                desc: `Ready-to-use presentation deck (${deliverables.pptSlides.length} slides with visual cues & notes)`,
                action: () => handleDownload('pptx'),
                label: 'PPTX',
              },
              {
                name: `${active.fileBaseName}.pdf`,
                desc: 'Print-ready full topic bundle with university logo header on every page',
                action: () => handleDownload('pdf'),
                label: 'PDF',
              },
            ].map((file) => (
              <div
                key={file.name}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-canvas border border-line"
              >
                <div className="min-w-0">
                  <p className="font-mono-tabular text-xs font-semibold text-navy-900 truncate">{file.name}</p>
                  <p className="text-[11px] text-ink-muted mt-0.5 leading-snug">{file.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={file.action}
                  disabled={exporting !== null}
                  className="px-2.5 py-1.5 text-[11px] font-medium text-white bg-navy-900 rounded hover:bg-navy-800 disabled:opacity-50 whitespace-nowrap shrink-0 flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  {file.label}
                </button>
              </div>
            ))}

            <div className="pt-2 text-xs text-ink-muted leading-relaxed">
              <strong className="text-ink">Mind Map Branches:</strong>{' '}
              {deliverables.summaryAndMindMap.branches.map((b) => b.label).join(' · ')}
            </div>
          </div>
        </section>

        {/* Q3 (Web Resources) */}
        <section className="bg-surface border border-line rounded-xl p-6 flex flex-col">
          <div className="flex items-start gap-2.5 pb-4 border-b border-line">
            <Globe className="w-5 h-5 text-navy-900 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-lg font-semibold text-navy-900">Q3 · Web Resources</h3>
              <p className="text-xs text-ink-muted">Website, YouTube, NPTEL, SWAYAM & Paper references</p>
            </div>
          </div>
          <div className="pt-4 divide-y divide-line flex-1">
            {quadrantIndex.q3WebResources.map((res, idx) => (
              <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">{res.label}</p>
                  <span className="text-[11px] font-mono-tabular font-semibold text-crimson-700 shrink-0">
                    {res.category}
                  </span>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed">{res.description}</p>
                <p className="text-[11px] font-mono-tabular text-navy-900">
                  Reference search: {res.searchQueryOrRef}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Q4 (Self-Assessment) */}
        <section className="bg-surface border border-line rounded-xl p-6 flex flex-col">
          <div className="flex items-start gap-2.5 pb-4 border-b border-line">
            <ClipboardCheck className="w-5 h-5 text-crimson-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display text-lg font-semibold text-navy-900">Q4 · Self-Assessment</h3>
              <p className="text-xs text-ink-muted">MCQs (15), Bloom&apos;s Questions (12), Activities, Assignments</p>
            </div>
          </div>
          <div className="pt-4 space-y-4 text-xs flex-1">
            <div className="grid grid-cols-3 gap-3 border-b border-line pb-4">
              <div>
                <p className="font-mono-tabular text-xl font-semibold text-navy-900">{deliverables.mcqs.length}</p>
                <p className="text-[11px] text-ink-muted">Verified MCQs</p>
              </div>
              <div>
                <p className="font-mono-tabular text-xl font-semibold text-navy-900">
                  {deliverables.bloomsQuestions.length}
                </p>
                <p className="text-[11px] text-ink-muted">Bloom&apos;s Questions</p>
              </div>
              <div>
                <p className="font-mono-tabular text-xl font-semibold text-navy-900">
                  {deliverables.activities.length}
                </p>
                <p className="text-[11px] text-ink-muted">Activities</p>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-semibold text-ink">Assignments</h4>
              {quadrantIndex.q4AssignmentPrompts.map((a, i) => (
                <div key={i} className="p-3 rounded-lg bg-canvas border border-line space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold text-navy-900">{a.title}</p>
                    <span className="font-mono-tabular text-[11px] text-crimson-700 shrink-0">
                      {a.marks} Marks
                    </span>
                  </div>
                  <p className="text-ink-muted leading-relaxed">{a.instructions}</p>
                  <p className="text-[11px] text-ink">
                    <strong>Deliverable:</strong> {a.deliverable}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
