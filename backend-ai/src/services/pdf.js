import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { HttpError } from '../errors.js';

const pdfAssets = path.resolve(path.dirname(fileURLToPath(import.meta.resolve('pdfjs-dist/package.json'))));

async function readPages(buffer, onText) {
  if (!buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new HttpError(415, 'Choose a valid PDF file.');
  const document = getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: false,
    standardFontDataUrl: path.join(pdfAssets, 'standard_fonts') + path.sep,
    cMapUrl: path.join(pdfAssets, 'cmaps') + path.sep,
    cMapPacked: true
  });
  try {
    const pdf = await document.promise;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items.map(item => item.str ?? '').join(' ').replace(/\s+/g, ' ').trim();
      page.cleanup();
      if (text && onText(text, pageNumber)) return;
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(422, 'This PDF could not be read. Use an unlocked, text-based PDF.');
  } finally {
    await document.destroy();
  }
}

export async function validatePdf(buffer) {
  let found = false;
  await readPages(buffer, () => { found = true; return true; });
  if (!found) throw new HttpError(422, 'This PDF has no selectable text. Scans and images are unsupported.');
}

export function chunkPage(text, size = 900, overlap = 120) {
  const characters = Array.from(text);
  const chunks = [];
  for (let start = 0; start < characters.length;) {
    let end = Math.min(start + size, characters.length);
    if (end < characters.length) {
      const space = characters.lastIndexOf(' ', end);
      if (space > end - 100 && space > start + overlap) end = space;
    }
    chunks.push(characters.slice(start, end).join('').trim());
    if (end === characters.length) break;
    start = end - overlap;
  }
  return chunks.filter(Boolean);
}

export async function extractChunks(buffer) {
  const chunks = [];
  await readPages(buffer, (text, page) => {
    if (text.length > 220000) throw new HttpError(422, 'This PDF contains too much text to index. Upload a shorter excerpt.');
    chunks.push(...chunkPage(text).map(content => ({ page, content })));
    if (chunks.length > 250) throw new HttpError(422, 'This PDF contains too much text to index. Upload a shorter excerpt.');
    return false;
  });
  if (!chunks.length) throw new HttpError(422, 'There is no text to index in this PDF.');
  return chunks;
}
