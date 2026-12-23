import io
from urllib.parse import quote
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from reportlab.graphics import renderSVG
from reportlab.graphics.barcode import qr
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import select, update
from sqlalchemy.orm import Session
from app.config import settings
from app.database import get_db
from app.dependencies import current_user, require_role
from app.models import User, Product, Order, OrderItem
from app.models_extra import Cart, CartItem, Notification, Review, Payment
from app.services.apmc_service import get_apmc_records, get_primary_benchmark_rates

router=APIRouter()

@router.get("/market-rates")
async def get_market_rates():
    cache = await get_apmc_records()
    return get_primary_benchmark_rates(cache["records"])


@router.get("/cart")
def get_cart(user:User=Depends(require_role("buyer")),db:Session=Depends(get_db)):
    cart=db.scalar(select(Cart).where(Cart.buyer_id==user.id))
    if not cart: return {"items":[],"subtotal":0}
    items=db.scalars(select(CartItem).where(CartItem.cart_id==cart.id)).all(); result=[]; subtotal=0
    for item in items:
        product=db.get(Product,item.product_id)
        if not product: continue
        line=item.quantity*product.price_per_unit; subtotal+=line
        result.append({"product_id":product.id,"name":product.name,"quantity":item.quantity,"unit":product.unit,"price_per_unit":product.price_per_unit,"line_total":line,"stock":product.quantity})
    return {"items":result,"subtotal":subtotal,"delivery_charge":0,"total":subtotal}

@router.post("/cart/items")
def add_cart_item(data:dict,user:User=Depends(require_role("buyer")),db:Session=Depends(get_db)):
    product=db.get(Product,int(data.get("product_id",0))); quantity=float(data.get("quantity",0))
    if not product or product.status!="available" or quantity<=0 or quantity>product.quantity: raise HTTPException(409,"Product unavailable or quantity exceeds stock")
    cart=db.scalar(select(Cart).where(Cart.buyer_id==user.id))
    if not cart: cart=Cart(buyer_id=user.id); db.add(cart); db.flush()
    item=db.scalar(select(CartItem).where(CartItem.cart_id==cart.id,CartItem.product_id==product.id))
    if item:
        if item.quantity+quantity>product.quantity: raise HTTPException(409,"Cart quantity exceeds available stock")
        item.quantity+=quantity
    else: db.add(CartItem(cart_id=cart.id,product_id=product.id,quantity=quantity))
    db.commit(); return get_cart(user,db)

@router.patch("/cart/items/{product_id}")
def update_cart_item(product_id:int,data:dict,user:User=Depends(require_role("buyer")),db:Session=Depends(get_db)):
    cart=db.scalar(select(Cart).where(Cart.buyer_id==user.id)); item=db.scalar(select(CartItem).where(CartItem.cart_id==cart.id,CartItem.product_id==product_id)) if cart else None
    if not item: raise HTTPException(404,"Cart item not found")
    qty=float(data.get("quantity",0)); product=db.get(Product,product_id)
    if qty<=0 or not product or qty>product.quantity: raise HTTPException(422,"Quantity must be positive and within available stock")
    item.quantity=qty; db.commit(); return get_cart(user,db)

@router.delete("/cart/items/{product_id}",status_code=204)
def remove_cart_item(product_id:int,user:User=Depends(require_role("buyer")),db:Session=Depends(get_db)):
    cart=db.scalar(select(Cart).where(Cart.buyer_id==user.id))
    if cart:
        item=db.scalar(select(CartItem).where(CartItem.cart_id==cart.id,CartItem.product_id==product_id))
        if item: db.delete(item); db.commit()

