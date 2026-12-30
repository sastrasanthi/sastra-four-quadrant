import type {
  FourQuadrantTopicContent,
  LessonPlanData,
  LogoAsset,
  UploadedDocument,
} from '../types/course';

export async function parseCourseFile(file: File): Promise<UploadedDocument> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch('/api/parse-file', {
    method: 'POST',
    body: formData,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Could not parse uploaded file.');
  }
  return data as UploadedDocument;
}

/**
 * Converts any uploaded image file (including SVG or WEBP) into a crisp PNG data URL
 * so Word (.docx), Excel (.xlsx), PowerPoint (.pptx), and PDF (.pdf) exporters embed it reliably.
 */
export async function processLogoImage(file: File): Promise<LogoAsset> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload an image file (PNG, JPG, WEBP, or SVG) for the university logo.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Logo image must be under 5 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the logo image file.'));
    reader.readAsDataURL(file);
  });

  // Rasterize via canvas to guarantee clean PNG encoding for Office/PDF exporters
  const pngDataUrl = await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxWidth = 520;
        const maxHeight = 200;
        const ratio = Math.min(maxWidth / img.naturalWidth, maxHeight / img.naturalHeight, 1);
        const w = Math.max(1, Math.round(img.naturalWidth * ratio));
        const h = Math.max(1, Math.round(img.naturalHeight * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });

  return {
    fileName: file.name,
    mimeType: 'image/png',
    dataUrl: pngDataUrl,
  };
}

export async function generateLessonPlanApi(payload: {
  subjectName: string;
  subjectCode: string;
  credits: number;
  semester: string;
  syllabusText: string;
  syllabusFileName: string;
  ebookText?: string;
  ebookFileName?: string;
}): Promise<LessonPlanData> {
  const response = await fetch('/api/generate/lesson-plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Failed to generate lesson plan.');
  }
  return data as LessonPlanData;
}

export async function generateTopicContentApi(payload: {
  topicId: string;
  subjectName: string;
  subjectCode: string;
  semester: string;
  syllabusText: string;
  ebookText: string;
  sourceFiles: string[];
  lessonPlan?: LessonPlanData | null;
  previousInteractionId?: string;
}): Promise<FourQuadrantTopicContent> {
  const response = await fetch('/api/generate/topic-content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Failed to generate Four Quadrant topic content.');
  }
  return data as FourQuadrantTopicContent;
}

export async function downloadExportFile(
  endpoint: string,
  body: Record<string, unknown>,
  fallbackFileName: string
): Promise<void> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let message = 'Export failed.';
    try {
      const err = await response.json();
      message = err.error || message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = /filename="([^"]+)"/i.exec(disposition);
  const fileName = match?.[1] || fallbackFileName;

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function suggestNextTopicId(currentId: string, lessonPlan?: LessonPlanData | null): string {
  if (lessonPlan?.rows?.length) {
    const idx = lessonPlan.rows.findIndex(
      (r) => r.topicId.trim().toLowerCase() === currentId.trim().toLowerCase()
    );
    if (idx >= 0 && idx + 1 < lessonPlan.rows.length) {
      return lessonPlan.rows[idx + 1].topicId;
    }
  }
  const match = /^(\d+)\.(\d+)$/.exec(currentId.trim());
  if (match) {
    return `${match[1]}.${Number(match[2]) + 1}`;
  }
  return currentId ? `${currentId}.1` : '1.1';
}
