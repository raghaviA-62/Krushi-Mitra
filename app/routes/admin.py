import csv, io, json
from xml.sax.saxutils import escape
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from app.database import get_db
from app.dependencies import current_user, require_role
from app.models import User, Farm, Product, Order, AdvisoryRecord
from app.models_extra import (FarmerProfile, BuyerProfile, DiseasePrediction, Notification, AgriculturalKnowledge,
    AIModelVersion, AdminLog)
from app.models_extra import Crop, FarmCrop, Review, ChatMessage, CropPrediction

router=APIRouter()

def log(db,admin,action,kind,target=None,details=None):
    db.add(AdminLog(admin_id=admin.id,action=action,target_type=kind,target_id=target,details=details))

@router.patch("/profile")
def update_profile(data:dict,user:User=Depends(current_user),db:Session=Depends(get_db)):
    if "name" in data:
        value=str(data["name"]).strip()
        if len(value)<2: raise HTTPException(422,"Name is too short")
        user.name=value[:160]
    if "phone" in data: user.phone=str(data["phone"])[:30]
    if "preferred_language" in data:
        if data["preferred_language"] not in ("en","kn"): raise HTTPException(422,"Language must be en or kn")
        user.preferred_language=data["preferred_language"]
    db.commit(); return {"id":user.id,"name":user.name,"email":user.email,"role":user.role,"phone":user.phone,"preferred_language":user.preferred_language}

