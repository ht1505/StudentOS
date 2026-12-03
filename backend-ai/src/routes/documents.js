import { Router } from 'express';
import multer from 'multer';
import { HttpError, requireConsent } from '../errors.js';
import { deleteDocument, documentPath, indexDocument, listDocuments, ownedDocument, saveDocument } from '../services/documents.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8',
  limits: { fileSize: 10 * 1024 * 1024 + 1, files: 1, fields: 0 }
});

router.get('/', async (req, res) => res.json(await listDocuments(req.student.id)));
router.post('/', upload.single('pdf'), async (req, res) => {
  if (req.file?.size > 10 * 1024 * 1024) throw new HttpError(413, 'PDFs must be 10 MB or smaller.');
  res.status(201).json(await saveDocument(req.student.id, req.file));
});
router.get('/:id/file', async (req, res, next) => {
  const doc = await ownedDocument(req.student.id, req.params.id);
  res.set({ 'Content-Type': 'application/pdf', 'Content-Security-Policy': "default-src 'none'; sandbox" });
  res.sendFile(documentPath(doc.id), error => {
    if (error?.status === 404) next(new HttpError(404, 'The stored PDF could not be found.'));
    else if (error) next(error);
  });
});
router.post('/:id/index', async (req, res) => {
  requireConsent(req.body);
  await indexDocument(req.student.id, req.params.id);
  res.status(204).end();
});
router.delete('/:id', async (req, res) => {
  await deleteDocument(req.student.id, req.params.id);
  res.status(204).end();
});

export default router;
