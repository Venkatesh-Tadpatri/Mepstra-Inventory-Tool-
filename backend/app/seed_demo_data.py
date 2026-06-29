"""
Populate the database with demo data across every table so the full app
flow (inventory, BOM check, purchase recommendations, purchase orders,
project allocation, dashboard, alerts, reports) can be exercised end-to-end.

Item set is themed around real switchgear / control panel components
(bus bars, CTs, PTs, MCBs, push buttons, etc.) to match the kind of BOMs
Mepstra customers actually build.

Run once after `python -m app.seed`:

    python -m app.seed_demo_data
"""
from datetime import date

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.bom import BomHeader, BomItem
from app.models.inventory import Item, ItemStock, Location, StockTransaction, TransactionType
from app.models.project import Project, ProjectAllocation
from app.models.purchase import PurchaseOrder, PurchaseOrderItem, PurchaseRequisition, RequisitionStatus
from app.models.user import User, UserRole
from app.schemas.project import AllocationCreate, AllocationItemCreate
from app.services.allocation_service import create_allocation
from app.services.bom_check_service import run_bom_check
from app.services.scheduler import scan_low_stock

DEMO_PASSWORD = "Demo@123"


def get_or_create_user(db, name, email, role):
    user = db.query(User).filter(User.email == email).first()
    if not user:
        user = User(name=name, email=email, hashed_password=hash_password(DEMO_PASSWORD), role=role)
        db.add(user)
        db.flush()
    return user


def get_or_create_location(db, name):
    loc = db.query(Location).filter(Location.name == name).first()
    if not loc:
        loc = Location(name=name)
        db.add(loc)
        db.flush()
    return loc


def get_or_create_item(db, item_code, description, uom, rate, reorder_level, barcode):
    item = db.query(Item).filter(Item.item_code == item_code).first()
    if not item:
        item = Item(
            item_code=item_code,
            description=description,
            uom=uom,
            rate=rate,
            reorder_level=reorder_level,
            barcode=barcode,
        )
        db.add(item)
        db.flush()
    return item


def add_opening_stock(db, item, location, qty, created_by_id):
    if qty <= 0:
        return
    stock = (
        db.query(ItemStock)
        .filter(ItemStock.item_id == item.id, ItemStock.location_id == location.id)
        .first()
    )
    if not stock:
        stock = ItemStock(item_id=item.id, location_id=location.id, quantity=0)
        db.add(stock)
        db.flush()
    stock.quantity += qty
    db.add(
        StockTransaction(
            item_id=item.id,
            location_id=location.id,
            type=TransactionType.IN,
            qty=qty,
            reference="Opening Stock (Demo Seed)",
            created_by=created_by_id,
        )
    )


def get_or_create_bom(db, project_name, file_name, uploaded_by_id, lines, items):
    bom_header = db.query(BomHeader).filter(BomHeader.project_name == project_name).first()
    if bom_header:
        return bom_header
    bom_header = BomHeader(project_name=project_name, file_name=file_name, uploaded_by=uploaded_by_id)
    db.add(bom_header)
    db.flush()
    for code, qty in lines:
        db.add(
            BomItem(
                bom_header_id=bom_header.id,
                item_code=code,
                description=items[code].description,
                required_qty=qty,
            )
        )
    db.commit()
    db.refresh(bom_header)
    return bom_header


