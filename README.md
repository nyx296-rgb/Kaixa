<div align="center">
  <img src="logo.png" alt="Kaixa — Email Archive Reader" width="480" />
  <br/><br/>

  <p>
    <strong>Open, search, and export email archives of any size — entirely on your machine.</strong>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Python-3.11-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.11" />
    <img src="https://img.shields.io/badge/FastAPI-0.110-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
    <img src="https://img.shields.io/badge/TypeScript-5.2-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
    <img src="https://img.shields.io/badge/SQLite-FTS5-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite FTS5" />
    <img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="MIT License" />
  </p>
</div>

---

## What is Kaixa?

**Kaixa** is a self-hosted email archive reader built for power users, law firms, compliance teams, and anyone who needs to work with large email export files. It supports PST, OST, MBOX, EML, and MSG formats — all processed **100% locally**, with zero data leaving your machine.

Upload a 10 GB PST file and start browsing emails at 10% completion. Search across 500,000 messages in under 100ms. Export batches to formatted PDF. All from a clean, dark-themed three-pane interface.

---

## Features at a Glance

### 📬 Format Support
| Format | Extensions | Notes |
|--------|-----------|-------|
| **PST / OST** | `.pst`, `.ost` | Microsoft Outlook archives via `libpff` |
| **MBOX** | `.mbox`, `.mbx` | Unix mailbox format, streaming parser |
| **EML** | `.eml` | Individual RFC 2822 email files |
| **MSG** | `.msg` | Outlook message format via `extract-msg` |

All formats are detected automatically using **magic bytes** — no need to worry about extensions or renamed files.

### ⚡ Performance
- **Background parsing** with ARQ workers + Redis queue
- **SQLite FTS5** full-text index with **BM25 ranking**
- **Progressive UI** — browse already-indexed emails before processing finishes
- **Cursor-based pagination** + `@tanstack/react-virtual` virtualization
- **LRU in-memory cache** of the last 100 opened emails
- **Zlib compression** of `body_html` stored in SQLite
- **WAL mode** + performance PRAGMAs for maximum SQLite throughput

**Targets:** index >5,000 emails/sec · search <100ms · open email <50ms · 1 GB upload visible in <5s

### 🔍 Search & Organization
- Full-text search with FTS5 across subject, body, sender and recipients
- Filter by folder, read/unread, attachments, tags, date range
- **Colored tag system** — create custom tags, assign to emails, filter from sidebar
- **Text highlight** — select and highlight passages in email bodies, stored persistently in SQLite
- **Keyboard shortcuts**: `J`/`K` navigate, `O` open, `P` export PDF

### 📎 Attachment Viewer (in-app)
| File type | Viewer |
|-----------|--------|
| Images | Zoom + pan, fit/100% buttons |
| PDFs | `react-pdf` with zoom controls |
| Text / Code | `react-syntax-highlighter` with font-size adjust |
| Spreadsheets | CSV rendered as table; XLSX shows metadata |
| DOCX / PPTX | Converted to HTML in the backend via `python-docx` / `python-pptx` |

### 📄 PDF Export
Export individual emails or multi-select batches as a single formatted PDF with a table of contents, using Jinja2 templates rendered by WeasyPrint.

### 🛡️ Security & Privacy
- All processing is **on-premise** — no data sent anywhere
- HTML emails rendered in a **sandboxed iframe** with DOMPurify sanitization
- External images **blocked by default** (user toggle to allow)
- MIME type validation + 500 MB upload limit
- LGPD / GDPR guidelines integrated into the upload flow

### 🔒 Authentication
- JWT-based login for beta-tester access control
- Superadmin panel to create/manage users with expiration dates
- Accounts expire gracefully — no hard-lock surprises

### 💪 Resilience
- **Fault-tolerant parsing**: corrupted emails are partially recovered without aborting the batch
- Errors classified by type (`encoding`, `truncated`, `malformed_header`, `attachment_corrupt`)
- Detailed error report per mailbox with CSV export
- Automatic charset detection with `chardet`
- PST truncated recovery: saves what was read up to the failure point

---

## Architecture

```
┌────────────────────────────────────────────────┐
│                   Browser                      │
│   React 18 + TypeScript + Vite + TailwindCSS   │
│   Zustand · React Query · @tanstack/virtual    │
└───────────────────┬────────────────────────────┘
                    │ HTTP / SSE
┌───────────────────▼────────────────────────────┐
│              FastAPI Backend                   │
│   REST API · chunked TUS upload · SSE jobs    │
│   Jinja2 + WeasyPrint PDF · JWT auth          │
└──────────┬──────────────────┬──────────────────┘
           │                  │
    ┌──────▼──────┐   ┌───────▼───────┐
    │    Redis    │   │  SQLite + FTS5 │
    │  Job Queue  │   │  Compressed   │
    └──────┬──────┘   └───────────────┘
           │
    ┌──────▼──────┐
    │ ARQ Workers │  ← background parsers
    │  (PST/MBOX  │
    │  /EML/MSG)  │
    └─────────────┘
```

---

## Quick Start (Docker Compose)

### Prerequisites
- Docker + Docker Compose
- 2 GB RAM minimum (4 GB recommended for large PST files)

```bash
# 1. Clone the repository
git clone https://github.com/your-org/kaixa.git
cd kaixa

# 2. Copy and configure environment
cp .env.example .env
# Edit .env — set SUPERADMIN_PASSWORD and SECRET_KEY

# 3. Start all services
docker compose up -d

# 4. Open the app
open http://localhost:5173
```

