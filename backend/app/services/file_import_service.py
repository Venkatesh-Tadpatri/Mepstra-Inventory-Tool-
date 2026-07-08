import io
import re
from typing import List, Optional

import pandas as pd
import pdfplumber
from fastapi import HTTPException, UploadFile
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

BOM_DESCRIPTION_MAX_LENGTH = 1000


def _clip_description(value: Optional[str]) -> str:
    text = (value or "").strip()
    return text[:BOM_DESCRIPTION_MAX_LENGTH] if len(text) > BOM_DESCRIPTION_MAX_LENGTH else text


BOM_REQUIRED_COLUMNS = {
    "item_code": ["item code", "item_code", "itemcode", "code"],
    "description": ["item description", "description", "desc"],
    "required_qty": ["required qty", "required_qty", "qty", "quantity"],
}

BOM_OPTIONAL_COLUMNS = {
    "category": ["category", "section", "group"],
}

INVENTORY_REQUIRED_COLUMNS = {
    "item_code": ["part number", "part no", "part_number", "item code", "item_code", "itemcode", "code"],
    "description": ["item description", "description", "desc"],
}

INVENTORY_OPTIONAL_COLUMNS = {
    "uom": ["uom", "unit", "unit of measure"],
    "rate": ["rate", "price", "unit rate", "unit price"],
    "reorder_level": ["reorder level", "reorder_level", "reorder qty", "min stock", "minimum stock"],
    "barcode": ["barcode", "bar code"],
    "brand": ["brand", "make", "manufacturer"],
}


def _match_column(columns: List[str], aliases: List[str]) -> Optional[str]:
    normalized = {c.strip().lower(): c for c in columns}
    for alias in aliases:
        if alias in normalized:
            return normalized[alias]
    return None


def _clean_str(value) -> str:
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


