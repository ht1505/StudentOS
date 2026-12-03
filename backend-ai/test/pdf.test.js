import assert from 'node:assert/strict';
import test from 'node:test';
import { chunkPage, extractChunks, validatePdf } from '../src/services/pdf.js';

function pdfWithText(text) {
  const stream = 'BT /F1 14 Tf 40 150 Td (' + text + ') Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 500 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream'
  ];
  let file = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = file.length;
    file += (i + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return offset;
  });
  const xref = file.length;
  file += 'xref\n0 6\n0000000000 65535 f \n' +
    offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(file, 'ascii');
}

test('extracts text and retains its PDF page number', async () => {
  const buffer = pdfWithText('A foreign key connects two tables.');
  await validatePdf(buffer);
  assert.deepEqual(await extractChunks(buffer), [{ page: 1, content: 'A foreign key connects two tables.' }]);
});

test('rejects PDF uploads with a bad signature or no text', async () => {
  await assert.rejects(validatePdf(Buffer.from('not a PDF')), { status: 415 });
  await assert.rejects(validatePdf(pdfWithText('')), { status: 422 });
});

test('chunks long text with overlap without splitting unicode code points', () => {
  const text = '🌱'.repeat(1000);
  const chunks = chunkPage(text);
  assert.deepEqual(chunks.map(chunk => Array.from(chunk).length), [900, 220]);
  assert.equal(chunks[0].slice(-240), chunks[1].slice(0, 240));
});
