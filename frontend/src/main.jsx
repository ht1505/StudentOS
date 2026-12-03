import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen, BriefcaseBusiness, CalendarDays, ChevronDown, ChevronRight, CircleCheck, ClipboardList,
  FolderKanban, GraduationCap, LayoutDashboard, LogOut, Menu, NotebookPen, Settings2, Sparkles, Target, Wallet, X
} from 'lucide-react';
import { api, errorMessage, getToken, setToken } from './api';
import { ErrorMessage, LoadState } from './components';
import Dashboard from './Dashboard';
import { Academics, Attendance, Career, Finance, Goals, Notes, Placements, Projects, Schedule, Tasks } from './Modules';
import { Settings, Copilot } from './Personal';
import './styles.css';

const groups = [
  ['WORKSPACE', [
    ['Dashboard', '/', LayoutDashboard, Dashboard], ['Academics', '/academics', GraduationCap, Academics],
    ['Attendance', '/attendance', CircleCheck, Attendance], ['Schedule', '/schedule', CalendarDays, Schedule],
    ['Tasks', '/tasks', ClipboardList, Tasks]
  ]],
  ['CAREER', [
    ['Placements', '/placements', BriefcaseBusiness, Placements], ['Career & Skills', '/career', Target, Career],
    ['Projects', '/projects', FolderKanban, Projects]
  ]],
  ['PERSONAL', [
    ['Notes', '/notes', NotebookPen, Notes], ['Finance', '/finance', Wallet, Finance], ['Goals', '/goals', Target, Goals],
    ['AI Copilot', '/copilot', Sparkles, Copilot], ['Settings', '/settings', Settings2, Settings]
  ]]
];
const pages = groups.flatMap(([, entries]) => entries);

