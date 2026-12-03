import { randomUUID } from 'node:crypto';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config, db } from '../config.js';
import { HttpError } from '../errors.js';
import { embed, gemini } from './gemini.js';
import { extractChunks, validatePdf } from './pdf.js';

function validId(id) {
  if (typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
    throw new HttpError(400, 'Choose a valid document.');
  }
  return id;
}

export function documentPath(id) { return path.join(config.uploads, validId(id) + '.pdf'); }

export async function ownedDocument(owner, id) {
  const { rows } = await db.query(
    'SELECT id, name, embedding_model FROM documents WHERE student_id = $1 AND id = $2', [owner, validId(id)]);
  if (!rows.length) throw new HttpError(404, 'Document not found.');
  return rows[0];
}

export async function listDocuments(owner) {
  const { rows } = await db.query(
    'SELECT id, name, size_bytes, created_at, coalesce(embedding_model = $2, false) AS indexed FROM documents WHERE student_id = $1 ORDER BY created_at DESC',
    [owner, config.embeddingModel]);
  return rows;
}

async function removeFile(id) {
  try {
    await unlink(documentPath(id));
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Unable to remove a PDF from local storage.');
  }
}

export async function saveDocument(owner, file) {
  if (!file || file.mimetype !== 'application/pdf' || !/\.pdf$/i.test(file.originalname)) {
    throw new HttpError(415, 'Choose a PDF file.');
  }
  await validatePdf(file.buffer);
  const safeName = file.originalname.split(/[\\/]/).at(-1).replace(/[\x00-\x1f\x7f]/g, '');
  const name = Array.from(safeName).slice(0, 245).join('').replace(/\.pdf$/i, '') + '.pdf';
  const id = randomUUID();
  await writeFile(documentPath(id), file.buffer, { flag: 'wx', mode: 0o600 });
  try {
    const { rows } = await db.query(
      'INSERT INTO documents (id, student_id, name, size_bytes) VALUES ($1,$2,$3,$4) RETURNING id, name, size_bytes, created_at',
      [id, owner, name, file.size]);
    return { ...rows[0], indexed: false };
  } catch (error) {
    await removeFile(id);
    throw error;
  }
}

export async function deleteDocument(owner, id) {
  const result = await db.query('DELETE FROM documents WHERE student_id = $1 AND id = $2', [owner, validId(id)]);
  if (!result.rowCount) throw new HttpError(404, 'Document not found.');
  await removeFile(id);
}

export async function indexDocument(owner, id) {
  const doc = await ownedDocument(owner, id);
  if (doc.embedding_model === config.embeddingModel) return;
  gemini();
  const file = await readFile(documentPath(id)).catch(error => {
    if (error.code === 'ENOENT') throw new HttpError(404, 'The stored PDF could not be found.');
    throw error;
  });
  const chunks = await extractChunks(file);
  const vectors = [];
  const batchSize = config.embeddingModel.replace(/^models\//, '') === 'gemini-embedding-001' ? 20 : 3;
  for (let offset = 0; offset < chunks.length; offset += batchSize) {
    const batch = chunks.slice(offset, offset + batchSize).map(chunk => chunk.content);
    vectors.push(...await embed(batch, { title: doc.name }));
  }

  const connection = await db.connect();
  try {
    await connection.query('BEGIN');
    const current = await connection.query(
      'SELECT embedding_model FROM documents WHERE student_id = $1 AND id = $2 FOR UPDATE', [owner, id]);
    if (!current.rowCount) throw new HttpError(404, 'Document not found.');
    if (current.rows[0].embedding_model !== config.embeddingModel) {
      await connection.query('DELETE FROM document_chunks WHERE student_id = $1 AND document_id = $2', [owner, id]);
      await connection.query(`
        INSERT INTO document_chunks (document_id, student_id, chunk_number, page_number, content, embedding)
        SELECT $2, $1, row.ordinality, row.page, row.content, row.embedding::vector
        FROM unnest($3::integer[], $4::text[], $5::text[]) WITH ORDINALITY AS row(page, content, embedding, ordinality)
      `, [owner, id, chunks.map(chunk => chunk.page), chunks.map(chunk => chunk.content), vectors]);
      await connection.query('UPDATE documents SET embedding_model = $3 WHERE student_id = $1 AND id = $2',
        [owner, id, config.embeddingModel]);
    }
    await connection.query('COMMIT');
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  } finally {
    connection.release();
  }
}

export async function retrieve(owner, id, question) {
  const document = await ownedDocument(owner, id);
  if (document.embedding_model !== config.embeddingModel) throw new HttpError(409, 'Enable AI indexing for this PDF before asking a question.');
  const [query] = await embed([question], { query: true });
  const { rows } = await db.query(`
    SELECT d.id, d.name, c.page_number AS page, c.content
    FROM document_chunks c JOIN documents d ON d.id = c.document_id AND d.student_id = c.student_id
    WHERE c.student_id = $1 AND c.document_id = $2 AND d.embedding_model = $3
    ORDER BY c.embedding <=> $4::vector, c.chunk_number LIMIT 5
  `, [owner, id, config.embeddingModel, query]);
  if (!rows.length) throw new HttpError(409, 'This PDF is no longer indexed. Refresh your documents and try again.');
  return rows;
}
