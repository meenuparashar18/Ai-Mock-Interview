import { env, isGeminiConfigured } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 45_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Strips markdown fences some models still wrap around JSON, then parses.
 * Falls back to slicing between the outermost braces/brackets.
 */
function parseJson(raw) {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.search(/[[{]/);
    const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Model did not return parseable JSON');
  }
}

/**
 * Single entry point to Gemini. Uses the REST API directly (no SDK) so the
 * dependency surface stays small and the model id is fully env-driven.
 *
 * @returns {Promise<any>} parsed JSON matching `responseSchema`
 */
export async function generateJSON({
  systemInstruction,
  prompt,
  responseSchema,
  temperature = 0.7,
  maxOutputTokens = 4096,
}) {
  if (!isGeminiConfigured()) {
    throw new ApiError(503, 'GEMINI_API_KEY is not configured');
  }

  const url = `${env.gemini.baseUrl}/models/${env.gemini.model}:generateContent`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    ...(systemInstruction ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
    generationConfig: {
      temperature,
      maxOutputTokens,
      responseMimeType: 'application/json',
      ...(responseSchema ? { responseSchema } : {}),
    },
  };

  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.gemini.apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        const error = new Error(`Gemini ${res.status}: ${text.slice(0, 400)}`);
        error.status = res.status;
        throw error;
      }

      const data = await res.json();
      const candidate = data.candidates?.[0];

      if (!candidate) {
        const blockReason = data.promptFeedback?.blockReason;
        throw new Error(blockReason ? `Blocked by safety filter (${blockReason})` : 'Empty response from Gemini');
      }

      const text = (candidate.content?.parts || []).map((part) => part.text || '').join('');
      if (!text.trim()) throw new Error('Gemini returned no text content');

      return parseJson(text);
    } catch (err) {
      lastError = err;
      const retryable = err.name === 'AbortError' || RETRYABLE.has(err.status);
      if (!retryable || attempt === MAX_ATTEMPTS) break;
      await sleep(500 * 2 ** (attempt - 1));
    } finally {
      clearTimeout(timer);
    }
  }

  console.error('[gemini] request failed:', lastError?.message);
  throw ApiError.upstream(`Gemini request failed: ${lastError?.message || 'unknown error'}`);
}

export const geminiStatus = () => ({
  configured: isGeminiConfigured(),
  model: env.gemini.model,
});
