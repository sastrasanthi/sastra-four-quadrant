import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type {
  ActiveTab,
  CourseMetadata,
  FourQuadrantTopicContent,
  LessonPlanData,
  LogoAsset,
  UploadedDocument,
} from './types/course';
import {
  generateLessonPlanApi,
  generateTopicContentApi,
  parseCourseFile,
  processLogoImage,
} from './lib/api';
import { CourseSidebar } from './components/CourseSidebar';
import { LessonPlanView } from './components/LessonPlanView';
import { TopicContentView } from './components/TopicContentView';
import { QuadrantView } from './components/QuadrantView';

const STORAGE_KEY = 'sastra_4q_workspace_v1';

const DEFAULT_METADATA: CourseMetadata = {
  subjectName: '',
  subjectCode: '',
  credits: 3,
  semester: '',
  topicId: '1.1',
};

interface ToastState {
  message: string;
  type: 'success' | 'error';
}

interface PersistedState {
  metadata: CourseMetadata;
  syllabusDoc: UploadedDocument | null;
  ebookDoc: UploadedDocument | null;
  logo: LogoAsset | null;
  lessonPlan: LessonPlanData | null;
  generatedTopics: Record<string, FourQuadrantTopicContent>;
  activeTopicKey: string | null;
}

function loadInitialState(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

export default function App() {
  const [initial] = useState(() => loadInitialState());

  const [activeTab, setActiveTab] = useState<ActiveTab>('lesson-plan');
  const [metadata, setMetadata] = useState<CourseMetadata>(initial.metadata ?? DEFAULT_METADATA);
  const [syllabusDoc, setSyllabusDoc] = useState<UploadedDocument | null>(initial.syllabusDoc ?? null);
  const [ebookDoc, setEbookDoc] = useState<UploadedDocument | null>(initial.ebookDoc ?? null);
  const [logo, setLogo] = useState<LogoAsset | null>(initial.logo ?? null);
  const [lessonPlan, setLessonPlan] = useState<LessonPlanData | null>(initial.lessonPlan ?? null);
  const [generatedTopics, setGeneratedTopics] = useState<Record<string, FourQuadrantTopicContent>>(
    initial.generatedTopics ?? {}
  );
  const [activeTopicKey, setActiveTopicKey] = useState<string | null>(initial.activeTopicKey ?? null);

  const [uploadingField, setUploadingField] = useState<'syllabus' | 'ebook' | 'logo' | null>(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [isGeneratingTopic, setIsGeneratingTopic] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist workspace safely to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        metadata,
        syllabusDoc: syllabusDoc && syllabusDoc.extractedText.length <= 200000 ? syllabusDoc : null,
        ebookDoc: ebookDoc && ebookDoc.extractedText.length <= 200000 ? ebookDoc : null,
        logo,
        lessonPlan,
        generatedTopics,
        activeTopicKey,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota exceeded silently so large session files continue working in memory
    }
  }, [metadata, syllabusDoc, ebookDoc, logo, lessonPlan, generatedTopics, activeTopicKey]);

  const handleUploadSyllabus = async (file: File) => {
    setUploadingField('syllabus');
    try {
      const parsed = await parseCourseFile(file);
      setSyllabusDoc(parsed);
      notify(`Syllabus loaded: ${parsed.fileName} (${parsed.wordCount.toLocaleString()} words).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to read syllabus file.', 'error');
    } finally {
      setUploadingField(null);
    }
  };

  const handleUploadEbook = async (file: File) => {
    setUploadingField('ebook');
    try {
      const parsed = await parseCourseFile(file);
      setEbookDoc(parsed);
      notify(`Reference loaded: ${parsed.fileName} (${parsed.wordCount.toLocaleString()} words).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to read reference file.', 'error');
    } finally {
      setUploadingField(null);
    }
  };

  const handleUploadLogo = async (file: File) => {
    setUploadingField('logo');
    try {
      const asset = await processLogoImage(file);
      setLogo(asset);
      notify(`University logo "${asset.fileName}" ready for documents and slides.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to process logo image.', 'error');
    } finally {
      setUploadingField(null);
    }
  };

  const handlePasteSyllabus = (text: string) => {
    const words = text.split(/\s+/).filter(Boolean).length;
    setSyllabusDoc({
      id: `paste_syl_${Date.now()}`,
      fileName: 'Pasted_Syllabus.txt',
      mimeType: 'text/plain',
      sizeBytes: new Blob([text]).size,
      extractedText: text,
      charCount: text.length,
      wordCount: words,
      uploadedAt: new Date().toISOString(),
    });
    notify(`Saved pasted syllabus (${words.toLocaleString()} words).`, 'success');
  };

  const handlePasteEbook = (text: string) => {
    const words = text.split(/\s+/).filter(Boolean).length;
    setEbookDoc({
      id: `paste_eb_${Date.now()}`,
      fileName: 'Pasted_Reference.txt',
      mimeType: 'text/plain',
      sizeBytes: new Blob([text]).size,
      extractedText: text,
      charCount: text.length,
      wordCount: words,
      uploadedAt: new Date().toISOString(),
    });
    notify(`Saved pasted reference (${words.toLocaleString()} words).`, 'success');
  };

  const handleGenerateLessonPlan = async () => {
    if (!syllabusDoc || syllabusDoc.extractedText.trim().length < 40) {
      notify('Please upload or paste a syllabus with sufficient content before generating.', 'error');
      return;
    }
    setIsGeneratingPlan(true);
    setActiveTab('lesson-plan');
    try {
      const result = await generateLessonPlanApi({
        subjectName: metadata.subjectName,
        subjectCode: metadata.subjectCode,
        credits: metadata.credits,
        semester: metadata.semester,
        syllabusText: syllabusDoc.extractedText,
        syllabusFileName: syllabusDoc.fileName,
        ebookText: ebookDoc?.extractedText || '',
        ebookFileName: ebookDoc?.fileName || '',
      });
      setLessonPlan(result);
      setMetadata((prev) => ({
        ...prev,
        subjectName: prev.subjectName || result.subjectName,
        subjectCode: prev.subjectCode || result.subjectCode,
        semester: prev.semester || result.semester,
        topicId: result.rows[0]?.topicId || prev.topicId,
      }));
      notify(`Lesson Plan generated with exact ${result.grandTotal.total}-hour balance.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to generate lesson plan.', 'error');
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const handleGenerateTopic = async (topicId: string, useSessionContinuity: boolean) => {
    const targetId = topicId.trim();
    if (!targetId) {
      notify('Please enter a Topic ID (e.g., 2.3).', 'error');
      return;
    }

    const activePrev = activeTopicKey ? generatedTopics[activeTopicKey] : null;
    const prevInteractionId =
      useSessionContinuity && activePrev?.previousInteractionId
        ? activePrev.previousInteractionId
        : undefined;

    setIsGeneratingTopic(true);
    setActiveTab('topic-content');
    try {
      const sourceFiles = [
        ...(syllabusDoc ? [syllabusDoc.fileName] : []),
        ...(ebookDoc ? [ebookDoc.fileName] : []),
      ];
      const result = await generateTopicContentApi({
        topicId: targetId,
        subjectName: metadata.subjectName || lessonPlan?.subjectName || '',
        subjectCode: metadata.subjectCode || lessonPlan?.subjectCode || '',
        semester: metadata.semester || lessonPlan?.semester || '',
        syllabusText: syllabusDoc?.extractedText || '',
        ebookText: ebookDoc?.extractedText || '',
        sourceFiles,
        lessonPlan,
        previousInteractionId: prevInteractionId,
      });
      setGeneratedTopics((prev) => ({ ...prev, [result.topicId]: result }));
      setActiveTopicKey(result.topicId);
      setMetadata((prev) => ({ ...prev, topicId: result.topicId }));
      notify(`All 9 deliverables ready for Topic ${result.topicId}: ${result.topicName}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to generate topic content.', 'error');
    } finally {
      setIsGeneratingTopic(false);
    }
  };

  const handleOpenTopicFromPlan = (topicId: string) => {
    setMetadata((prev) => ({ ...prev, topicId }));
    if (generatedTopics[topicId]) {
      setActiveTopicKey(topicId);
    } else {
      setActiveTopicKey(null);
    }
    setActiveTab('topic-content');
  };

  const handleResetWorkspace = () => {
    setMetadata(DEFAULT_METADATA);
    setSyllabusDoc(null);
    setEbookDoc(null);
    setLogo(null);
    setLessonPlan(null);
    setGeneratedTopics({});
    setActiveTopicKey(null);
    setConfirmResetOpen(false);
    setActiveTab('lesson-plan');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    notify('Started a fresh course workspace.', 'success');
  };

  const activeContent =
    (activeTopicKey && generatedTopics[activeTopicKey]) ||
    (generatedTopics[metadata.topicId.trim()] ?? null);

  const generatedCount = Object.keys(generatedTopics).length;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-surface border-b border-line px-5 lg:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('lesson-plan');
          }}
          className="font-display text-lg font-semibold text-navy-900 whitespace-nowrap shrink-0"
        >
          SASTRA e-Content Studio
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-muted">
          <button
            type="button"
            onClick={() => setActiveTab('lesson-plan')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              activeTab === 'lesson-plan'
                ? 'border-navy-900 text-navy-900'
                : 'border-transparent hover:text-navy-900'
            }`}
          >
            Lesson Plan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('topic-content')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              activeTab === 'topic-content'
                ? 'border-navy-900 text-navy-900'
                : 'border-transparent hover:text-navy-900'
            }`}
          >
            Topic Content
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quadrant-view')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              activeTab === 'quadrant-view'
                ? 'border-navy-900 text-navy-900'
                : 'border-transparent hover:text-navy-900'
            }`}
          >
            Quadrant Folders
          </button>
          <a
            href="#course-setup"
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-navy-900 transition-colors lg:hidden"
          >
            Materials
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-navy-900 rounded-md hover:bg-navy-800 transition-colors whitespace-nowrap shrink-0"
          >
            New Course
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div id="top" className="flex-1 flex flex-col lg:flex-row min-h-0">
        <CourseSidebar
          metadata={metadata}
          onMetadataChange={setMetadata}
          syllabusDoc={syllabusDoc}
          ebookDoc={ebookDoc}
          logo={logo}
          onUploadSyllabus={handleUploadSyllabus}
          onUploadEbook={handleUploadEbook}
          onUploadLogo={handleUploadLogo}
          onPasteSyllabus={handlePasteSyllabus}
          onPasteEbook={handlePasteEbook}
          onClearSyllabus={() => setSyllabusDoc(null)}
          onClearEbook={() => setEbookDoc(null)}
          onClearLogo={() => setLogo(null)}
          uploadingField={uploadingField}
        />

        <main className="flex-1 min-w-0 p-5 md:p-7 lg:p-8 overflow-y-auto">
          <div className="max-w-[1260px] mx-auto space-y-6">
            {/* Workspace Mode Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
              <div className="inline-flex items-center gap-1 p-1 bg-surface border border-line rounded-lg overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('lesson-plan')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'lesson-plan'
                      ? 'bg-navy-900 text-white'
                      : 'text-ink-muted hover:text-navy-900 hover:bg-canvas'
                  }`}
                >
                  Tab 1: Lesson Plan Generator
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('topic-content')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'topic-content'
                      ? 'bg-navy-900 text-white'
                      : 'text-ink-muted hover:text-navy-900 hover:bg-canvas'
                  }`}
                >
                  Tab 2: Four Quadrant Content
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('quadrant-view')}
                  className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'quadrant-view'
                      ? 'bg-navy-900 text-white'
                      : 'text-ink-muted hover:text-navy-900 hover:bg-canvas'
                  }`}
                >
                  Q1–Q4 Folders{generatedCount > 0 ? ` (${generatedCount})` : ''}
                </button>
              </div>

              <p className="text-xs text-ink-muted">
                {metadata.credits} Credits · {metadata.credits * 15} hrs total
                {metadata.subjectCode ? ` · ${metadata.subjectCode}` : ''}
              </p>
            </div>

            {/* Active Tab View */}
            {activeTab === 'lesson-plan' && (
              <LessonPlanView
                metadata={metadata}
                syllabusDoc={syllabusDoc}
                logo={logo}
                lessonPlan={lessonPlan}
                isGenerating={isGeneratingPlan}
                onGenerate={handleGenerateLessonPlan}
                onOpenTopic={handleOpenTopicFromPlan}
                onNotify={notify}
              />
            )}

            {activeTab === 'topic-content' && (
              <TopicContentView
                metadata={metadata}
                onTopicIdChange={(id) => {
                  setMetadata((prev) => ({ ...prev, topicId: id }));
                  if (generatedTopics[id.trim()]) {
                    setActiveTopicKey(id.trim());
                  }
                }}
                syllabusDoc={syllabusDoc}
                ebookDoc={ebookDoc}
                logo={logo}
                lessonPlan={lessonPlan}
                activeContent={activeContent}
                generatedTopics={generatedTopics}
                isGenerating={isGeneratingTopic}
                onGenerateTopic={handleGenerateTopic}
                onSelectExistingTopic={(tid) => {
                  setActiveTopicKey(tid);
                  setMetadata((prev) => ({ ...prev, topicId: tid }));
                }}
                onOpenQuadrantView={() => setActiveTab('quadrant-view')}
                onNotify={notify}
              />
            )}

            {activeTab === 'quadrant-view' && (
              <QuadrantView
                generatedTopics={generatedTopics}
                selectedTopicId={activeTopicKey}
                onSelectTopic={(tid) => setActiveTopicKey(tid)}
                onJumpToTopicGenerator={() => setActiveTab('topic-content')}
                logo={logo}
                onNotify={notify}
              />
            )}
          </div>
        </main>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md bg-surface border border-line-strong shadow-lg rounded-lg px-4 py-3 flex items-start gap-3">
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-crimson-700 shrink-0 mt-0.5" />
          )}
          <p className="text-xs text-ink leading-relaxed flex-1">{toast.message}</p>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-ink-muted hover:text-ink shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* New Course Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/45 flex items-center justify-center p-4">
          <div className="bg-surface border border-line rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="font-display text-lg font-semibold text-navy-900">Start a new course workspace?</h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              This clears the currently loaded syllabus, ebook, university logo, lesson plan, and generated topic
              folders from this browser session.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 text-xs font-medium text-ink border border-line-strong rounded-md hover:bg-canvas"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetWorkspace}
                className="px-4 py-2 text-xs font-medium text-white bg-crimson-700 rounded-md hover:bg-crimson-600"
              >
                Clear & Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
