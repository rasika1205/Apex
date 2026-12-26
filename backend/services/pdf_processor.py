from pypdf import PdfReader
from pypdf.errors import PyPdfError

from services.problem import Problem

MAX_PAGES = 12
MAX_LETTERS = 30_000


def extract_pdf_text(pdf_file) -> str:
    try:
        pages = PdfReader(pdf_file).pages
        text = "\n".join(pages[i].extract_text() or "" for i in range(min(len(pages), MAX_PAGES)))
    except (PyPdfError, ValueError, KeyError, TypeError):
        raise Problem("This PDF cannot be read. Please try another file.", 422)
    text = text.replace("\x00", "").strip()
    if len(text) < 40:
        raise Problem("There is no text in this PDF. Pictures of a page, such as scans, cannot be read.", 422)
    return text[:MAX_LETTERS]
