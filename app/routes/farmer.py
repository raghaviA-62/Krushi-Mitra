from datetime import date, datetime
import io, uuid
from pathlib import Path
from PIL import Image, UnidentifiedImageError
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.database import get_db
from app.dependencies import require_role
from app.config import settings
from app.models import User, Farm, Product, OrderItem
from app.models_extra import (Crop, FarmCrop, SoilReport, FarmExpense, FarmIncome,
    HarvestRecord, IrrigationSchedule, FertilizerRecord, ProductImage)

router=APIRouter()

def owned(db, farm_id, uid):
    farm=db.get(Farm,farm_id)
    if not farm or farm.owner_id!=uid: raise HTTPException(404,"Farm not found")
    return farm

def as_date(value):
    if isinstance(value,date) or value is None: return value
    try: return date.fromisoformat(str(value))
    except ValueError: raise HTTPException(422,"Date must use YYYY-MM-DD format")

def as_datetime(value):
    if isinstance(value,datetime): return value
    try: return datetime.fromisoformat(str(value).replace("Z","+00:00"))
    except ValueError: raise HTTPException(422,"Date time must be ISO 8601")

@router.patch("/farms/{farm_id}")
def update_farm(farm_id:int,data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    farm=owned(db,farm_id,user.id)
    for key in ("name","district","taluk","village","soil_type","irrigation_type"):
        if key in data: setattr(farm,key,str(data[key])[:160] if data[key] is not None else None)
    for key,bounds in (("area_acres",(0,None)),("latitude",(-90,90)),("longitude",(-180,180))):
        if key in data:
            value=float(data[key])
            if (bounds[0] is not None and value<bounds[0]) or (bounds[1] is not None and value>bounds[1]): raise HTTPException(422,f"Invalid {key}")
            if key=="area_acres" and value<=0: raise HTTPException(422,"Area must be positive")
            setattr(farm,key,value)
    db.commit(); db.refresh(farm); return farm

@router.delete("/farms/{farm_id}",status_code=204)
def delete_farm(farm_id:int,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    farm=owned(db,farm_id,user.id)
    if db.scalar(select(Product.id).where(Product.farm_id==farm.id).limit(1)): raise HTTPException(409,"Remove or sell the farm's listings before deleting it")
    db.delete(farm); db.commit()

@router.patch("/my/products/{product_id}")
def update_product(product_id:int,data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    product=db.get(Product,product_id)
    if not product or product.farmer_id!=user.id: raise HTTPException(404,"Product not found")
    for key in ("name","category","location","unit","quality","description","production_method"):
        if key in data: setattr(product,key,data[key])
    for key in ("quantity","price_per_unit"):
        if key in data:
            value=float(data[key])
            if value<0 or (key=="price_per_unit" and value==0): raise HTTPException(422,f"Invalid {key}")
            setattr(product,key,value)
    if "status" in data:
        if data["status"] not in ("available","removed"): raise HTTPException(422,"Farmers can mark listings available or removed")
        product.status=data["status"]
    db.commit(); return {"id":product.id,"status":product.status,"quantity":product.quantity}


@router.delete("/my/products/{product_id}")
def delete_product(product_id: int, user: User = Depends(require_role("farmer")), db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if not product or product.farmer_id != user.id:
        raise HTTPException(404, "Product not found")
    has_orders = db.scalar(select(OrderItem.id).where(OrderItem.product_id == product.id).limit(1))
    if has_orders:
        product.status = "removed"
        product.quantity = 0
        db.commit()
        return {"id": product.id, "deleted": True, "mode": "archived"}
    for img in db.scalars(select(ProductImage).where(ProductImage.product_id == product.id)).all():
        try:
            Path(img.image_path).unlink(missing_ok=True)
        except OSError:
            pass
    db.delete(product)
    db.commit()
    return {"id": product_id, "deleted": True, "mode": "hard"}

@router.post("/my/products/{product_id}/images",status_code=201)
async def add_product_image(product_id:int,image:UploadFile=File(...),user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    product=db.get(Product,product_id)
    if not product or product.farmer_id!=user.id: raise HTTPException(404,"Product not found")
    raw=await image.read(5*1024*1024+1)
    if len(raw)>5*1024*1024: raise HTTPException(413,"Image must be smaller than 5 MB")
    try:
        opened = Image.open(io.BytesIO(raw))
        opened.verify()
    except (UnidentifiedImageError, OSError):
        raise HTTPException(415, "Unsupported image file. Please choose a JPEG, PNG, or WEBP photo.")
    ext = Path(image.filename or "produce.jpg").suffix.lower()
    folder = Path(settings.upload_dir) / "products"; folder.mkdir(parents=True, exist_ok=True)
    if ext in (".jpg", ".jpeg", ".png", ".webp"):
        path = folder / f"{product_id}-{uuid.uuid4().hex}{ext}"
        path.write_bytes(raw)
    else:
        # Normalize any other Pillow-readable image format (e.g. .avif/.bmp/.gif) to .webp
        path = folder / f"{product_id}-{uuid.uuid4().hex}.webp"
        Image.open(io.BytesIO(raw)).convert("RGB").save(path, format="WEBP", quality=88)
    row=ProductImage(product_id=product.id,image_path=str(path)); db.add(row); db.commit(); db.refresh(row)
    return {"id":row.id,"url":f"/api/product-images/{row.id}"}

@router.get("/product-images/{image_id}")
def product_image(image_id:int,db:Session=Depends(get_db)):
    image=db.get(ProductImage,image_id); product=db.get(Product,image.product_id) if image else None
    if not image or not product or product.status!="available": raise HTTPException(404,"Image not found")
    return FileResponse(image.image_path)

@router.get("/crops")
def crops(db: Session=Depends(get_db)):
    return db.scalars(select(Crop).where(Crop.active.is_(True)).order_by(Crop.name)).all()

@router.post("/farm-crops",status_code=201)
def add_crop(data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    farm=owned(db,int(data["farm_id"]),user.id); crop=db.get(Crop,int(data["crop_id"]))
    if not crop or not crop.active: raise HTTPException(404,"Crop not found")
    acres=float(data["area_acres"])
    if acres<=0 or acres>farm.area_acres: raise HTTPException(422,"Crop area must be positive and fit the farm")
    row=FarmCrop(farm_id=farm.id,crop_id=crop.id,area_acres=acres,sowing_date=as_date(data.get("sowing_date")),expected_harvest_date=as_date(data.get("expected_harvest_date")),status=data.get("status","growing"),growth_stage=data.get("growth_stage"))
    db.add(row); db.commit(); db.refresh(row)
    return {"id":row.id,"crop":crop.name,"status":row.status}

@router.get("/farm-crops")
def my_crops(user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    rows=db.scalars(select(FarmCrop).join(Farm).where(Farm.owner_id==user.id)).all()
    return [{"id":r.id,"farm_id":r.farm_id,"crop_id":r.crop_id,"crop":db.get(Crop,r.crop_id).name,"sowing_date":r.sowing_date,"expected_harvest_date":r.expected_harvest_date,"area_acres":r.area_acres,"status":r.status,"growth_stage":r.growth_stage} for r in rows]

@router.patch("/farm-crops/{row_id}")
def update_crop(row_id:int,data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    row=db.get(FarmCrop,row_id)
    if not row: raise HTTPException(404,"Crop record not found")
    owned(db,row.farm_id,user.id)
    for key in ("status","growth_stage","expected_harvest_date"):
        if key in data: setattr(row,key,as_date(data[key]) if key=="expected_harvest_date" else data[key])
    db.commit(); return {"id":row.id,"status":row.status,"growth_stage":row.growth_stage}

@router.post("/soil-reports",status_code=201)
def soil_report(data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    farm_id=data.get("farm_id")
    if farm_id is not None: owned(db,int(farm_id),user.id)
    values={k:data.get(k) for k in ("ph","nitrogen","phosphorus","potassium")}
    for k,v in values.items():
        if v is not None and float(v)<0: raise HTTPException(422,f"{k} cannot be negative")
    if values["ph"] is not None and not 0<=float(values["ph"])<=14: raise HTTPException(422,"pH must be between 0 and 14")
    row=SoilReport(user_id=user.id,farm_id=farm_id,soil_type=data.get("soil_type"),notes=data.get("notes"),**values)
    db.add(row); db.commit(); db.refresh(row)
    return {"id":row.id,"status":"recorded","note":"Soil values saved. No lab interpretation is generated without a validated analysis service."}

@router.get("/soil-reports")
def soil_reports(user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    return db.scalars(select(SoilReport).where(SoilReport.user_id==user.id).order_by(SoilReport.created_at.desc())).all()

@router.get("/records/{kind}")
def records(kind:str,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    model={"expenses":FarmExpense,"income":FarmIncome,"harvests":HarvestRecord,"irrigation":IrrigationSchedule,"fertilizer":FertilizerRecord}.get(kind)
    if not model: raise HTTPException(404,"Record type not found")
    return db.scalars(select(model).where(model.user_id==user.id).order_by(model.id.desc())).all()

@router.post("/records/{kind}",status_code=201)
def create_record(kind:str,data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    farm_id=int(data["farm_id"]); owned(db,farm_id,user.id)
    if kind in ("expenses","income"):
        amount=float(data["amount"])
        if amount<=0: raise HTTPException(422,"Amount must be positive")
        model=FarmExpense if kind=="expenses" else FarmIncome
        row=model(user_id=user.id,farm_id=farm_id,category=str(data.get("category","other"))[:80],amount=amount,note=data.get("note"),occurred_on=as_date(data.get("occurred_on",date.today())))
    elif kind=="irrigation":
        row=IrrigationSchedule(user_id=user.id,farm_id=farm_id,scheduled_for=as_datetime(data["scheduled_for"]),notes=data.get("notes"))
    elif kind=="fertilizer":
        row=FertilizerRecord(user_id=user.id,farm_id=farm_id,product_name=str(data["product_name"])[:160],applied_on=as_date(data["applied_on"]),quantity=data.get("quantity"),unit=data.get("unit"),notes=data.get("notes"))
    elif kind=="harvests":
        crop=db.get(FarmCrop,int(data["farm_crop_id"]))
        if not crop or crop.farm_id!=farm_id: raise HTTPException(404,"Farm crop not found")
        qty=float(data["quantity"])
        if qty<=0: raise HTTPException(422,"Harvest quantity must be positive")
        row=HarvestRecord(user_id=user.id,farm_crop_id=crop.id,quantity=qty,unit=data.get("unit","kg"),quality=data.get("quality"),storage=data.get("storage"),harvested_on=as_date(data.get("harvested_on",date.today())))
    else: raise HTTPException(404,"Record type not found")
    db.add(row); db.commit(); db.refresh(row); return row

@router.patch("/records/irrigation/{row_id}")
def complete_irrigation(row_id:int,data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    row=db.get(IrrigationSchedule,row_id)
    if not row or row.user_id!=user.id: raise HTTPException(404,"Schedule not found")
    row.completed=bool(data.get("completed",True)); db.commit(); return {"id":row.id,"completed":row.completed}

@router.get("/reports/finances")
def finances(user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    expenses=db.scalars(select(FarmExpense).where(FarmExpense.user_id==user.id)).all(); income=db.scalars(select(FarmIncome).where(FarmIncome.user_id==user.id)).all()
    e=sum(x.amount for x in expenses); i=sum(x.amount for x in income)
    return {"total_expenses":e,"total_income":i,"estimated_profit":i-e,"expense_count":len(expenses),"income_count":len(income)}


@router.get("/schemes/eligibility")
def scheme_eligibility(user: User = Depends(require_role("farmer")), db: Session = Depends(get_db)):
    """Evaluate farmer acreage, districts, and crops against Karnataka & Central agriculture schemes."""
    farms = db.scalars(select(Farm).where(Farm.owner_id == user.id)).all()
    total_acres = round(sum(f.area_acres for f in farms), 2)
    total_hectares = round(total_acres * 0.404686, 2)
    districts = sorted({f.district for f in farms if f.district})
    crop_rows = db.scalars(select(FarmCrop).join(Farm).where(Farm.owner_id == user.id)).all()
    crop_names = [db.get(Crop, c.crop_id).name for c in crop_rows if db.get(Crop, c.crop_id)]
    grows_millet = any(
        any(k in name.lower() for k in ("ragi", "millet", "jowar", "sorghum", "bajra", "navane"))
        for name in crop_names
    )

    is_small_farmer = 0 < total_acres <= 5.0
    has_land = total_acres > 0

    schemes = [
        {
            "id": "pm_kisan",
            "name_en": "PM-KISAN Samman Nidhi",
            "name_kn": "ಪಿಎಂ-ಕಿಸಾನ್ ಸಮ್ಮಾನ್ ನಿಧಿ",
            "category_en": "Direct Income Support",
            "category_kn": "ನೇರ ಆದಾಯ ಬೆಂಬಲ",
            "eligible": has_land,
            "priority": "high" if has_land else "setup",
            "estimated_benefit_inr": 6000 if has_land else 0,
            "benefit_label_en": "₹6,000 / year (3 installments of ₹2,000)",
            "benefit_label_kn": "ವರ್ಷಕ್ಕೆ ₹6,000 (₹2,000 ರಂತೆ 3 ಕಂತುಗಳು)",
            "reason_en": f"Eligible with {total_acres} acres registered on Krushi Mitra." if has_land else "Add your farm land details to verify eligibility.",
            "reason_kn": f"ನಿಮ್ಮ {total_acres} ಎಕರೆ ಜಮೀನಿಗೆ ಅರ್ಹತೆ ಇದೆ." if has_land else "ಅರ್ಹತೆ ಪರಿಶೀಲಿಸಲು ಮೊದಲು ಹೊಲವನ್ನು ಸೇರಿಸಿ.",
            "docs_en": ["RTC / Pahani", "Aadhaar Card", "FRUITS ID (Karnataka)", "Bank Passbook"],
            "docs_kn": ["ಪಹಣಿ (RTC)", "ಆಧಾರ್ ಕಾರ್ಡ್", "FRUITS ಐಡಿ", "ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್"],
            "portal": "https://pmkisan.gov.in/",
        },
        {
            "id": "raitha_siri",
            "name_en": "Karnataka Raitha Siri (Millet Incentive)",
            "name_kn": "ಕರ್ನಾಟಕ ರೈತ ಸಿರಿ (ಸಿರಿಧಾನ್ಯ ಪ್ರೋತ್ಸಾಹ ಧನ)",
            "category_en": "Karnataka State Millet Scheme",
            "category_kn": "ರಾಜ್ಯ ಸಿರಿಧಾನ್ಯ ಯೋಜನೆ",
            "eligible": grows_millet,
            "priority": "high" if grows_millet else "optional",
            "estimated_benefit_inr": round(min(2.0, max(0.5, total_hectares)) * 10000) if grows_millet else 0,
            "benefit_label_en": "₹10,000 / hectare for Ragi & Minor Millets",
            "benefit_label_kn": "ರಾಗಿ ಮತ್ತು ಸಿರಿಧಾನ್ಯಗಳಿಗೆ ಪ್ರತಿ ಹೆಕ್ಟೇರ್‌ಗೆ ₹10,000",
            "reason_en": "Priority match! You are tracking Millets/Ragi on your farm." if grows_millet else "Track Ragi, Jowar, Bajra, or Foxtail Millet in My Land to qualify.",
            "reason_kn": "ನೀವು ರಾಗಿ / ಸಿರಿಧಾನ್ಯ ಬೆಳೆಯುತ್ತಿರುವುದರಿಂದ ನೇರ ಅರ್ಹತೆ ಇದೆ!" if grows_millet else "ಅರ್ಹತೆ ಪಡೆಯಲು ನಿಮ್ಮ ಹೊಲದಲ್ಲಿ ರಾಗಿ ಅಥವಾ ಸಿರಿಧಾನ್ಯ ದಾಖಲಿಸಿ.",
            "docs_en": ["FRUITS Farmer ID", "RTC Crop Survey", "Bank Account"],
            "docs_kn": ["FRUITS ರೈತ ಐಡಿ", "ಬೆಳೆ ಸಮೀಕ್ಷೆ ಪಹಣಿ", "ಬ್ಯಾಂಕ್ ಖಾತೆ"],
            "portal": "https://raitamitra.karnataka.gov.in/",
        },
        {
            "id": "pmksy_drip",
            "name_en": "PMKSY Micro-Irrigation (Drip / Sprinkler Subsidy)",
            "name_kn": "ಹನಿ ಮತ್ತು ತುಂತುರು ನೀರಾವರಿ ಸಹಾಯಧನ",
            "category_en": "Irrigation Subsidy",
            "category_kn": "ನೀರಾವರಿ ಸಹಾಯಧನ",
            "eligible": has_land,
            "priority": "high" if is_small_farmer else "medium",
            "estimated_benefit_inr": round(min(5.0, max(1.0, total_acres)) * (38000 if is_small_farmer else 24000)) if has_land else 0,
            "benefit_label_en": "Up to 90% subsidy for small/marginal farmers (≤ 5 acres)" if is_small_farmer else "Up to 75% subsidy on Drip & Sprinkler setup",
            "benefit_label_kn": "ಸಣ್ಣ ರೈತರಿಗೆ (≤ 5 ಎಕರೆ) ಶೇ. 90 ರವರೆಗೆ ಸಹಾಯಧನ" if is_small_farmer else "ಹನಿ ನೀರಾವರಿಗೆ ಶೇ. 75 ರವರೆಗೆ ಸಹಾಯಧನ",
            "reason_en": f"Small/marginal landholding ({total_acres} acres) qualifies for maximum 90% tier." if is_small_farmer else (f"Eligible across {total_acres} acres registered." if has_land else "Register a farm first to calculate subsidy tier."),
            "reason_kn": f"ನಿಮ್ಮ {total_acres} ಎಕರೆ ಜಮೀನಿಗೆ ಗರಿಷ್ಠ ಶೇ. 90 ಸಹಾಯಧನ ಶ್ರೇಣಿ ಲಭ್ಯ." if is_small_farmer else (f"{total_acres} ಎಕರೆಗೆ ಅರ್ಹತೆ ಇದೆ." if has_land else "ಸಹಾಯಧನ ಲೆಕ್ಕಾಚಾರಕ್ಕಾಗಿ ಮೊದಲು ಹೊಲ ಸೇರಿಸಿ."),
            "docs_en": ["FRUITS ID", "RTC Land Record", "Water Source Certificate", "Vendor Quotation"],
            "docs_kn": ["FRUITS ಐಡಿ", "ಪಹಣಿ", "ನೀರಿನ ಮೂಲ ಪ್ರಮಾಣಪತ್ರ", "ಡ್ರಿಪ್ ಕೊಟೇಶನ್"],
            "portal": "https://kkisan.karnataka.gov.in/",
        },
        {
            "id": "krishi_bhagya",
            "name_en": "Karnataka Krishi Bhagya (Farm Pond & Polyhouse)",
            "name_kn": "ಕರ್ನಾಟಕ ಕೃಷಿ ಭಾಗ್ಯ ಯೋಜನೆ (ಕೃಷಿ ಹೊಂಡ)",
            "category_en": "Water Harvesting & Infrastructure",
            "category_kn": "ಜಲ ಸಂಗ್ರಹಣೆ ಮತ್ತು ಪಾಲಿಹೌಸ್",
            "eligible": has_land,
            "priority": "medium",
            "estimated_benefit_inr": 65000 if has_land else 0,
            "benefit_label_en": "50%–80% subsidy on Farm Pond, Lining & Solar/Diesel Pump",
            "benefit_label_kn": "ಕೃಷಿ ಹೊಂಡ, ಟಾರ್ಪಾಲಿನ್ ಮತ್ತು ಪಂಪ್‌ಗೆ ಶೇ. 50–80 ಸಹಾಯಧನ",
            "reason_en": f"Available across Karnataka dryland & rainfed taluks ({', '.join(districts) or 'All Districts'})." if has_land else "Add your farm district to check taluk availability.",
            "reason_kn": f"ನಿಮ್ಮ ಜಿಲ್ಲೆಯಲ್ಲಿ ({', '.join(districts) or 'ಕರ್ನಾಟಕ'}) ರೈತ ಸಂಪರ್ಕ ಕೇಂದ್ರದ ಮೂಲಕ ಅರ್ಜಿ ಲಭ್ಯ." if has_land else "ಪರಿಶೀಲಿಸಲು ನಿಮ್ಮ ಹೊಲದ ಜಿಲ್ಲೆಯನ್ನು ಸೇರಿಸಿ.",
            "docs_en": ["RTC / Land Title", "Aadhaar & FRUITS ID", "Raitha Samparka Kendra Form"],
            "docs_kn": ["ಜಮೀನು ಪಹಣಿ", "FRUITS ಐಡಿ", "ರೈತ ಸಂಪರ್ಕ ಕೇಂದ್ರ ಅರ್ಜಿ"],
            "portal": "https://raitamitra.karnataka.gov.in/",
        },
        {
            "id": "pmfby_insurance",
            "name_en": "Karnataka Raitha Suraksha / PMFBY Crop Insurance",
            "name_kn": "ಕರ್ನಾಟಕ ರೈತ ಸುರಕ್ಷಾ ಪ್ರಧಾನ ಮಂತ್ರಿ ಫಸಲ್ ಬಿಮಾ",
            "category_en": "Weather & Crop Loss Insurance",
            "category_kn": "ಬೆಳೆ ವಿಮೆ ಯೋಜನೆ",
            "eligible": has_land,
            "priority": "medium",
            "estimated_benefit_inr": round(total_acres * 15000) if has_land else 0,
            "benefit_label_en": "Only 1.5%–2% farmer premium; covers drought, flood & hail",
            "benefit_label_kn": "ಕೇವಲ 1.5%–2% ಪ್ರೀಮಿಯಂ; ಬರ ಮತ್ತು ಅತಿವೃಷ್ಟಿ ನಷ್ಟಕ್ಕೆ ವಿಮಾ ರಕ್ಷಣೆ",
            "reason_en": f"Covers {len(crop_names) or 'notified'} seasonal crops against Karnataka monsoon uncertainty." if has_land else "Add farm and seasonal crop to view insurance cover.",
            "reason_kn": f"ಮುಂಗಾರು/ಹಿಂಗಾರು ಹಂಗಾಮಿನ ಬೆಳೆ ನಷ್ಟಕ್ಕೆ ಸಂಪೂರ್ಣ ವಿಮಾ ರಕ್ಷಣೆ." if has_land else "ವಿಮಾ ವಿವರ ನೋಡಲು ಹೊಲ ಮತ್ತು ಬೆಳೆ ಸೇರಿಸಿ.",
            "docs_en": ["FRUITS ID", "Sowing Certificate / RTC", "Bank Passbook"],
            "docs_kn": ["FRUITS ಐಡಿ", "ಬಿತ್ತನೆ ಪ್ರಮಾಣಪತ್ರ / ಪಹಣಿ", "ಬ್ಯಾಂಕ್ ಪಾಸ್‌ಬುಕ್"],
            "portal": "https://samrakshane.karnataka.gov.in/",
        },
    ]

    total_est = sum(s["estimated_benefit_inr"] for s in schemes if s["eligible"])
    return {
        "total_acres": total_acres,
        "total_hectares": total_hectares,
        "districts": districts,
        "tracked_crops": sorted(set(crop_names)),
        "estimated_total_benefit_inr": total_est,
        "eligible_count": sum(1 for s in schemes if s["eligible"]),
        "schemes": schemes,
    }
