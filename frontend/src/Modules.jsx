import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, asDate, coreRecords, errorMessage, formatDate, grade, isoDate, money, today, useLoad } from './api';
import { Badge, Empty, ErrorMessage, LoadState, Modal, PageHeader, Panel } from './components';
import RecordTable, { area, badgeColumn, column, date, dateColumn, field, linkColumn, moneyColumn, number, pick, progressColumn, text } from './RecordTable';
import { GradeChart } from './Dashboard';
import Documents from './Documents';

const title = text('title', 'Title', true);
const name = text('name', 'Name', true);
const description = area('description', 'Description');
const deadline = date('deadline', 'Deadline');
const progress = number('progress', 'Progress (%)', 0, 100, true);
const status = (...options) => pick('status', 'Status', options);
const statusColumn = badgeColumn('status', 'Status');
const deadlineColumn = dateColumn('deadline', 'Deadline');
const idName = (records, id) => records.find(record => record.id === id)?.name || '—';
const tabs = (options, selected, set) => <div className="segmented" aria-label="Filter records">
  {options.map(option => <button key={option} type="button" aria-pressed={option === selected} className={option === selected ? 'selected' : ''} onClick={() => set(option)}>{option}</button>)}
</div>;

function TargetCalculator() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function calculate(event) {
    event.preventDefault();
    setResult(null);
    setError('');
    setBusy(true);
    try {
      const params = Object.fromEntries(new FormData(event.currentTarget));
      const response = await api.get('/core/academics/target', { params });
      setResult(response.data);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <Panel title="Target CGPA calculator" description="Estimate the SGPA you need across your upcoming credits.">
    <form className="form-grid inline-form" onSubmit={calculate}>
      <label>Target CGPA<input type="number" name="cgpa" min="0" max="10" step=".01" required /></label>
      <label>Upcoming credits<input type="number" name="credits" min=".01" max="1000" step=".01" required /></label>
      <button className="button primary" disabled={busy}>Calculate</button>
    </form>
    <ErrorMessage message={error} />
    {result && <p className="notice" role="status">{result.achievable ? 'Required SGPA: ' + grade(result.requiredSgpa) : 'This target requires an SGPA of ' + grade(result.requiredSgpa) + ', above the 10-point maximum.'}</p>}
  </Panel>;
}

export function Academics() {
  const semesters = useLoad(coreRecords('semesters'));
  const summary = useLoad('/core/academics/summary');
  const [subjectVersion, setSubjectVersion] = useState(0);
  const [filter, setFilter] = useState('');
  return <>
    <PageHeader title="Academics" description="Manage subjects, credits and semester grades." />
    <div className="dashboard-grid">
      <Panel title="Academic performance" description={summary.data ? 'Current CGPA: ' + grade(summary.data.cgpa) + ' · ' + summary.data.gradedCredits + ' graded credits' : undefined}>
        {summary.data ? <GradeChart semesters={summary.data.semesters} /> : <LoadState result={summary} />}
      </Panel>
      <TargetCalculator />
    </div>
    <RecordTable table="semesters" title="Semesters" singular="semester" deleteWarning="This will also permanently remove the subjects and attendance in this semester."
      fields={[name, number('term', 'Semester number', 1, 20, true)]} columns={[column('name', 'Name'), column('term', 'Semester'),
        column('sgpa', 'SGPA', row => grade(summary.data?.semesters.find(term => term.id === row.id)?.sgpa))]}
      onChange={() => { semesters.reload(); summary.reload(); setSubjectVersion(previous => previous + 1); }} />
    <div className="module-filter"><label>Filter subjects by semester<select value={filter} onChange={event => setFilter(event.target.value)}>
      <option value="">All semesters</option>{semesters.data?.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label></div>
    <RecordTable key={subjectVersion} table="subjects" title="Subjects" singular="subject" noAdd={!semesters.data?.length}
      description={!semesters.data?.length ? 'Add a semester before creating subjects.' : undefined}
      filter={row => !filter || !semesters.data?.some(semester => String(semester.id) === filter) || String(row.semester_id) === filter}
      fields={[name, pick('semester_id', 'Semester', (semesters.data || []).map(row => ({ value: row.id, label: row.name }))),
        number('credits', 'Credits', .01, 999.99, true, .01), number('grade_points', 'Grade points', 0, 10, false, .01),
        number('total_classes', 'Total classes', 0, 100000, true), number('attended_classes', 'Attended classes', 0, 100000, true)]}
      defaults={{ semester_id: filter, total_classes: 0, attended_classes: 0 }}
      columns={[column('name', 'Subject'), column('semester_id', 'Semester', row => idName(semesters.data || [], row.semester_id)),
        column('credits', 'Credits'), column('grade_points', 'Grade points', row => grade(row.grade_points))]} onChange={summary.reload} />
  </>;
}

function attendanceAdvice(result) {
  if (!result || result.percentage == null) return 'Log classes to calculate';
  if (result.mustAttend == null) return '100% is no longer reachable';
  if (result.mustAttend > 0) return 'Attend ' + result.mustAttend + ' more';
  return 'Can miss ' + result.canMiss;
}

export function Attendance() {
  const summary = useLoad('/core/attendance/summary');
  return <>
    <PageHeader title="Attendance" description="Track attended classes and see how many you can miss."><Link className="button secondary" to="/settings">Change minimum</Link></PageHeader>
    {summary.data ? <div className="summary-strip">
      <div><span>Overall attendance</span><strong>{summary.data.overall.percentage == null ? '—' : summary.data.overall.percentage + '%'}</strong></div>
      <div><span>Required minimum</span><strong>{summary.data.minimum}%</strong></div>
    </div> : <LoadState result={summary} />}
    <RecordTable table="subjects" title="Subject attendance" singular="attendance" noAdd remove={false}
      description="Create subjects in Academics, then edit their class totals here."
      fields={[number('total_classes', 'Total classes', 0, 100000, true), number('attended_classes', 'Attended classes', 0, 100000, true)]}
      fixedFields={row => ({ semester_id: row.semester_id, name: row.name, credits: row.credits, grade_points: row.grade_points })}
      columns={[column('name', 'Subject'), column('total_classes', 'Total classes'), column('attended_classes', 'Attended'),
        column('percent', 'Attendance', row => row.total_classes ? (100 * row.attended_classes / row.total_classes).toFixed(2) + '%' : '—'),
        column('advice', 'At your minimum', row => attendanceAdvice(summary.data?.subjects.find(item => item.id === row.id)?.result))]}
      onChange={summary.reload} />
  </>;
}

const eventFields = [title, pick('type', 'Event type', ['Lecture', 'Examination', 'Interview', 'Personal']), date('event_date', 'Event date', true),
  field('event_time', 'Time', { type: 'time' }), text('location', 'Location', false, 160), description];

function weekStart(dateString) {
  const start = asDate(dateString);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  return isoDate(start);
}
function offset(value, days) {
  const start = asDate(value);
  start.setDate(start.getDate() + days);
  return isoDate(start);
}

export function Schedule({ account }) {
  const events = useLoad(coreRecords('events'));
  const current = today(account.timeZone);
  const [week, setWeek] = useState(() => weekStart(current));
  const [upcoming, setUpcoming] = useState('Upcoming');
  const days = Array.from({ length: 7 }, (_, index) => offset(week, index));
  return <>
    <PageHeader title="Schedule" description="Plan lectures, exams, interviews and personal events." />
    <Panel title="Weekly schedule" description={formatDate(days[0]) + ' – ' + formatDate(days[6])} action={<div className="week-actions">
      <button className="icon-button" aria-label="Previous week" onClick={() => setWeek(offset(week, -7))}><ChevronLeft size={19} /></button>
      <button className="button secondary compact" onClick={() => setWeek(weekStart(current))}>This week</button>
      <button className="icon-button" aria-label="Next week" onClick={() => setWeek(offset(week, 7))}><ChevronRight size={19} /></button>
    </div>}>
      {events.data ? <div className="week-scroll"><div className="week-grid">{days.map(day => <div className={'week-day ' + (day === current ? 'current' : '')} key={day}>
        <span>{formatDate(day, { weekday: 'short' })}</span><strong>{formatDate(day, { day: 'numeric' })}</strong>
        {(events.data || []).filter(event => event.event_date === day).map(event => <div key={event.id} className="week-event">
          <small>{event.event_time?.slice(0, 5) || 'All day'}</small><span>{event.title}</span>
        </div>)}
      </div>)}</div></div> : <LoadState result={events} />}
    </Panel>
    {tabs(['Upcoming', 'All events'], upcoming, setUpcoming)}
    <RecordTable table="events" title={upcoming === 'Upcoming' ? 'Upcoming events' : 'All events'} singular="event" fields={eventFields}
      defaults={{ event_date: current }} filter={row => upcoming === 'All events' || row.event_date >= current}
      columns={[column('title', 'Event'), badgeColumn('type', 'Type'), dateColumn('event_date', 'Date'),
        column('event_time', 'Time', row => row.event_time?.slice(0, 5) || '—'), column('location', 'Location')]} onChange={events.reload} />
  </>;
}

export function Tasks({ account }) {
  const [scope, setScope] = useState('All');
  const [params, setParams] = useSearchParams();
  const current = today(account.timeZone);
  const taskStatus = row => row.status !== 'Completed' && row.deadline < current ? 'Overdue' : row.status;
  return <>
    <PageHeader title="Tasks" description="Organise your assignments, deadlines and study time." />
    {tabs(['All', 'Pending', 'In progress', 'Completed', 'Overdue'], scope, setScope)}
    <RecordTable table="tasks" title="Tasks and assignments" singular="task" search={['title', 'description']}
      filter={row => scope === 'All' || scope === taskStatus(row)} autoAdd={params.get('new') === '1'} onAutoClose={() => setParams({}, { replace: true })}
      fields={[title, date('deadline', 'Deadline', true), pick('priority', 'Priority', ['Low', 'Medium', 'High']),
        status('Pending', 'In progress', 'Completed'), number('estimated_minutes', 'Estimated minutes', 1, 100000),
        number('actual_minutes', 'Actual minutes', 1, 100000), description]}
      defaults={{ priority: 'Medium', status: 'Pending', deadline: current }} allowEstimate
      columns={[column('title', 'Task'), deadlineColumn, badgeColumn('priority', 'Priority'),
        column('status', 'Status', row => <Badge>{taskStatus(row)}</Badge>),
        column('estimated_minutes', 'Estimate', row => row.estimated_minutes ? row.estimated_minutes + ' min' : '—'),
        column('actual_minutes', 'Actual', row => row.actual_minutes ? row.actual_minutes + ' min' : '—')]} />
  </>;
}

function PlacementDetail({ row, onClose }) {
  const result = useLoad('/core/placements/' + row.id + '/eligibility');
  const [consent, setConsent] = useState(false);
  const [analysis, setAnalysis] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function analyze() {
    setBusy(true);
    setError('');
    setAnalysis('');
    try {
      const response = await api.post('/ai/placements/' + row.id + '/analysis', { consent });
      setAnalysis(response.data.answer);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <Modal title={row.company + ' · ' + row.role} onClose={onClose}>
    <div className="modal-body detail-body">
      <h3>Eligibility and skill gaps</h3>
      {!result.data ? <LoadState result={result} /> : <div>
        <Badge>{result.data.eligible ? 'Eligible' : 'Requirements unmet'}</Badge>
        <p>CGPA requirement: {row.minimum_cgpa == null ? 'None' : grade(row.minimum_cgpa) + (result.data.cgpaMet ? ' · Met' : ' · Unmet')}</p>
        <p>Missing skills: {result.data.missingSkills.length ? result.data.missingSkills.join(', ') : 'None'}</p>
      </div>}
      {row.description && <><h3>Job description</h3><p className="preserve-text">{row.description}</p></>}
      <h3>Gemini preparation suggestions</h3>
      <label className="check-label"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} /> I agree to send this job record to Gemini.</label>
      <div><button className="button primary" disabled={!consent || busy} onClick={analyze}><Sparkles size={16} />{busy ? 'Analysing…' : 'Analyse job description'}</button></div>
      <ErrorMessage message={error} />{analysis && <p className="answer preserve-text" role="status">{analysis}</p>}
    </div>
  </Modal>;
}

export function Placements() {
  const [detail, setDetail] = useState(null);
  return <>
    <PageHeader title="Placements" description="Track applications, eligibility and interview dates." />
    <RecordTable table="placements" title="Placement opportunities" singular="opportunity" search={['company', 'role', 'required_skills']}
      fields={[text('company', 'Company', true), text('role', 'Job role', true), number('minimum_cgpa', 'Minimum CGPA', 0, 10, false, .01),
        status('Interested', 'Applied', 'Interview', 'Offer', 'Rejected'), deadline, date('interview_date', 'Interview date'),
        area('required_skills', 'Required skills (comma-separated)', false, 2000), area('description', 'Job description')]}
      defaults={{ status: 'Interested' }}
      columns={[column('company', 'Company'), column('role', 'Role'), statusColumn, deadlineColumn, dateColumn('interview_date', 'Interview')]}
      rowActions={row => <button className="plain-button text-link" onClick={() => setDetail(row)}>Details</button>} />
    {detail && <PlacementDetail row={detail} onClose={() => setDetail(null)} />}
  </>;
}

export function Career({ account }) {
  const placements = useLoad(coreRecords('placements'));
  const [placement, setPlacement] = useState('');
  const [skillVersion, setSkillVersion] = useState(0);
  return <>
    <PageHeader title="Career & Skills" description="Build a skills profile and compare it with job requirements." />
    <Panel title="Target career role" action={<Link to="/settings" className="text-link">Edit role</Link>}><p>{account.profile.targetRole || 'Add a target career role in Settings.'}</p></Panel>
    <RecordTable table="skills" title="Skills" singular="skill" fields={[name, pick('type', 'Skill type', ['Technical', 'Soft']),
      pick('proficiency', 'Proficiency', ['Beginner', 'Intermediate', 'Advanced'])]}
      columns={[column('name', 'Skill'), column('type', 'Type'), column('proficiency', 'Proficiency')]} onChange={() => setSkillVersion(value => value + 1)} />
    <RecordTable table="certifications" title="Certifications" singular="certification"
      fields={[name, text('issuer', 'Issuer'), field('link', 'Certification URL', { type: 'url', maxLength: 500 })]}
      columns={[column('name', 'Certification'), column('issuer', 'Issuer'), linkColumn('link', 'Link')]} />
    <Panel title="Compare skills with a role">
      {placements.data ? <><label className="field-single">Placement opportunity<select value={placement} onChange={event => setPlacement(event.target.value)}>
        <option value="">Select an opportunity</option>{placements.data.map(row => <option key={row.id} value={row.id}>{row.company} · {row.role}</option>)}
      </select></label>{placement && <SkillGap key={placement + ':' + skillVersion} placement={placement} />}</> : <LoadState result={placements} />}
    </Panel>
  </>;
}

function SkillGap({ placement }) {
  const result = useLoad('/core/placements/' + placement + '/eligibility');
  if (!result.data) return <LoadState result={result} />;
  return <p className="notice">{result.data.missingSkills.length ? 'Skills to develop: ' + result.data.missingSkills.join(', ') : 'Your profile includes all listed skills.'}</p>;
}

export function Projects() {
  return <>
    <PageHeader title="Projects" description="Manage portfolio projects, tools and milestones." />
    <RecordTable table="projects" title="Project portfolio" singular="project" fields={[name, text('tech_stack', 'Technology stack', false, 240),
      field('repository_link', 'GitHub repository URL', { type: 'url', maxLength: 500 }), deadline,
      status('Planned', 'In progress', 'Completed'), progress, description, area('problem_statement', 'Problem statement')]}
      defaults={{ status: 'Planned', progress: 0 }} columns={[column('name', 'Project'), column('tech_stack', 'Stack'), statusColumn,
        progressColumn, deadlineColumn, linkColumn('repository_link', 'Repository')]} />
  </>;
}

export function Notes() {
  return <>
    <PageHeader title="Notes & Documents" description="Keep your study notes and PDF material together." />
    <RecordTable table="notes" title="Text notes" singular="note" search={['title', 'category', 'content']}
      fields={[title, text('category', 'Subject or category'), area('content', 'Note', true, 30000)]}
      columns={[column('title', 'Title'), column('category', 'Category'), column('content', 'Preview', row => <span className="note-preview">{row.content}</span>)]} />
    <Documents />
  </>;
}

export function Finance({ account }) {
  const current = today(account.timeZone);
  const [month, setMonth] = useState(() => current.slice(0, 7));
  const summary = useLoad('/core/finance/summary?month=' + encodeURIComponent(month));
  const data = summary.data;
  const active = data?.month === month ? data : null;
  return <>
    <PageHeader title="Finance" description="Track income, spending and monthly budgets in INR." />
    <label className="field-single month-picker">Reporting month<input type="month" required value={month} min="1900-01" max="2200-12" onChange={event => { if (event.target.validity.valid) setMonth(event.target.value); }} /></label>
    {active ? <>
      <div className="summary-strip">
        <div><span>Income</span><strong>{money(active.income)}</strong></div><div><span>Expenses</span><strong>{money(active.expenses)}</strong></div>
        <div><span>Budget</span><strong>{money(active.budget)}</strong></div><div><span>Remaining budget</span><strong>{money(active.remaining)}</strong></div>
      </div>
      <Panel title="Spending by category">
        {active.categories.length ? <div className="chart" role="img" aria-label={active.categories.map(row => row.category + ' ' + money(row.amount)).join(', ')}>
          <ResponsiveContainer width="100%" height="100%"><BarChart data={active.categories}>
            <CartesianGrid vertical={false} stroke="#eeeaf4" /><XAxis dataKey="category" /><YAxis width={75} tickFormatter={money} />
            <Tooltip formatter={value => [money(value), 'Expenses']} /><Bar dataKey="amount" fill="#8866df" maxBarSize={54} radius={[5, 5, 0, 0]} />
          </BarChart></ResponsiveContainer>
        </div> : <Empty title="No expenses for this month" />}
      </Panel>
    </> : <LoadState result={summary} />}
    <RecordTable table="transactions" title="Transactions" singular="transaction"
      filter={row => row.transaction_date.startsWith(month)} onChange={summary.reload}
      fields={[pick('type', 'Transaction type', ['Income', 'Expense']), number('amount', 'Amount (INR)', .01, 9999999999.99, true, .01),
        text('category', 'Category', true), date('transaction_date', 'Transaction date', true), description]}
      defaults={{ type: 'Expense', transaction_date: month === current.slice(0, 7) ? current : month + '-01' }}
      columns={[dateColumn('transaction_date', 'Date'), badgeColumn('type', 'Type'), column('category', 'Category'),
        column('description', 'Description'), moneyColumn('amount', 'Amount')]} />
    <RecordTable table="budgets" title="Monthly budgets" singular="budget" onChange={summary.reload}
      fields={[field('month', 'Month', { type: 'month', min: '1900-01', max: '2200-12', required: true }), number('amount', 'Budget (INR)', 0, 9999999999.99, true, .01)]}
      defaults={{ month }} columns={[column('month', 'Month', row => formatDate(row.month, { month: 'long', year: 'numeric' })), moneyColumn('amount', 'Budget')]} />
  </>;
}

export function Goals() {
  return <>
    <PageHeader title="Goals" description="Set personal goals and track your progress." />
    <RecordTable table="goals" title="Personal goals" singular="goal" fields={[title, deadline, progress, status('In progress', 'Completed'), description]}
      defaults={{ status: 'In progress', progress: 0 }} columns={[column('title', 'Goal'), deadlineColumn, progressColumn, statusColumn]} />
  </>;
}
