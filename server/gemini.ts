import { GoogleGenAI } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.');
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('not configured') || lower.includes('403')) {
    return {
      status: 403,
      message: 'Please check your Gemini API key in the Settings > Secrets panel and try again.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'API quota reached. Please wait briefly or select a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'The requested AI model or previous session expired. Retrying fresh session.',
    };
  }
  return {
    status: 500,
    message: raw.length > 260 ? `${raw.slice(0, 260)}...` : raw || 'Generation failed due to an unexpected error.',
  };
}

export async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isTransient = msg.includes('503') || msg.includes('500') || msg.includes('timeout') || msg.includes('network') || msg.includes('econnreset');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

export function extractJsonFromText<T>(rawText: string | undefined): T {
  if (!rawText || !rawText.trim()) {
    throw new Error('The model returned an empty response. Please try again.');
  }
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new Error('Could not parse structured output from the model. Please regenerate.');
  }
}

/**
 * Selects the most relevant chunks from a long ebook/reference document for a given topic,
 * preserving strict grounding while keeping context well within token limits.
 */
export function extractRelevantContext(fullText: string, keywords: string[], maxChars = 48000): string {
  const cleaned = fullText.trim();
  if (cleaned.length <= maxChars) return cleaned;

  const normalizedKeywords = keywords
    .flatMap((k) => k.toLowerCase().split(/[^a-z0-9]+/))
    .filter((w) => w.length >= 3);
  const uniqueKeywords = Array.from(new Set(normalizedKeywords));

  const chunkSize = 2000;
  const overlap = 250;
  const chunks: { index: number; text: string; score: number }[] = [];

  for (let i = 0; i < cleaned.length; i += chunkSize - overlap) {
    const slice = cleaned.slice(i, i + chunkSize);
    const lower = slice.toLowerCase();
    let score = 0;
    for (const kw of uniqueKeywords) {
      let pos = 0;
      let hits = 0;
      while ((pos = lower.indexOf(kw, pos)) !== -1 && hits < 8) {
        hits++;
        pos += kw.length;
      }
      score += hits * (kw.length > 5 ? 3 : 1.5);
    }
    chunks.push({ index: i, text: slice, score });
  }

  // Always include the opening overview chunk if space allows
  const scored = [...chunks].sort((a, b) => b.score - a.score);
  const selectedIndices = new Set<number>();
  let total = 0;

  if (chunks.length > 0 && chunks[0].text.length < maxChars * 0.15) {
    selectedIndices.add(chunks[0].index);
    total += chunks[0].text.length;
  }

  for (const ch of scored) {
    if (selectedIndices.has(ch.index)) continue;
    if (total + ch.text.length > maxChars) continue;
    selectedIndices.add(ch.index);
    total += ch.text.length;
  }

  const ordered = chunks.filter((c) => selectedIndices.has(c.index));
  return ordered.map((c) => c.text.trim()).join('\n\n[...]\n\n');
}
