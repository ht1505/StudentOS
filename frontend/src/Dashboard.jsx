import { Link } from 'react-router-dom';
import { BriefcaseBusiness, CalendarDays, CircleCheck, ClipboardList, FolderKanban, GraduationCap, Plus, Target, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate, grade, money, useLoad } from './api';
import { Badge, Empty, LoadState, PageHeader, Panel, Progress } from './components';

export function GradeChart({ semesters }) {
  const terms = semesters.filter(term => term.sgpa !== null).map(term => ({ ...term, label: 'Sem ' + term.term }));
  if (!terms.length) return <Empty title="No graded semesters yet">Add a subject with credits and grade points to see your academic trend.</Empty>;
  return <div className="chart grade-chart" role="img" aria-label={'Semester grade averages: ' + terms.map(term => term.name + ' ' + term.sgpa).join(', ')}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={terms} margin={{ top: 10, right: 8, left: -24, bottom: 2 }}>
        <CartesianGrid vertical={false} stroke="#eeeaf4" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#696579', fontSize: 12 }} />
        <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tickLine={false} axisLine={false} tick={{ fill: '#696579', fontSize: 12 }} />
        <Tooltip formatter={value => [grade(value), 'SGPA']} labelFormatter={(_, payload) => payload[0]?.payload.name}
          cursor={{ fill: '#f6f3fc' }} contentStyle={{ borderRadius: 10, borderColor: '#e8e3f0' }} />
        <Bar dataKey="sgpa" fill="#8866df" radius={[5, 5, 0, 0]} maxBarSize={42} />
      </BarChart>
    </ResponsiveContainer>
  </div>;
}

function Metric({ icon: Icon, tone, label, value, note, to }) {
  return <Link className="card metric" to={to}><div className="metric-top"><span className={'tile-icon ' + tone}><Icon size={19} /></span><span>{label}</span></div>
    <strong>{value}</strong><span className="metric-note">{note}</span>
  </Link>;
}

export default function Dashboard({ account }) {
  const result = useLoad('/core/dashboard');
  if (!result.data) return <><PageHeader title="Dashboard" /><LoadState result={result} /></>;
  const { academic, attendance, finance, today, tasks, events, applications, activeProjects, goalProgress, goals, pendingCount } = result.data;
  const firstName = account.profile.name.trim().split(/\s+/)[0];
  return <>
    <div className="dashboard-date"><CalendarDays size={16} /> {formatDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
    <PageHeader title={'Welcome back, ' + firstName} description="Here’s what’s happening across your student workspace.">
      <Link className="button primary" to="/tasks?new=1"><Plus size={17} /> New task</Link>
    </PageHeader>
    {!account.demoLoaded && !academic.semesters.length && !pendingCount && <div className="demo-banner">
      <div><strong>Set up your workspace</strong><p>Add your first semester or load fictional records to explore the dashboard.</p></div>
      <Link className="button secondary" to="/settings">Open settings</Link>
    </div>}
    <div className="metric-grid">
      <Metric icon={GraduationCap} tone="purple" label="Current CGPA" value={grade(academic.cgpa)} note={academic.gradedCredits + ' graded credits · 10-point scale'} to="/academics" />
      <Metric icon={CircleCheck} tone="green" label="Attendance" value={attendance.overall.percentage == null ? '—' : attendance.overall.percentage + '%'} note={attendance.minimum + '% minimum required'} to="/attendance" />
      <Metric icon={ClipboardList} tone="amber" label="Pending tasks" value={pendingCount} note={pendingCount ? 'Open tasks and assignments' : 'No open tasks'} to="/tasks" />
      <Metric icon={Wallet} tone="blue" label="Monthly expenses" value={money(finance.expenses)} note={finance.budget == null ? 'No budget set this month' : money(finance.remaining) + ' budget remaining'} to="/finance" />
    </div>
    <div className="dashboard-grid">
      <Panel title="Academic performance" description="Grade point average by semester" action={<span className="chart-key"><i /> SGPA</span>}>
        <GradeChart semesters={academic.semesters} />
      </Panel>
      <Panel title="Upcoming schedule" description="Your next classes and events" action={<Link className="text-link" to="/schedule">View schedule</Link>}>
        {events.length ? <div className="dashboard-list">{events.map(event => <div className="event-row" key={event.id}>
          <div className="date-tile"><strong>{formatDate(event.event_date, { day: 'numeric' })}</strong><span>{formatDate(event.event_date, { month: 'short' })}</span></div>
          <div className="list-copy"><strong>{event.title}</strong><span>{[event.event_time?.slice(0, 5), event.location].filter(Boolean).join(' · ') || event.type}</span></div>
          <Badge>{event.type}</Badge>
        </div>)}</div> : <Empty title="No upcoming events">Add an event to keep track of what’s ahead.</Empty>}
      </Panel>
    </div>
    <div className="dashboard-grid">
      <Panel title="Tasks to do" description="Your next open deadlines" action={<Link className="text-link" to="/tasks">View tasks</Link>}>
        {tasks.length ? <div className="dashboard-list">{tasks.map(task => <div key={task.id} className="task-row">
          <span className="task-circle" /><div className="list-copy"><strong>{task.title}</strong><span>Due {formatDate(task.deadline)}</span></div><Badge>{task.deadline < today ? 'Overdue' : task.priority}</Badge>
        </div>)}</div> : <Empty title="You’re all caught up">Open tasks will appear here when you add them.</Empty>}
      </Panel>
      <Panel title="Career & goals" description="Progress beyond the classroom">
        <div className="dashboard-list">
          <Link className="overview-row" to="/placements"><span className="tile-icon purple"><BriefcaseBusiness size={17} /></span><span>Placement applications</span><strong>{applications}</strong></Link>
          <Link className="overview-row" to="/projects"><span className="tile-icon blue"><FolderKanban size={17} /></span><span>Active projects</span><strong>{activeProjects}</strong></Link>
          <Link className="overview-row" to="/goals"><span className="tile-icon green"><Target size={17} /></span><span>{goals ? 'Average goal progress' : 'Personal goals'}</span><strong>{goals ? goalProgress + '%' : '—'}</strong></Link>
        </div>
        {goals > 0 && <Progress value={goalProgress} label="Average goal progress" />}
      </Panel>
    </div>
  </>;
}
