# AI-Powered HR Assistant (100% Local Document-Grounded RAG)

A 100% local, document-grounded Retrieval-Augmented Generation (RAG) HR Policy Assistant aligned with the **Technical Research Report (5 December 2026)**. Employees ask natural-language HR questions and receive concise answers strictly grounded in approved HR documents—with document title, version, effective date, page/section citations, conflict detection, HR escalation guidance, and zero external API calls.

## Key Features & Governance Controls

- **Employee Chat (`frontend/src/components/ChatView.jsx`):**
  - Natural-language Q&A with policy category filters and suggested prompts.
  - Verified source cards displaying document title, version, page number, section heading, similarity score, and full excerpt modal.
  - Transparent fallback (`"I could not find this in the available policy documents..."`), HR escalation guidance, and helpfulness feedback buttons (`POST /api/feedback`).
- **Conflicting Policy & Guardrail Detection (`backend/app/rag.py`):**
  - Detects conflicting numeric entitlements across multiple active documents (`status: "conflict"`) and advises HR confirmation.
  - Escalates personal grievances, medical records, disciplinary/legal cases, policy exceptions, and employment decisions to an authorised HR representative (`status: "escalation_required"`).
  - Treats both user input and retrieved document text as untrusted data (sanitizing prompt-injection lines).
- **HR Admin Governance Portal (`frontend/src/components/AdminView.jsx`):**
  - Access-code protected document management (`hr-admin-2026` by default via `X-Admin-Code`).
  - Upload `.pdf` (`PyMuPDF`), `.docx` (`python-docx`), `.txt`, or `.md` with **version** and **effective date** metadata.
  - Mark outdated versions as **Superseded** (`PATCH /api/documents/{id}/status`) to exclude them from the active search index without losing audit history, inspect extracted chunks, and monitor query latency & feedback metrics.

## Quick Start

### 1. Backend

```powershell
python -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend

```powershell
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173
```

Open `http://127.0.0.1:5173/` in your browser.

### 3. Optional: Enable Local Ollama Generative Mode

```powershell
ollama pull llama3.2
ollama pull nomic-embed-text
```

### 4. Run Automated Tests

```powershell
python -m pytest backend/tests -v
```
