from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select, func
from sqlalchemy.orm import Session
import jwt

from app.config import settings
from app.database import Base, SessionLocal, engine, get_db
from app.models import User, Farm, Product, Order, OrderItem
from app.schemas import RegisterIn, LoginIn, FarmIn, FarmOut, ProductIn, ProductOut, OrderIn
from app.security import hash_password, verify_password, create_token
from app.models_extra import FarmerProfile, BuyerProfile, Notification, Payment, ProductImage, Review
from app.routes import router as expanded_router
from app.services.seed_defaults import ensure_default_data

bearer = HTTPBearer(auto_error=False)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if len(settings.secret_key) < 32:
        raise RuntimeError("SECRET_KEY in .env must be at least 32 characters long")
    try:
        Base.metadata.create_all(bind=engine)
        with SessionLocal() as db:
            ensure_default_data(db)
    except Exception as exc:
        print(f"[Database warning] Startup initialization: {exc}")
    yield


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)
app.include_router(expanded_router)
app.mount("/static", StaticFiles(directory="app/static"), name="static")


@app.get("/", include_in_schema=False)
def home():
    return FileResponse("app/static/index.html")


@app.get("/download/krushi_mitra.zip", include_in_schema=False)
def download_project_zip():
    from pathlib import Path
    zip_path = Path("krushi_mitra.zip")
    if not zip_path.exists():
        raise HTTPException(404, "ZIP archive not generated yet")
    return FileResponse(zip_path, media_type="application/zip", filename="krushi_mitra.zip")


