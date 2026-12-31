import { AI_TIMEOUT_MS, GEMINI_MODELS } from '../config/constants.js';
import { env } from '../config/env.js';

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

// An AI problem with a message that is safe to show to the user.
export class AiError extends Error {
  constructor(message, { isTemporary = true, cause } = {}) {
    super(message, { cause });
    this.isTemporary = isTemporary;
  }
}

async function askModel(model, { instructions, input, schema }) {
  let response;
  try {
    response = await fetch(`${API_URL}/${model}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.geminiApiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ role: 'user', parts: [{ text: input }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
      }),
    });
  } catch (error) {
    throw new AiError('The AI service could not be reached', { cause: error });
  }
  if (response.status === 429) throw new AiError('The free AI limit has been reached');
  if (response.status >= 500) throw new AiError('The AI service is busy');
  if (!response.ok) {
    const cause = new Error(`Gemini ${model} replied ${response.status}: ${await response.text()}`);
    throw new AiError('The AI service rejected the request', { isTemporary: false, cause });
  }
  try {
    const data = await response.json();
    return JSON.parse(data.candidates[0].content.parts.map((part) => part.text ?? '').join(''));
  } catch (error) {
    throw new AiError('The AI sent an unusable answer', { cause: error });
  }
}

// Asks Gemini for JSON that follows the schema, trying each model in turn.
export async function generateJson(request) {
  if (!env.geminiApiKey) throw new AiError('AI suggestions are not set up', { isTemporary: false });
  let lastError;
  for (const model of GEMINI_MODELS) {
    try {
      return await askModel(model, request);
    } catch (error) {
      if (!error.isTemporary) throw error;
      lastError = error;
    }
  }
  throw lastError;
}
