from __future__ import annotations

import json
import uuid
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .auth import (
    AuthenticatedUser,
    create_session_token,
    get_current_user,
    hash_password,
    normalize_email,
    revoke_session_token,
    validate_registration_fields,
    verify_password,
)
from .chunker import chunk_pages
from .config import SAMPLE_POLICIES_DIR, UPLOADS_DIR, settings
from .database import get_conn, init_db, utc_now_iso
from .extractor import DocumentExtractionError, extract_text_from_file, validate_file_metadata
from .rag import answer_hr_question, check_ollama_status
from .schemas import (
    AuthResponse,
    ChatMessageRecord,
    ChatRequest,
    ChatResponse,
    ConversationCreateRequest,
    ConversationDetail,
    ConversationSummary,
    ConversationUpdateRequest,
    DocumentChunkPreview,
    DocumentInfo,
    DocumentStatusUpdate,
    FeedbackRequest,
    LoginRequest,
    RegisterRequest,
    SourceReference,
    SystemStatusResponse,
    UserProfile,
)
from .vector_store import IndexedChunk, LocalVectorStore


vector_store = LocalVectorStore()
_optional_bearer = HTTPBearer(auto_error=False)

WELCOME_MESSAGE_TEXT = (
    "Hello! I'm your HR Assist AI. I'm here to help you find answers to your HR-related "
    "questions. What would you like to know today?"
)


def rebuild_vector_index() -> None:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT c.id, c.document_id, d.title AS document_name, d.category,
                   d.version, d.effective_date,
                   c.chunk_index, c.page_number, c.section_title, c.content
            FROM chunks c
            JOIN documents d ON d.id = c.document_id
            WHERE d.is_active = 1
            ORDER BY d.uploaded_at ASC, c.chunk_index ASC
            """
        ).fetchall()

    indexed = [
        IndexedChunk(
            chunk_id=r["id"],
            document_id=r["document_id"],
            document_name=r["document_name"],
            category=r["category"],
            version=r["version"],
            effective_date=r["effective_date"],
            chunk_index=r["chunk_index"],
            page_number=r["page_number"],
            section_title=r["section_title"],
            content=r["content"],
        )
        for r in rows
    ]
    ollama = check_ollama_status()
    vector_store.build_index(
        indexed,
        use_ollama_embeddings=ollama.connected and ollama.has_embed_model,
    )


def ingest_document_file(
    file_path: Path,
    original_filename: str,
    title: str,
    category: str,
    version: str = "v1.0",
    effective_date: str = "",
    is_active: bool = True,
    is_sample: bool = False,
    rebuild_index: bool = True,
) -> DocumentInfo:
    size_bytes = file_path.stat().st_size
    validate_file_metadata(original_filename, size_bytes)
    extracted = extract_text_from_file(file_path)
    chunks = chunk_pages(
        extracted.pages,
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
    )
    if not chunks:
        raise DocumentExtractionError("Could not extract meaningful text chunks from the document.")

    doc_id = str(uuid.uuid4())
    uploaded_at = utc_now_iso()
    clean_title = title.strip() or Path(original_filename).stem
    clean_category = category.strip() or "General HR"
    clean_version = version.strip() or "v1.0"
    clean_effective_date = effective_date.strip() or date.today().isoformat()

    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO documents (
                id, filename, title, category, version, effective_date, is_active,
                file_type, file_size_bytes, page_count, chunk_count, storage_path,
                is_sample, uploaded_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                doc_id,
                original_filename,
                clean_title,
                clean_category,
                clean_version,
                clean_effective_date,
                1 if is_active else 0,
                extracted.file_type,
                size_bytes,
                extracted.page_count,
                len(chunks),
                str(file_path),
                1 if is_sample else 0,
                uploaded_at,
            ),
        )
        for ch in chunks:
            conn.execute(
                """
                INSERT INTO chunks (id, document_id, chunk_index, page_number, section_title, content)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    doc_id,
                    ch.chunk_index,
                    ch.page_number,
                    ch.section_title,
                    ch.content,
                ),
            )

    if rebuild_index:
        rebuild_vector_index()

    return DocumentInfo(
        id=doc_id,
        filename=original_filename,
        title=clean_title,
        category=clean_category,
        version=clean_version,
        effective_date=clean_effective_date,
        is_active=is_active,
        file_type=extracted.file_type,
        file_size_bytes=size_bytes,
        page_count=extracted.page_count,
        chunk_count=len(chunks),
        is_sample=is_sample,
        uploaded_at=uploaded_at,
    )