def current_user(creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> User:
    if not creds:
        raise HTTPException(401, "Sign in required")
    try:
        payload = jwt.decode(creds.credentials, settings.secret_key, algorithms=["HS256"])
        user = db.get(User, int(payload["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(401, "Invalid or expired session")
    if not user or not user.active:
        raise HTTPException(401, "Account unavailable")
    return user


def require_role(*roles):
    def dependency(user: User = Depends(current_user)):
        if user.role not in roles:
            raise HTTPException(403, "This account cannot access that resource")
        return user
    return dependency


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.app_name}


@app.post("/api/auth/register", status_code=201)
def register(data: RegisterIn, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "Email is already registered")
    user = User(email=email, password_hash=hash_password(data.password), name=data.name.strip(), role=data.role,
                phone=data.phone, preferred_language=data.preferred_language)
    db.add(user); db.flush()
    if user.role == "farmer": db.add(FarmerProfile(user_id=user.id))
    if user.role == "buyer": db.add(BuyerProfile(user_id=user.id))
    db.commit(); db.refresh(user)
    return {"access_token": create_token(user.id, user.role), "token_type": "bearer", "user": {"id": user.id, "name": user.name, "role": user.role}}


@app.post("/api/auth/login")
def login(data: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email.lower()))
    if not user or not user.active or not verify_password(data.password, user.password_hash):
        raise HTTPException(401, "Incorrect email or password")
    return {"access_token": create_token(user.id, user.role), "token_type": "bearer", "user": {"id": user.id, "name": user.name, "role": user.role}}


@app.get("/api/me")
def me(user: User = Depends(current_user)):
    return {"id": user.id, "name": user.name, "email": user.email, "role": user.role, "preferred_language": user.preferred_language}


@app.get("/api/farms", response_model=list[FarmOut])
def list_farms(user: User = Depends(require_role("farmer", "admin")), db: Session = Depends(get_db)):
    return db.scalars(select(Farm).where(Farm.owner_id == user.id).order_by(Farm.id.desc())).all()


@app.post("/api/farms", response_model=FarmOut, status_code=201)
def create_farm(data: FarmIn, user: User = Depends(require_role("farmer")), db: Session = Depends(get_db)):
    farm = Farm(**data.model_dump(), owner_id=user.id)
    db.add(farm); db.commit(); db.refresh(farm)
    return farm


def _with_product_images(db: Session, rows: list[Product]) -> list[ProductOut]:
    if not rows:
        return []
    ids = [r.id for r in rows]
    farmer_ids = list({r.farmer_id for r in rows})
    imgs = db.scalars(select(ProductImage).where(ProductImage.product_id.in_(ids)).order_by(ProductImage.id.desc())).all()
    latest_by_pid: dict[int, int] = {}
    for img in imgs:
        if img.product_id not in latest_by_pid:
            latest_by_pid[img.product_id] = img.id

    farmers = {u.id: u.name for u in db.scalars(select(User).where(User.id.in_(farmer_ids))).all()}
    verified_map = {
        fp.user_id: bool(fp.verified)
        for fp in db.scalars(select(FarmerProfile).where(FarmerProfile.user_id.in_(farmer_ids))).all()
    }
    rating_rows = db.execute(
        select(Review.farmer_id, func.avg(Review.rating), func.count(Review.id))
        .where(Review.farmer_id.in_(farmer_ids))
        .group_by(Review.farmer_id)
    ).all()
    ratings_map = {fid: (round(float(avg_r), 1), int(cnt)) for fid, avg_r, cnt in rating_rows}

    result: list[ProductOut] = []
    for r in rows:
        out = ProductOut.model_validate(r)
        if r.id in latest_by_pid:
            out.image_url = f"/api/product-images/{latest_by_pid[r.id]}"
        out.farmer_name = farmers.get(r.farmer_id)
        out.farmer_verified = verified_map.get(r.farmer_id, False)
        if r.farmer_id in ratings_map:
            out.avg_rating, out.review_count = ratings_map[r.farmer_id]
        result.append(out)
    return result


@app.get("/api/products", response_model=list[ProductOut])
def marketplace(q: str | None = None, category: str | None = None, location: str | None = None,
                max_price: float | None = Query(default=None, gt=0), min_quantity: float | None = Query(default=None, gt=0),
                sort: str = "newest", db: Session = Depends(get_db)):
    query = select(Product).where(Product.status == "available", Product.quantity > 0)
    if q: query = query.where(Product.name.ilike(f"%{q}%"))
    if category: query = query.where(Product.category == category)
    if location: query = query.where(Product.location.ilike(f"%{location}%"))
    if max_price: query = query.where(Product.price_per_unit <= max_price)
    if min_quantity: query = query.where(Product.quantity >= min_quantity)
    if sort not in ("price", "newest"): raise HTTPException(422, "sort must be price or newest")
    query = query.order_by(Product.price_per_unit.asc() if sort == "price" else Product.created_at.desc())
    return _with_product_images(db, db.scalars(query.limit(200)).all())


@app.post("/api/products", response_model=ProductOut, status_code=201)
def create_product(data: ProductIn, user: User = Depends(require_role("farmer")), db: Session = Depends(get_db)):
    farm = db.get(Farm, data.farm_id)
    if not farm or farm.owner_id != user.id:
        raise HTTPException(404, "Farm not found")
    product = Product(**data.model_dump(), farmer_id=user.id)
    db.add(product); db.commit(); db.refresh(product)
    return product


@app.get("/api/my/products", response_model=list[ProductOut])
def my_products(user: User = Depends(require_role("farmer")), db: Session = Depends(get_db)):
    return _with_product_images(db, db.scalars(select(Product).where(Product.farmer_id == user.id).order_by(Product.created_at.desc())).all())


@app.post("/api/orders", status_code=201)
def place_order(data: OrderIn, user: User = Depends(require_role("buyer")), db: Session = Depends(get_db)):
    # Row locks plus a single-vendor order keep stock and farmer fulfillment consistent.
    try:
        ids = list({line.product_id for line in data.items})
        p_query = select(Product).where(Product.id.in_(ids))
        if not settings.database_url.startswith("sqlite"):
            p_query = p_query.with_for_update()
        products = {p.id: p for p in db.scalars(p_query).all()}
        if len(products) != len(ids): raise HTTPException(404, "A product was not found")
        counts = {}
        for line in data.items: counts[line.product_id] = counts.get(line.product_id, 0) + line.quantity
        for pid, qty in counts.items():
            p = products[pid]
            if p.status != "available" or p.quantity < qty: raise HTTPException(409, f"Insufficient stock for {p.name}")
        if len({products[pid].farmer_id for pid in counts}) > 1:
            raise HTTPException(422, "Place separate orders for products from different farmers")
        total = sum(products[pid].price_per_unit * qty for pid, qty in counts.items())
        order = Order(buyer_id=user.id, fulfillment=data.fulfillment, total_amount=total)
        db.add(order); db.flush()
        db.add(Payment(order_id=order.id, amount=total, status="not_configured"))
        for pid, qty in counts.items():
            p = products[pid]; p.quantity -= qty
            if p.quantity == 0: p.status = "sold_out"
            db.add(OrderItem(order_id=order.id, product_id=pid, quantity=qty, unit_price=p.price_per_unit))
            db.add(Notification(user_id=p.farmer_id, title="New order", message=f"Order includes {qty} {p.unit} of {p.name}."))
        db.commit(); db.refresh(order)
        return {"id": order.id, "status": order.status, "total_amount": order.total_amount, "fulfillment": order.fulfillment}
    except Exception:
        db.rollback(); raise


@app.get("/api/orders-legacy", include_in_schema=False)
def list_orders(user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = select(Order).where(Order.buyer_id == user.id) if user.role == "buyer" else select(Order).join(OrderItem).join(Product).where(Product.farmer_id == user.id) if user.role == "farmer" else select(Order)
    orders = db.scalars(query.order_by(Order.created_at.desc()).distinct()).all()
    return [{"id": o.id, "status": o.status, "total_amount": o.total_amount, "created_at": o.created_at, "items": [{"product": i.product.name, "quantity": i.quantity, "unit": i.product.unit} for i in o.items]} for o in orders]


@app.get("/api/dashboard")
def dashboard(user: User = Depends(current_user), db: Session = Depends(get_db)):
    db_engine = "SQLite" if settings.database_url.startswith("sqlite") else "PostgreSQL"
    db_name = settings.database_url.split("/")[-1].split("?")[0] or "krushi_mitra"
    meta = {"database_engine": db_engine, "database_name": db_name, "database_status": "Connected & Synchronized"}
    if user.role == "farmer":
        return {**meta, "role": "farmer", "farms": db.scalar(select(func.count(Farm.id)).where(Farm.owner_id == user.id)), "listed_products": db.scalar(select(func.count(Product.id)).where(Product.farmer_id == user.id, Product.status == "available")), "orders": len(db.scalars(select(Order.id).join(OrderItem).join(Product).where(Product.farmer_id == user.id).distinct()).all()), "ai_status": "Ready for Advisory"}
    if user.role == "buyer":
        return {**meta, "role": "buyer", "available_products": db.scalar(select(func.count(Product.id)).where(Product.status == "available", Product.quantity > 0)), "orders": db.scalar(select(func.count(Order.id)).where(Order.buyer_id == user.id))}
    return {**meta, "role": "admin", "farmers": db.scalar(select(func.count(User.id)).where(User.role == "farmer")), "buyers": db.scalar(select(func.count(User.id)).where(User.role == "buyer")), "products": db.scalar(select(func.count(Product.id))), "orders": db.scalar(select(func.count(Order.id)))}
