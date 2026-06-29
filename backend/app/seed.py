"""
Run once to bootstrap the database with the first Super Admin account and a
default "Main Store" location:

    python -m app.seed
"""
from app.core.config import settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models.inventory import Location
from app.models.user import User, UserRole


def run():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if not db.query(User).filter(User.role == UserRole.SUPER_ADMIN).first():
            super_admin = User(
                name=settings.SUPER_ADMIN_NAME,
                email=settings.SUPER_ADMIN_EMAIL,
                hashed_password=hash_password(settings.SUPER_ADMIN_PASSWORD),
                role=UserRole.SUPER_ADMIN,
                is_active=True,
            )
            db.add(super_admin)
            print(f"Created Super Admin: {settings.SUPER_ADMIN_EMAIL} / {settings.SUPER_ADMIN_PASSWORD}")
            print("IMPORTANT: log in and change this password immediately.")
        else:
            print("A Super Admin already exists, skipping creation.")

        if not db.query(Location).filter(Location.name == "Main Store").first():
            db.add(Location(name="Main Store"))
            print("Created default location: Main Store")

        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    run()
