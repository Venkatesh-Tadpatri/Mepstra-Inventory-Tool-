import io
import re
from datetime import datetime
from typing import Dict, List, Optional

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

BRAND_PREFIXES = [
    ("Siemens", (
        "3RH", "3RT", "3LD", "3RV", "3SU", "3SB", "3RA", "3TX", "3RU",
        "6ES", "6AV", "6XV", "6SL", "6EP", "6GK", "7KM", "5SL", "5SY", "5SV", "8WD",
    )),
    ("Phoenix Contact", (
        "P-CO", "UT", "PT", "PTT", "PTTB", "FBS", "KLM", "CLIPFIX", "RIF",
        "PLC", "QUINT", "MINI", "MACX", "UK", "ST",
    )),
    ("Schneider Electric", ("LC1", "GV2", "GV3", "XB4", "XB5", "RXM", "A9", "TM3", "TM2")),
    ("ABB", ("S2C", "S200", "AF", "AX", "OT", "TMAX", "MS116", "MO")),
    ("WAGO", ("2002", "2003", "221", "222", "750")),
    ("Omron", ("MY", "LY", "G2R", "G3NA", "E2E", "S8VK")),
]

SKIP_KEYWORDS = (
    "total", "thanks", "bank", "terms", "irn", "ack no", "ack date", "e-invoic",
    "authorized", "authorised", "items in total", "amount in words", "rounding",
    "cgst", "sgst", "igst", "freight", "transport", "round off", "grand total",
    "hsn/sac", "taxable value", "tax amount", "place of supply",
    "bill to", "ship to", "invoice date", "due date", "po date",
)

# Lines that are entirely serial / batch codes.  VISWA serial rows can have a
# single code, no space after a comma, or a trailing comma.
_SERIAL_CODE_RE = re.compile(r"^[A-Z0-9]{6,}$", re.IGNORECASE)


# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------

def _first_number(text: Optional[str]) -> Optional[float]:
    if not text:
        return None
    m = NUMBER_RE.findall(text.replace(",", ""))
    return float(m[0]) if m else None


def _last_number(text: Optional[str]) -> Optional[float]:
    if not text:
        return None
    m = NUMBER_RE.findall(text.replace(",", ""))
    return float(m[-1]) if m else None


def _detect_brand(*texts: str) -> Optional[str]:
    part = (texts[0] if texts else "").strip().upper()
    part_token = re.split(r"\s+", part, maxsplit=1)[0]
    for brand, prefixes in BRAND_PREFIXES:
        if any(part_token.startswith(prefix) for prefix in prefixes):
            return brand

    haystack = " ".join(t for t in texts if t).lower()
    for brand in KNOWN_BRANDS:
        if brand.lower() in haystack:
            return brand
    return None


def _is_hsn_code(text: str) -> bool:
    """Pure 6-8 digit number means HSN/SAC code, not a part number."""
    t = text.strip().replace(",", "")
    return bool(re.match(r"^\d{6,8}$", t))


def _extract_serials_from_line(line: str) -> List[str]:
    parts = [p.strip().strip(",") for p in re.split(r"\s*,\s*", line.strip()) if p.strip().strip(",")]
    if not parts:
        return []
    if all(_SERIAL_CODE_RE.match(p) and re.search(r"[A-Z]", p, re.IGNORECASE) and re.search(r"\d", p) for p in parts):
        return parts
    return []


def _is_serial_line(line: str) -> bool:
    return bool(_extract_serials_from_line(line))


def _is_skip(text: str) -> bool:
    low = text.lower()
    return any(kw in low for kw in SKIP_KEYWORDS)


def _clean_part(raw: str) -> str:
    """Strip leading S.NO. prefix and whitespace."""
    return re.sub(r"^\d+\s+", "", raw.strip()).strip()


_TRAILING_COLUMN_LABEL_RE = re.compile(
    r"\s+(Invoice\s*No\.?|Invoice\s*Date|Due\s*Date|P\.?O\.?\s*No\.?|PO\s*Date|E-?way\s*Bill\s*No\.?)\b.*$",
    re.IGNORECASE,
)


