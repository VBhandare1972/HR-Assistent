from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from .config import settings


class DocumentExtractionError(ValueError):
    """Raised when a document is invalid, unsupported, or unreadable."""


@dataclass
class ExtractedPage:
    page_number: int
    text: str


@dataclass
class ExtractedDocument:
    pages: list[ExtractedPage]
    page_count: int
    file_type: str


def validate_file_metadata(filename: str, size_bytes: int) -> str:
    ext = Path(filename).suffix.lower()
    if ext not in settings.allowed_extensions:
        allowed = ", ".join(settings.allowed_extensions)
        raise DocumentExtractionError(
            f"Unsupported file format '{ext or 'unknown'}'. Allowed formats: {allowed}."
        )
    if size_bytes <= 0:
        raise DocumentExtractionError("Uploaded file is empty.")
    if size_bytes > settings.max_upload_bytes:
        max_mb = settings.max_upload_bytes // (1024 * 1024)
        raise DocumentExtractionError(f"File exceeds maximum allowed size of {max_mb} MB.")
    return ext


def extract_text_from_file(file_path: Path) -> ExtractedDocument:
    ext = file_path.suffix.lower()
    if ext == ".pdf":
        return _extract_pdf(file_path)
    if ext == ".docx":
        return _extract_docx(file_path)
    if ext in (".txt", ".md"):
        return _extract_plain_text(file_path, ext.lstrip("."))
    raise DocumentExtractionError(f"Unsupported file format '{ext}'.")


def _extract_pdf(file_path: Path) -> ExtractedDocument:
    try:
        import pymupdf
    except ImportError as exc:
        raise DocumentExtractionError(
            "PyMuPDF is not installed. Run 'pip install pymupdf' to process PDF files."
        ) from exc

    try:
        doc = pymupdf.open(file_path)
    except Exception as exc:
        raise DocumentExtractionError(f"Failed to open PDF file: {exc}") from exc

    pages: list[ExtractedPage] = []
    try:
        page_count = len(doc)
        if page_count == 0:
            raise DocumentExtractionError("The PDF file contains no pages.")
        for idx in range(page_count):
            page = doc[idx]
            text = (page.get_text("text") or "").strip()
            if text:
                pages.append(ExtractedPage(page_number=idx + 1, text=text))
    finally:
        doc.close()

    if not pages:
        raise DocumentExtractionError(
            "No extractable text was found in this PDF. It appears to be a scanned or image-only PDF."
        )

    return ExtractedDocument(pages=pages, page_count=page_count, file_type="pdf")


def _extract_docx(file_path: Path) -> ExtractedDocument:
    try:
        from docx import Document
    except ImportError as exc:
        raise DocumentExtractionError(
            "python-docx is not installed. Run 'pip install python-docx' to process DOCX files."
        ) from exc

    try:
        doc = Document(str(file_path))
    except Exception as exc:
        raise DocumentExtractionError(f"Failed to read DOCX file: {exc}") from exc

    lines: list[str] = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            lines.append(text)
    for table in doc.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                lines.append(" | ".join(cells))

    full_text = "\n".join(lines).strip()
    if not full_text:
        raise DocumentExtractionError("The DOCX file contains no readable text.")

    return ExtractedDocument(
        pages=[ExtractedPage(page_number=1, text=full_text)],
        page_count=1,
        file_type="docx",
    )


def _extract_plain_text(file_path: Path, file_type: str) -> ExtractedDocument:
    try:
        text = file_path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        text = file_path.read_text(encoding="latin-1")

    cleaned = text.strip()
    if not cleaned:
        raise DocumentExtractionError(f"The {file_type.upper()} file is empty.")

    return ExtractedDocument(
        pages=[ExtractedPage(page_number=1, text=cleaned)],
        page_count=1,
        file_type=file_type,
    )
