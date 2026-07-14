import io
from datetime import date as date_
from typing import Sequence

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas as pdfcanvas

from app.services.barcode_service import generate_symbol_png
from app.services.report_pdf_service import BRAND_GREY, BRAND_NAVY

PAGE_W, PAGE_H = A4
MARGIN_X = 8 * mm
MARGIN_Y = 10 * mm
COLS = 3
ROWS = 7
GAP_X = 5 * mm
GAP_Y = 4 * mm
LABEL_W = (PAGE_W - 2 * MARGIN_X - (COLS - 1) * GAP_X) / COLS
LABEL_H = (PAGE_H - 2 * MARGIN_Y - (ROWS - 1) * GAP_Y) / ROWS
LABELS_PER_PAGE = COLS * ROWS


def _format_label_date(raw: str) -> str:
    try:
        return date_.fromisoformat(raw).strftime("%d-%m-%Y")
    except (TypeError, ValueError):
        return raw or ""


def _draw_label(c: pdfcanvas.Canvas, x: float, y: float, entry: dict, kind: str) -> None:
    c.saveState()
    c.setStrokeColor(BRAND_GREY)
    c.setLineWidth(0.4)
    c.roundRect(x, y, LABEL_W, LABEL_H, 2, stroke=1, fill=0)

    png_bytes = generate_symbol_png(entry["symbol_text"], kind)
    img = ImageReader(io.BytesIO(png_bytes))
    img_w, img_h = img.getSize()
    aspect = img_w / img_h
    padding = 2 * mm
    # Code128 PNGs already bake the human-readable digits in below the bars; QR needs
    # an extra text line reserved so the same raw code is visible for manual fallback entry.
    max_symbol_h = LABEL_H - (17 * mm if kind == "qr" else 14 * mm)

    if kind == "qr":
        symbol_h = max_symbol_h
        symbol_w = symbol_h
    else:
        symbol_w = LABEL_W - 2 * padding
        symbol_h = min(symbol_w / aspect, max_symbol_h)
        symbol_w = symbol_h * aspect
    symbol_x = x + (LABEL_W - symbol_w) / 2
    symbol_y = y + LABEL_H - symbol_h - 2 * mm

    c.drawImage(img, symbol_x, symbol_y, width=symbol_w, height=symbol_h, preserveAspectRatio=True, mask="auto")

    if kind == "qr":
        c.setFont("Helvetica", 7)
        c.setFillColor(BRAND_NAVY)
        c.drawCentredString(x + LABEL_W / 2, y + 12 * mm, str(entry["symbol_text"])[:26])

    c.setFont("Helvetica-Bold", 8)
    c.setFillColor(BRAND_NAVY)
    c.drawCentredString(x + LABEL_W / 2, y + 9 * mm, str(entry["item_code"])[:24])

    c.setFont("Helvetica", 6.5)
    c.setFillColor(BRAND_GREY)
    desc = entry.get("description") or ""
    if len(desc) > 34:
        desc = desc[:34] + "…"
    c.drawCentredString(x + LABEL_W / 2, y + 5.5 * mm, desc)

    rate = entry.get("rate")
    label_date = _format_label_date(entry.get("date"))
    bottom_parts = []
    if rate is not None:
        bottom_parts.append(f"Rs. {rate:,.2f}")
    if label_date:
        bottom_parts.append(label_date)
    if bottom_parts:
        c.setFont("Helvetica", 6.5)
        c.setFillColor(BRAND_GREY)
        c.drawCentredString(x + LABEL_W / 2, y + 2.5 * mm, "  |  ".join(bottom_parts))

    c.restoreState()


def generate_label_sheet_pdf(entries: Sequence[dict], kind: str = "barcode") -> bytes:
    """entries: one dict per physical label to print (already expanded by quantity),
    each with item_code, description, rate, symbol_text."""
    buffer = io.BytesIO()
    c = pdfcanvas.Canvas(buffer, pagesize=A4)

    for idx, entry in enumerate(entries):
        pos_on_page = idx % LABELS_PER_PAGE
        if pos_on_page == 0 and idx > 0:
            c.showPage()
        row = pos_on_page // COLS
        col = pos_on_page % COLS
        x = MARGIN_X + col * (LABEL_W + GAP_X)
        y = PAGE_H - MARGIN_Y - (row + 1) * LABEL_H - row * GAP_Y
        _draw_label(c, x, y, entry, kind)

    c.save()
    return buffer.getvalue()
