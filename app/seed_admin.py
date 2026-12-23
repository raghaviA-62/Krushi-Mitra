"""Create the first admin from ADMIN_EMAIL and ADMIN_PASSWORD environment variables."""
from sqlalchemy import select
from app.config import settings
from app.database import Base, SessionLocal, engine
from app.models import User
from app.security import hash_password

if not settings.admin_email or not settings.admin_password or len(settings.admin_password) < 12:
    raise SystemExit("ADMIN_PASSWORD")
Base.metadata.create_all(engine)
with SessionLocal() as db:
    email = settings.admin_email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise SystemExit("An account already exists for ADMIN_EMAIL")
    db.add(User(email=email, password_hash=hash_password(settings.admin_password), name="Administrator", role="admin"))
    db.commit()
print("Admin account created.")
