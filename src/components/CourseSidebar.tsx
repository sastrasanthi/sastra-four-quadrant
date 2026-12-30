import React, { useRef, useState } from 'react';
import { BookOpen, FileText, Image as ImageIcon, Loader2, Trash2, Upload, ClipboardPaste } from 'lucide-react';
import type { CourseMetadata, LogoAsset, UploadedDocument } from '../types/course';
import { formatBytes } from '../lib/api';

interface CourseSidebarProps {
  metadata: CourseMetadata;
  onMetadataChange: (next: CourseMetadata) => void;
  syllabusDoc: UploadedDocument | null;
  ebookDoc: UploadedDocument | null;
  logo: LogoAsset | null;
  onUploadSyllabus: (file: File) => Promise<void>;
  onUploadEbook: (file: File) => Promise<void>;
  onUploadLogo: (file: File) => Promise<void>;
  onPasteSyllabus: (text: string) => void;
  onPasteEbook: (text: string) => void;
  onClearSyllabus: () => void;
  onClearEbook: () => void;
  onClearLogo: () => void;
  uploadingField: 'syllabus' | 'ebook' | 'logo' | null;
}

export function CourseSidebar({
  metadata,
  onMetadataChange,
  syllabusDoc,
  ebookDoc,
  logo,
  onUploadSyllabus,
  onUploadEbook,
  onUploadLogo,
  onPasteSyllabus,
  onPasteEbook,
  onClearSyllabus,
  onClearEbook,
  onClearLogo,
  uploadingField,
}: CourseSidebarProps) {
  const syllabusInputRef = useRef<HTMLInputElement>(null);
  const ebookInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [pasteTarget, setPasteTarget] = useState<'syllabus' | 'ebook' | null>(null);
  const [pasteDraft, setPasteDraft] = useState('');

  const credits = Math.max(1, Math.min(12, Number(metadata.credits) || 1));
  const totalHrs = credits * 15;
  const theoryHrs = credits * 11;
  const activityHrs = credits * 2;
  const testingHrs = credits * 1;
  const revisionHrs = credits * 1;

  const openPaste = (target: 'syllabus' | 'ebook') => {
    setPasteTarget(target);
    setPasteDraft(target === 'syllabus' ? syllabusDoc?.extractedText || '' : ebookDoc?.extractedText || '');
  };

  const commitPaste = () => {
    const trimmed = pasteDraft.trim();
    if (!trimmed) return;
    if (pasteTarget === 'syllabus') {
      onPasteSyllabus(trimmed);
    } else if (pasteTarget === 'ebook') {
      onPasteEbook(trimmed);
    }
    setPasteTarget(null);
    setPasteDraft('');
  };

  return (
    <aside
      id="course-setup"
      className="w-full lg:w-[320px] xl:w-[336px] shrink-0 bg-surface border-b lg:border-b-0 lg:border-r border-line flex flex-col"
    >
      <div className="p-5 border-b border-line">
        <h2 className="font-display text-lg font-semibold text-navy-900">Course Materials</h2>
        <p className="text-xs text-ink-muted mt-1 leading-relaxed">
          All outputs are generated strictly from the files uploaded here.
        </p>
      </div>

      <div className="p-5 space-y-6 flex-1 overflow-y-auto">
        {/* Syllabus Upload */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-navy-900" />
              Syllabus File
            </label>
            <button
              type="button"
              onClick={() => openPaste('syllabus')}
              className="text-[11px] font-medium text-navy-900 hover:underline whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <ClipboardPaste className="w-3 h-3" />
              Paste text
            </button>
          </div>
          <input
            ref={syllabusInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadSyllabus(f);
              e.target.value = '';
            }}
          />

          {syllabusDoc ? (
            <div className="border border-line bg-navy-50/70 rounded-lg p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-navy-900 truncate">{syllabusDoc.fileName}</p>
                  <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums">
                    {syllabusDoc.wordCount.toLocaleString()} words · {formatBytes(syllabusDoc.sizeBytes)}
                  </p>
                  {syllabusDoc.isScannedPdf && (
                    <p className="text-[11px] text-crimson-700 mt-1">
                      Low text detected. Paste text if this PDF is scanned.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClearSyllabus}
                  aria-label="Remove syllabus file"
                  className="p-1 text-ink-muted hover:text-crimson-700 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => syllabusInputRef.current?.click()}
                className="mt-2.5 text-[11px] font-medium text-navy-900 hover:underline"
              >
                Replace file
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploadingField === 'syllabus'}
              onClick={() => syllabusInputRef.current?.click()}
              className="w-full border border-dashed border-line-strong hover:border-navy-900 bg-canvas/60 hover:bg-navy-50/40 rounded-lg px-3 py-3.5 text-left transition-colors flex items-center gap-3 disabled:opacity-60"
            >
              {uploadingField === 'syllabus' ? (
                <Loader2 className="w-4 h-4 text-navy-900 animate-spin shrink-0" />
              ) : (
                <Upload className="w-4 h-4 text-navy-900 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">
                  {uploadingField === 'syllabus' ? 'Reading syllabus...' : 'Upload PDF, DOCX, or TXT'}
                </p>
                <p className="text-[11px] text-ink-muted">Required for Lesson Plan</p>
              </div>
            </button>
          )}
        </section>

        {/* Ebook / Reference Upload */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-navy-900" />
              Ebook / Reference
            </label>
            <button
              type="button"
              onClick={() => openPaste('ebook')}
              className="text-[11px] font-medium text-navy-900 hover:underline whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <ClipboardPaste className="w-3 h-3" />
              Paste text
            </button>
          </div>
          <input
            ref={ebookInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadEbook(f);
              e.target.value = '';
            }}
          />

          {ebookDoc ? (
            <div className="border border-line bg-navy-50/70 rounded-lg p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-navy-900 truncate">{ebookDoc.fileName}</p>
                  <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums">
                    {ebookDoc.wordCount.toLocaleString()} words · {formatBytes(ebookDoc.sizeBytes)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClearEbook}
                  aria-label="Remove ebook file"
                  className="p-1 text-ink-muted hover:text-crimson-700 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => ebookInputRef.current?.click()}
                className="mt-2.5 text-[11px] font-medium text-navy-900 hover:underline"
              >
                Replace file
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploadingField === 'ebook'}
              onClick={() => ebookInputRef.current?.click()}
              className="w-full border border-dashed border-line-strong hover:border-navy-900 bg-canvas/60 hover:bg-navy-50/40 rounded-lg px-3 py-3.5 text-left transition-colors flex items-center gap-3 disabled:opacity-60"
            >
              {uploadingField === 'ebook' ? (
                <Loader2 className="w-4 h-4 text-navy-900 animate-spin shrink-0" />
              ) : (
                <Upload className="w-4 h-4 text-navy-900 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">
                  {uploadingField === 'ebook' ? 'Extracting chapters...' : 'Upload PDF, DOCX, or TXT'}
                </p>
                <p className="text-[11px] text-ink-muted">Grounds notes, MCQs & cases</p>
              </div>
            </button>
          )}
        </section>

        {/* University Logo Upload */}
        <section className="space-y-2">
          <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-navy-900" />
            University Logo
          </label>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadLogo(f);
              e.target.value = '';
            }}
          />

          {logo ? (
            <div className="border border-line rounded-lg p-3 bg-white">
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="text-[11px] text-ink-muted truncate">{logo.fileName}</p>
                <button
                  type="button"
                  onClick={onClearLogo}
                  aria-label="Remove university logo"
                  className="p-1 text-ink-muted hover:text-crimson-700 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="h-14 flex items-center justify-center bg-canvas rounded border border-line px-2">
                <img
                  src={logo.dataUrl}
                  alt="Uploaded university logo preview"
                  referrerPolicy="no-referrer"
                  className="max-h-11 max-w-full object-contain"
                />
              </div>
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="mt-2 text-[11px] font-medium text-navy-900 hover:underline"
              >
                Change logo
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploadingField === 'logo'}
              onClick={() => logoInputRef.current?.click()}
              className="w-full border border-dashed border-line-strong hover:border-navy-900 bg-canvas/60 hover:bg-navy-50/40 rounded-lg px-3 py-3 text-left transition-colors flex items-center gap-3 disabled:opacity-60"
            >
              {uploadingField === 'logo' ? (
                <Loader2 className="w-4 h-4 text-navy-900 animate-spin shrink-0" />
              ) : (
                <ImageIcon className="w-4 h-4 text-navy-900 shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink">Upload SASTRA Logo</p>
                <p className="text-[11px] text-ink-muted">Embedded in DOCX, XLSX, PPTX, PDF</p>
              </div>
            </button>
          )}
        </section>

        <hr className="border-line" />

        {/* Course Metadata */}
        <section className="space-y-3.5">
          <h3 className="text-xs font-semibold text-ink">Course Metadata</h3>

          <div className="space-y-1">
            <label htmlFor="meta-subject-name" className="text-[11px] font-medium text-ink-muted">
              Subject Name
            </label>
            <input
              id="meta-subject-name"
              type="text"
              value={metadata.subjectName}
              onChange={(e) => onMetadataChange({ ...metadata, subjectName: e.target.value })}
              placeholder="e.g., Data Structures & Algorithms"
              className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-xs text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="meta-subject-code" className="text-[11px] font-medium text-ink-muted">
                Subject Code
              </label>
              <input
                id="meta-subject-code"
                type="text"
                value={metadata.subjectCode}
                onChange={(e) => onMetadataChange({ ...metadata, subjectCode: e.target.value })}
                placeholder="e.g., CSE201"
                className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-mono-tabular text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="meta-semester" className="text-[11px] font-medium text-ink-muted">
                Semester
              </label>
              <input
                id="meta-semester"
                type="text"
                value={metadata.semester}
                onChange={(e) => onMetadataChange({ ...metadata, semester: e.target.value })}
                placeholder="e.g., IV"
                className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-xs text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="meta-credits" className="text-[11px] font-medium text-ink-muted">
                Credits
              </label>
              <input
                id="meta-credits"
                type="number"
                min={1}
                max={12}
                value={metadata.credits}
                onChange={(e) =>
                  onMetadataChange({
                    ...metadata,
                    credits: Math.max(1, Math.min(12, Number(e.target.value) || 1)),
                  })
                }
                className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-mono-tabular text-ink focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="meta-topic-id" className="text-[11px] font-medium text-ink-muted">
                Target Topic ID
              </label>
              <input
                id="meta-topic-id"
                type="text"
                value={metadata.topicId}
                onChange={(e) => onMetadataChange({ ...metadata, topicId: e.target.value })}
                placeholder="e.g., 2.3"
                className="w-full rounded-md border border-line-strong bg-white px-3 py-2 text-xs font-mono-tabular text-ink placeholder:text-ink-muted/60 focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900"
              />
            </div>
          </div>

          {/* Exact Credit-to-Hour Formula Breakdown */}
          <div className="rounded-lg bg-navy-50 border border-line p-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[11px] font-semibold text-navy-900">Credit-Hour Formula</span>
              <span className="text-xs font-mono-tabular font-semibold text-crimson-700">
                {totalHrs} hrs total
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-center pt-1 border-t border-line">
              <div>
                <p className="text-xs font-mono-tabular font-semibold text-ink">{theoryHrs}</p>
                <p className="text-[10px] text-ink-muted">Theory</p>
              </div>
              <div>
                <p className="text-xs font-mono-tabular font-semibold text-ink">{activityHrs}</p>
                <p className="text-[10px] text-ink-muted">Activity</p>
              </div>
              <div>
                <p className="text-xs font-mono-tabular font-semibold text-ink">{testingHrs}</p>
                <p className="text-[10px] text-ink-muted">Testing</p>
              </div>
              <div>
                <p className="text-xs font-mono-tabular font-semibold text-ink">{revisionHrs}</p>
                <p className="text-[10px] text-ink-muted">Revision</p>
              </div>
            </div>
            <p className="text-[10px] text-ink-muted leading-snug">
              1 Credit = 15 hrs (11 Theory · 2 Activity · 1 Testing · 1 Revision)
            </p>
          </div>
        </section>
      </div>

      {/* Paste Text Modal */}
      {pasteTarget && (
        <div className="fixed inset-0 z-50 bg-navy-950/45 flex items-center justify-center p-4">
          <div className="bg-surface border border-line rounded-xl w-full max-w-2xl shadow-xl flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 border-b border-line flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-navy-900">
                  {pasteTarget === 'syllabus' ? 'Paste Syllabus Content' : 'Paste Ebook / Reference Text'}
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Useful for quick drafting or scanned documents without selectable text.
                </p>
              </div>
            </div>
            <div className="p-5 flex-1 overflow-y-auto">
              <textarea
                value={pasteDraft}
                onChange={(e) => setPasteDraft(e.target.value)}
                rows={14}
                placeholder={
                  pasteTarget === 'syllabus'
                    ? 'Paste units, topics, credits, course outcomes...'
                    : 'Paste chapter notes, definitions, formulas, and examples...'
                }
                className="w-full rounded-lg border border-line-strong p-3 text-xs leading-relaxed text-ink focus:outline-none focus:border-navy-900 focus:ring-1 focus:ring-navy-900 font-sans"
              />
            </div>
            <div className="px-5 py-3.5 border-t border-line flex items-center justify-end gap-2.5 bg-canvas/50 rounded-b-xl">
              <button
                type="button"
                onClick={() => setPasteTarget(null)}
                className="px-4 py-2 text-xs font-medium text-ink border border-line-strong rounded-md hover:bg-canvas whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={commitPaste}
                disabled={!pasteDraft.trim()}
                className="px-4 py-2 text-xs font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 disabled:opacity-50 whitespace-nowrap"
              >
                Save Content
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
