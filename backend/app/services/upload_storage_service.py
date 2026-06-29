import uuid
from pathlib import Path

STORAGE_ROOT = Path(__file__).resolve().parent.parent.parent / "storage" / "uploads"


def save_uploaded_file(content: bytes, original_name: str) -> str:
    STORAGE_ROOT.mkdir(parents=True, exist_ok=True)
    suffix = Path(original_name or "").suffix
    stored_name = f"{uuid.uuid4().hex}{suffix}"
    stored_path = STORAGE_ROOT / stored_name
    stored_path.write_bytes(content)
    return str(stored_path)


def read_stored_file(stored_path: str) -> bytes:
    return Path(stored_path).read_bytes()
