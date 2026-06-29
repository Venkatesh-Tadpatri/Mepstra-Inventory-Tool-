import logging

from apscheduler.schedulers.background import BackgroundScheduler

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.alert import Alert, AlertType
from app.models.inventory import Item
from app.services.inventory_helpers import derive_status, get_available_qty

logger = logging.getLogger(__name__)

scheduler = BackgroundScheduler()


def scan_low_stock() -> None:
    db = SessionLocal()
    try:
        items = db.query(Item).all()
        for item in items:
            available_qty = get_available_qty(db, item.id)
            status = derive_status(available_qty, item.reorder_level)
            if status == "Available":
                continue

            alert_type = AlertType.OUT_OF_STOCK if status == "Out of Stock" else AlertType.LOW_STOCK
            existing = (
                db.query(Alert)
                .filter(
                    Alert.item_id == item.id,
                    Alert.type == alert_type,
                    Alert.is_resolved.is_(False),
                )
                .first()
            )
            if existing:
                continue

            db.add(
                Alert(
                    item_id=item.id,
                    type=alert_type,
                    message=f"{item.item_code} - {item.description} is {status.lower()} "
                    f"(available: {available_qty}, reorder level: {item.reorder_level})",
                )
            )
        db.commit()
    except Exception:
        logger.exception("Low stock scan failed")
    finally:
        db.close()


def start_scheduler() -> None:
    if not scheduler.running:
        scheduler.add_job(
            scan_low_stock,
            "interval",
            minutes=settings.LOW_STOCK_SCAN_INTERVAL_MINUTES,
            id="low_stock_scan",
            replace_existing=True,
        )
        scheduler.start()


def stop_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