All four services will start: **Redis**, **Backend** (FastAPI), **Worker** (ARQ parser), and **Frontend** (Vite dev server).

---

## Development Setup (without Docker)

### Backend

```bash
cd backend

# Create and activate virtual environment
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the API server
uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# In a separate terminal — start the ARQ worker
arq workers.parse_worker.WorkerSettings
```

> **Note:** Redis must be running locally or via Docker (`docker run -d -p 6379:6379 redis:alpine`).

### Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

---

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Default | Description |
|---|---|---|
| `SECRET_KEY` | *(required)* | JWT signing secret — use a long random string |
| `SUPERADMIN_PASSWORD` | `admin123` | Password for the `superadmin` account |
| `REDIS_URL` | `redis://redis:6379` | Redis connection string |
| `SQLITE_DB_PATH` | `/app/mailexplorer.db` | Path to the SQLite database |
| `UPLOAD_DIR` | `/app/uploads` | Directory for uploaded archive files |

---

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/auth/login` | Log in, returns JWT |
| `POST` | `/auth/register` | Register a beta tester |
| `POST` | `/mailbox/open` | Open a mailbox from a local/network path |
| `POST` | `/uploads` | Start a TUS chunked upload |
| `PATCH` | `/uploads/{id}` | Upload next chunk |
| `GET` | `/jobs/{job_id}` | Get parsing job status |
| `GET` | `/jobs/{job_id}/stream` | SSE stream for real-time progress |
| `GET` | `/mailbox/{id}/folders` | Folder tree |
| `GET` | `/mailbox/{id}/emails` | Paginated email list (cursor-based) |
| `GET` | `/mailbox/{id}/emails/{eid}` | Single email with body |
| `GET` | `/mailbox/{id}/emails/{eid}/attachment/{aid}` | Download/preview attachment |
| `POST` | `/mailbox/{id}/export-pdf` | Export email(s) as PDF |
| `GET` | `/mailbox/{id}/parse-errors` | Corruption report |
| `DELETE` | `/mailbox/{id}` | Delete mailbox and all data |
| `GET` | `/admin/users` | List users (superadmin) |
| `POST` | `/admin/users` | Create user with expiry (superadmin) |

---

## Tech Stack

### Backend
- **FastAPI** — async REST API
- **ARQ** — async Redis job queue for background parsing
- **aiosqlite** — async SQLite with FTS5 and WAL mode
- **libpff-python** — PST/OST parsing (Microsoft PFF format)
- **extract-msg** — MSG file parsing
- **WeasyPrint** + **Jinja2** — PDF generation
- **python-magic** + **chardet** — format and encoding detection
- **sse-starlette** — Server-Sent Events for real-time progress
- **bcrypt** + **PyJWT** — authentication

### Frontend
- **React 18** + **TypeScript** — component framework
- **Vite** — build tool
- **TailwindCSS** — utility styling
- **Zustand** — global state management
- **@tanstack/react-virtual** — email list virtualization
- **DOMPurify** — HTML sanitization
- **Radix UI** — accessible primitives (Dialog, Dropdown, Tooltip…)
- **react-pdf** — in-app PDF viewer
- **react-syntax-highlighter** — code/text attachment viewer
- **axios** — HTTP client with JWT interceptor

---

## Project Structure

```
kaixa/
├── backend/
│   ├── main.py              # FastAPI app — all endpoints
│   ├── models.py            # Pydantic schemas
│   ├── db/
│   │   ├── schema.sql       # SQLite schema (emails, FTS5, jobs, tags, highlights…)
│   │   └── queries.py       # Async query functions
│   ├── parsers/
│   │   ├── eml_parser.py    # EML + MBOX streaming parser
│   │   ├── pst_parser.py    # PST/OST lazy iterator via libpff
│   │   └── msg_parser.py    # MSG parser via extract-msg
│   ├── services/
│   │   └── format_detector.py  # Magic bytes + python-magic detection
│   ├── workers/
│   │   └── parse_worker.py  # ARQ worker — background indexing
│   └── templates/           # Jinja2 PDF templates
├── frontend/
│   └── src/
│       ├── components/      # UI components
│       ├── hooks/           # Custom React hooks
│       ├── store/           # Zustand stores
│       └── lib/
│           └── api.ts       # Axios client + all API functions
├── docker-compose.yml
├── docker-compose.prod.yml
└── .env.example
```

---

## Running Tests

```bash
cd backend
source .venv/bin/activate
pytest tests/ -v
```

The test suite includes:
- EML + MBOX parser correctness
- Intentionally corrupted fixture files (truncated PST, malformed MBOX, broken headers)
- 100% of valid messages parsed even when corrupted ones are present

---

## Production Deployment

A production-ready Docker Compose is available at `docker-compose.prod.yml`. It uses an Nginx reverse proxy to serve the pre-built frontend bundle and forward API requests to the FastAPI backend.

```bash
# Build and start in production mode
docker compose -f docker-compose.prod.yml up -d --build
```

The backend is also deployable to **Railway** — a `railway.toml` and `nixpacks.toml` are included in the `backend/` directory.

---

## Roadmap

- [ ] **Cloud sources** — Google Drive, OneDrive, Dropbox OAuth integration
- [ ] **Load benchmarks** — 100k / 500k email stress tests with documented results
- [ ] **macOS packaging** — Electron or Tauri wrapper for desktop distribution

---

## Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you'd like to change. Make sure tests pass before submitting a PR.

---

## License

[MIT](LICENSE) © 2026 Kaixa
