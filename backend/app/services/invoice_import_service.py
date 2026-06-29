import io
import re
from typing import List, Optional

import pdfplumber
from fastapi import HTTPException, UploadFile

KNOWN_BRANDS = [
    "ABB", "Siemens", "Schneider Electric", "Schneider", "Legrand", "Larsen & Toubro", "L&T",
    "Havells", "Eaton", "Phoenix Contact", "WAGO", "Wago", "Mitsubishi Electric", "Mitsubishi",
    "Omron", "Honeywell", "Crompton", "Polycab", "Finolex", "C&S Electric", "Indo Asian",
    "Hager", "Anchor", "Rockwell Automation", "Rockwell", "General Electric", "Lapp", "Murr",
    "Pepperl+Fuchs", "Weidmuller", "Conzerv", "Indo Kalsi", "Tata", "Bonton",
]

NUMBER_RE = re.compile(r"\d+(?:\.\d+)?")
SKIP_KEYWORDS = (
    "total", "thanks", "bank", "terms", "irn", "ack no", "ack date", "e-invoic",
    "authorized signature", "items in total", "amount in words", "rounding",
)


def _first_number(text: Optional[str]) -> Optional[float]:
    if not text:
        return None
    matches = NUMBER_RE.findall(text.replace(",", ""))
    return float(matches[0]) if matches else None


def _last_number(text: Optional[str]) -> Optional[float]:
    if not text:
        return None
    matches = NUMBER_RE.findall(text.replace(",", ""))
    return float(matches[-1]) if matches else None


def _detect_brand(*texts: str) -> Optional[str]:
    haystack = " ".join(t for t in texts if t).lower()
    for brand in KNOWN_BRANDS:
        if brand.lower() in haystack:
            return brand
    return None


def _extract_vendor(first_page_text: str) -> Optional[str]:
    skip_prefixes = ("shop", "gstin", "udyam", "tax invoice", "#", "invoice")
    for line in first_page_text.splitlines():
        line = line.strip()
        if not line:
            continue
        lowered = line.lower()
        if any(lowered.startswith(p) for p in skip_prefixes):
            continue
        if "@" in line or NUMBER_RE.fullmatch(line.replace(" ", "")):
            continue
        return line
    return None


def _extract_invoice_no(full_text: str) -> Optional[str]:
    match = re.search(r"INVOICE\s*NO\s*[:#]?\s*([A-Za-z0-9/\-]+)", full_text, re.IGNORECASE)
    return match.group(1) if match else None


def _find_header_row(table: List[List[Optional[str]]]) -> Optional[int]:
    for idx, row in enumerate(table):
        joined = " ".join((c or "") for c in row).lower()
        if ("item" in joined or "description" in joined or "part" in joined) and (
            "qty" in joined or "quantity" in joined
        ):
            return idx
    return None


def _column_index(header_row: List[Optional[str]], keywords: List[str]) -> Optional[int]:
    for idx, cell in enumerate(header_row):
        text = (cell or "").lower()
        if any(kw in text for kw in keywords):
            return idx
    return None


def _parse_table(table: List[List[Optional[str]]]) -> List[dict]:
    header_idx = _find_header_row(table)
    if header_idx is None:
        return []

    header_row = table[header_idx]
    part_col = _column_index(header_row, ["part no", "part number", "item code", "part", "item"])
    desc_col = _column_index(header_row, ["description"])
    if desc_col == part_col:
        desc_col = None
    qty_col = _column_index(header_row, ["qty", "quantity"])
    rate_col = _column_index(header_row, ["rate", "price"])

    amount_col = None
    for idx, cell in enumerate(header_row):
        if "amount" in (cell or "").lower():
            amount_col = idx
    if amount_col is None and header_row:
        amount_col = len(header_row) - 1

    if part_col is None:
        return []

    items = []
    for row in table[header_idx + 1:]:
        if part_col >= len(row) or not row[part_col]:
            continue
        cell_text = row[part_col] or ""
        lines = [l.strip() for l in cell_text.splitlines() if l.strip()]
        if not lines:
            continue

        first_line_lower = lines[0].lower()
        if any(kw in first_line_lower for kw in SKIP_KEYWORDS):
            continue

        part_number = re.sub(r"^\d+\s+", "", lines[0]).strip()
        if not part_number:
            continue

        description_lines = [l for l in lines[1:] if not l.lower().startswith("sku")]
        description = " ".join(description_lines).strip()

        if desc_col is not None and desc_col < len(row) and row[desc_col]:
            extra_desc = " ".join(l.strip() for l in row[desc_col].splitlines() if l.strip())
            description = f"{description} {extra_desc}".strip() if description else extra_desc

        if not description:
            description = part_number

        qty = _first_number(row[qty_col]) if qty_col is not None and qty_col < len(row) else None
        rate = _first_number(row[rate_col]) if rate_col is not None and rate_col < len(row) else None
        amount_text = row[amount_col] if amount_col is not None and amount_col < len(row) else None
        amount = _last_number(amount_text)

        if qty is None and amount is not None and rate:
            qty = round(amount / rate, 2)

        items.append(
            {
                "part_number": part_number,
                "description": description,
                "qty": qty or 0.0,
                "rate": rate or 0.0,
                "amount": amount if amount is not None else round((qty or 0.0) * (rate or 0.0), 2),
            }
        )

    return items


async def parse_invoice_pdf(file: UploadFile) -> dict:
    content = await file.read()
    try:
        pdf = pdfplumber.open(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read this PDF: {exc}")

    full_text = ""
    vendor = None
    items: List[dict] = []

    with pdf:
        for page_idx, page in enumerate(pdf.pages):
            page_text = page.extract_text() or ""
            full_text += "\n" + page_text
            if page_idx == 0:
                vendor = _extract_vendor(page_text)

            for table in page.extract_tables() or []:
                items.extend(_parse_table(table))

    if not items:
        raise HTTPException(
            status_code=400,
            detail=(
                "Could not detect any line items in this invoice. The layout may not be supported "
                "yet - please check the file or add the items manually."
            ),
        )

    invoice_no = _extract_invoice_no(full_text)

    result_items = []
    for it in items:
        brand = _detect_brand(it["part_number"], it["description"], vendor or "")
        result_items.append({**it, "brand": brand})

    return {
        "vendor": vendor,
        "invoice_no": invoice_no,
        "items": result_items,
    }