def run():
    db = SessionLocal()
    try:
        super_admin = db.query(User).filter(User.role == UserRole.SUPER_ADMIN).first()
        if not super_admin:
            print("No Super Admin found - run `python -m app.seed` first.")
            return

       

        # --- Locations ---
        main_store = get_or_create_location(db, "Main Store")
        site_store = get_or_create_location(db, "Site Store - Hyderabad")
        db.commit()

        # --- Inventory master: switchgear / control panel components ---
        items_data = [
            ("ACB1600A", "Air Circuit Breaker 1600A 4P", "Nos", 185000, 2, "8901234561001"),
            ("MCCB100A", "MCCB 100A 3P", "Nos", 4500, 5, "8901234561018"),
            ("MCCB250A", "MCCB 250A 3P", "Nos", 12500, 3, "8901234561025"),
            ("MCB16A1P", "MCB 16A 1 Pole", "Nos", 95, 20, "8901234561032"),
            ("MCB32A2P", "MCB 32A 2 Pole", "Nos", 240, 15, "8901234561049"),
            ("MCB63A3P", "MCB 63A 3 Pole", "Nos", 480, 5, "8901234561056"),
            ("CONTACTOR32A", "Contactor 32A", "Nos", 850, 8, "8901234561063"),
            ("CT100/5", "Current Transformer 100/5A", "Nos", 1200, 10, "8901234561070"),
            ("CT200/5", "Current Transformer 200/5A", "Nos", 1450, 6, "8901234561087"),
            ("PT11KV", "Potential Transformer 11kV/110V", "Nos", 9800, 2, "8901234561094"),
            ("BUSBARCU25X5", "Copper Bus Bar 25x5mm", "Mtr", 650, 50, "8901234561100"),
            ("BUSBARCU10X3", "Copper Bus Bar 10x3mm", "Mtr", 280, 50, "8901234561117"),
            ("PB22GREEN", "Push Button Green 22mm", "Nos", 120, 10, "8901234561124"),
            ("PB22RED", "Push Button Red 22mm", "Nos", 120, 10, "8901234561131"),
            ("SELSWITCH3P", "Selector Switch 3 Position", "Nos", 380, 6, "8901234561148"),
            ("INDLAMPRED", "Indicator Lamp Red 22mm", "Nos", 90, 15, "8901234561155"),
            ("RELAY24VDC", "Control Relay 24V DC", "Nos", 310, 5, "8901234561162"),
            ("CPT415110", "Control Power Transformer 415/110V", "Nos", 6200, 2, "8901234561179"),
            ("TERMINALBLK4MM", "Terminal Block 4mm", "Nos", 35, 50, "8901234561186"),
            ("HRCFUSE32A", "HRC Fuse 32A", "Nos", 75, 20, "8901234561193"),
        ]
        items = {
            code: get_or_create_item(db, code, desc, uom, rate, reorder, barcode)
            for code, desc, uom, rate, reorder, barcode in items_data
        }
        db.commit()

        # --- Opening stock: deliberately mixes Available / Shortage / Out of Stock ---
        stock_plan = {
            "ACB1600A": (main_store, 1),
            "MCCB100A": (main_store, 10),
            "MCCB250A": (main_store, 3),
            "MCB16A1P": (main_store, 25),
            "MCB32A2P": (main_store, 18),
            "MCB63A3P": (site_store, 2),
            "CONTACTOR32A": (main_store, 0),
            "CT100/5": (main_store, 4),
            "CT200/5": (site_store, 6),
            "PT11KV": (main_store, 0),
            "BUSBARCU25X5": (main_store, 120),
            "BUSBARCU10X3": (site_store, 40),
            "PB22GREEN": (main_store, 15),
            "PB22RED": (main_store, 9),
            "SELSWITCH3P": (site_store, 1),
            "INDLAMPRED": (main_store, 30),
            "RELAY24VDC": (site_store, 3),
            "CPT415110": (main_store, 2),
            "TERMINALBLK4MM": (main_store, 200),
            "HRCFUSE32A": (main_store, 4),
        }
        for code, (location, qty) in stock_plan.items():
            add_opening_stock(db, items[code], location, qty, store_mgr.id)
        db.commit()

        # --- Projects ---
        airport_project = db.query(Project).filter(Project.name == "Airport Panel Project").first()
        if not airport_project:
            airport_project = Project(name="Airport Panel Project")
            db.add(airport_project)
        metro_project = db.query(Project).filter(Project.name == "Metro Station Project").first()
        if not metro_project:
            metro_project = Project(name="Metro Station Project")
            db.add(metro_project)
        db.commit()

        # --- BOM uploads + automatic BOM-vs-stock check (auto-creates purchase requisitions) ---
        bom_1 = get_or_create_bom(
            db,
            "Airport Panel Project",
            "airport_panel_bom_demo.xlsx",
            production_user.id,
            [
                ("MCCB100A", 5),
                ("CT100/5", 10),
                ("CONTACTOR32A", 8),
                ("PB22GREEN", 10),
                ("PB22RED", 10),
                ("MCB16A1P", 20),
                ("BUSBARCU25X5", 60),
            ],
            items,
        )
        run_bom_check(db, bom_1, create_requisitions=True)

        bom_2 = get_or_create_bom(
            db,
            "Metro Station Project",
            "metro_station_bom_demo.csv",
            production_user.id,
            [
                ("RELAY24VDC", 8),
                ("MCB63A3P", 6),
                ("PT11KV", 2),
                ("SELSWITCH3P", 4),
                ("HRCFUSE32A", 12),
            ],
            items,
        )
        run_bom_check(db, bom_2, create_requisitions=True)

        # --- Purchase order against one open requisition (tests OPEN -> ORDERED) ---
        po = db.query(PurchaseOrder).filter(PurchaseOrder.po_number == "PO-DEMO-0001").first()
        if not po:
            po = PurchaseOrder(po_number="PO-DEMO-0001", supplier="Schneider Electric Distributor", created_by=purchase_user.id)
            db.add(po)
            db.flush()
            db.add(PurchaseOrderItem(po_id=po.id, item_id=items["CONTACTOR32A"].id, qty=8, rate=850))
            req = (
                db.query(PurchaseRequisition)
                .filter(
                    PurchaseRequisition.item_id == items["CONTACTOR32A"].id,
                    PurchaseRequisition.status == RequisitionStatus.OPEN,
                )
                .first()
            )
            if req:
                req.status = RequisitionStatus.ORDERED
            db.commit()

        # --- Project allocation (tests stock deduction + ledger) ---
        already_allocated = (
            db.query(ProjectAllocation).filter(ProjectAllocation.project_id == metro_project.id).first()
        )
        if not already_allocated:
            create_allocation(
                db,
                AllocationCreate(
                    project_id=metro_project.id,
                    allocation_date=date.today(),
                    items=[
                        AllocationItemCreate(item_id=items["MCB16A1P"].id, qty_allocated=5),
                        AllocationItemCreate(item_id=items["PB22GREEN"].id, qty_allocated=3),
                        AllocationItemCreate(item_id=items["TERMINALBLK4MM"].id, qty_allocated=40),
                    ],
                ),
                store_mgr,
            )

        # --- Populate low/out-of-stock alerts shown on the dashboard ---
        scan_low_stock()

        print("Demo data seeded successfully.")
        print(f"Extra logins (password: {DEMO_PASSWORD}):")
        print(f"  Admin:          {admin.email}")
        print(f"  Store Manager:  {store_mgr.email}")
        print(f"  Purchase:       {purchase_user.email}")
        print(f"  Production:     {production_user.email}")
    finally:
        db.close()


if __name__ == "__main__":
    run()
