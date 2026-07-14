import io

import barcode as barcode_lib
import qrcode
from barcode.writer import ImageWriter


def generate_barcode_png(text: str) -> bytes:
    buffer = io.BytesIO()
    code128 = barcode_lib.get("code128", text, writer=ImageWriter())
    code128.write(
        buffer,
        options={
            "write_text": True,
            "text_distance": 6,
            "font_size": 9,
            "quiet_zone": 2,
            "module_height": 12,
        },
    )
    return buffer.getvalue()


def generate_qr_png(text: str) -> bytes:
    buffer = io.BytesIO()
    img = qrcode.make(text)
    img.save(buffer, format="PNG")
    return buffer.getvalue()


def generate_symbol_png(text: str, kind: str = "barcode") -> bytes:
    if kind == "qr":
        return generate_qr_png(text)
    return generate_barcode_png(text)
