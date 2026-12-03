import { useState } from 'react';
import { Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { api, coreRecords, errorMessage, formatDate, money, useLoad } from './api';
import { Badge, Empty, ErrorMessage, LoadState, Modal, Panel, Progress } from './components';

export const field = (name, label, options = {}) => ({ name, label, ...options });
export const number = (name, label, min, max, required = false, step = 1) => field(name, label, { type: 'number', min, max, required, step });
export const pick = (name, label, options) => field(name, label, { type: 'select', options, required: true });
export const date = (name, label, required = false) => field(name, label, { type: 'date', required });
export const text = (name, label, required = false, maxLength = 120) => field(name, label, { required, maxLength });
export const area = (name, label, required = false, maxLength = 10000) => field(name, label, { type: 'textarea', required, maxLength });
export const column = (name, title, render) => ({ name, title, render });
export const dateColumn = (name, title) => column(name, title, row => formatDate(row[name]));
export const badgeColumn = (name, title) => column(name, title, row => <Badge>{row[name]}</Badge>);
export const moneyColumn = (name, title) => column(name, title, row => money(row[name]));
export const progressColumn = column('progress', 'Progress', row => <div className="table-progress"><Progress label="Progress" value={row.progress} /><strong>{row.progress}%</strong></div>);
const linkCell = value => value ? <a href={value} target="_blank" rel="noreferrer">Open link</a> : '—';
export const linkColumn = (name, title) => column(name, title, row => linkCell(row[name]));

export function InputField({ spec, value, onChange }) {
  const { name, label, type = 'text', required, options, ...limits } = spec;
  const props = { id: 'input-' + name, name, required, value: value ?? '', onChange: event => onChange(event.target.value) };
  return <label className={type === 'textarea' ? 'wide' : ''} htmlFor={props.id}>
    {label}
    {type === 'select' ? <select {...props}><option value="">Select {label.toLowerCase()}</option>{options.map(option => {
      const item = typeof option === 'string' ? { value: option, label: option } : option;
      return <option key={item.value} value={item.value}>{item.label}</option>;
    })}</select> : type === 'textarea' ? <textarea {...props} {...limits} rows={4} /> : <input {...props} type={type} {...limits} />}
  </label>;
}

function valuesFor(fields, record, defaults) {
  return Object.fromEntries(fields.map(({ name, type }) => {
    let value = record[name] ?? defaults[name] ?? '';
    if (type === 'month' && value) value = value.slice(0, 7);
    if (type === 'time' && value) value = value.slice(0, 5);
    return [name, value];
  }));
}

function RecordForm({ table, id, record, fields, defaults, onSaved, onClose, fixed, allowEstimate }) {
  const [values, setValues] = useState(() => valuesFor(fields, record, defaults));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [estimate, setEstimate] = useState(null);
  const [estimating, setEstimating] = useState(false);

  function change(name, value) {
    setValues(previous => ({ ...previous, [name]: value }));
    if (name === 'estimated_minutes') setEstimate(null);
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const path = coreRecords(table);
      const payload = { ...fixed, ...values };
      if (id) await api.put(path + '/' + id, payload);
      else await api.post(path, payload);
      onSaved();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  async function recommend() {
    setError('');
    setEstimating(true);
    try {
      const response = await api.get('/core/tasks/recommendation', { params: { estimate: values.estimated_minutes, taskId: id || undefined } });
      setEstimate(response.data);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setEstimating(false); }
  }

  return <form className="modal-body form-grid" onSubmit={submit}>
    <div className="wide"><ErrorMessage message={error} /></div>
    {fields.map(spec => <InputField key={spec.name} spec={spec} value={values[spec.name]} onChange={value => change(spec.name, value)} />)}
    {allowEstimate && <div className="wide recommendation">
      <button type="button" className="button secondary" onClick={recommend} disabled={estimating || busy || Number(values.estimated_minutes) < 1}>
        <Sparkles size={16} /> {estimating ? 'Calculating…' : 'Suggest duration'}
      </button>
      {estimate && (estimate.samples > 0 ? <p>Suggested duration is <strong>{estimate.recommended} min</strong> based on {estimate.samples} completed {estimate.samples === 1 ? 'task' : 'tasks'}. <button className="plain-button text-link" type="button" onClick={() => change('estimated_minutes', estimate.recommended)}>Use suggestion</button></p> :
        <p>Add estimated and actual durations to a completed task to get a recommendation.</p>)}
    </div>}
    <div className="form-actions wide"><button type="button" className="button secondary" onClick={onClose} disabled={busy}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Save record'}</button></div>
  </form>;
}

export default function RecordTable({ table, title, singular, description, fields, columns, defaults = {}, onChange,
  search, filter, rowActions, autoAdd = false, onAutoClose, noAdd = false, allowEstimate = false, remove = true,
  fixedFields, deleteWarning }) {
  const result = useLoad(coreRecords(table));
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(autoAdd && !noAdd ? {} : null);
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function close() {
    setEditing(null);
    if (autoAdd) onAutoClose?.();
  }
  function changed() {
    close();
    setDeleting(null);
    setError('');
    result.reload();
    onChange?.();
  }
  async function confirmDelete() {
    setBusy(true);
    setError('');
    try {
      await api.delete(coreRecords(table) + '/' + deleting.id);
      changed();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  let rows = result.data || [];
  if (filter) rows = rows.filter(filter);
  if (query && search) rows = rows.filter(row => search.some(name => String(row[name] ?? '').toLowerCase().includes(query.toLowerCase().trim())));

  return <Panel title={title} description={description} action={!noAdd &&
    <button className="button secondary" onClick={() => setEditing({})}><Plus size={16} /> Add {singular}</button>}>
    {search && <label className="search-box"><Search size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder={'Search ' + title.toLowerCase()} aria-label={'Search ' + title.toLowerCase()} /></label>}
    {!result.data ? <LoadState result={result} /> : rows.length ? <div className="table-scroll"><table>
      <thead><tr>{columns.map(item => <th scope="col" key={item.name}>{item.title}</th>)}<th scope="col" className="action-column">Actions</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>
        {columns.map(item => <td key={item.name}>{item.render ? item.render(row) : row[item.name] ?? '—'}</td>)}
        <td><div className="row-actions">
          {rowActions?.(row)}
          <button className="icon-button" title={'Edit ' + singular} aria-label={'Edit ' + singular + ' ' + (row.name || row.title || row.id)} onClick={() => setEditing(row)}><Pencil size={16} /></button>
          {remove && <button className="icon-button danger-icon" title={'Delete ' + singular} aria-label={'Delete ' + singular + ' ' + (row.name || row.title || row.id)} onClick={() => { setError(''); setDeleting(row); }}><Trash2 size={16} /></button>}
        </div></td>
      </tr>)}</tbody>
    </table></div> : <Empty title={query ? 'No matching records' : 'No records to display'}>{query ? 'Try another search term.' : noAdd ? 'Records will appear here when available.' : 'Use Add ' + singular + ' to create a record.'}</Empty>}
    {editing && <Modal title={(editing.id ? 'Edit ' : 'Add ') + singular} onClose={close}>
      <RecordForm table={table} id={editing.id} record={editing} fields={fields} defaults={defaults} allowEstimate={allowEstimate}
        fixed={fixedFields ? fixedFields(editing) : {}} onSaved={changed} onClose={close} />
    </Modal>}
    {deleting && <Modal title={'Delete ' + singular + '?'} onClose={() => { if (!busy) setDeleting(null); }}>
      <div className="modal-body"><p>{deleteWarning || 'This record will be permanently removed.'}</p><ErrorMessage message={error} />
        <div className="form-actions"><button className="button secondary" disabled={busy} onClick={() => setDeleting(null)}>Cancel</button>
          <button className="button danger" disabled={busy} onClick={confirmDelete}>{busy ? 'Deleting…' : 'Delete'}</button></div>
      </div>
    </Modal>}
  </Panel>;
}
