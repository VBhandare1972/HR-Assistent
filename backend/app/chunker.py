from __future__ import annotations

import re
from dataclasses import dataclass

from .extractor import ExtractedPage


@dataclass
class TextChunk:
    chunk_index: int
    page_number: int
    section_title: str
    content: str


_HEADING_PATTERNS = (
    re.compile(r"^#{1,4}\s+(.+)$"),
    re.compile(r"^(\d+(?:\.\d+)*\.?\s+[A-Z][^\n]{2,70})$"),
    re.compile(r"^(Section\s+\d+[:.\-\s]+[^\n]{2,70})$", re.IGNORECASE),
)


def _detect_heading(line: str) -> str | None:
    stripped = line.strip()
    if not stripped or len(stripped) > 85:
        return None
    for pattern in _HEADING_PATTERNS:
        match = pattern.match(stripped)
        if match:
            return match.group(1).strip().lstrip("#").strip()
    # Short title-cased or uppercase line without trailing sentence punctuation
    if (
        len(stripped.split()) <= 8
        and not stripped.endswith((".", ",", ";", "?", "!"))
        and (stripped.isupper() or stripped.istitle())
    ):
        return stripped
    return None


def chunk_pages(
    pages: list[ExtractedPage],
    chunk_size: int = 650,
    chunk_overlap: int = 120,
) -> list[TextChunk]:
    """Split extracted pages into overlapping, section-aware chunks."""
    chunks: list[TextChunk] = []
    current_section = "General Policy"
    chunk_idx = 0

    for page in pages:
        paragraphs = _split_paragraphs_with_sections(page.text, current_section)
        if paragraphs:
            current_section = paragraphs[-1][0]

        buffer = ""
        buffer_section = current_section

        for sec_title, para in paragraphs:
            if not buffer:
                buffer = para
                buffer_section = sec_title
                continue

            candidate = f"{buffer}\n\n{para}"
            if len(candidate) <= chunk_size:
                buffer = candidate
                if buffer_section == "General Policy" and sec_title != "General Policy":
                    buffer_section = sec_title
            else:
                chunks.extend(
                    _flush_buffer(
                        buffer=buffer,
                        section_title=buffer_section,
                        page_number=page.page_number,
                        start_index=chunk_idx,
                        chunk_size=chunk_size,
                        chunk_overlap=chunk_overlap,
                    )
                )
                chunk_idx = len(chunks)
                overlap_tail = buffer[-chunk_overlap:].strip() if chunk_overlap > 0 else ""
                if overlap_tail and len(overlap_tail) + len(para) + 2 <= chunk_size:
                    buffer = f"{overlap_tail}\n\n{para}"
                else:
                    buffer = para
                buffer_section = sec_title

        if buffer.strip():
            chunks.extend(
                _flush_buffer(
                    buffer=buffer,
                    section_title=buffer_section,
                    page_number=page.page_number,
                    start_index=chunk_idx,
                    chunk_size=chunk_size,
                    chunk_overlap=chunk_overlap,
                )
            )
            chunk_idx = len(chunks)

    return chunks


def _split_paragraphs_with_sections(text: str, initial_section: str) -> list[tuple[str, str]]:
    section = initial_section
    blocks = re.split(r"\n\s*\n+", text.strip())
    result: list[tuple[str, str]] = []

    for block in blocks:
        lines = [ln.strip() for ln in block.splitlines() if ln.strip()]
        if not lines:
            continue

        # Check if the first line is a heading
        heading = _detect_heading(lines[0])
        if heading:
            section = heading
            if len(lines) == 1:
                continue
            content = "\n".join(lines)
        else:
            content = "\n".join(lines)

        result.append((section, content))
    return result


def _flush_buffer(
    buffer: str,
    section_title: str,
    page_number: int,
    start_index: int,
    chunk_size: int,
    chunk_overlap: int,
) -> list[TextChunk]:
    text = buffer.strip()
    if len(text) <= chunk_size:
        return [
            TextChunk(
                chunk_index=start_index,
                page_number=page_number,
                section_title=section_title,
                content=text,
            )
        ]

    # Split oversized single paragraph by sentences/characters
    out: list[TextChunk] = []
    step = max(100, chunk_size - chunk_overlap)
    pos = 0
    idx = start_index
    while pos < len(text):
        end = min(len(text), pos + chunk_size)
        if end < len(text):
            last_space = text.rfind(" ", pos + step // 2, end)
            if last_space > pos:
                end = last_space
        piece = text[pos:end].strip()
        if piece:
            out.append(
                TextChunk(
                    chunk_index=idx,
                    page_number=page_number,
                    section_title=section_title,
                    content=piece,
                )
            )
            idx += 1
        if end >= len(text):
            break
        pos = max(pos + 1, end - chunk_overlap)
    return out