@router.get("/farmer-profile")
def farmer_profile(user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    row=db.get(FarmerProfile,user.id)
    return {"user_id":user.id,"verified":row.verified if row else False,"bio":row.bio if row else None}

@router.put("/farmer-profile")
def save_farmer_profile(data:dict,user:User=Depends(require_role("farmer")),db:Session=Depends(get_db)):
    row=db.get(FarmerProfile,user.id) or FarmerProfile(user_id=user.id)
    if "bio" in data: row.bio=str(data["bio"])[:4000]
    db.add(row); db.commit(); return {"user_id":user.id,"verified":row.verified,"bio":row.bio}

@router.get("/buyer-profile")
def buyer_profile(user:User=Depends(require_role("buyer")),db:Session=Depends(get_db)):
    row=db.get(BuyerProfile,user.id)
    return {"user_id":user.id,"verified":row.verified if row else False,"organization":row.organization if row else None}

@router.put("/buyer-profile")
def save_buyer_profile(data:dict,user:User=Depends(require_role("buyer")),db:Session=Depends(get_db)):
    row=db.get(BuyerProfile,user.id) or BuyerProfile(user_id=user.id)
    if "organization" in data: row.organization=str(data["organization"])[:180]
    db.add(row); db.commit(); return {"user_id":user.id,"verified":row.verified,"organization":row.organization}

@router.get("/admin/analytics")
def analytics(admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    count=lambda q: db.scalar(q) or 0
    popular=db.execute(select(Crop.name,func.count(FarmCrop.id)).join(FarmCrop,FarmCrop.crop_id==Crop.id).group_by(Crop.name).order_by(func.count(FarmCrop.id).desc()).limit(5)).all()
    disease=db.execute(select(DiseasePrediction.crop,func.count(DiseasePrediction.id)).group_by(DiseasePrediction.crop).order_by(func.count(DiseasePrediction.id).desc()).limit(5)).all()
    return {"farmers":count(select(func.count(User.id)).where(User.role=="farmer")),"buyers":count(select(func.count(User.id)).where(User.role=="buyer")),"active_users":count(select(func.count(User.id)).where(User.active.is_(True))),"farms":count(select(func.count(Farm.id))),"products":count(select(func.count(Product.id))),"pending_products":count(select(func.count(Product.id)).where(Product.status=="pending")),"orders":count(select(func.count(Order.id))),"completed_orders":count(select(func.count(Order.id)).where(Order.status=="delivered")),"pending_orders":count(select(func.count(Order.id)).where(Order.status=="pending")),"assistant_queries":count(select(func.count(AdvisoryRecord.id)).where(AdvisoryRecord.kind=="assistant_query")),"disease_requests":count(select(func.count(DiseasePrediction.id))),"popular_crops":[{"crop":x[0],"uses":x[1]} for x in popular],"disease_reports":[{"crop":x[0],"count":x[1]} for x in disease]}

@router.get("/admin/users")
def users(q:str|None=None,role:str|None=None,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    query=select(User)
    if role in ("farmer","buyer","admin"): query=query.where(User.role==role)
    if q: query=query.where(User.email.ilike(f"%{q}%")|User.name.ilike(f"%{q}%"))
    return [{"id":u.id,"name":u.name,"email":u.email,"role":u.role,"active":u.active,"created_at":u.created_at} for u in db.scalars(query.order_by(User.id.desc()).limit(500)).all()]

@router.get("/admin/users/{user_id}")
def user_detail(user_id:int,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    target=db.get(User,user_id)
    if not target: raise HTTPException(404,"User not found")
    farms=db.scalars(select(Farm).where(Farm.owner_id==target.id)).all() if target.role=="farmer" else []
    return {"id":target.id,"name":target.name,"email":target.email,"phone":target.phone,"role":target.role,"active":target.active,"preferred_language":target.preferred_language,"farms":[{"id":f.id,"name":f.name,"district":f.district,"area_acres":f.area_acres} for f in farms]}

@router.patch("/admin/users/{user_id}")
def change_user(user_id:int,data:dict,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    target=db.get(User,user_id)
    if not target or target.role=="admin": raise HTTPException(404,"User not found")
    if "active" in data: target.active=bool(data["active"])
    if "verified" in data:
        profile=(db.get(FarmerProfile,user_id) or FarmerProfile(user_id=user_id)) if target.role=="farmer" else (db.get(BuyerProfile,user_id) or BuyerProfile(user_id=user_id))
        profile.verified=bool(data["verified"]); db.add(profile)
    log(db,admin,"update_user","user",target.id,json.dumps(data)); db.commit()
    return {"id":target.id,"active":target.active,"role":target.role}

@router.get("/admin/products")
def all_products(status:str|None=None,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    query=select(Product)
    if status: query=query.where(Product.status==status)
    return db.scalars(query.order_by(Product.created_at.desc()).limit(500)).all()

@router.post("/admin/crops",status_code=201)
def create_crop(data:dict,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    name=str(data.get("name","")).strip()
    if not name: raise HTTPException(422,"Crop name is required")
    row=Crop(name=name[:120],category=str(data.get("category","Other"))[:100]); db.add(row)
    try: db.commit()
    except Exception: db.rollback(); raise HTTPException(409,"Crop already exists")
    log(db,admin,"create_crop","crop",row.id); db.commit(); return {"id":row.id,"name":row.name,"category":row.category}

@router.patch("/admin/crops/{crop_id}")
def change_crop(crop_id:int,data:dict,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    row=db.get(Crop,crop_id)
    if not row: raise HTTPException(404,"Crop not found")
    if "active" in data: row.active=bool(data["active"])
    log(db,admin,"update_crop","crop",row.id,json.dumps(data)); db.commit(); return {"id":row.id,"active":row.active}

@router.get("/admin/orders")
def admin_orders(status:str|None=None,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    query=select(Order)
    if status: query=query.where(Order.status==status)
    return [{"id":o.id,"buyer_id":o.buyer_id,"buyer":db.get(User,o.buyer_id).name,"status":o.status,"total_amount":o.total_amount,"created_at":o.created_at} for o in db.scalars(query.order_by(Order.created_at.desc()).limit(500)).all()]

@router.get("/admin/reviews")
def all_reviews(admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    return db.scalars(select(Review).order_by(Review.id.desc()).limit(500)).all()

@router.patch("/admin/products/{product_id}")
def moderate_product(product_id:int,data:dict,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    row=db.get(Product,product_id)
    if not row: raise HTTPException(404,"Product not found")
    status=data.get("status")
    if status not in ("available","rejected","removed","sold_out"): raise HTTPException(422,"Status must be available, rejected, removed, or sold_out")
    row.status=status; log(db,admin,"moderate_product","product",row.id,status); db.add(Notification(user_id=row.farmer_id,title="Listing moderated",message=f"{row.name}: {status}")); db.commit()
    return {"id":row.id,"status":row.status}

@router.get("/admin/knowledge")
def knowledge(admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    return db.scalars(select(AgriculturalKnowledge).order_by(AgriculturalKnowledge.id.desc())).all()

@router.post("/admin/knowledge",status_code=201)
def add_knowledge(data:dict,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    if not data.get("title") or not data.get("content"): raise HTTPException(422,"title and content are required")
    lang=data.get("language","en")
    if lang not in ("en","kn"): raise HTTPException(422,"language must be en or kn")
    row=AgriculturalKnowledge(title=str(data["title"])[:250],content=str(data["content"]),source=data.get("source"),language=lang,approved=bool(data.get("approved",False)))
    db.add(row); db.flush(); log(db,admin,"add_knowledge","knowledge",row.id); db.commit(); return {"id":row.id,"approved":row.approved}

@router.patch("/admin/knowledge/{entry_id}")
def approve_knowledge(entry_id:int,data:dict,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    row=db.get(AgriculturalKnowledge,entry_id)
    if not row: raise HTTPException(404,"Knowledge entry not found")
    row.approved=bool(data.get("approved",row.approved)); log(db,admin,"review_knowledge","knowledge",row.id,str(row.approved)); db.commit()
    return {"id":row.id,"approved":row.approved}

@router.post("/admin/announcements",status_code=201)
def announce(data:dict,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    title=str(data.get("title","")).strip(); message=str(data.get("message","")).strip(); role=data.get("role")
    if not title or not message: raise HTTPException(422,"Title and message are required")
    query=select(User.id).where(User.active.is_(True))
    if role in ("farmer","buyer"): query=query.where(User.role==role)
    ids=db.scalars(query).all()
    db.add_all([Notification(user_id=uid,title=title[:180],message=message[:4000]) for uid in ids])
    log(db,admin,"publish_announcement","announcement",None,f"recipients={len(ids)}"); db.commit()
    return {"sent":len(ids)}

@router.get("/admin/audit")
def audit_logs(admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    return db.scalars(select(AdminLog).order_by(AdminLog.created_at.desc()).limit(500)).all()

@router.get("/admin/assistant-usage")
def assistant_usage(admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    messages=db.scalars(select(ChatMessage).where(ChatMessage.role=="user").order_by(ChatMessage.created_at.desc()).limit(500)).all()
    counts={}
    for message in messages: counts[message.content]=counts.get(message.content,0)+1
    return {"recent_queries":[{"question":m.content,"created_at":m.created_at,"conversation_id":m.conversation_id} for m in messages[:100]],"frequent_questions":[{"question":q,"count":n} for q,n in sorted(counts.items(),key=lambda item:item[1],reverse=True)[:20]]}

@router.get("/admin/ai-requests")
def ai_requests(status:str|None=None,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    disease_query=select(DiseasePrediction)
    crop_query=select(CropPrediction)
    if status:
        disease_query=disease_query.where(DiseasePrediction.status==status)
        crop_query=crop_query.where(CropPrediction.status==status)
    diseases=db.scalars(disease_query.order_by(DiseasePrediction.created_at.desc()).limit(250)).all()
    crops=db.scalars(crop_query.order_by(CropPrediction.created_at.desc()).limit(250)).all()
    return {"disease":[{"id":r.id,"user_id":r.user_id,"crop":r.crop,"status":r.status,"model_version":r.model_version,"created_at":r.created_at} for r in diseases],"crop":[{"id":r.id,"user_id":r.user_id,"status":r.status,"model_version":r.model_version,"created_at":r.created_at} for r in crops]}

@router.get("/admin/ai-models")
def models(admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    return db.scalars(select(AIModelVersion).order_by(AIModelVersion.created_at.desc())).all()

@router.post("/admin/ai-models",status_code=201)
def register_model(data:dict,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    row=AIModelVersion(name=str(data["name"])[:120],version=str(data["version"])[:80],task=str(data["task"])[:80],metrics_json=json.dumps(data.get("metrics",{})))
    db.add(row); db.flush(); log(db,admin,"register_model","ai_model",row.id); db.commit(); return {"id":row.id,"version":row.version}

@router.get("/admin/reports/{kind}.csv")
def export_report(kind:str,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    fields={"users":(User,["id","name","email","role","active","created_at"]),"products":(Product,["id","farmer_id","name","category","location","quantity","unit","price_per_unit","status","created_at"]),"orders":(Order,["id","buyer_id","status","fulfillment","total_amount","created_at"]),"diseases":(DiseasePrediction,["id","user_id","crop","status","model_version","created_at"])}
    if kind not in fields: raise HTTPException(404,"Report not found")
    model,columns=fields[kind]; out=io.StringIO(); writer=csv.writer(out); writer.writerow(columns)
    for row in db.scalars(select(model).order_by(model.id)).all(): writer.writerow([getattr(row,col,None) for col in columns])
    log(db,admin,"export_report",kind); db.commit(); out.seek(0)
    return StreamingResponse(iter([out.getvalue()]),media_type="text/csv",headers={"Content-Disposition":f"attachment; filename={kind}.csv"})

@router.get("/admin/reports/{kind}.pdf")
def export_pdf(kind:str,admin:User=Depends(require_role("admin")),db:Session=Depends(get_db)):
    fields={"users":(User,["id","name","email","role","active","created_at"]),"products":(Product,["id","farmer_id","name","category","location","quantity","unit","price_per_unit","status","created_at"]),"orders":(Order,["id","buyer_id","status","fulfillment","total_amount","created_at"]),"diseases":(DiseasePrediction,["id","user_id","crop","status","model_version","created_at"])}
    if kind not in fields: raise HTTPException(404,"Report not found")
    model,columns=fields[kind]; rows=[[Paragraph(escape(c),getSampleStyleSheet()["BodyText"]) for c in columns]]
    for record in db.scalars(select(model).order_by(model.id)).all():
        rows.append([Paragraph(escape(str(getattr(record,col,None) or "")),getSampleStyleSheet()["BodyText"]) for col in columns])
    output=io.BytesIO(); doc=SimpleDocTemplate(output,pagesize=landscape(letter),title=f"Krushi Mitra {kind} report")
    table=Table(rows,repeatRows=1); table.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.HexColor("#255b3d")),("TEXTCOLOR",(0,0),(-1,0),colors.white),("GRID",(0,0),(-1,-1),.35,colors.HexColor("#cdd6ca")),("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#f2f5ed")]),("VALIGN",(0,0),(-1,-1),"TOP"),("LEFTPADDING",(0,0),(-1,-1),6),("RIGHTPADDING",(0,0),(-1,-1),6)]))
    doc.build([Paragraph(f"Krushi Mitra · {escape(kind.title())} report",getSampleStyleSheet()["Title"]),Spacer(1,14),table])
    log(db,admin,"export_pdf",kind); db.commit(); output.seek(0)
    return StreamingResponse(iter([output.getvalue()]),media_type="application/pdf",headers={"Content-Disposition":f"attachment; filename={kind}.pdf"})
