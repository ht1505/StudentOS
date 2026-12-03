# StudentOS

StudentOS gives university students one workspace for the information they otherwise track in separate spreadsheets, calendars and notes. It is a final-year computer science portfolio project designed to run locally.

## Features

| Area | What you can do |
| --- | --- |
| Dashboard | Review live CGPA, attendance, tasks, events, expenses, applications, project activity and goal progress. |
| Academics and attendance | Track semesters, credits, grades and class counts. Calculate credit-weighted SGPA and CGPA, a target SGPA, allowable absences and required attendance. |
| Schedule and tasks | View a weekly calendar, manage assignments and get duration suggestions from completed work. |
| Career and projects | Track placement applications and interview dates. Compare skills and CGPA with job requirements, manage certifications and track project progress. |
| Notes and PDFs | Search notes and upload, preview, download or delete text-based PDFs up to 10 MB. |
| Finance and goals | Track INR income, category spending and monthly budgets. Record progress on personal goals. |
| Gemini Copilot | Ask study, interview and career questions, analyse job descriptions, opt into read-only student context and ask questions with PDF page references. |

## Architecture

```mermaid
flowchart LR
    Browser["React SPA"] --> Nginx
    Nginx -->|"/api/core/"| Java["Spring Boot"]
    Nginx -->|"/api/ai/"| Node["Express"]
    Java -->|"Student records"| DB[("PostgreSQL + pgvector")]
    Node -->|"Owned document index"| DB
    Node -->|"Authenticated read-only REST"| Java
    Node -->|"With consent"| Gemini["Gemini API"]
    Node --> Files[("Local PDF volume")]
```

React uses Vite, Tailwind CSS, React Router, Axios, Recharts and Lucide. Java 21 uses Spring Boot, Maven, Spring Security, BCrypt, Spring Data JPA and Hibernate for accounts, and parameterised Spring JDBC for the allowlisted module tables and reports. Express uses the official Google Gen AI SDK and PDF.js. Docker Compose runs both backends, PostgreSQL and Nginx. The Jenkinsfile validates Compose and runs container builds and tests.

```text
StudentOS/
├── frontend/       React app and Nginx image build
├── backend-java/   Authentication, student records, calculations and JUnit tests
├── backend-ai/     Gemini routes, PDF storage, vector search and Node tests
├── database/       SQL schema and pgvector activation
├── nginx/          SPA and API routing
├── docker-compose.yml
├── Jenkinsfile
├── .env.example
└── README.md
```

## Quick start on Windows

Install Docker Desktop with the WSL 2 backend and start it in Linux containers mode. Run the following in PowerShell from your existing checkout.

```powershell
Set-Location E:\StudentOS
Copy-Item .env.example .env
notepad .env
docker compose up --build -d
docker compose ps
```