def _strip_trailing_column_labels(text: str) -> str:
    """Some invoices lay an Invoice No./Date/Due Date table beside the vendor's letterhead
    on the same visual row; pdfplumber's text extraction can merge both columns onto one
    line (e.g. "VENDOR NAME Invoice No. Invoice Date Due Date"). Trim that off."""
    return _TRAILING_COLUMN_LABEL_RE.sub("", text).strip()


def _extract_vendor(first_page_text: str) -> Optional[str]:
    skip_starts = (
        "shop", "gstin", "udyam", "tax invoice", "#", "invoice",
        "plot", "pan", "mobile", "address", "bill", "ship",
        "s.no", "item", "qty", "rate", "amount", "hsn",
        "viswaautomation", "www.", "neotechenergies",
        "original for", "duplicate for", "triplicate for", "estimate",
    )
    for line in first_page_text.splitlines():
        line = line.strip()
        if not line:
            continue
        low = line.lower()
        if any(low.startswith(p) for p in skip_starts):
            continue
        if "@" in line or NUMBER_RE.fullmatch(line.replace(" ", "").replace("+", "")):
            continue
        words = line.split()
        if not words:
            continue
        cap = sum(1 for w in words if w and w[0].isupper())
        if cap < max(1, len(words) // 2):
            continue
        return _strip_trailing_column_labels(line)
    return None


_LOCATION_STOP_PREFIXES = (
    "gstin", "udyam", "pan", "mobile", "phone", "tel", "invoice", "bill to", "ship to",
    "s.no", "item", "qty", "rate", "amount", "hsn", "www.", "tax invoice", "e-way",
    "po date", "due date", "original for", "#", "place of supply",
)


def _is_location_stop(line: str) -> bool:
    low = line.strip().lower()
    return (not low) or any(low.startswith(p) for p in _LOCATION_STOP_PREFIXES) or "@" in low


def _extract_vendor_location(page, vendor_line: Optional[str]) -> Optional[str]:
    """The vendor's letterhead address, which on Indian GST tax invoices sits on the
    lines directly under the vendor name, ending once GSTIN/PAN/Mobile/the item table
    header shows up.

    Many of these invoices put an Invoice No./Date/Due Date table beside the address
    on the same visual rows, and pdfplumber's plain text extraction merges both columns
    onto one line (e.g. "PLOT NO 661, ... VI/SL/26-27/328 25/06/2026 25/07/2026"), so a
    text-only line scan can't cleanly separate them. This works from word x/y positions
    instead, and only keeps words left of where the vendor name's line started - i.e.
    the address column - discarding whatever sits in a column to its right."""
    if not vendor_line:
        return None
    try:
        words = page.extract_words(x_tolerance=3, y_tolerance=3)
    except Exception:
        return None
    if not words:
        return None

    words_sorted = sorted(words, key=lambda w: w["top"])
    lines: List[tuple] = []
    for w in words_sorted:
        if lines and (w["top"] - lines[-1][0]) < 6:
            lines[-1][1].append(w)
        else:
            lines.append([w["top"], [w]])

    vendor_first_word = vendor_line.split()[0] if vendor_line.split() else None
    if not vendor_first_word:
        return None

    vendor_idx = None
    vendor_left_x = None
    for i, (_, ws) in enumerate(lines):
        line_text = " ".join(w["text"] for w in sorted(ws, key=lambda w: w["x0"]))
        if vendor_line in line_text or vendor_first_word in [w["text"] for w in ws]:
            vendor_idx = i
            vendor_left_x = min(w["x0"] for w in ws)
            break
    if vendor_idx is None:
        return None

    left_cutoff = vendor_left_x + 260  # generous single-column width; excludes a side-by-side table

    address_lines: List[str] = []
    for _, ws in lines[vendor_idx + 1 : vendor_idx + 6]:
        left_words = [w for w in sorted(ws, key=lambda w: w["x0"]) if w["x0"] < left_cutoff]
        line_text = " ".join(w["text"] for w in left_words).strip()
        if _is_location_stop(line_text):
            break
        if line_text:
            address_lines.append(line_text.rstrip(","))
    return ", ".join(address_lines) if address_lines else None


def _extract_invoice_no(full_text: str) -> Optional[str]:
    m = re.search(
        r"Invoice\s*No\.?\s+Invoice\s*Date\s+Due\s*Date[\s\S]{0,180}?([A-Za-z]{1,8}/[A-Za-z]{1,8}/\d{2,4}[-/]\d{2,4}/\d+)",
        full_text,
        re.IGNORECASE,
    )
    if m:
        return m.group(1).strip().rstrip(".")

    invoice_like = re.search(r"\b(?:INV|VI|BILL|TAX)[A-Za-z0-9]*[/-][A-Za-z0-9/-]*\d\b", full_text, re.IGNORECASE)
    if invoice_like:
        return invoice_like.group(0).strip().rstrip(".")

    for pattern in (
        r"Invoice\s*No\.?\s*[:#]?\s*([A-Za-z0-9/\-]+)",
        r"INVOICE\s*NO\.?\s*[:#]?\s*([A-Za-z0-9/\-]+)",
        r"#\s*INVOICE\s*NO\s*[:#]?\s*([A-Za-z0-9/\-]+)",
    ):
        m = re.search(pattern, full_text, re.IGNORECASE)
        if m:
            val = m.group(1).strip().rstrip(".")
            if val and val.upper() not in ("NO", "DATE", "TERMS", "INVOICE", "PLOT"):
                return val
    return None


_TOTAL_LABEL_RE = re.compile(
    r"(?:grand\s*total|total\s*amount|net\s*amount|amount\s*payable|net\s*payable|"
    r"total\s*invoice\s*value|invoice\s*total|balance\s*due)\s*[:\-]?\s*"
    r"(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
    re.IGNORECASE,
)
_BARE_TOTAL_RE = re.compile(
    r"(?<![a-z])total\s*[:\-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
    re.IGNORECASE,
)


def _extract_total_amount(full_text: str) -> Optional[float]:
    """Prefer an explicit grand-total / amount-payable label (most reliable, since it's
    what the vendor actually billed after tax/discount - line-item qty*rate sums can miss
    this when GST or rounding is involved). Falls back to a bare "Total" label, taking the
    largest match found since a document can have several ("Total Qty", subtotals, etc.)."""
    matches = _TOTAL_LABEL_RE.findall(full_text)
    if matches:
        try:
            return max(float(m.replace(",", "")) for m in matches)
        except ValueError:
            pass

    matches = _BARE_TOTAL_RE.findall(full_text)
    if matches:
        try:
            return max(float(m.replace(",", "")) for m in matches)
        except ValueError:
            pass
    return None


_DATE_PATTERNS = (
    (re.compile(r"\b(\d{1,2})[/\-\.](\d{1,2})[/\-\.](\d{4})\b"), "%d/%m/%Y"),
    (re.compile(r"\b(\d{4})[/\-\.](\d{1,2})[/\-\.](\d{1,2})\b"), "%Y/%m/%d"),
    (re.compile(r"\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{4})\b", re.IGNORECASE), "%d %b %Y"),
)


def _extract_invoice_date(full_text: str) -> Optional[str]:
    """Looks near an "Invoice Date" / "Dated" label first, then anywhere on the page,
    trying DD/MM/YYYY, YYYY-MM-DD and "DD Mon YYYY" forms. Returns an ISO date string."""
    window = full_text
    label = re.search(r"(?:invoice\s*date|dated|date\s*of\s*invoice)\s*[:\-]?", full_text, re.IGNORECASE)
    if label:
        window = full_text[label.end(): label.end() + 40] + "\n" + full_text

    for pattern, fmt in _DATE_PATTERNS:
        m = pattern.search(window)
        if not m:
            continue
        raw = m.group(0)
        try:
            if fmt == "%d %b %Y":
                normalized = f"{m.group(1)} {m.group(2)[:3]} {m.group(3)}"
                parsed = datetime.strptime(normalized, "%d %b %Y")
            else:
                parsed = datetime.strptime(raw.replace("-", "/").replace(".", "/"), fmt.replace("-", "/"))
            return parsed.date().isoformat()
        except ValueError:
            continue
    return None


# ---------------------------------------------------------------------------
# Method 1 - word-position table reconstruction (primary)
# ---------------------------------------------------------------------------
# This bypasses pdfplumber's table-line detection entirely.  It reads every
# word's (x, y) position, clusters them into rows, identifies column bands
# from the header row, and builds items from the cell content.  Works even
# when pdfplumber's extract_tables() misses rows due to complex cell content
# (serial numbers, multi-line descriptions).
# ---------------------------------------------------------------------------

def _words_in_band(ws: list, x_from: float, x_to: float) -> list:
    return [w for w in ws if x_from - 10 <= w["x0"] < x_to - 2]


def _words_from(ws: list, x_from: float) -> list:
    return [w for w in ws if w["x0"] >= x_from - 10]


def _extract_by_words(page) -> List[dict]:
    try:
        words = page.extract_words(x_tolerance=3, y_tolerance=3)
    except Exception:
        return []
    if not words:
        return []

    # --- cluster into lines by y-coordinate (gap-based, 6-pt threshold) ---
    # Fixed-bucket rounding can split header words on the same visual line into
    # different buckets (e.g. y=100 to 96, y=102 to 104), causing header detection to fail.
    words_sorted_y = sorted(words, key=lambda w: w["top"])
    sorted_lines: list = []  # [(y_anchor, [words]), ...]
    for w in words_sorted_y:
        if sorted_lines and (w["top"] - sorted_lines[-1][0]) < 6:
            sorted_lines[-1][1].append(w)
        else:
            sorted_lines.append([w["top"], [w]])
    sorted_lines = [(y, ws) for y, ws in sorted_lines]

    # --- find the table header line ---
    header_idx: Optional[int] = None
    for i, (y, ws) in enumerate(sorted_lines):
        text = " ".join(w["text"] for w in ws).lower()
        has_item = any(k in text for k in ("item", "service", "part", "description"))
        has_qty  = any(k in text for k in ("qty", "quantity"))
        if has_item and has_qty:
            header_idx = i
            break
    if header_idx is None:
        return []

    # --- determine column x-anchors from header words ---
    _, header_ws = sorted_lines[header_idx]
    col_x: Dict[str, float] = {}
    for w in sorted(header_ws, key=lambda x: x["x0"]):
        t = w["text"].lower()
        if ("item" in t or "service" in t or "part" in t or "description" in t) and "items" not in col_x:
            col_x["items"] = w["x0"]
        elif ("hsn" in t or "sac" in t) and "hsn" not in col_x:
            col_x["hsn"] = w["x0"]
        elif ("qty" in t or "quantity" in t) and "qty" not in col_x:
            col_x["qty"] = w["x0"]
        elif ("rate" in t or "price" in t) and "rate" not in col_x:
            col_x["rate"] = w["x0"]
        elif "amount" in t and "amount" not in col_x:
            col_x["amount"] = w["x0"]
        elif ("s.no" in t or "sno" in t or "sr" == t) and "sno" not in col_x:
            col_x["sno"] = w["x0"]

    if "items" not in col_x or "qty" not in col_x:
        return []

    items_x  = col_x["items"]
    if "sno" in col_x and col_x["items"] - col_x["sno"] > 35:
        items_x = col_x["sno"] + 25
    hsn_x    = col_x.get("hsn",    col_x["qty"])
    qty_x    = col_x["qty"]
    rate_x   = col_x.get("rate",   qty_x + 50)
    amount_x = col_x.get("amount", rate_x + 70)

    # --- walk every line after the header ---
    items: List[dict] = []
    current: Optional[dict] = None

    for _y, ws in sorted_lines[header_idx + 1:]:
        ws = sorted(ws, key=lambda w: w["x0"])
        row_low = " ".join(w["text"] for w in ws).lower()

        # Skip footer / summary rows
        if _is_skip(row_low):
            if current:
                items.append(current)
                current = None
            continue

        items_ws  = _words_in_band(ws, items_x, hsn_x)
        qty_ws    = _words_in_band(ws, qty_x, rate_x)
        rate_ws   = _words_in_band(ws, rate_x, amount_x)
        amount_ws = _words_from(ws, amount_x)

        items_text  = " ".join(w["text"] for w in items_ws).strip()
        qty_text    = " ".join(w["text"] for w in qty_ws).strip()
        rate_text   = " ".join(w["text"] for w in rate_ws).strip()
        amount_text = " ".join(w["text"] for w in amount_ws).strip()

        # Strip "SKU : <code>" suffix that can get merged when two cell lines land in
        # the same y-cluster (e.g. "UT 6-TMC M 1A SKU : 0916604" to "UT 6-TMC M 1A")
        items_text = re.sub(r"\s+sku\s*:?\s*\S*.*$", "", items_text, flags=re.IGNORECASE).strip()

        if not items_text:
            continue
        if _is_serial_line(items_text):
            if current:
                current.setdefault("serial_numbers", []).extend(_extract_serials_from_line(items_text))
            continue

        clean = _clean_part(items_text)
        if not clean or _is_skip(clean) or _is_hsn_code(clean):
            if current:
                items.append(current)
                current = None
            continue

        qty    = _first_number(qty_text)
        rate   = _first_number(rate_text)
        amount = _last_number(amount_text)

        has_data = bool(qty or rate or amount)

        if has_data:
            # Start of a new item row
            if current:
                items.append(current)
            if qty is None and amount is not None and rate:
                qty = round(amount / rate, 2)
            current = {
                "part_number": clean,
                "description": "",
                "qty":    qty    or 0.0,
                "rate":   rate   or 0.0,
                "amount": amount if amount is not None else round((qty or 0.0) * (rate or 0.0), 2),
                "serial_numbers": [],
            }
        elif current is not None:
            # Description continuation line
            if _is_serial_line(clean):
                current.setdefault("serial_numbers", []).extend(_extract_serials_from_line(clean))
            elif (current["part_number"].endswith("-")
                    and re.match(r"^[A-Z0-9]{1,10}$", clean, re.IGNORECASE)):
                # Append wrapped suffix: "ZB 5 LGS:FORTL.ZAHLEN 1-" + "10" to "...1-10"
                current["part_number"] = current["part_number"] + clean
            elif not clean.lower().startswith("sku") and not _is_hsn_code(clean):
                current["description"] = (current["description"] + " " + clean).strip()

    if current:
        items.append(current)

    # Keep rows that have at least one letter and are not HSN/SAC codes
    return [
        it for it in items
        if re.search(r"[A-Za-z]", it["part_number"])
        and not _is_hsn_code(it["part_number"])
    ]


# ---------------------------------------------------------------------------
# Method 2 - pdfplumber table extraction (fallback)
# ---------------------------------------------------------------------------

def _find_header_row(table: List[List[Optional[str]]]) -> Optional[int]:
    for idx, row in enumerate(table):
        joined = " ".join((c or "") for c in row).lower()
        has_item = any(k in joined for k in ("item", "description", "part", "service"))
        has_qty  = any(k in joined for k in ("qty", "quantity"))
        if has_item and has_qty:
            return idx
    return None


def _col_idx(header: List[Optional[str]], keywords: List[str]) -> Optional[int]:
    for i, cell in enumerate(header):
        if any(kw in (cell or "").lower() for kw in keywords):
            return i
    return None


def _parse_table(table: List[List[Optional[str]]]) -> List[dict]:
    hdr_idx = _find_header_row(table)
    if hdr_idx is None:
        return []

    hdr = table[hdr_idx]
    part_col  = _col_idx(hdr, ["part no", "part number", "item code", "part", "item", "service"])
    desc_col  = _col_idx(hdr, ["description"])
    if desc_col == part_col:
        desc_col = None
    qty_col   = _col_idx(hdr, ["qty", "quantity"])
    rate_col  = _col_idx(hdr, ["rate", "price"])
    amount_col = next((i for i, c in enumerate(hdr) if "amount" in (c or "").lower()), len(hdr) - 1)

    if part_col is None:
        return []

    items: List[dict] = []
    for row in table[hdr_idx + 1:]:
        # Handle merged S.NO.+ITEMS column
        col_offset = 0
        cell = row[part_col] if part_col < len(row) else None

        if (not cell or _is_hsn_code((cell or "").strip())) and part_col > 0:
            r0 = row[0] if row else None
            if r0 and re.search(r"[A-Za-z]", r0):
                cell = r0
                col_offset = -part_col
            elif not cell:
                continue
        elif not cell:
            continue

        lines = [l.strip() for l in (cell or "").splitlines() if l.strip()]
        if not lines:
            continue

        # Strip bare row-number first line
        if re.match(r"^\d+$", lines[0]):
            lines = lines[1:]
            if not lines:
                continue

        lines[0] = re.sub(r"^\d+\s+", "", lines[0]).strip()
        if not lines[0] or _is_skip(lines[0]):
            continue

        part_number = lines[0]
        serial_numbers: List[str] = []
        desc_lines: List[str] = []
        for l in lines[1:]:
            if _is_serial_line(l):
                serial_numbers.extend(_extract_serials_from_line(l))
            elif not l.lower().startswith("sku"):
                desc_lines.append(l)
        description = " ".join(desc_lines).strip()

        def _cell(col: Optional[int]) -> Optional[str]:
            if col is None:
                return None
            eff = col + col_offset
            return row[eff] if 0 <= eff < len(row) else None

        qty    = _first_number(_cell(qty_col))
        rate   = _first_number(_cell(rate_col))
        amount = _last_number(_cell(amount_col))
        if qty is None and amount is not None and rate:
            qty = round(amount / rate, 2)

        # Skip rows whose "part number" is pure numeric (amount/total cells parsed
        # via carry-over header from a totals sub-table on the same page)
        if not re.search(r"[A-Za-z]", part_number):
            continue

        items.append({
            "part_number": part_number,
            "description": description,
            "qty":    qty    or 0.0,
            "rate":   rate   or 0.0,
            "amount": amount if amount is not None else round((qty or 0.0) * (rate or 0.0), 2),
            "serial_numbers": serial_numbers,
        })
    return items


# ---------------------------------------------------------------------------
# Method 3 - text-based fallback (last resort)
# ---------------------------------------------------------------------------

_PART_CODE_RE = re.compile(
    r"^(?:\d+\s+)?([A-Z0-9]+(?:[\-\.\/][A-Z0-9]+)+)\s*$",
    re.IGNORECASE,
)
_QTY_UNITS_RE = re.compile(r"(\d+(?:\.\d+)?)\s*(?:PCS|NOS|Nos|pcs|nos)\b", re.IGNORECASE)


def _parse_text_items(page_text: str) -> List[dict]:
    lines = page_text.splitlines()

    # Only start after the table header
    hdr_idx: Optional[int] = None
    for i, line in enumerate(lines):
        low = line.lower()
        if any(k in low for k in ("items/services", "item & description", "item description",
                                   "# item", "s.no.", "part no", "part number")):
            if any(k in low for k in ("qty", "quantity")):
                hdr_idx = i
                break
    if hdr_idx is None:
        return []

    items: List[dict] = []
    current: Optional[dict] = None

    for raw in lines[hdr_idx + 1:]:
        line = raw.strip()
        if not line:
            continue
        if _is_skip(line) or line.lower().startswith("sku"):
            if current:
                items.append(current)
                current = None
            continue

        m = _PART_CODE_RE.match(line)
        candidate = m.group(1) if m else None
        is_part = (
            candidate is not None
            and re.search(r"[A-Za-z]", candidate)
            and re.search(r"[0-9]", candidate)
            and not _is_hsn_code(candidate)
        )

        if is_part:
            if current:
                items.append(current)
            current = {
                "part_number": candidate,
                "description": "",
                "qty": 0.0,
                "rate": 0.0,
                "amount": 0.0,
                "serial_numbers": [],
            }
            continue

        if current is None:
            continue

        if _is_serial_line(line):
            current.setdefault("serial_numbers", []).extend(_extract_serials_from_line(line))
            continue

        nums = NUMBER_RE.findall(line.replace(",", ""))
        qty_m = _QTY_UNITS_RE.search(line)
        if qty_m or (len(nums) >= 2 and not re.search(r"[a-z]{4,}", line.lower())):
            if not current["qty"]:
                if qty_m:
                    current["qty"] = float(qty_m.group(1))
                else:
                    for n in nums:
                        if len(n) < 6:
                            current["qty"] = float(n)
                            break
            if not current["rate"] and len(nums) >= 2:
                current["rate"] = float(nums[-2])
            if not current["amount"] and nums:
                current["amount"] = float(nums[-1])
        elif not _is_hsn_code(line):
            current["description"] = (current["description"] + " " + line).strip()

    if current:
        items.append(current)

    return [it for it in items if it["qty"] or it["rate"] or it["description"]]


def _append_unique_serials(target: dict, serials: List[str]) -> None:
    existing = set(target.setdefault("serial_numbers", []))
    for serial in serials:
        if serial and serial not in existing:
            target["serial_numbers"].append(serial)
            existing.add(serial)


def _merge_and_dedupe_items(items: List[dict]) -> List[dict]:
    merged: List[dict] = []
    by_key: Dict[str, dict] = {}

    for raw in items:
        part_number = (raw.get("part_number") or "").strip()
        if not part_number:
            continue

        item = {
            "part_number": part_number,
            "description": (raw.get("description") or "").strip(),
            "qty": float(raw.get("qty") or 0.0),
            "rate": float(raw.get("rate") or 0.0),
            "amount": float(raw.get("amount") or 0.0),
            "serial_numbers": list(raw.get("serial_numbers") or []),
        }

        key = part_number.upper()
        if key not in by_key:
            by_key[key] = item
            merged.append(item)
            continue

        existing = by_key[key]
        if item["description"] and item["description"] not in existing["description"]:
            existing["description"] = (existing["description"] + " " + item["description"]).strip()
        if not existing["qty"] and item["qty"]:
            existing["qty"] = item["qty"]
        if not existing["rate"] and item["rate"]:
            existing["rate"] = item["rate"]
        if not existing["amount"] and item["amount"]:
            existing["amount"] = item["amount"]
        _append_unique_serials(existing, item["serial_numbers"])

    return merged


# ---------------------------------------------------------------------------
# Main entry point
# ---------------------------------------------------------------------------

async def parse_invoice_pdf(file: UploadFile) -> dict:
    content = await file.read()
    try:
        pdf = pdfplumber.open(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read this PDF: {exc}")

    full_text = ""
    vendor: Optional[str] = None
    vendor_location: Optional[str] = None
    items: List[dict] = []

    with pdf:
        for page_idx, page in enumerate(pdf.pages):
            page_text = page.extract_text() or ""
            full_text += "\n" + page_text

            if page_idx == 0:
                vendor = _extract_vendor(page_text)
                vendor_location = _extract_vendor_location(page, vendor)

            # --- Primary: word-position reconstruction ---
            page_items = _extract_by_words(page)

            # --- Fallback 1: pdfplumber table extraction with carry-over header ---
            # pdfplumber can split one visual table into multiple Table objects across
            # a page; the continuation table has no header row. We carry the last seen
            # header forward so the headerless continuation is still parsed.
            if not page_items:
                last_header: Optional[List] = None
                for tbl in (page.extract_tables() or []):
                    hdr_idx = _find_header_row(tbl)
                    if hdr_idx is not None:
                        last_header = tbl[hdr_idx]
                        page_items.extend(_parse_table(tbl))
                    elif last_header is not None:
                        page_items.extend(_parse_table([last_header] + tbl))

            # --- Fallback 2: text-based extraction ---
            if not page_items and page_text:
                page_items = _parse_text_items(page_text)

            items.extend(page_items)

    # Merge first, then dedupe.  This preserves continuation rows / serial rows
    # gathered across pages before removing duplicate parser hits.
    items = _merge_and_dedupe_items(items)

    if not items:
        raise HTTPException(
            status_code=400,
            detail=(
                "Could not detect any line items in this invoice. "
                "The layout may not be supported yet - please check the file or add items manually."
            ),
        )

    invoice_no = _extract_invoice_no(full_text)
    total_amount = _extract_total_amount(full_text)
    invoice_date = _extract_invoice_date(full_text)

    return {
        "vendor": vendor,
        "vendor_location": vendor_location,
        "invoice_no": invoice_no,
        "invoice_date": invoice_date,
        "total_amount": total_amount,
        "items": [
            {**it, "brand": _detect_brand(it["part_number"], it["description"], vendor or "")}
            for it in items
        ],
    }
    