def seed_sample_policies_if_empty() -> None:
    SAMPLE_POLICIES_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

    with get_conn() as conn:
        count = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    if count > 0:
        return

    sample_metadata = {
        "leave_policy.pdf": ("Annual Leave & Time-Off Policy", "Leave Policy", "v1.0", "2026-01-01"),
        "attendance_and_wfh_policy.pdf": ("Attendance & Work-From-Home Policy", "Attendance & WFH", "v1.0", "2026-01-01"),
        "onboarding_joining_guide.pdf": ("Employee Onboarding & Joining Guide", "Onboarding & Joining", "v1.0", "2026-01-01"),
        "employee_benefits_policy.pdf": ("Employee Benefits & Compensation Perks", "Benefits & Perks", "v1.0", "2026-01-01"),
    }

    for pdf_path in sorted(SAMPLE_POLICIES_DIR.glob("*.pdf")):
        title, category, version, effective_date = sample_metadata.get(
            pdf_path.name,
            (pdf_path.stem.replace("_", " ").title(), "General HR", "v1.0", "2026-01-01"),
        )
        try:
            ingest_document_file(
                file_path=pdf_path,
                original_filename=pdf_path.name,
                title=title,
                category=category,
                version=version,
                effective_date=effective_date,
                is_active=True,
                is_sample=True,
                rebuild_index=False,
            )
        except Exception:
            continue
    rebuild_vector_index()


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    seed_sample_policies_if_empty()
    rebuild_vector_index()
    yield


