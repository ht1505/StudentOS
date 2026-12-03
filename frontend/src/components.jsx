import { useEffect, useRef } from 'react';
import { AlertCircle, Inbox, X } from 'lucide-react';

export function ErrorMessage({ message }) {
  return message && <p className="notice error" role="alert"><AlertCircle size={17} />{message}</p>;
}

export function Empty({ title = 'Nothing here yet', children }) {
  return <div className="empty"><span className="empty-icon"><Inbox size={22} /></span><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}

export function LoadState({ result }) {
  if (result.error) return <div className="card state-panel"><ErrorMessage message={result.error} /><button className="button secondary" onClick={result.reload}>Try again</button></div>;
  return <div className="card state-panel" role="status">Loading…</div>;
}

export function PageHeader({ title, description, children }) {
  return <div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</div>;
}

export function Panel({ title, description, action, children, className = '' }) {
  return <section className={'card panel ' + className}>
    <div className="panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>{children}
  </section>;
}

const tone = {
  High: 'red', Medium: 'amber', Low: 'green', Pending: 'amber', 'In progress': 'purple', Completed: 'green',
  Overdue: 'red', Interview: 'purple', Offer: 'green', Rejected: 'red', Applied: 'blue', Lecture: 'purple',
  Examination: 'amber', Personal: 'green', Income: 'green', Expense: 'red', Indexed: 'green'
};

export function Badge({ children }) {
  return <span className={'badge ' + (tone[children] || 'neutral')}>{children}</span>;
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="modal" ref={ref} onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="modal-heading"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div>
    {children}
  </dialog>;
}

export function Progress({ value, label }) {
  return <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} aria-label={label}>
    <span style={{ width: Math.max(0, Math.min(100, value)) + '%' }} />
  </div>;
}
