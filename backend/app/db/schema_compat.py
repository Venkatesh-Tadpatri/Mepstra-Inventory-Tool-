from sqlalchemy import inspect, text

from app.db.session import engine


def _column_type(sqlite_type: str, mysql_type: str) -> str:
    return sqlite_type if engine.dialect.name == "sqlite" else mysql_type


ITEM_COLUMNS = {
    "qr_code": _column_type("VARCHAR(120)", "VARCHAR(120)"),
    "commodity": _column_type("VARCHAR(80)", "VARCHAR(80)"),
    "item_type": _column_type("VARCHAR(40) DEFAULT 'STANDARD'", "VARCHAR(40) NOT NULL DEFAULT 'STANDARD'"),
    "is_fabricated": _column_type("BOOLEAN DEFAULT 0", "BOOL NOT NULL DEFAULT 0"),
    "parent_item_id": _column_type("INTEGER", "INTEGER"),
}

UPLOAD_DOCUMENT_COLUMNS = {
    "vendor_location": _column_type("VARCHAR(255)", "VARCHAR(255)"),
    "invoice_date": _column_type("DATE", "DATE"),
    "po_number": _column_type("VARCHAR(100)", "VARCHAR(100)"),
    "payment_status": _column_type("VARCHAR(40) DEFAULT 'PENDING'", "VARCHAR(40) NOT NULL DEFAULT 'PENDING'"),
    "credit_period_days": _column_type("INTEGER DEFAULT 0", "INTEGER NOT NULL DEFAULT 0"),
    "payment_due_date": _column_type("DATE", "DATE"),
    "paid_amount": _column_type("FLOAT DEFAULT 0", "FLOAT NOT NULL DEFAULT 0"),
    "outstanding_amount": _column_type("FLOAT DEFAULT 0", "FLOAT NOT NULL DEFAULT 0"),
}

REQUISITION_COLUMNS = {
    "selected_vendor": _column_type("VARCHAR(150)", "VARCHAR(150)"),
}

TRANSACTION_COLUMNS = {
    "manufacturing_date": _column_type("DATE", "DATE"),
    "expiry_date": _column_type("DATE", "DATE"),
    "purchase_date": _column_type("DATE", "DATE"),
    "invoice_no": _column_type("VARCHAR(100)", "VARCHAR(100)"),
    "invoice_date": _column_type("DATE", "DATE"),
    "po_number": _column_type("VARCHAR(100)", "VARCHAR(100)"),
    "po_id": _column_type("INTEGER", "INTEGER"),
    "payment_status": _column_type("VARCHAR(40) DEFAULT 'PENDING'", "VARCHAR(40) NOT NULL DEFAULT 'PENDING'"),
    "unit_rate": _column_type("FLOAT DEFAULT 0", "FLOAT NOT NULL DEFAULT 0"),
    "authorized_person": _column_type("VARCHAR(150)", "VARCHAR(150)"),
    "requested_by": _column_type("VARCHAR(150)", "VARCHAR(150)"),
    "approved_by": _column_type("VARCHAR(150)", "VARCHAR(150)"),
    "issued_by": _column_type("VARCHAR(150)", "VARCHAR(150)"),
    "received_by": _column_type("VARCHAR(150)", "VARCHAR(150)"),
    "approval_status": _column_type("VARCHAR(40) DEFAULT 'RECORDED'", "VARCHAR(40) NOT NULL DEFAULT 'RECORDED'"),
}


def _ensure_columns(table_name: str, columns: dict[str, str]) -> None:
    inspector = inspect(engine)
    existing = {column["name"] for column in inspector.get_columns(table_name)}
    with engine.begin() as connection:
        for name, column_type in columns.items():
            if name not in existing:
                connection.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {name} {column_type}"))


def ensure_erp_schema() -> None:
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    if "items" in tables:
        _ensure_columns("items", ITEM_COLUMNS)
    if "upload_documents" in tables:
        _ensure_columns("upload_documents", UPLOAD_DOCUMENT_COLUMNS)
    if "stock_transactions" in tables:
        _ensure_columns("stock_transactions", TRANSACTION_COLUMNS)
    if "purchase_requisitions" in tables:
        _ensure_columns("purchase_requisitions", REQUISITION_COLUMNS)