app = FastAPI(
    title="AI-Powered HR Assistant API",
    description="100% Local Document-Grounded RAG HR Policy Assistant with Authentication & Per-User Conversations.",
    version="1.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _create_user_conversation(user_id: str, title: str = "New Conversation", category: str = "All") -> str:
    conv_id = str(uuid.uuid4())
    now = utc_now_iso()
    welcome_meta = json.dumps(
        {
            "status": "answered",
            "mode": "system",
            "model_used": "hr-assist-rag",
            "sources": [],
            "warnings": [],
        }
    )
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO chat_conversations (id, user_id, title, category, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (conv_id, user_id, title.strip() or "New Conversation", category or "All", now, now),
        )
        conn.execute(
            """
            INSERT INTO chat_messages (id, conversation_id, role, content, metadata_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (str(uuid.uuid4()), conv_id, "assistant", WELCOME_MESSAGE_TEXT, welcome_meta, now),
        )
    return conv_id


def _load_conversation_detail(conversation_id: str, user_id: str) -> ConversationDetail:
    with get_conn() as conn:
        conv = conn.execute(
            "SELECT * FROM chat_conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if conv["user_id"] != user_id:
            raise HTTPException(status_code=403, detail="You do not have access to this conversation.")

        msg_rows = conn.execute(
            """
            SELECT id, role, content, metadata_json, created_at
            FROM chat_messages
            WHERE conversation_id = ?
            ORDER BY created_at ASC, rowid ASC
            """,
            (conversation_id,),
        ).fetchall()

    messages: list[ChatMessageRecord] = []
    for row in msg_rows:
        try:
            meta = json.loads(row["metadata_json"] or "{}")
        except Exception:
            meta = {}
        raw_sources = meta.get("sources") or []
        sources = [SourceReference(**src) for src in raw_sources]
        messages.append(
            ChatMessageRecord(
                id=row["id"],
                role=row["role"],
                answer=row["content"],
                status=meta.get("status", "answered"),
                mode=meta.get("mode", "system"),
                model_used=meta.get("model_used", "hr-assist-rag"),
                response_time_ms=meta.get("response_time_ms"),
                conflict_detected=bool(meta.get("conflict_detected", False)),
                escalation_guidance=meta.get("escalation_guidance"),
                sources=sources,
                warnings=meta.get("warnings") or [],
                created_at=row["created_at"],
            )
        )

    return ConversationDetail(
        id=conv["id"],
        title=conv["title"],
        category=conv["category"],
        created_at=conv["created_at"],
        updated_at=conv["updated_at"],
        messages=messages,
    )


# ----------------- Public Health & Status Endpoints -----------------


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/status", response_model=SystemStatusResponse)
def system_status() -> SystemStatusResponse:
    ollama = check_ollama_status(force_refresh=True)
    if ollama.connected and ollama.has_embed_model and vector_store._dense_matrix is None:
        rebuild_vector_index()
    with get_conn() as conn:
        total_docs = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
        active_docs = conn.execute("SELECT COUNT(*) FROM documents WHERE is_active = 1").fetchone()[0]
        active_chunks = conn.execute(
            """
            SELECT COUNT(*) FROM chunks c
            JOIN documents d ON d.id = c.document_id
            WHERE d.is_active = 1
            """
        ).fetchone()[0]

    return SystemStatusResponse(
        status="healthy",
        ollama_connected=ollama.connected,
        ollama_url=settings.ollama_base_url,
        configured_chat_model=settings.ollama_chat_model,
        configured_embed_model=settings.ollama_embed_model,
        available_models=ollama.available_models,
        vector_backend=vector_store.vector_backend,
        embedding_backend=vector_store.embedding_backend,
        total_documents=total_docs,
        active_documents=active_docs,
        total_chunks=active_chunks,
    )


# ----------------- Authentication Endpoints -----------------


@app.post("/api/auth/register", response_model=AuthResponse)
def register_user(payload: RegisterRequest) -> AuthResponse:
    try:
        clean_name, clean_email = validate_registration_fields(
            payload.name,
            payload.email,
            payload.password,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    user_id = str(uuid.uuid4())
    pw_hash = hash_password(payload.password)
    now = utc_now_iso()

    with get_conn() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?",
            (clean_email,),
        ).fetchone()
        if existing:
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists. Please sign in instead.",
            )
        conn.execute(
            """
            INSERT INTO users (id, name, email, password_hash, role, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (user_id, clean_name, clean_email, pw_hash, "employee", now),
        )

    token = create_session_token(user_id)
    return AuthResponse(
        access_token=token,
        user=UserProfile(id=user_id, name=clean_name, email=clean_email, role="employee"),
    )


@app.post("/api/auth/login", response_model=AuthResponse)
def login_user(payload: LoginRequest) -> AuthResponse:
    clean_email = normalize_email(payload.email)
    if not clean_email or not payload.password:
        raise HTTPException(status_code=400, detail="Email and password are required.")

    with get_conn() as conn:
        user_row = conn.execute(
            "SELECT id, name, email, password_hash, role FROM users WHERE email = ?",
            (clean_email,),
        ).fetchone()

    if not user_row or not verify_password(payload.password, user_row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_session_token(user_row["id"])
    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=user_row["id"],
            name=user_row["name"],
            email=user_row["email"],
            role=user_row["role"],
        ),
    )


@app.get("/api/auth/me", response_model=UserProfile)
def get_me(current_user: AuthenticatedUser = Depends(get_current_user)) -> UserProfile:
    return UserProfile(
        id=current_user.id,
        name=current_user.name,
        email=current_user.email,
        role=current_user.role,
    )


@app.post("/api/auth/logout")
def logout_user(
    _: AuthenticatedUser = Depends(get_current_user),
    credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
) -> dict[str, str]:
    if credentials and credentials.credentials:
        revoke_session_token(credentials.credentials)
    return {"status": "logged_out"}


# ----------------- Protected Per-User Conversations & Chat -----------------


@app.get("/api/conversations", response_model=list[ConversationSummary])
def list_conversations(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[ConversationSummary]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT id, title, category, created_at, updated_at
            FROM chat_conversations
            WHERE user_id = ?
            ORDER BY updated_at DESC
            """,
            (current_user.id,),
        ).fetchall()

    return [
        ConversationSummary(
            id=r["id"],
            title=r["title"],
            category=r["category"],
            created_at=r["created_at"],
            updated_at=r["updated_at"],
        )
        for r in rows
    ]


@app.post("/api/conversations", response_model=ConversationDetail)
def create_conversation(
    payload: ConversationCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ConversationDetail:
    conv_id = _create_user_conversation(
        user_id=current_user.id,
        title=payload.title,
        category=payload.category,
    )
    return _load_conversation_detail(conv_id, current_user.id)


@app.get("/api/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(
    conversation_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ConversationDetail:
    return _load_conversation_detail(conversation_id, current_user.id)


@app.patch("/api/conversations/{conversation_id}", response_model=ConversationSummary)
def update_conversation_category(
    conversation_id: str,
    payload: ConversationUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ConversationSummary:
    with get_conn() as conn:
        conv = conn.execute(
            "SELECT * FROM chat_conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if conv["user_id"] != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have access to this conversation.")
        conn.execute(
            "UPDATE chat_conversations SET category = ? WHERE id = ?",
            (payload.category, conversation_id),
        )
        updated = conn.execute(
            "SELECT id, title, category, created_at, updated_at FROM chat_conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()

    return ConversationSummary(
        id=updated["id"],
        title=updated["title"],
        category=updated["category"],
        created_at=updated["created_at"],
        updated_at=updated["updated_at"],
    )


@app.delete("/api/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    with get_conn() as conn:
        conv = conn.execute(
            "SELECT user_id FROM chat_conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        if conv["user_id"] != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have access to delete this conversation.")
        conn.execute("DELETE FROM chat_conversations WHERE id = ?", (conversation_id,))
    return {"status": "deleted", "id": conversation_id}


@app.post("/api/chat", response_model=ChatResponse)
def chat_endpoint(
    payload: ChatRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ChatResponse:
    if not payload.question or not payload.question.strip():
        raise HTTPException(
            status_code=400,
            detail="Please enter a question before submitting.",
        )

    ollama = check_ollama_status()
    if ollama.connected and ollama.has_embed_model and vector_store._dense_matrix is None:
        rebuild_vector_index()

    conv_id = payload.conversation_id
    if conv_id:
        with get_conn() as conn:
            conv = conn.execute(
                "SELECT id, user_id, title FROM chat_conversations WHERE id = ?",
                (conv_id,),
            ).fetchone()
            if not conv:
                raise HTTPException(status_code=404, detail="Conversation not found.")
            if conv["user_id"] != current_user.id:
                raise HTTPException(status_code=403, detail="You do not have access to this conversation.")
            current_title = conv["title"]
    else:
        conv_id = _create_user_conversation(
            user_id=current_user.id,
            title="New Conversation",
            category=payload.category or "All",
        )
        current_title = "New Conversation"

    response = answer_hr_question(
        question=payload.question,
        vector_store=vector_store,
        category=payload.category,
        top_k=payload.top_k,
    )
    response.conversation_id = conv_id

    top_doc = response.sources[0].document_name if response.sources else None
    clean_q = payload.question.strip()
    new_title = current_title
    if current_title == "New Conversation":
        new_title = clean_q if len(clean_q) <= 42 else f"{clean_q[:42]}..."

    now_user = utc_now_iso()
    now_assistant = utc_now_iso()
    assistant_meta = json.dumps(
        {
            "status": response.status,
            "mode": response.mode,
            "model_used": response.model_used,
            "response_time_ms": response.response_time_ms,
            "conflict_detected": response.conflict_detected,
            "escalation_guidance": response.escalation_guidance,
            "sources": [s.model_dump() for s in response.sources],
            "warnings": response.warnings,
        }
    )

    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO chat_messages (id, conversation_id, role, content, metadata_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (str(uuid.uuid4()), conv_id, "user", clean_q, "{}", now_user),
        )
        conn.execute(
            """
            INSERT INTO chat_messages (id, conversation_id, role, content, metadata_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (str(uuid.uuid4()), conv_id, "assistant", response.answer, assistant_meta, now_assistant),
        )
        conn.execute(
            """
            UPDATE chat_conversations
            SET title = ?, updated_at = ?
            WHERE id = ?
            """,
            (new_title, now_assistant, conv_id),
        )
        conn.execute(
            """
            INSERT INTO query_metrics (status, mode, response_time_ms, top_document, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (response.status, response.mode, response.response_time_ms, top_doc, now_assistant),
        )

    return response


@app.post("/api/feedback")
def submit_feedback(
    payload: FeedbackRequest,
    _: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO response_feedback (helpful, response_status, top_document, comment, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                1 if payload.helpful else 0,
                payload.response_status,
                payload.top_document,
                payload.comment.strip(),
                utc_now_iso(),
            ),
        )
    return {"status": "recorded"}


# ----------------- Document Management & HR Admin Endpoints -----------------


@app.get("/api/documents", response_model=list[DocumentInfo])
def list_documents() -> list[DocumentInfo]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT id, filename, title, category, version, effective_date, is_active,
                   file_type, file_size_bytes, page_count, chunk_count, is_sample, uploaded_at
            FROM documents
            ORDER BY is_active DESC, uploaded_at DESC
            """
        ).fetchall()

    return [
        DocumentInfo(
            id=r["id"],
            filename=r["filename"],
            title=r["title"],
            category=r["category"],
            version=r["version"],
            effective_date=r["effective_date"],
            is_active=bool(r["is_active"]),
            file_type=r["file_type"],
            file_size_bytes=r["file_size_bytes"],
            page_count=r["page_count"],
            chunk_count=r["chunk_count"],
            is_sample=bool(r["is_sample"]),
            uploaded_at=r["uploaded_at"],
        )
        for r in rows
    ]


@app.get("/api/documents/{document_id}/chunks", response_model=list[DocumentChunkPreview])
def get_document_chunks(document_id: str) -> list[DocumentChunkPreview]:
    with get_conn() as conn:
        exists = conn.execute("SELECT 1 FROM documents WHERE id = ?", (document_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Document not found.")
        rows = conn.execute(
            """
            SELECT chunk_index, page_number, section_title, content
            FROM chunks
            WHERE document_id = ?
            ORDER BY chunk_index ASC
            """,
            (document_id,),
        ).fetchall()
    return [
        DocumentChunkPreview(
            chunk_index=r["chunk_index"],
            page_number=r["page_number"],
            section_title=r["section_title"],
            content=r["content"],
        )
        for r in rows
    ]


@app.post("/api/admin/verify")
def verify_admin_code(x_admin_code: str = Header(default="")) -> dict[str, bool]:
    if x_admin_code != settings.admin_access_code:
        raise HTTPException(status_code=403, detail="Invalid HR Admin access code.")
    return {"authorized": True}


@app.post("/api/documents/upload", response_model=DocumentInfo)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(default=""),
    category: str = Form(default="General HR"),
    version: str = Form(default="v1.0"),
    effective_date: str = Form(default=""),
    x_admin_code: str = Header(default=""),
) -> DocumentInfo:
    if x_admin_code != settings.admin_access_code:
        raise HTTPException(
            status_code=403,
            detail="Authorised HR Admin access code required to upload policy documents.",
        )

    safe_name = Path(file.filename or "document").name
    content = await file.read()
    try:
        validate_file_metadata(safe_name, len(content))
    except DocumentExtractionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex[:10]}_{safe_name}"
    dest_path = UPLOADS_DIR / stored_name
    dest_path.write_bytes(content)

    try:
        return ingest_document_file(
            file_path=dest_path,
            original_filename=safe_name,
            title=title or Path(safe_name).stem.replace("_", " ").title(),
            category=category,
            version=version,
            effective_date=effective_date,
            is_active=True,
            is_sample=False,
        )
    except DocumentExtractionError as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Failed to index document: {exc}") from exc


@app.patch("/api/documents/{document_id}/status", response_model=DocumentInfo)
def update_document_status(
    document_id: str,
    payload: DocumentStatusUpdate,
    x_admin_code: str = Header(default=""),
) -> DocumentInfo:
    if x_admin_code != settings.admin_access_code:
        raise HTTPException(
            status_code=403,
            detail="Authorised HR Admin access code required to update document status.",
        )

    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM documents WHERE id = ?",
            (document_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Document not found.")

        conn.execute(
            "UPDATE documents SET is_active = ? WHERE id = ?",
            (1 if payload.is_active else 0, document_id),
        )
        updated = conn.execute(
            "SELECT * FROM documents WHERE id = ?",
            (document_id,),
        ).fetchone()

    rebuild_vector_index()
    return DocumentInfo(
        id=updated["id"],
        filename=updated["filename"],
        title=updated["title"],
        category=updated["category"],
        version=updated["version"],
        effective_date=updated["effective_date"],
        is_active=bool(updated["is_active"]),
        file_type=updated["file_type"],
        file_size_bytes=updated["file_size_bytes"],
        page_count=updated["page_count"],
        chunk_count=updated["chunk_count"],
        is_sample=bool(updated["is_sample"]),
        uploaded_at=updated["uploaded_at"],
    )


@app.delete("/api/documents/{document_id}")
def delete_document(
    document_id: str,
    x_admin_code: str = Header(default=""),
) -> dict[str, str]:
    if x_admin_code != settings.admin_access_code:
        raise HTTPException(
            status_code=403,
            detail="Authorised HR Admin access code required to delete policy documents.",
        )

    with get_conn() as conn:
        row = conn.execute(
            "SELECT storage_path, is_sample FROM documents WHERE id = ?",
            (document_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Document not found.")

        storage_path = Path(row["storage_path"])
        is_sample = bool(row["is_sample"])
        conn.execute("DELETE FROM documents WHERE id = ?", (document_id,))

    if not is_sample and storage_path.exists():
        storage_path.unlink(missing_ok=True)

    rebuild_vector_index()
    return {"status": "deleted", "id": document_id}


@app.post("/api/documents/reseed")
def reseed_sample_documents(x_admin_code: str = Header(default="")) -> dict[str, int]:
    if x_admin_code != settings.admin_access_code:
        raise HTTPException(
            status_code=403,
            detail="Authorised HR Admin access code required.",
        )

    with get_conn() as conn:
        existing = {
            r["filename"]
            for r in conn.execute("SELECT filename FROM documents WHERE is_sample = 1").fetchall()
        }

    added = 0
    sample_metadata = {
        "leave_policy.pdf": ("Annual Leave & Time-Off Policy", "Leave Policy", "v1.0", "2026-01-01"),
        "attendance_and_wfh_policy.pdf": ("Attendance & Work-From-Home Policy", "Attendance & WFH", "v1.0", "2026-01-01"),
        "onboarding_joining_guide.pdf": ("Employee Onboarding & Joining Guide", "Onboarding & Joining", "v1.0", "2026-01-01"),
        "employee_benefits_policy.pdf": ("Employee Benefits & Compensation Perks", "Benefits & Perks", "v1.0", "2026-01-01"),
    }
    for pdf_path in sorted(SAMPLE_POLICIES_DIR.glob("*.pdf")):
        if pdf_path.name in existing:
            continue
        title, category, version, effective_date = sample_metadata.get(
            pdf_path.name,
            (pdf_path.stem.replace("_", " ").title(), "General HR", "v1.0", "2026-01-01"),
        )
        ingest_document_file(
            file_path=pdf_path,
            original_filename=pdf_path.name,
            title=title,
            category=category,
            version=version,
            effective_date=effective_date,
            is_active=True,
            is_sample=True,
            rebuild_index=False,
        )
        added += 1

    if added > 0:
        rebuild_vector_index()
    return {"added": added}


@app.get("/api/admin/metrics")
def admin_metrics() -> dict[str, object]:
    with get_conn() as conn:
        total_queries = conn.execute("SELECT COUNT(*) FROM query_metrics").fetchone()[0]
        avg_latency = conn.execute(
            "SELECT COALESCE(ROUND(AVG(response_time_ms), 1), 0) FROM query_metrics"
        ).fetchone()[0]
        by_status_rows = conn.execute(
            "SELECT status, COUNT(*) AS cnt FROM query_metrics GROUP BY status"
        ).fetchall()
        total_feedback = conn.execute("SELECT COUNT(*) FROM response_feedback").fetchone()[0]
        helpful_feedback = conn.execute(
            "SELECT COUNT(*) FROM response_feedback WHERE helpful = 1"
        ).fetchone()[0]
    return {
        "total_queries": total_queries,
        "avg_response_time_ms": avg_latency,
        "status_breakdown": {r["status"]: r["cnt"] for r in by_status_rows},
        "total_feedback": total_feedback,
        "helpful_feedback": helpful_feedback,
    }
