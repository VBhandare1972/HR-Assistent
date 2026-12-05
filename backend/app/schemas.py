from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., min_length=3, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class UserProfile(BaseModel):
    id: str
    name: str
    email: str
    role: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile


class ChatRequest(BaseModel):
    question: str = Field(..., description="Natural-language HR question from employee")
    category: str | None = Field(default=None, description="Optional category filter")
    top_k: int | None = Field(default=None, ge=1, le=8)
    conversation_id: str | None = Field(default=None, description="Optional existing conversation ID")


class SourceReference(BaseModel):
    document_id: str
    document_name: str
    category: str
    version: str = "v1.0"
    effective_date: str = ""
    page_number: int
    section_title: str
    score: float
    excerpt: str


class ChatResponse(BaseModel):
    answer: str
    status: Literal[
        "answered",
        "conflict",
        "unavailable",
        "out_of_scope",
        "escalation_required",
        "validation_error",
    ]
    mode: Literal["ollama", "local_extractive", "guardrail"]
    model_used: str
    response_time_ms: int
    conversation_id: str | None = None
    conflict_detected: bool = False
    escalation_guidance: str | None = None
    sources: list[SourceReference] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class ConversationCreateRequest(BaseModel):
    title: str = Field(default="New Conversation", max_length=120)
    category: str = Field(default="All", max_length=60)


class ConversationUpdateRequest(BaseModel):
    category: str = Field(..., max_length=60)


class ConversationSummary(BaseModel):
    id: str
    title: str
    category: str
    created_at: str
    updated_at: str


class ChatMessageRecord(BaseModel):
    id: str
    role: Literal["user", "assistant"]
    answer: str
    status: str = "answered"
    mode: str = "system"
    model_used: str = "hr-assist-rag"
    response_time_ms: int | None = None
    conflict_detected: bool = False
    escalation_guidance: str | None = None
    sources: list[SourceReference] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)
    created_at: str


class ConversationDetail(BaseModel):
    id: str
    title: str
    category: str
    created_at: str
    updated_at: str
    messages: list[ChatMessageRecord]


class DocumentInfo(BaseModel):
    id: str
    filename: str
    title: str
    category: str
    version: str
    effective_date: str
    is_active: bool
    file_type: str
    file_size_bytes: int
    page_count: int
    chunk_count: int
    is_sample: bool
    uploaded_at: str


class DocumentStatusUpdate(BaseModel):
    is_active: bool


class DocumentChunkPreview(BaseModel):
    chunk_index: int
    page_number: int
    section_title: str
    content: str


class FeedbackRequest(BaseModel):
    helpful: bool
    response_status: str = "answered"
    top_document: str | None = None
    comment: str = Field(default="", max_length=300)


class SystemStatusResponse(BaseModel):
    status: str
    ollama_connected: bool
    ollama_url: str
    configured_chat_model: str
    configured_embed_model: str
    available_models: list[str]
    vector_backend: str
    embedding_backend: str
    total_documents: int
    active_documents: int
    total_chunks: int
    privacy_mode: str = "100% Local (No external API calls)"