@router.post("/cart/checkout",status_code=201)
def checkout(data:dict,user:User=Depends(require_role("buyer")),db:Session=Depends(get_db)):
    cart=db.scalar(select(Cart).where(Cart.buyer_id==user.id))
    if not cart: raise HTTPException(400,"Cart is empty")
    cart_items_q = select(CartItem).where(CartItem.cart_id==cart.id)
    if not settings.database_url.startswith("sqlite"):
        cart_items_q = cart_items_q.with_for_update()
    items=db.scalars(cart_items_q).all()
    if not items: raise HTTPException(400,"Cart is empty")
    def _lock_product(pid):
        pq = select(Product).where(Product.id==pid)
        if not settings.database_url.startswith("sqlite"):
            pq = pq.with_for_update()
        return db.scalar(pq)
    products={i.product_id:_lock_product(i.product_id) for i in items}
    if any(p is None or p.status!="available" or p.quantity<i.quantity for i,p in ((i,products[i.product_id]) for i in items)):
        raise HTTPException(409,"A listing is no longer available in the requested quantity")
    farmer_ids={products[i.product_id].farmer_id for i in items}
    if len(farmer_ids)>1: raise HTTPException(422,"Place separate orders for products from different farmers")
    fulfillment=data.get("fulfillment","pickup")
    if fulfillment not in ("pickup","delivery"): raise HTTPException(422,"Fulfillment must be pickup or delivery")
    try:
        total=sum(i.quantity*products[i.product_id].price_per_unit for i in items)
        order=Order(buyer_id=user.id,status="pending",fulfillment=fulfillment,total_amount=total); db.add(order); db.flush()
        db.add(Payment(order_id=order.id,amount=total,status="not_configured"))
        for item in items:
            p=products[item.product_id]
            result=db.execute(update(Product).where(Product.id==p.id,Product.status=="available",Product.quantity>=item.quantity).values(quantity=Product.quantity-item.quantity))
            if result.rowcount!=1: raise HTTPException(409,f"Stock changed for {p.name}; refresh your cart")
            db.add(OrderItem(order_id=order.id,product_id=p.id,quantity=item.quantity,unit_price=p.price_per_unit))
            notify=Notification(user_id=p.farmer_id,title="New order",message=f"Order {order.id} includes {item.quantity} {p.unit} of {p.name}.")
            db.add(notify)
            if p.quantity-item.quantity<=0: db.execute(update(Product).where(Product.id==p.id).values(status="sold_out"))
        for item in items: db.delete(item)
        db.commit(); db.refresh(order)
        return {"id":order.id,"status":order.status,"total_amount":order.total_amount,"fulfillment":order.fulfillment,"payment_status":"not_configured"}
    except Exception:
        db.rollback(); raise

def _authorized_order(order_id: int, user: User, db: Session) -> tuple[Order, int | None]:
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    farmer_ids = {i.product.farmer_id for i in order.items if i.product}
    if user.role == "buyer" and order.buyer_id != user.id:
        raise HTTPException(403, "Not authorized to view this order")
    if user.role == "farmer" and user.id not in farmer_ids:
        raise HTTPException(403, "Not authorized to view this order")
    farmer_id = next(iter(farmer_ids), None)
    return order, farmer_id


@router.get("/orders")
def order_history(user:User=Depends(current_user),db:Session=Depends(get_db)):
    q=select(Order).where(Order.buyer_id==user.id) if user.role=="buyer" else select(Order).join(OrderItem).join(Product).where(Product.farmer_id==user.id) if user.role=="farmer" else select(Order)
    orders=db.scalars(q.order_by(Order.created_at.desc()).distinct()).all()
    order_ids = [o.id for o in orders]
    payments = {
        p.order_id: p
        for p in db.scalars(select(Payment).where(Payment.order_id.in_(order_ids))).all()
    } if order_ids else {}
    return [
        {
            "id": o.id,
            "status": o.status,
            "total_amount": o.total_amount,
            "fulfillment": o.fulfillment,
            "created_at": o.created_at,
            "payment_status": payments[o.id].status if o.id in payments else "unpaid",
            "payment_ref": payments[o.id].provider_reference if o.id in payments else None,
            "items": [{"product": i.product.name, "farmer_id": i.product.farmer_id, "quantity": i.quantity, "unit": i.product.unit, "unit_price": i.unit_price} for i in o.items],
        }
        for o in orders
    ]