function Brand() {
  return <div className="brand"><img src="/studentos.svg" alt="" /><div><strong>StudentOS</strong><span>Student workspace</span></div></div>;
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

function Auth({ onSession }) {
  const [register, setRegister] = useState(false);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const credentials = { email: data.get('email'), password: data.get('password') };
    setWorking('form');
    setError('');
    try {
      const response = await api.post('/core/auth/' + (register ? 'register' : 'login'),
        register ? { name: data.get('name'), credentials } : credentials);
      onSession(response.data);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setWorking(''); }
  }

  async function demo() {
    setWorking('demo');
    setError('');
    try {
      const password = crypto.randomUUID();
      const response = await api.post('/core/auth/register', { name: 'Avery Patel',
        credentials: { email: 'demo-' + crypto.randomUUID() + '@studentos.example', password } });
      setToken(response.data.token);
      try {
        await api.post('/core/demo');
        const account = await api.get('/core/profile');
        onSession({ token: response.data.token, account: account.data });
      } catch (failure) {
        setToken(null);
        throw failure;
      }
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setWorking(''); }
  }

  return <main className="auth-layout">
    <div className="auth-intro">
      <Brand />
      <div className="auth-story">
        <h1>Your student <em>workspace.</em></h1>
        <p>Keep track of classes, deadlines, and career plans in one place.</p>
        <div className="auth-features">
          <div><BookOpen size={20} /><span>Track grades and attendance</span></div>
          <div><CalendarDays size={20} /><span>Plan your week and assignments</span></div>
          <div><Sparkles size={20} /><span>Study with an AI copilot</span></div>
        </div>
      </div>
    </div>
    <div className="auth-content"><div className="auth-form">
      <div className="mobile-brand"><Brand /></div>
      <div className="auth-tabs" aria-label="Account options">
        <button type="button" className={!register ? 'selected' : ''} aria-pressed={!register} onClick={() => { setRegister(false); setError(''); }}>Sign in</button>
        <button type="button" className={register ? 'selected' : ''} aria-pressed={register} onClick={() => { setRegister(true); setError(''); }}>Create account</button>
      </div>
      <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
      <p>{register ? 'Set up your personal student workspace.' : 'Sign in to open your student workspace.'}</p>
      <ErrorMessage message={error} />
      <form className="stack-form" onSubmit={submit}>
        {register && <label>Full name<input name="name" autoComplete="name" required maxLength={120} placeholder="Avery Patel" /></label>}
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></label>
        <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={8} maxLength={72} required placeholder={register ? 'At least 8 characters' : 'Enter your password'} /></label>
        <button className="button primary" disabled={!!working}>{working === 'form' ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
      </form>
      <div className="auth-divider"><span>or explore first</span></div>
      <button className="button secondary demo-button" onClick={demo} disabled={!!working}><Sparkles size={17} />{working === 'demo' ? 'Creating demo workspace…' : 'Try the demo'}</button>
      <p className="demo-caption">Opens a new account with fictional records.</p>
    </div></div>
  </main>;
}

function Shell({ account, setAccount, onLogout }) {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const first = pages.find(page => page[1] === location.pathname);
  const { name } = account.profile;
  return <div className="app-shell">
    {open && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside className={'sidebar ' + (open ? 'sidebar-open' : '')}>
      <Link to="/" className="brand-link" onClick={() => setOpen(false)}><Brand /></Link>
      <button className="icon-button mobile-close" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={20} /></button>
      <nav aria-label="Main navigation">{groups.map(([group, entries]) => <div className="nav-group" key={group}>
        <div className="nav-label">{group}</div>
        {entries.map(([label, path, Icon]) => <NavLink key={path} to={path} end onClick={() => setOpen(false)}>
          <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
        </NavLink>)}
      </div>)}</nav>
      <div className="sidebar-footer"><span className="avatar">{initials(name)}</span><div><strong>{name}</strong><span>{account.profile.degree || 'Student account'}</span></div>
        <button className="icon-button" title="Sign out" aria-label="Sign out" onClick={onLogout}><LogOut size={16} /></button>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button className="icon-button menu-toggle" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
        <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{first?.[0] || 'Dashboard'}</strong></div>
        <div className="top-actions">
          <Link className="copilot-link" to="/copilot"><Sparkles size={16} /> <span>AI Copilot</span></Link>
          <div className="profile-menu">
            <button className="profile-trigger" aria-label="Account menu" aria-expanded={profileOpen} onClick={() => setProfileOpen(value => !value)}><span className="avatar">{initials(name)}</span><ChevronDown size={14} /></button>
            {profileOpen && <div className="profile-dropdown"><Link to="/settings" onClick={() => setProfileOpen(false)}><Settings2 size={16} /> Settings</Link><button onClick={onLogout}><LogOut size={16} /> Sign out</button></div>}
          </div>
        </div>
      </header>
      <main className="workspace-content" id="main-content">
        <Routes>
          {pages.map(([, path, , Page]) => <Route key={path} path={path} element={<Page account={account} onAccount={setAccount} />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  </div>;
}

function App() {
  const [account, setAccount] = useState(null);
  const [working, setWorking] = useState(!!getToken());
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const loadSession = () => {
    setWorking(true);
    setError('');
    api.get('/core/profile').then(response => setAccount(response.data)).catch(failure => {
      if (failure.response?.status !== 401) setError(errorMessage(failure));
    }).finally(() => setWorking(false));
  };

  useEffect(() => {
    const endSession = () => { setAccount(null); setError(''); };
    window.addEventListener('studentos:session-ended', endSession);
    if (getToken()) loadSession();
    return () => window.removeEventListener('studentos:session-ended', endSession);
  }, []);

  function login(session) {
    setToken(session.token);
    setAccount(session.account);
    navigate('/', { replace: true });
  }

  function logout() {
    setToken(null);
    setAccount(null);
    navigate('/', { replace: true });
  }

  if (working || error) return <main className="session-state"><LoadState result={{ error, reload: loadSession }} /></main>;
  return account ? <Shell account={account} setAccount={setAccount} onLogout={logout} /> : <Auth onSession={login} />;
}

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