In `.env`, set your own database password and JWT secret before the first start. The JWT secret must be at least 32 bytes. To generate a random value in PowerShell, run `([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))`. Open [http://localhost:3000](http://localhost:3000).

| Variable | Purpose |
| --- | --- |
| `APP_PORT`, `APP_BIND` | Nginx host port and bind address. Defaults to port 3000 on loopback. |
| `APP_TIMEZONE` | Time zone used for reporting dates, the calendar and demo records. Defaults to Asia/Kolkata. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | PostgreSQL settings shared by the two backends. |
| `JWT_SECRET` | Shared HS256 signing and verification secret. |
| `GEMINI_API_KEY` | Optional server-side key for AI features. |
| `GEMINI_MODEL`, `GEMINI_EMBEDDING_MODEL` | Defaults to `gemini-3.1-flash-lite` and `gemini-embedding-001`. The vector column uses 768 dimensions. |

### Gemini setup

Create a key in [Google AI Studio](https://aistudio.google.com/app/apikey) and set `GEMINI_API_KEY` in the root `.env`. Restart the AI container with `docker compose up -d --force-recreate ai`. Model and free-tier availability depend on your Google project and region. [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)

The frontend never receives the key. Core and PDF storage features work with an empty key. Chat, job analysis, PDF indexing and PDF questions prompt for consent. Google documents how it may use free-tier inputs. Use fictional or non-sensitive records for a demo. [Gemini API terms](https://ai.google.dev/gemini-api/terms)

## API overview

The browser sends `Authorization: Bearer <token>` on protected endpoints. Java verifies the token and scopes queries to its subject. Express verifies the same token and forwards it for the allowlisted Java reads.

| Route | Purpose |
| --- | --- |
| `POST /api/core/auth/register`, `POST /api/core/auth/login` | Create an account or receive a JWT. Registration accepts `name` and nested `credentials` with email and password. |
| `GET, PUT /api/core/profile`, `POST /api/core/demo` | Update your profile and optionally load fictional data once. |
| `/api/core/records/{module}` | List or create records. Add `/{id}` to get, replace or delete one. |
| `GET /api/core/dashboard` | Dashboard cards, upcoming events and chart data. |
| `GET /api/core/{academics,attendance,finance}/summary` | Calculated academic, attendance and monthly finance data. |
| `GET /api/core/academics/target`, `/api/core/tasks/recommendation` | Target SGPA and adaptive work estimates. |
| `GET /api/core/placements/{id}/eligibility` | Grade threshold and skills comparison. |
| `POST /api/ai/chat`, `POST /api/ai/placements/{id}/analysis` | Copilot chat and job description analysis. |
| `/api/ai/documents` | List and upload a multipart `pdf`. Add `/{id}/file` to view or download, `/{id}/index` to index, or delete at `/{id}`. |

Module names are `semesters`, `subjects`, `events`, `tasks`, `placements`, `skills`, `certifications`, `projects`, `notes`, `transactions`, `budgets` and `goals`.

## How the assistant works

For student-aware chat, Gemini can request one of five read-only functions for grades, tasks, events, monthly expenses and placements. Express maps the function to a fixed Java endpoint and returns the relevant fields to Gemini.

PDF originals are stored in a local volume. When the student consents to indexing, PDF.js extracts selectable text and splits each page into overlapping chunks. Express sends those chunks for embeddings, stores the vectors in pgvector and searches up to five chunks by cosine distance inside the selected PDF and account. Gemini receives those excerpts with page numbers for questions about the PDF. Responses include the retrieved page references. Changing the embedding model requires enabling indexing again for existing PDFs.

The estimate feature takes the last five completed tasks with both durations, computes actual-to-estimated ratios and gives more recent tasks higher weight. It applies the resulting ratio to the new estimate.

## Demo walkthrough

1. Select **Try the demo** to open a new account with fictional records, or register and load them from **Settings**.
2. Inspect the dashboard, then use **Academics** to review graded credits and calculate a target SGPA. Edit a subject’s totals under **Attendance**.
3. Create a task and select **Suggest duration** after entering an estimate. Open a placement’s details to compare your CGPA and skills.
4. Set a budget or record an expense in **Finance** and watch the monthly chart update.
5. With Gemini configured, enable records in **AI Copilot** and ask which assignments are pending. Then upload a text PDF in **Notes**, enable AI for it and ask a question with that PDF selected.

## Commands and troubleshooting

```powershell
docker compose --env-file .env.example config --quiet
docker compose build
docker compose logs -f core ai frontend
docker compose run --rm --no-deps ai npm test
docker compose down
```

- Compose builds run Maven’s `verify` and Vite’s production build. For standalone checks, use `mvn verify` with JDK 21, `npm ci` and `npm run build` in `frontend`, and `npm ci`, `npm run check` and `npm test` in `backend-ai` with Node 24.
- Change `APP_PORT` if port 3000 is in use. If an API initially shows 502 after startup, check the service logs and wait for Java to finish starting.
- PostgreSQL runs the SQL initializer on a new database volume. Editing the password or schema in local config does not update an existing database. `docker compose down` keeps data. `docker compose down -v` deletes both the database and uploaded PDFs.
- If Gemini reports quota or configuration errors, check your key, model and usage. If indexing rejects a scan or requests a shorter excerpt, upload a smaller PDF with selectable text. Indexing accepts up to 250 chunks per file.

## Scope and future work

The JWT expires after eight hours. Signing out clears it from browser session storage, and there is no refresh-token, revocation or password reset flow. The demo relies on account ownership, signed JWTs, BCrypt, database constraints and local-only defaults. It lacks deployment TLS, login rate limiting, automated backups and admin tooling. Browser history for AI chat is temporary, and PDF indexing runs in the request. A deployed version could add those controls, background indexing and test coverage for a wider range of documents.
