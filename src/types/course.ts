export interface CourseMetadata {
  subjectName: string;
  subjectCode: string;
  credits: number;
  semester: string;
  topicId: string;
}

export interface UploadedDocument {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
  charCount: number;
  wordCount: number;
  isScannedPdf?: boolean;
  uploadedAt: string;
}

export interface LogoAsset {
  fileName: string;
  mimeType: string;
  dataUrl: string;
}

export interface CourseOutcome {
  code: string;
  description: string;
}

export interface LessonPlanRow {
  sNo: number;
  unit: string;
  topicId: string;
  topic: string;
  theory: number;
  activity: number;
  testing: number;
  revision: number;
  total: number;
  learningOutcome: string;
  bloomsLevel: string;
  coMapping: string;
  teachingMethod: string;
  assessment: string;
}

export interface UnitSummaryRow {
  unit: string;
  topicCount: number;
  theory: number;
  activity: number;
  testing: number;
  revision: number;
  total: number;
}

export interface QualityCheckResult {
  technicalAccuracy: string;
  grammarSpelling: string;
  numericComputations: string;
  alignmentCheck: string;
  mcqVerification?: string;
  correctionsApplied: string[];
  verifiedAt: string;
}

export interface LessonPlanData {
  subjectName: string;
  subjectCode: string;
  credits: number;
  semester: string;
  totalHoursFormula: string;
  courseOutcomes: CourseOutcome[];
  units: { unit: string; title: string }[];
  rows: LessonPlanRow[];
  unitSummary: UnitSummaryRow[];
  grandTotal: {
    theory: number;
    activity: number;
    testing: number;
    revision: number;
    total: number;
  };
  qualityCheck: QualityCheckResult;
  sourceFiles: string[];
  generatedAt: string;
}

export interface NoteSection {
  heading: string;
  content: string;
  keyPoints: string[];
  formulasOrExamples?: string[];
}

export interface SlideItem {
  slideNumber: number;
  title: string;
  subtitle?: string;
  bullets: string[];
  visualCue: string;
  speakerNotes: string;
  layoutType: 'title' | 'outcomes' | 'content' | 'formula' | 'activity' | 'summary' | 'assessment';
}

export interface ActivityItem {
  title: string;
  type: string;
  durationMinutes: number;
  objective: string;
  instructions: string[];
  expectedOutcome: string;
}

export interface TriggerQuestion {
  question: string;
  purpose: string;
  discussionHint: string;
}

export interface MindMapBranch {
  label: string;
  children: string[];
}

export interface McqItem {
  number: number;
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  bloomsLevel: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
}

export interface BloomsQuestion {
  number: number;
  level: 'Remember' | 'Understand' | 'Apply' | 'Analyze' | 'Evaluate' | 'Create';
  question: string;
  marks: number;
  answerOutline: string;
}

export interface UseCaseItem {
  number: number;
  title: string;
  domain: string;
  scenario: string;
  conceptApplied: string;
  outcome: string;
}

export interface CheatSheetSection {
  category: string;
  items: string[];
}

export interface QuadrantResourceLink {
  label: string;
  category: 'Website' | 'YouTube' | 'NPTEL' | 'SWAYAM' | 'Paper';
  description: string;
  searchQueryOrRef: string;
}

export interface FourQuadrantTopicContent {
  topicId: string;
  topicName: string;
  unit: string;
  subjectName: string;
  subjectCode: string;
  semester: string;
  learningOutcomes: string[];
  coMapping: string;
  bloomsLevel: string;
  fileBaseName: string; // TopicID_TopicName sanitized
  previousInteractionId?: string;
  deliverables: {
    detailedNotes: {
      overview: string;
      sections: NoteSection[];
      glossary: { term: string; definition: string }[];
    };
    pptSlides: SlideItem[];
    activities: ActivityItem[];
    triggerQuestions: TriggerQuestion[];
    summaryAndMindMap: {
      executiveSummary: string;
      keyTakeaways: string[];
      centralNode: string;
      branches: MindMapBranch[];
    };
    mcqs: McqItem[];
    bloomsQuestions: BloomsQuestion[];
    useCases: UseCaseItem[];
    cheatSheet: {
      title: string;
      coreDefinitions: string[];
      sections: CheatSheetSection[];
      quickFormulasOrRules: string[];
      commonPitfalls: string[];
    };
  };
  quadrantIndex: {
    q1Tutorial: {
      videoScriptOutline: string[];
      audioNarrationNotes: string[];
      voiceOverCueSummary: string;
      animationStoryboards: string[];
    };
    q3WebResources: QuadrantResourceLink[];
    q4AssignmentPrompts: {
      title: string;
      instructions: string;
      deliverable: string;
      marks: number;
    }[];
  };
  qualityCheck: QualityCheckResult;
  sourceFiles: string[];
  generatedAt: string;
}

export type ActiveTab = 'lesson-plan' | 'topic-content' | 'quadrant-view';
