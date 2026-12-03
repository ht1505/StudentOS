import { config } from '../config.js';
import { HttpError } from '../errors.js';

export async function coreGet(path, student) {
  let response;
  try {
    response = await fetch(config.coreUrl + '/api/core' + path, {
      headers: { Authorization: 'Bearer ' + student.token },
      signal: AbortSignal.timeout(6000),
      redirect: 'error'
    });
  } catch {
    throw new HttpError(503, 'Student records are currently unavailable.');
  }
  if (response.status === 401) throw new HttpError(401, 'Sign in to continue.');
  if (response.status === 404) throw new HttpError(404, 'Record not found.');
  if (!response.ok) throw new HttpError(503, 'Student records are currently unavailable.');
  return response.json();
}

const tools = {
  getAcademicSummary: {
    description: 'Get the current credit-weighted CGPA, graded credits and semester SGPAs for the signed-in student.',
    path: '/academics/summary',
    select: ({ cgpa, gradedCredits, semesters }) => ({ cgpa, gradedCredits, semesters: semesters.map(({ name, sgpa }) => ({ name, sgpa })) })
  },
  getPendingTasks: {
    description: 'Get up to 25 upcoming or overdue tasks and assignments that are not completed.',
    path: '/tasks/pending',
    select: tasks => tasks.map(({ title, deadline, priority, status }) => ({ title, deadline, priority, status }))
  },
  getUpcomingEvents: {
    description: 'Get the next lectures, exams, interviews and personal calendar events.',
    path: '/schedule/upcoming',
    select: events => events.map(({ title, type, event_date, event_time, location }) => ({ title, type, event_date, event_time, location }))
  },
  getMonthlyExpenses: {
    description: 'Get this month’s total income, INR expenses, budget, remaining budget and category totals.',
    path: '/finance/summary',
    select: data => data
  },
  getPlacementApplications: {
    description: 'Get placement application statuses and scheduled interview dates for the signed-in student.',
    path: '/placements/applications',
    select: rows => rows.map(({ company, role, status, deadline, interview_date }) => ({ company, role, status, deadline, interview_date }))
  }
};

export const declarations = Object.entries(tools).map(([name, { description }]) => ({ name, description }));

export async function useStudentTool(name, student) {
  if (!Object.hasOwn(tools, name)) return { error: 'This tool is unavailable.' };
  const tool = tools[name];
  return { data: tool.select(await coreGet(tool.path, student)) };
}