async def _read_dataframe(file: UploadFile) -> pd.DataFrame:
    content = await file.read()
    filename = (file.filename or "").lower()
    try:
        if filename.endswith(".csv"):
            return pd.read_csv(io.BytesIO(content))
        return pd.read_excel(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read file: {exc}")


BOM_HEADER_KEYWORDS_ITEM = ("item code", "part no", "part number", "item", "part")
BOM_HEADER_KEYWORDS_QTY = ("required qty", "qty", "quantity")
BOM_HEADER_KEYWORDS_DESC = ("description", "desc")


def _find_bom_header_row(table: List[List[Optional[str]]]) -> Optional[int]:
    for idx, row in enumerate(table):
        joined = " ".join((c or "") for c in row).lower()
        if any(k in joined for k in BOM_HEADER_KEYWORDS_ITEM) and any(
            k in joined for k in BOM_HEADER_KEYWORDS_QTY
        ):
            return idx
    return None


def _bom_col_idx(header: List[Optional[str]], keywords) -> Optional[int]:
    for i, cell in enumerate(header):
        if any(kw in (cell or "").lower() for kw in keywords):
            return i
    return None


def _first_number(text) -> Optional[float]:
    if not text:
        return None
    matches = re.findall(r"\d+(?:\.\d+)?", str(text).replace(",", ""))
    return float(matches[0]) if matches else None


_CATEGORY_SKIP_RE = re.compile(r"^[A-Z0-9]{1,2}[.)]?$")


def _parse_bom_table(table: List[List[Optional[str]]], category_state: dict) -> List[dict]:
    hdr_idx = _find_bom_header_row(table)
    if hdr_idx is None:
        return []

    hdr = table[hdr_idx]
    item_col = _bom_col_idx(hdr, BOM_HEADER_KEYWORDS_ITEM)
    desc_col = _bom_col_idx(hdr, BOM_HEADER_KEYWORDS_DESC)
    if desc_col == item_col:
        desc_col = None
    qty_col = _bom_col_idx(hdr, BOM_HEADER_KEYWORDS_QTY)
    if item_col is None or qty_col is None:
        return []

    rows = []
    for row in table[hdr_idx + 1 :]:
        item_cell = row[item_col] if item_col < len(row) else None
        item_text = str(item_cell).strip() if item_cell else ""
        qty_cell = row[qty_col] if qty_col < len(row) else None
        qty_value = _first_number(qty_cell)

        if qty_value is None:
            # A row with no parseable quantity is a section/category divider
            # (e.g. "CONTROL COMPONENTS" or a bare "A"/"B" marker), not a line item.
            candidates = [str(c).strip() for c in row if c and str(c).strip()]
            label = max(candidates, key=len) if candidates else ""
            if label and len(label) > 2 and not _CATEGORY_SKIP_RE.match(label):
                category_state["current"] = re.sub(r"\s+", " ", label)
            continue

        if not item_text:
            continue
        item_code = re.sub(r"^\d+\s+", "", item_text.splitlines()[0]).strip()
        if not item_code:
            continue

        description = ""
        if desc_col is not None and desc_col < len(row) and row[desc_col]:
            description = " ".join(str(row[desc_col]).splitlines()).strip()

        rows.append(
            {
                "item_code": item_code,
                "description": _clip_description(description),
                "required_qty": qty_value,
                "category": category_state.get("current"),
            }
        )
    return rows


def _extract_tables_safe(page, table_settings=None) -> List[List[List[Optional[str]]]]:
    try:
        return (page.extract_tables(table_settings) if table_settings else page.extract_tables()) or []
    except Exception:
        return []


async def parse_bom_pdf(file: UploadFile) -> List[dict]:
    content = await file.read()
    try:
        pdf = pdfplumber.open(io.BytesIO(content))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read this PDF: {exc}")

    rows: List[dict] = []
    # BOM PDFs commonly show the column header only once and never repeat it on
    # continuation pages, so both the header and the running category label must be
    # carried forward across pages/tables, not reset per page.
    last_header: Optional[List[Optional[str]]] = None
    category_state: dict = {"current": None}
    try:
        with pdf:
            for page in pdf.pages:
                # Default (ruling-line based) detection first; many exported BOM PDFs have
                # no visible grid lines, so fall back to text-position based detection.
                tables = _extract_tables_safe(page)
                if not tables:
                    tables = _extract_tables_safe(
                        page, {"vertical_strategy": "text", "horizontal_strategy": "text"}
                    )
                for table in tables:
                    hdr_idx = _find_bom_header_row(table)
                    if hdr_idx is not None:
                        last_header = table[hdr_idx]
                        rows.extend(_parse_bom_table(table, category_state))
                    elif last_header is not None:
                        rows.extend(_parse_bom_table([last_header] + table, category_state))
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read this PDF: {exc}")

    if not rows:
        raise HTTPException(
            status_code=400,
            detail=(
                "Could not detect a BOM table in this PDF. The layout may not be supported yet - "
                "please check the file or upload as Excel/CSV instead."
            ),
        )
    return rows


async def parse_bom_file(file: UploadFile) -> List[dict]:
    if (file.filename or "").lower().endswith(".pdf"):
        return await parse_bom_pdf(file)

    df = await _read_dataframe(file)

    columns = list(df.columns.astype(str))
    column_map = {}
    for key, aliases in BOM_REQUIRED_COLUMNS.items():
        match = _match_column(columns, aliases)
        if not match:
            raise HTTPException(
                status_code=400,
                detail=f"Missing required column for '{key}'. Expected one of: {aliases}",
            )
        column_map[key] = match
    for key, aliases in BOM_OPTIONAL_COLUMNS.items():
        column_map[key] = _match_column(columns, aliases)

    rows = []
    for _, row in df.iterrows():
        item_code = str(row[column_map["item_code"]]).strip()
        if not item_code or item_code.lower() == "nan":
            continue
        description = row.get(column_map["description"], "")
        required_qty = row.get(column_map["required_qty"], 0)
        category = row.get(column_map["category"]) if column_map.get("category") else None
        rows.append(
            {
                "item_code": item_code,
                "description": "" if pd.isna(description) else _clip_description(str(description)),
                "required_qty": float(required_qty) if not pd.isna(required_qty) else 0.0,
                "category": None if category is None or pd.isna(category) else str(category).strip(),
            }
        )

    if not rows:
        raise HTTPException(status_code=400, detail="No valid BOM rows found in the file")

    return rows


async def parse_inventory_file(file: UploadFile) -> List[dict]:
    df = await _read_dataframe(file)

    columns = list(df.columns.astype(str))
    column_map = {}
    for key, aliases in INVENTORY_REQUIRED_COLUMNS.items():
        match = _match_column(columns, aliases)
        if not match:
            raise HTTPException(
                status_code=400,
                detail=f"Missing required column for '{key}'. Expected one of: {aliases}",
            )
        column_map[key] = match
    for key, aliases in INVENTORY_OPTIONAL_COLUMNS.items():
        column_map[key] = _match_column(columns, aliases)

    def _optional(row, key, default, cast=str):
        col = column_map.get(key)
        if not col:
            return default
        value = row.get(col)
        if value is None or pd.isna(value):
            return default
        return cast(value)

    rows = []
    for _, row in df.iterrows():
        item_code = _clean_str(row[column_map["item_code"]])
        if not item_code or item_code.lower() == "nan":
            continue
        description = row.get(column_map["description"], "")
        rows.append(
            {
                "item_code": item_code,
                "description": "" if pd.isna(description) else _clean_str(description),
                "uom": _optional(row, "uom", "Nos", _clean_str),
                "rate": _optional(row, "rate", 0.0, float),
                "reorder_level": _optional(row, "reorder_level", 0.0, float),
                "barcode": _optional(row, "barcode", None, _clean_str),
                "brand": _optional(row, "brand", None, _clean_str),
            }
        )

    if not rows:
        raise HTTPException(status_code=400, detail="No valid item rows found in the file")

    return rows


def _build_template_workbook(sheet_title: str, headers: List[str], example_rows: List[list]) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_title

    for col_idx, header in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_idx, value=header)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="2F6FED")

    for row_idx, row in enumerate(example_rows, start=2):
        for col_idx, value in enumerate(row, start=1):
            ws.cell(row=row_idx, column=col_idx, value=value)

    for col_idx, header in enumerate(headers, start=1):
        ws.column_dimensions[get_column_letter(col_idx)].width = max(16, len(header) + 4)

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


def generate_inventory_template() -> bytes:
    return _build_template_workbook(
        "Inventory Template",
        ["Part Number", "Item Description", "UOM", "Rate", "Reorder Level", "Barcode", "Brand"],
        [
            ["MCCB100A", "MCCB 100A 3P", "Nos", 4500, 5, "8901234561018", "Siemens"],
            ["CT100/5", "Current Transformer 100/5A", "Nos", 1200, 10, "8901234561070", ""],
            ["BUSBARCU25X5", "Copper Bus Bar 25x5mm", "Mtr", 650, 50, "", ""],
        ],
    )


def generate_bom_template() -> bytes:
    return _build_template_workbook(
        "BOM Template",
        ["Item Code", "Item Description", "Required Qty"],
        [
            ["MCCB100A", "MCCB 100A 3P", 5],
            ["CT100/5", "Current Transformer 100/5A", 10],
            ["BUSBARCU25X5", "Copper Bus Bar 25x5mm", 20],
        ],
    )