@router.get("/orders/{order_id}/upi-qr")
def order_upi_qr(order_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    order, farmer_id = _authorized_order(order_id, user, db)
    farmer = db.get(User, farmer_id) if farmer_id else None
    farmer_name = farmer.name if farmer else "Krushi Mitra Farmer"
    vpa = f"krushimitra.f{farmer_id or 1}@upi"
    upi_uri = f"upi://pay?pa={quote(vpa)}&pn={quote(farmer_name)}&am={order.total_amount:.2f}&cu=INR&tn={quote(f'KrushiMitraOrder{order.id}')}"

    widget = qr.QrCodeWidget(upi_uri)
    bounds = widget.getBounds()
    w, h = bounds[2] - bounds[0], bounds[3] - bounds[1]
    drawing = Drawing(190, 190, transform=[190.0 / w, 0, 0, 190.0 / h, 0, 0])
    drawing.add(widget)
    svg_markup = renderSVG.drawToString(drawing)

    payment = db.scalar(select(Payment).where(Payment.order_id == order.id))
    return {
        "order_id": order.id,
        "amount": order.total_amount,
        "farmer_name": farmer_name,
        "vpa": vpa,
        "upi_uri": upi_uri,
        "qr_svg": svg_markup,
        "payment_status": payment.status if payment else "unpaid",
        "provider_reference": payment.provider_reference if payment else None,
    }


@router.post("/orders/{order_id}/confirm-upi")
def confirm_upi_payment(order_id: int, data: dict, user: User = Depends(require_role("buyer")), db: Session = Depends(get_db)):
    order, farmer_id = _authorized_order(order_id, user, db)
    ref = str(data.get("reference", "")).strip()
    if len(ref) < 4 or len(ref) > 80:
        raise HTTPException(422, "Enter a valid UPI transaction reference (4–80 characters)")
    payment = db.scalar(select(Payment).where(Payment.order_id == order.id))
    if not payment:
        payment = Payment(order_id=order.id, amount=order.total_amount, status="upi_submitted", provider_reference=ref)
        db.add(payment)
    else:
        payment.status = "upi_submitted"
        payment.provider_reference = ref
    if farmer_id:
        db.add(Notification(user_id=farmer_id, title="UPI Reference Submitted", message=f"Buyer submitted UPI Ref {ref} for Order #{order.id} (₹{order.total_amount})."))
    db.commit()
    return {"order_id": order.id, "payment_status": payment.status, "provider_reference": payment.provider_reference}


@router.get("/orders/{order_id}/receipt")
def order_receipt_pdf(order_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    order, farmer_id = _authorized_order(order_id, user, db)
    buyer = db.get(User, order.buyer_id)
    farmer = db.get(User, farmer_id) if farmer_id else None
    payment = db.scalar(select(Payment).where(Payment.order_id == order.id))

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=letter, title=f"Krushi Mitra Order #{order.id}")
    styles = getSampleStyleSheet()
    story = [
        Paragraph("<b>Krushi Mitra — Harvest Trade Receipt</b>", styles["Title"]),
        Spacer(1, 8),
        Paragraph(f"<b>Order ID:</b> #{order.id} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Status:</b> {order.status.upper()} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Fulfillment:</b> {order.fulfillment}", styles["Normal"]),
        Paragraph(f"<b>Date:</b> {order.created_at.strftime('%Y-%m-%d %H:%M UTC') if order.created_at else 'N/A'}", styles["Normal"]),
        Paragraph(f"<b>Farmer:</b> {farmer.name if farmer else 'Registered Farmer'} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Buyer:</b> {buyer.name if buyer else 'Registered Buyer'}", styles["Normal"]),
        Paragraph(f"<b>Payment Status:</b> {payment.status if payment else 'unpaid'}" + (f" (Ref: {payment.provider_reference})" if payment and payment.provider_reference else ""), styles["Normal"]),
        Spacer(1, 14),
    ]

    table_data = [["Produce Item", "Quantity", "Unit Price (INR)", "Line Total (INR)"]]
    for item in order.items:
        prod_name = item.product.name if item.product else f"Product #{item.product_id}"
        unit = item.product.unit if item.product else "unit"
        line_total = round(item.quantity * item.unit_price, 2)
        table_data.append([prod_name, f"{item.quantity} {unit}", f"{item.unit_price:.2f}", f"{line_total:.2f}"])
    table_data.append(["", "", "Grand Total (INR)", f"{order.total_amount:.2f}"])

    tbl = Table(table_data, colWidths=[220, 100, 110, 110])
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1a3c28")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -2), 0.5, colors.HexColor("#d0dcc8")),
        ("LINEABOVE", (0, -1), (-1, -1), 1.2, colors.HexColor("#1a3c28")),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("PADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(tbl)
    story.append(Spacer(1, 18))
    story.append(Paragraph("Direct farmer-to-buyer trade · 0% middleman commission · Generated by Krushi Mitra.", styles["Italic"]))
    doc.build(story)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="krushi_mitra_order_{order.id}.pdf"'},
    )

@router.patch("/orders/{order_id}/status")
def order_status(order_id:int,data:dict,user:User=Depends(current_user),db:Session=Depends(get_db)):
    order=db.get(Order,order_id)
    if not order: raise HTTPException(404,"Order not found")
    new_status=data.get("status"); lines=db.scalars(select(OrderItem).where(OrderItem.order_id==order.id)).all()
    owned_lines=[line for line in lines if db.get(Product,line.product_id).farmer_id==user.id]
    transitions={"pending":{"accepted","rejected","cancelled"},"accepted":{"processing","cancelled"},"processing":{"ready_for_pickup","shipped","cancelled"},"ready_for_pickup":{"delivered","cancelled"},"shipped":{"delivered"}}
    if new_status not in {"pending","accepted","rejected","processing","ready_for_pickup","shipped","delivered","cancelled"}: raise HTTPException(422,"Unknown order status")
    if user.role=="buyer":
        if order.buyer_id!=user.id or new_status!="cancelled" or order.status not in ("pending","accepted"): raise HTTPException(403,"This order cannot be cancelled by the buyer")
    elif user.role=="farmer":
        if not owned_lines or new_status not in transitions.get(order.status,set()): raise HTTPException(403,"Invalid order status change")
    elif user.role=="admin":
        if order.status in ("delivered","cancelled","rejected"): raise HTTPException(409,"This order is already in a final state")
        if new_status in ("cancelled","rejected") and order.status not in ("pending","accepted","processing","ready_for_pickup"): raise HTTPException(409,"This order cannot be cancelled in its current state")
    else: raise HTTPException(403,"Not authorized")
    if user.role=="farmer" and len(owned_lines)!=len(lines): raise HTTPException(409,"Order contains products from another farmer")
    order.status=new_status
    if new_status in ("cancelled","rejected"):
        for line in lines:
            product=db.get(Product,line.product_id); product.quantity+=line.quantity; product.status="available"
    db.add(Notification(user_id=order.buyer_id,title="Order updated",message=f"Order {order.id} is now {new_status}.")); db.commit()
    return {"id":order.id,"status":order.status}

@router.post("/orders/{order_id}/reviews",status_code=201)
def review(order_id:int,data:dict,user:User=Depends(require_role("buyer")),db:Session=Depends(get_db)):
    order=db.get(Order,order_id)
    if not order or order.buyer_id!=user.id or order.status!="delivered": raise HTTPException(404,"Delivered order not found")
    rating=int(data.get("rating",0))
    if not 1<=rating<=5: raise HTTPException(422,"Rating must be from 1 to 5")
    product=db.scalar(select(Product).join(OrderItem).where(OrderItem.order_id==order.id).limit(1))
    row=Review(order_id=order.id,buyer_id=user.id,farmer_id=product.farmer_id,rating=rating,comment=str(data.get("comment",""))[:2000]); db.add(row)
    try: db.commit()
    except Exception: db.rollback(); raise HTTPException(409,"This order already has a review")
    return {"id":row.id,"rating":row.rating}

@router.get("/notifications")
def notifications(user:User=Depends(current_user),db:Session=Depends(get_db)):
    return db.scalars(select(Notification).where(Notification.user_id==user.id).order_by(Notification.created_at.desc()).limit(100)).all()

@router.patch("/notifications/{notification_id}")
def mark_read(notification_id:int,user:User=Depends(current_user),db:Session=Depends(get_db)):
    row=db.get(Notification,notification_id)
    if not row or row.user_id!=user.id: raise HTTPException(404,"Notification not found")
    row.read=True; db.commit(); return {"id":row.id,"read":row.read}
