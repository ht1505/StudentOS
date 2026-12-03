CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE students (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email varchar(254) UNIQUE NOT NULL,
  password_hash varchar(100) NOT NULL,
  name varchar(120) NOT NULL,
  university varchar(160) NOT NULL DEFAULT '',
  degree varchar(120) NOT NULL DEFAULT '',
  branch varchar(120) NOT NULL DEFAULT '',
  semester integer CHECK (semester BETWEEN 1 AND 20),
  graduation_year integer CHECK (graduation_year BETWEEN 1900 AND 2200),
  min_attendance numeric(5,2) NOT NULL DEFAULT 75 CHECK (min_attendance > 0 AND min_attendance <= 100),
  target_role varchar(120) NOT NULL DEFAULT '',
  demo_loaded boolean NOT NULL DEFAULT false
);

CREATE TABLE semesters (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  term integer NOT NULL CHECK (term BETWEEN 1 AND 20),
  UNIQUE (student_id,term), UNIQUE (id,student_id)
);
CREATE TABLE subjects (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  semester_id bigint NOT NULL,
  name varchar(120) NOT NULL,
  credits numeric(5,2) NOT NULL CHECK (credits > 0),
  grade_points numeric(4,2) CHECK (grade_points BETWEEN 0 AND 10),
  total_classes integer NOT NULL DEFAULT 0 CHECK (total_classes >= 0),
  attended_classes integer NOT NULL DEFAULT 0 CHECK (attended_classes BETWEEN 0 AND total_classes),
  FOREIGN KEY (semester_id, student_id) REFERENCES semesters(id, student_id) ON DELETE CASCADE
);
CREATE TABLE events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  title varchar(120) NOT NULL, type varchar(20) NOT NULL CHECK (type IN ('Lecture','Examination','Interview','Personal')),
  event_date date NOT NULL, event_time time, location varchar(160), description text
);
CREATE TABLE tasks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  title varchar(120) NOT NULL, description text, deadline date NOT NULL,
  priority varchar(12) NOT NULL CHECK (priority IN ('Low','Medium','High')),
  status varchar(20) NOT NULL CHECK (status IN ('Pending','In progress','Completed')),
  estimated_minutes integer CHECK (estimated_minutes > 0), actual_minutes integer CHECK (actual_minutes > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE placements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  company varchar(120) NOT NULL, role varchar(120) NOT NULL, description text,
  required_skills text, minimum_cgpa numeric(4,2) CHECK (minimum_cgpa BETWEEN 0 AND 10),
  deadline date, interview_date date,
  status varchar(20) NOT NULL CHECK (status IN ('Interested','Applied','Interview','Offer','Rejected'))
);
CREATE TABLE skills (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  name varchar(120) NOT NULL,
  type varchar(20) NOT NULL CHECK (type IN ('Technical','Soft')),
  proficiency varchar(20) NOT NULL CHECK (proficiency IN ('Beginner','Intermediate','Advanced'))
);
CREATE TABLE certifications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  name varchar(120) NOT NULL, issuer varchar(120), link varchar(500)
);
CREATE TABLE projects (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  name varchar(120) NOT NULL, description text, problem_statement text, tech_stack varchar(240),
  repository_link varchar(500), deadline date,
  status varchar(20) NOT NULL CHECK (status IN ('Planned','In progress','Completed')),
  progress integer NOT NULL CHECK (progress BETWEEN 0 AND 100)
);
CREATE TABLE notes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  title varchar(120) NOT NULL, category varchar(120), content text NOT NULL
);
CREATE TABLE transactions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  type varchar(20) NOT NULL CHECK (type IN ('Income','Expense')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  category varchar(120) NOT NULL, transaction_date date NOT NULL, description text
);
CREATE TABLE budgets (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  month date NOT NULL CHECK (extract(day from month) = 1),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  UNIQUE (student_id,month)
);
CREATE TABLE goals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  title varchar(120) NOT NULL, description text, deadline date,
  progress integer NOT NULL CHECK (progress BETWEEN 0 AND 100),
  status varchar(20) NOT NULL CHECK (status IN ('In progress','Completed'))
);
CREATE TABLE documents (
  id uuid PRIMARY KEY,
  student_id bigint NOT NULL REFERENCES students ON DELETE CASCADE,
  name varchar(255) NOT NULL, size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  created_at timestamptz NOT NULL DEFAULT now(),
  embedding_model varchar(160),
  UNIQUE (id,student_id)
);
CREATE TABLE document_chunks (
  document_id uuid NOT NULL,
  student_id bigint NOT NULL,
  chunk_number integer NOT NULL,
  page_number integer NOT NULL CHECK (page_number > 0),
  content text NOT NULL,
  embedding vector(768) NOT NULL,
  PRIMARY KEY (document_id,chunk_number),
  FOREIGN KEY (document_id,student_id) REFERENCES documents(id,student_id) ON DELETE CASCADE
);

CREATE INDEX subjects_owner_semester ON subjects(student_id,semester_id);
CREATE INDEX events_owner_date ON events(student_id,event_date);
CREATE INDEX tasks_owner_status ON tasks(student_id,status,deadline);
CREATE INDEX placements_owner ON placements(student_id);
CREATE INDEX skills_owner ON skills(student_id);
CREATE INDEX certifications_owner ON certifications(student_id);
CREATE INDEX projects_owner ON projects(student_id);
CREATE INDEX notes_owner ON notes(student_id);
CREATE INDEX transactions_owner_date ON transactions(student_id,transaction_date);
CREATE INDEX goals_owner ON goals(student_id);
CREATE INDEX documents_owner ON documents(student_id);
CREATE INDEX document_chunks_owner ON document_chunks(student_id);
