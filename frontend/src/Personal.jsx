import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Database, Plus, Send, Sparkles } from 'lucide-react';
import { api, errorMessage, useLoad } from './api';
import { ErrorMessage, PageHeader, Panel } from './components';
import { InputField, number, text } from './RecordTable';

const profileFields = [
  text('name', 'Full name', true), text('university', 'University', false, 160), text('degree', 'Degree'), text('branch', 'Branch'),
  number('semester', 'Current semester', 1, 20), number('graduationYear', 'Graduation year', 1900, 2200),
  number('minAttendance', 'Minimum attendance (%)', .01, 100, true, .01), text('targetRole', 'Target career role')
];

export function Settings({ account, onAccount }) {
  const [values, setValues] = useState(account.profile);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [demoError, setDemoError] = useState('');
  const [message, setMessage] = useState('');

  async function save(event) {
    event.preventDefault();
    setBusy('profile');
    setError('');
    setMessage('');
    try {
      const response = await api.put('/core/profile', values);
      setValues(response.data.profile);
      onAccount(response.data);
      setMessage('Profile saved.');
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(''); }
  }

  async function seed() {
    setBusy('demo');
    setDemoError('');
    try {
      await api.post('/core/demo');
      const response = await api.get('/core/profile');
      onAccount(response.data);
    } catch (failure) { setDemoError(errorMessage(failure)); }
    finally { setBusy(''); }
  }

  return <>
    <PageHeader title="Settings" description="Manage your profile and study preferences." />
    <Panel title="Student profile" description={account.email}>
      <form className="form-grid" onSubmit={save}>
        {profileFields.map(spec => <InputField key={spec.name} spec={spec} value={values[spec.name]}
          onChange={value => setValues(previous => ({ ...previous, [spec.name]: value }))} />)}
        <div className="wide"><ErrorMessage message={error} />{message && <p className="notice" role="status">{message}</p>}</div>
        <div className="form-actions wide"><button className="button primary" disabled={!!busy}>{busy === 'profile' ? 'Saving…' : 'Save profile'}</button></div>
      </form>
    </Panel>
    <Panel title="Fictional demo data" description="Populate this account with sample courses, tasks, goals and other records.">
      <ErrorMessage message={demoError} />
      {account.demoLoaded ? <p className="notice" role="status">Demo records have been added to this account.</p> :
        <button className="button secondary" onClick={seed} disabled={!!busy}><Database size={16} /> {busy === 'demo' ? 'Adding records…' : 'Load demo data'}</button>}
    </Panel>
  </>;
}

const examples = [
  ['Explain a concept', 'Explain database normalisation with a simple example.', false],
  ['Prepare for interviews', 'Give me a short Java interview practice question.', false],
  ['Review my tasks', 'Which assignments are pending?', true]
];

export function Copilot() {
  const [params, setParams] = useSearchParams();
  const documents = useLoad('/ai/documents');
  const selected = params.get('document') || '';
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState([]);
  const [consent, setConsent] = useState(false);
  const [records, setRecords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);
  const historyEnd = useRef(null);
  const scope = (records ? 'records:' : 'general:') + selected;

  useEffect(() => {
    if (chat.length || busy) historyEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [chat.length, busy]);

  async function send(event) {
    event.preventDefault();
    if (!question.trim() || !consent || busy) return;
    const message = question.trim();
    setQuestion('');
    setError('');
    setBusy(true);
    try {
      const history = chat.filter(entry => entry.scope === scope).slice(-5).flatMap(entry =>
        [{ role: 'user', text: entry.question }, { role: 'model', text: entry.answer }]);
      const response = await api.post('/ai/chat', { message, history, consent, includeRecords: records, documentId: selected || null });
      setChat(previous => [...previous, { ...response.data, question: message, scope }]);
    } catch (failure) {
      setError(errorMessage(failure));
      setQuestion(message);
    } finally { setBusy(false); }
  }

  function useExample(text, needsRecords) {
    setQuestion(text);
    setRecords(needsRecords);
    input.current?.focus();
  }

  return <>
    <PageHeader title="AI Copilot" description="Ask study questions, practise interviews or work with your own material.">
      <button className="button secondary" disabled={busy} onClick={() => { setChat([]); setQuestion(''); setError(''); setConsent(false); setRecords(false); setParams({}); input.current?.focus(); }}><Plus size={16} /> New chat</button>
    </PageHeader>
    <div className="copilot-grid">
      <section className="card chat-card" aria-label="Chat">
        <div className="chat-header"><span className="tile-icon purple"><Sparkles size={19} /></span><div><h2>Study assistant</h2><p>Powered by Gemini</p></div></div>
        <div className="chat-messages" aria-live="polite">
          {!chat.length && !busy && <div className="chat-welcome"><span className="tile-icon purple"><Sparkles size={24} /></span><h3>What are you working on?</h3><p>Ask a question or start with one of these prompts.</p>
            <div className="chat-prompts">{examples.map(([label, text, needsRecords]) =>
              <button key={label} className="button secondary" onClick={() => useExample(text, needsRecords)}>{label}</button>)}</div>
          </div>}
          {chat.map((entry, index) => <div className="chat-turn" key={index}>
            <div className="chat-user preserve-text">{entry.question}</div>
            <div className="chat-model"><span className="tile-icon purple"><Sparkles size={15} /></span>
              <div><p className="preserve-text">{entry.answer}</p>
                {entry.references?.length > 0 && <div className="reference-list" aria-label="Sources">{entry.references.map(reference => <span key={reference.id + ':' + reference.page}>
                  <BookOpen size={14} /> {reference.name} · page {reference.page}</span>)}</div>}
              </div>
            </div>
          </div>)}
          {busy && <p role="status" className="chat-wait">Gemini is working…</p>}
          <div ref={historyEnd} />
        </div>
        <form className="chat-compose" onSubmit={send}>
          <ErrorMessage message={error} />
          <label className="check-label"><input type="checkbox" checked={consent} disabled={busy} onChange={event => setConsent(event.target.checked)} /> I agree to send my chat and enabled context to Gemini.</label>
          <div className="compose-box"><textarea required ref={input} disabled={busy} aria-label="Your question" placeholder="Ask a question…" rows={2}
            maxLength={4000} value={question} onChange={event => setQuestion(event.target.value)} />
            <button className="button primary" type="submit" aria-label="Send message" disabled={busy || !consent || !question.trim()}><Send size={17} /></button></div>
        </form>
      </section>
      <div className="context-panels">
        <Panel title="Chat context" description="Choose what the assistant can reference.">
          <label className="check-label"><input type="checkbox" checked={records} disabled={busy} onChange={event => setRecords(event.target.checked)} /> Use my student records</label>
          <p className="context-note">Allows read-only access to grades, tasks, events, expenses and placements.</p>
          <label className="field-single">Study PDF<select value={selected} disabled={busy} onChange={event => setParams(event.target.value ? { document: event.target.value } : {})}>
            <option value="">No PDF selected</option>
            {(documents.data || []).filter(row => row.indexed).map(row => <option value={row.id} key={row.id}>{row.name}</option>)}
            {selected && !documents.data?.some(row => row.id === selected && row.indexed) && <option value={selected}>Selected document unavailable</option>}
          </select></label>
          <ErrorMessage message={documents.error} />
          <Link className="text-link" to="/notes">Manage study PDFs</Link>
        </Panel>
      </div>
    </div>
  </>;
}
