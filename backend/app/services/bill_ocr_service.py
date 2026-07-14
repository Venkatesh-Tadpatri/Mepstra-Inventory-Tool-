import ssl
import time
from pathlib import Path
from typing import List, Optional

import httpx
from fastapi import HTTPException
from google import genai
from google.genai import errors, types
from pydantic import BaseModel

from app.core.config import settings

MODEL = "gemini-3.1-flash-lite"

# The free tier intermittently returns 503 UNAVAILABLE under normal demand ("Spikes in demand are
# usually temporary" per Google's own error message) - retry those a few times before giving up.
# 429 quota-exhausted and other client errors are not retried, since retrying won't fix them.
RETRY_DELAYS_SECONDS = (2, 4, 8)


def _build_http_options() -> Optional[types.HttpOptions]:
    """Some local antivirus/firewall suites (e.g. Norton) intercept outbound HTTPS with their own
    root certificate, which isn't in the standard trust store the SDK uses by default. If a
    combined bundle (certifi + that root) has been generated for this machine, trust it - relaxing
    Python 3.13's default strict X.509 check, since some AV-generated roots don't mark their Basic
    Constraints extension critical (RFC-noncompliant but accepted by Windows). Falls back to the
    SDK's normal default trust store when no such bundle exists."""
    ca_bundle = Path(__file__).resolve().parent.parent.parent / "certs" / "combined_ca_bundle.pem"
    if not ca_bundle.exists():
        return None
    ctx = ssl.create_default_context(cafile=str(ca_bundle))
    if hasattr(ssl, "VERIFY_X509_STRICT"):
        ctx.verify_flags &= ~ssl.VERIFY_X509_STRICT
    return types.HttpOptions(httpx_client=httpx.Client(verify=ctx))


_HTTP_OPTIONS = _build_http_options()


class BillLineItem(BaseModel):
    material_name: str
    quantity: float = 0
    unit_price: float = 0


class ExtractedBill(BaseModel):
    vendor: Optional[str] = None
    vendor_location: Optional[str] = None
    bill_date: Optional[str] = None
    items: List[BillLineItem] = []


EXTRACTION_PROMPT = (
    "This is a photo of a handwritten purchase bill or receipt from a local market vendor. "
    "Read the handwriting carefully and extract:\n"
    "- The vendor/shop name, if it is written anywhere on the bill (otherwise leave it blank).\n"
    "- The vendor's address/location, if printed or written on the bill - e.g. a letterhead line "
    "with street, area, or city (otherwise leave it blank - do not guess).\n"
    "- The date written on the bill, if any (otherwise leave it blank - do not guess today's date).\n"
    "- Every material/item line, with its name, quantity, and unit price.\n\n"
    "Rules:\n"
    "- Only extract items that are actually written on the bill - never invent items.\n"
    "- If a quantity or price is genuinely illegible, use 0 for that number rather than guessing wildly.\n"
    "- Keep material names as close to what is written as possible (expand obvious abbreviations only "
    "when confident, e.g. 'nos' stays as-is, don't translate units).\n"
    "- Return bill_date as YYYY-MM-DD. Handwritten numeric dates in this context (Indian local market "
    "bills) are DD/MM/YY or DD/MM/YYYY, e.g. '11/03/24' means 11 March 2024 - never read it as "
    "month-first. If only 2 digits are given for the year, assume 20xx."
)


def extract_bill_from_image(image_bytes: bytes, media_type: str) -> ExtractedBill:
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="AI bill extraction is not configured. Add GEMINI_API_KEY to the backend .env file, "
            "or enter the items manually below.",
        )

    client = genai.Client(api_key=settings.GEMINI_API_KEY, http_options=_HTTP_OPTIONS)

    response = None
    last_error: Optional[Exception] = None
    for delay in (0,) + RETRY_DELAYS_SECONDS:
        if delay:
            time.sleep(delay)
        try:
            response = client.models.generate_content(
                model=MODEL,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type=media_type),
                    EXTRACTION_PROMPT,
                ],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=ExtractedBill,
                ),
            )
            break
        except errors.ServerError as exc:
            last_error = exc
            continue
        except errors.APIError as exc:
            raise HTTPException(status_code=502, detail=f"AI extraction failed: {exc}")

    if response is None:
        raise HTTPException(status_code=502, detail=f"AI extraction failed: {last_error}")

    if not isinstance(response.parsed, ExtractedBill):
        raise HTTPException(status_code=502, detail="AI extraction failed: could not parse the response.")

    return response.parsed
