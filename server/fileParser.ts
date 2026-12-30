import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';

export interface ParsedFileResult {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
  charCount: number;
  wordCount: number;
  isScannedPdf: boolean;
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot >= 0 ? fileName.slice(dot).toLowerCase() : '';
}

export function normalizeExtractedText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

export function sanitizeBaseName(input: string, fallback = 'SASTRA_Document'): string {
  const cleaned = input
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export function decodeImageDataUrl(dataUrl?: string): { buffer: Buffer; mimeType: string; extension: 'png' | 'jpg' } | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const base64 = match[2];
  try {
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) return null;
    const isJpeg = mime === 'image/jpeg' || mime === 'image/jpg';
    return {
      buffer,
      mimeType: isJpeg ? 'image/jpeg' : 'image/png',
      extension: isJpeg ? 'jpg' : 'png',
    };
  } catch {
    return null;
  }
}

export async function parseUploadedDocument(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): Promise<ParsedFileResult> {
  const ext = getExtension(file.originalname);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file type "${ext || file.mimetype}". Upload PDF, DOCX, or TXT files.`);
  }

  let rawText = '';
  let isScannedPdf = false;

  if (ext === '.txt' || ext === '.md') {
    rawText = file.buffer.toString('utf8');
  } else if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    rawText = result.value || '';
  } else if (ext === '.pdf') {
    const uint8 = new Uint8Array(file.buffer);
    const pdf = await getDocumentProxy(uint8);
    const result = await extractText(pdf, { mergePages: true });
    rawText = Array.isArray(result.text) ? result.text.join('\n\n') : (result.text || '');
    if (normalizeExtractedText(rawText).length < 60) {
      isScannedPdf = true;
    }
  }

  const normalized = normalizeExtractedText(rawText);
  const words = normalized ? normalized.split(/\s+/).filter(Boolean).length : 0;

  return {
    fileName: file.originalname,
    mimeType: file.mimetype || 'application/octet-stream',
    sizeBytes: file.size,
    extractedText: normalized,
    charCount: normalized.length,
    wordCount: words,
    isScannedPdf,
  };
}
