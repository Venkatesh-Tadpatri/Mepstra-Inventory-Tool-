import io
from pathlib import Path
from typing import List, Optional, Sequence, Tuple

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

BRAND_NAVY = colors.HexColor("#0d1b4c")
BRAND_GREY = colors.HexColor("#666666")
BRAND_LIGHT = colors.HexColor("#eef2fb")

COMPANY_FOOTER_LINE = "MEPSTRA - Partner for your Success   |   sales@mepstra.com   |   www.mepstra.com"

LOGO_PATH = Path(__file__).resolve().parent.parent / "assets" / "mepstra_logo.png"
_LOGO_IMAGE = ImageReader(str(LOGO_PATH)) if LOGO_PATH.exists() else None
LOGO_ASPECT_RATIO = 9600 / 2100

BAND_HEIGHT = 42
LOGO_HEIGHT = 26
LOGO_WIDTH = LOGO_HEIGHT * LOGO_ASPECT_RATIO

FOOTER_HEIGHT = 16 * mm


def _draw_letterhead(canvas, doc):
    canvas.saveState()
    page_width, page_height = A4

    canvas.setFillColor(BRAND_NAVY)
    canvas.rect(0, page_height - BAND_HEIGHT, page_width, BAND_HEIGHT, fill=1, stroke=0)

    x = doc.leftMargin
    logo_y = page_height - BAND_HEIGHT + (BAND_HEIGHT - LOGO_HEIGHT) / 2
    if _LOGO_IMAGE is not None:
        canvas.drawImage(
            _LOGO_IMAGE,
            x,
            logo_y,
            width=LOGO_WIDTH,
            height=LOGO_HEIGHT,
            mask="auto",
            preserveAspectRatio=True,
        )

    canvas.setStrokeColor(BRAND_GREY)
    canvas.setLineWidth(0.5)
    canvas.line(0, page_height - BAND_HEIGHT, page_width, page_height - BAND_HEIGHT)
    canvas.restoreState()


def _draw_footer(canvas, doc):
    canvas.saveState()
    page_width, _ = A4

    canvas.setStrokeColor(BRAND_GREY)
    canvas.setLineWidth(0.5)
    canvas.line(doc.leftMargin, 14 * mm, page_width - doc.rightMargin, 14 * mm)

    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(BRAND_GREY)
    canvas.drawString(doc.leftMargin, 9 * mm, COMPANY_FOOTER_LINE)
    canvas.drawRightString(page_width - doc.rightMargin, 9 * mm, f"Page {canvas.getPageNumber()}")
    canvas.restoreState()


def _draw_page_furniture(canvas, doc):
    _draw_letterhead(canvas, doc)
    _draw_footer(canvas, doc)


def _compute_col_widths(columns: Sequence[str], rows: List[Sequence], total_width: float) -> List[float]:
    char_width = 5.2
    min_width = 46
    max_width = 170
    widths = []
    for idx, col in enumerate(columns):
        max_len = len(str(col))
        for row in rows:
            if idx < len(row):
                max_len = max(max_len, len(str(row[idx])))
        widths.append(min(max(max_len * char_width, min_width), max_width))

    total = sum(widths)
    if total > total_width:
        scale = total_width / total
        widths = [w * scale for w in widths]
    return widths


def generate_report_pdf(
    title: str,
    columns: Sequence[str],
    rows: List[Sequence],
    meta: Optional[dict] = None,
    summary: Optional[List[Tuple[str, str]]] = None,
) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        topMargin=BAND_HEIGHT + 18,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        bottomMargin=FOOTER_HEIGHT + 8,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle", parent=styles["Heading2"], textColor=BRAND_NAVY, spaceAfter=4
    )
    meta_style = ParagraphStyle(
        "ReportMeta", parent=styles["Normal"], textColor=BRAND_GREY, fontSize=9, spaceAfter=10
    )
    header_cell_style = ParagraphStyle(
        "TableHeaderCell", parent=styles["Normal"], textColor=colors.white,
        fontName="Helvetica-Bold", fontSize=8, leading=10,
    )
    body_cell_style = ParagraphStyle(
        "TableBodyCell", parent=styles["Normal"], textColor=colors.HexColor("#222222"),
        fontName="Helvetica", fontSize=8, leading=10,
    )

    elements = [Paragraph(title, title_style)]

    if meta:
        meta_text = "&nbsp;&nbsp;|&nbsp;&nbsp;".join(f"<b>{k}:</b> {v}" for k, v in meta.items())
        elements.append(Paragraph(meta_text, meta_style))
    elements.append(Spacer(1, 6))

    if summary:
        summary_table = Table([[s[0] for s in summary], [s[1] for s in summary]], hAlign="LEFT")
        summary_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), BRAND_LIGHT),
                    ("TEXTCOLOR", (0, 0), (-1, 0), BRAND_NAVY),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 0), 8),
                    ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 1), (-1, 1), 12),
                    ("TEXTCOLOR", (0, 1), (-1, 1), BRAND_NAVY),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cccccc")),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(summary_table)
        elements.append(Spacer(1, 12))

    header_row = [Paragraph(str(c), header_cell_style) for c in columns]
    body_rows = [[Paragraph(str(v), body_cell_style) for v in row] for row in rows]
    table_data = [header_row] + body_rows
    col_widths = _compute_col_widths(columns, rows, doc.width)
    table = Table(table_data, colWidths=col_widths, repeatRows=1, hAlign="LEFT")
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), BRAND_NAVY),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cccccc")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f4f6fb")]),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(table)

    doc.build(elements, onFirstPage=_draw_page_furniture, onLaterPages=_draw_page_furniture)
    return buffer.getvalue()
