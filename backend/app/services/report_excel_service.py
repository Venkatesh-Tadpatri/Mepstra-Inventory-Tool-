import io
from pathlib import Path
from typing import List, Optional, Sequence, Tuple

from openpyxl import Workbook
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

NAVY = "0D1B4C"
BLUE = "2F6FED"
LIGHT = "F4F6FB"

COMPANY_FOOTER_LINE = "MEPSTRA - Partner for your Success   |   sales@mepstra.com   |   www.mepstra.com"

LOGO_PATH = Path(__file__).resolve().parent.parent / "assets" / "mepstra_logo.png"
LOGO_ASPECT_RATIO = 9600 / 2100
LOGO_PIXEL_HEIGHT = 34


def generate_report_excel(
    title: str,
    columns: Sequence[str],
    rows: List[Sequence],
    meta: Optional[dict] = None,
    summary: Optional[List[Tuple[str, str]]] = None,
) -> bytes:
    wb = Workbook()
    ws = wb.active
    ws.title = "Report"

    last_col_letter = get_column_letter(max(len(columns), 1))

    ws.merge_cells(f"A1:{last_col_letter}1")
    brand_cell = ws["A1"]
    brand_cell.fill = PatternFill("solid", fgColor=NAVY)
    ws.row_dimensions[1].height = 30

    if LOGO_PATH.exists():
        logo = XLImage(str(LOGO_PATH))
        logo.height = LOGO_PIXEL_HEIGHT
        logo.width = LOGO_PIXEL_HEIGHT * LOGO_ASPECT_RATIO
        ws.add_image(logo, "A1")

    ws.merge_cells(f"A2:{last_col_letter}2")
    title_cell = ws["A2"]
    title_cell.value = title
    title_cell.font = Font(bold=True, size=12, color=NAVY)
    title_cell.alignment = Alignment(horizontal="center")
    ws.row_dimensions[2].height = 20

    current_row = 3
    if meta:
        meta_text = "      ".join(f"{k}: {v}" for k, v in meta.items())
        ws.merge_cells(f"A{current_row}:{last_col_letter}{current_row}")
        meta_cell = ws.cell(row=current_row, column=1, value=meta_text)
        meta_cell.font = Font(italic=True, size=9, color="555555")
        meta_cell.alignment = Alignment(horizontal="center")
        current_row += 1

    if summary:
        current_row += 1
        label_row = current_row
        value_row = current_row + 1
        for idx, (label, value) in enumerate(summary):
            col = idx + 1
            label_cell = ws.cell(row=label_row, column=col, value=label)
            label_cell.font = Font(bold=True, size=9, color=NAVY)
            label_cell.fill = PatternFill("solid", fgColor="EEF2FB")
            label_cell.alignment = Alignment(horizontal="center")
            value_cell = ws.cell(row=value_row, column=col, value=value)
            value_cell.font = Font(bold=True, size=12, color=NAVY)
            value_cell.fill = PatternFill("solid", fgColor="EEF2FB")
            value_cell.alignment = Alignment(horizontal="center")
        current_row = value_row + 2

    header_row_idx = current_row
    for col_idx, col_name in enumerate(columns, start=1):
        cell = ws.cell(row=header_row_idx, column=col_idx, value=col_name)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor=BLUE)
        cell.alignment = Alignment(horizontal="center")

    for row_offset, row in enumerate(rows, start=header_row_idx + 1):
        fill_color = LIGHT if row_offset % 2 == 0 else "FFFFFF"
        for col_idx, value in enumerate(row, start=1):
            cell = ws.cell(row=row_offset, column=col_idx, value=value)
            cell.fill = PatternFill("solid", fgColor=fill_color)

    footer_row = header_row_idx + len(rows) + 2
    ws.merge_cells(f"A{footer_row}:{last_col_letter}{footer_row}")
    footer_cell = ws.cell(row=footer_row, column=1, value=COMPANY_FOOTER_LINE)
    footer_cell.font = Font(italic=True, size=8, color="888888")
    footer_cell.alignment = Alignment(horizontal="center")

    for col_idx, col_name in enumerate(columns, start=1):
        ws.column_dimensions[get_column_letter(col_idx)].width = max(14, len(str(col_name)) + 4)

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()
