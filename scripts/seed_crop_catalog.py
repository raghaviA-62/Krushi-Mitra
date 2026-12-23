"""Add common catalog entries. This is a marketplace list, not a suitability claim."""
from sqlalchemy import select
from app.database import SessionLocal
from app.models_extra import Crop
from app.services.seed_defaults import CROPS
with SessionLocal() as db:
    count=0
    for category,names in CROPS.items():
        for name in names:
            if not db.scalar(select(Crop.id).where(Crop.name==name)):
                db.add(Crop(name=name,category=category)); count+=1
    db.commit()
print(f"Added {count} catalog entries.")
