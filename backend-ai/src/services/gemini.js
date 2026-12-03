import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';
import { HttpError } from '../errors.js';

let client;

export function gemini() {
  if (!config.geminiKey) throw new HttpError(503, 'Gemini is not configured. Set GEMINI_API_KEY in the server .env file and restart the AI service.');
  client ??= new GoogleGenAI({ apiKey: config.geminiKey, httpOptions: { timeout: 18000 } });
  return client.models;
}

async function call(operation) {
  try {
    return await operation(gemini());
  } catch (error) {
    if (error instanceof HttpError) throw error;
    const status = Number(error.status ?? error.code);
    if (status === 429 || /RESOURCE_EXHAUSTED/.test(error.message || '')) {
      throw new HttpError(429, 'Gemini quota or rate limit reached. Try again later or check your Gemini API usage.');
    }
    if (status === 400 || status === 401 || status === 403 || status === 404) {
      throw new HttpError(502, 'Gemini rejected the request. Check the server API key and configured model availability.');
    }
    throw new HttpError(502, 'Gemini is temporarily unavailable. Try again shortly.');
  }
}

export const generate = (contents, options) => call(models => models.generateContent({
  model: config.model, contents, config: { maxOutputTokens: 2000, ...options }
}));

export function answerText(response) {
  const answer = response.text?.trim();
  if (!answer) throw new HttpError(502, 'Gemini returned no answer. Try rephrasing your request.');
  return answer;
}

export async function embed(texts, { query = false, title = 'none' } = {}) {
  let embeddings;
  if (config.embeddingModel.replace(/^models\//, '') === 'gemini-embedding-001') {
    const response = await call(models => models.embedContent({
      model: config.embeddingModel,
      contents: texts,
      config: { outputDimensionality: 768, taskType: query ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT' }
    }));
    embeddings = response.embeddings;
  } else {
    embeddings = await Promise.all(texts.map(async text => {
      const response = await call(models => models.embedContent({
        model: config.embeddingModel,
        contents: query ? 'task: question answering | query: ' + text : 'title: ' + title + ' | text: ' + text,
        config: { outputDimensionality: 768 }
      }));
      return response.embeddings?.[0];
    }));
  }

  if (embeddings?.length !== texts.length || embeddings.some(item => !validVector(item?.values))) {
    throw new HttpError(502, 'The embedding model did not return valid 768-dimensional vectors.');
  }
  return embeddings.map(item => '[' + item.values.join(',') + ']');
}

function validVector(values) {
  return Array.isArray(values) && values.length === 768 && values.every(Number.isFinite) && values.some(value => value !== 0);
}
