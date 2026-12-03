import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, FileText, Sparkles, Trash2, Upload } from 'lucide-react';
import { api, errorMessage, useLoad } from './api';
import { Badge, Empty, ErrorMessage, LoadState, Modal, Panel } from './components';

const documentsPath = '/ai/documents';

export default function Documents() {
  const result = useLoad(documentsPath);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [preview]);

  const close = () => {
    if (busy) return;
    setPreview('');
    setDialog(null);
    setError('');
  };

  async function action(operation, onSuccess) {
    setBusy(true);
    setError('');
    try {
      const response = await operation();
      onSuccess?.(response);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  function saved() {
    setDialog(null);
    result.reload();
  }

  function upload(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get('pdf').size > 10 * 1024 * 1024) {
      setError('Choose a PDF no larger than 10 MB.');
      return;
    }
    action(() => api.post(documentsPath, form), saved);
  }

  async function file(row, download) {
    await action(async () => {
      try {
        return await api.get(documentsPath + '/' + row.id + '/file', { responseType: 'blob' });
      } catch (failure) {
        if (failure.response?.data instanceof Blob) {
          try { failure.response.data = JSON.parse(await failure.response.data.text()); } catch {}
        }
        throw failure;
      }
    }, response => {
      const url = URL.createObjectURL(response.data);
      if (!download) {
        setPreview(url);
        setDialog({ type: 'view', row });
        return;
      }
      const link = document.createElement('a');
      link.href = url;
      link.download = row.name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  const show = (type, row) => { setError(''); setDialog({ type, row }); };

  return <Panel title="Study PDFs" description="Upload text-based PDFs up to 10 MB. Enable Gemini indexing separately."
    action={<button className="button secondary" onClick={() => show('upload')} disabled={busy}><Upload size={16} /> Upload PDF</button>}>
    {!dialog && <ErrorMessage message={error} />}
    {!result.data ? <LoadState result={result} /> : result.data.length ? <div className="table-scroll"><table>
      <thead><tr><th scope="col">Document</th><th scope="col">Size</th><th scope="col">AI status</th><th scope="col" className="action-column">Actions</th></tr></thead>
      <tbody>{result.data.map(row => <tr key={row.id}>
        <td><span className="cell-icon"><FileText size={17} /> {row.name}</span></td>
        <td>{Math.max(1, Math.ceil(row.size_bytes / 1024))} KB</td>
        <td><Badge>{row.indexed ? 'Indexed' : 'Stored locally'}</Badge></td>
        <td><div className="row-actions">
          <button className="icon-button" disabled={busy} title="View PDF" aria-label={'View ' + row.name} onClick={() => file(row, false)}><Eye size={16} /></button>
          <button className="icon-button" disabled={busy} title="Download PDF" aria-label={'Download ' + row.name} onClick={() => file(row, true)}><Download size={16} /></button>
          {row.indexed ? <Link className="text-link" to={'/copilot?document=' + row.id}>Ask AI</Link> :
            <button disabled={busy} className="plain-button text-link" onClick={() => show('index', row)}>Enable AI</button>}
          <button className="icon-button danger-icon" disabled={busy} title="Delete PDF" aria-label={'Delete ' + row.name} onClick={() => show('delete', row)}><Trash2 size={16} /></button>
        </div></td>
      </tr>)}</tbody>
    </table></div> : <Empty title="No PDFs uploaded">Upload a study handout to read it here or ask Gemini about it.</Empty>}
    {dialog?.type === 'upload' && <Modal title="Upload PDF" onClose={close}><form className="modal-body stack-form" onSubmit={upload}>
      <label>Study PDF<input type="file" name="pdf" accept=".pdf,application/pdf" required /></label><ErrorMessage message={error} />
      <div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={close}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Uploading…' : 'Upload PDF'}</button></div>
    </form></Modal>}
    {dialog?.type === 'index' && <Modal title="Enable AI for this PDF?" onClose={close}>
      <form className="modal-body stack-form" onSubmit={event => {
        event.preventDefault();
        action(() => api.post(documentsPath + '/' + dialog.row.id + '/index', { consent: true }), saved);
      }}>
        <p><strong>{dialog.row.name}</strong> will be processed by Gemini to create searchable embeddings.</p>
        <label className="check-label"><input type="checkbox" required /> I agree to send the extracted PDF text to Gemini.</label>
        <ErrorMessage message={error} />
        <div className="form-actions"><button type="button" className="button secondary" disabled={busy} onClick={close}>Cancel</button>
          <button className="button primary" disabled={busy}><Sparkles size={16} /> {busy ? 'Indexing PDF…' : 'Index PDF'}</button></div>
      </form>
    </Modal>}
    {dialog?.type === 'delete' && <Modal title="Delete PDF?" onClose={close}>
      <div className="modal-body"><p>This permanently removes {dialog.row.name} and its searchable index.</p><ErrorMessage message={error} />
        <div className="form-actions"><button className="button secondary" disabled={busy} onClick={close}>Cancel</button>
          <button className="button danger" disabled={busy} onClick={() => action(() => api.delete(documentsPath + '/' + dialog.row.id), saved)}>{busy ? 'Deleting…' : 'Delete PDF'}</button></div>
      </div>
    </Modal>}
    {dialog?.type === 'view' && <Modal title={dialog.row.name} onClose={close}>
      <div className="modal-body"><iframe className="pdf-frame" title={dialog.row.name} src={preview} />
        <div className="form-actions"><a className="button secondary" href={preview} download={dialog.row.name}><Download size={16} /> Download</a>
          <button className="button primary" onClick={close}>Done</button></div>
      </div>
    </Modal>}
  </Panel>;
}
