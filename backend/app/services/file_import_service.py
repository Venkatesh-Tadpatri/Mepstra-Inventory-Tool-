import io
from typing import List, Optional

import pandas as pd
from fastapi import HTTPException, UploadFile
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.utils import get_column_letter

BOM_REQUIRED_COLUMNS = {
    "item_code": ["item code", "item_code", "itemcode", "code"],
    "description": ["item description", "description", "desc"],
    "required_qty": ["required qty", "required_qty", "qty", "quantity"],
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


async def parse_bom_file(file: UploadFile) -> List[dict]:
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

    rows = []
    for _, row in df.iterrows():
        item_code = str(row[column_map["item_code"]]).strip()
        if not item_code or item_code.lower() == "nan":
            continue
        description = row.get(column_map["description"], "")
        required_qty = row.get(column_map["required_qty"], 0)
        rows.append(
            {
                "item_code": item_code,
                "description": "" if pd.isna(description) else str(description).strip(),
                "required_qty": float(required_qty) if not pd.isna(required_qty) else 0.0,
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
