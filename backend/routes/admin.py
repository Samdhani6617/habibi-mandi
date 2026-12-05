import json
import hashlib
import time
import os
import re
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from flask import Blueprint, current_app, g, jsonify, request
from PIL import Image
from sqlalchemy import func
from werkzeug.utils import secure_filename
import requests
from extensions import db, limiter
from models import (
    Admin,
    Category,
    ContactMessage,
    FoodItem,
    FoodVariant,
    ORDER_STATUSES,
    Order,
    OrderItem,
    Reservation,
    RestaurantSettings,
)
from auth import admin_required, create_token, verify_password

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or f"item-{uuid.uuid4().hex[:6]}"


@admin_bp.post("/login")
@limiter.limit("20 per 15 minutes")
def admin_login():
    data = request.get_json(silent=True) or {}
    identifier = (data.get("identifier") or data.get("email") or data.get("username") or "").strip()
    password = data.get("password") or ""

    admin = Admin.query.filter(
        (Admin.email == identifier.lower()) | (Admin.username == identifier)
    ).first()
    if not admin or not verify_password(admin.password_hash, password):
        return jsonify({"error": "Invalid admin credentials."}), 401
    if not admin.is_active:
        return jsonify({"error": "Admin account is disabled."}), 403

    admin.last_login_at = datetime.now(timezone.utc)
    db.session.commit()

    ttl = int(current_app.config["ADMIN_TOKEN_TTL"].total_seconds())
    token = create_token(admin.id, "admin", ttl, {"role": admin.role, "username": admin.username})
    return jsonify({"token": token, "admin": admin.to_dict()}), 200


@admin_bp.get("/me")
@admin_required()
def admin_me():
    return jsonify({"admin": g.current_admin.to_dict()}), 200


@admin_bp.get("/dashboard")
@admin_required()
def dashboard_stats():
    now_utc = datetime.now(timezone.utc)
    today_start = now_utc.replace(hour=0, minute=0, second=0, microsecond=0)

    total_orders = Order.query.count()
    today_orders = Order.query.filter(Order.created_at >= today_start).count()
    pending_orders = Order.query.filter(
        Order.status.in_(["Order Placed", "Confirmed", "Preparing", "Ready"])
    ).count()
    completed_orders = Order.query.filter_by(status="Completed").count()

    total_sales = (
        db.session.query(func.coalesce(func.sum(Order.total_amount), 0))
        .filter(Order.status != "Cancelled")
        .scalar()
    )

    popular_rows = (
        db.session.query(
            OrderItem.dish_name,
            func.sum(OrderItem.quantity).label("qty_sold"),
            func.sum(OrderItem.line_total).label("revenue"),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .filter(Order.status != "Cancelled")
        .group_by(OrderItem.dish_name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(6)
        .all()
    )
    popular_dishes = [
        {"dish_name": r[0], "qty_sold": int(r[1]), "revenue": float(r[2])}
        for r in popular_rows
    ]
    if not popular_dishes:
        popular_items = FoodItem.query.filter_by(is_popular=True).limit(6).all()
        popular_dishes = [
            {"dish_name": f.name, "qty_sold": 0, "revenue": 0.0} for f in popular_items
        ]

    recent_orders = Order.query.order_by(Order.created_at.desc()).limit(8).all()
    unverified_count = FoodItem.query.filter_by(needs_admin_verification=True).count()
    pending_reservations = Reservation.query.filter_by(status="Pending").count()
    unread_messages = ContactMessage.query.filter_by(status="new").count()

    return jsonify({
        "kpis": {
            "total_orders": total_orders,
            "today_orders": today_orders,
            "pending_orders": pending_orders,
            "completed_orders": completed_orders,
            "total_sales": float(total_sales or 0),
            "unverified_menu_count": unverified_count,
            "pending_reservations": pending_reservations,
            "unread_messages": unread_messages,
        },
        "popular_dishes": popular_dishes,
        "recent_orders": [o.to_dict() for o in recent_orders],
    }), 200


# --- Categories CRUD ---
@admin_bp.get("/categories")
@admin_required()
def admin_list_categories():
    cats = Category.query.order_by(Category.display_order.asc(), Category.id.asc()).all()
    return jsonify({"categories": [c.to_dict() for c in cats]}), 200


@admin_bp.post("/categories")
@admin_required(roles={"super_admin", "manager"})
def admin_create_category():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    if len(name) < 2:
        return jsonify({"error": "Category name is required."}), 400
    slug = slugify(data.get("slug") or name)
    if Category.query.filter((Category.name == name) | (Category.slug == slug)).first():
        return jsonify({"error": "Category already exists."}), 409

    cat = Category(
        name=name[:100],
        slug=slug[:120],
        description=(data.get("description") or "").strip(),
        image_url=(data.get("image_url") or "").strip(),
        display_order=int(data.get("display_order", 0)),
        is_active=bool(data.get("is_active", True)),
    )
    db.session.add(cat)
    db.session.commit()
    return jsonify({"category": cat.to_dict()}), 201


@admin_bp.patch("/categories/<int:cat_id>")
@admin_required(roles={"super_admin", "manager"})
def admin_update_category(cat_id):
    cat = Category.query.get(cat_id)
    if not cat:
        return jsonify({"error": "Category not found."}), 404
    data = request.get_json(silent=True) or {}
    if "name" in data and data["name"].strip():
        cat.name = data["name"].strip()[:100]
    if "description" in data:
        cat.description = (data["description"] or "").strip()
    if "image_url" in data:
        cat.image_url = (data["image_url"] or "").strip()
    if "display_order" in data:
        cat.display_order = int(data["display_order"])
    if "is_active" in data:
        cat.is_active = bool(data["is_active"])
    db.session.commit()
    return jsonify({"category": cat.to_dict()}), 200


# --- Food Items & Variants CRUD ---
@admin_bp.get("/food")
@admin_required()
def admin_list_food():
    items = FoodItem.query.order_by(FoodItem.category_id.asc(), FoodItem.display_order.asc(), FoodItem.id.asc()).all()
    return jsonify({"items": [i.to_dict(include_variants=True) for i in items]}), 200


@admin_bp.post("/food")
@admin_required(roles={"super_admin", "manager"})
def admin_create_food():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    category_id = data.get("category_id")
    variants = data.get("variants") or []

    if len(name) < 2:
        return jsonify({"error": "Dish name is required."}), 400
    if not Category.query.get(category_id):
        return jsonify({"error": "Valid category_id is required."}), 400
    if not variants:
        return jsonify({"error": "At least one price/pack size variant is required."}), 400

    base_slug = slugify(name)
    slug = base_slug
    counter = 1
    while FoodItem.query.filter_by(slug=slug).first():
        counter += 1
        slug = f"{base_slug}-{counter}"

    food = FoodItem(
        category_id=category_id,
        name=name[:160],
        slug=slug[:180],
        description=(data.get("description") or "").strip(),
        image_url=(data.get("image_url") or "/static/images/hero-mandi.png").strip(),
        is_veg=bool(data.get("is_veg", False)),
        is_available=bool(data.get("is_available", True)),
        is_popular=bool(data.get("is_popular", False)),
        is_special=bool(data.get("is_special", False)),
        source_photo=(data.get("source_photo") or "admin").strip(),
        needs_admin_verification=bool(data.get("needs_admin_verification", False)),
        verification_note=(data.get("verification_note") or "").strip(),
        prep_time_mins=int(data.get("prep_time_mins", 20)),
        display_order=int(data.get("display_order", 0)),
    )
    db.session.add(food)
    db.session.flush()

    for idx, v in enumerate(variants):
        size_label = (v.get("size_label") or "Single").strip()
        try:
            price = Decimal(str(v.get("price", 0)))
        except Exception:
            db.session.rollback()
            return jsonify({"error": "Invalid variant price."}), 400
        if price <= 0:
            db.session.rollback()
            return jsonify({"error": "Variant price must be greater than 0."}), 400
        db.session.add(
            FoodVariant(
                food_item_id=food.id,
                size_label=size_label[:60],
                price=price,
                is_available=bool(v.get("is_available", True)),
                display_order=int(v.get("display_order", idx)),
            )
        )

    db.session.commit()
    return jsonify({"item": food.to_dict(include_variants=True)}), 201


@admin_bp.patch("/food/<int:food_id>")
@admin_required(roles={"super_admin", "manager"})
def admin_update_food(food_id):
    food = FoodItem.query.get(food_id)
    if not food:
        return jsonify({"error": "Food item not found."}), 404
    data = request.get_json(silent=True) or {}

    if "category_id" in data and Category.query.get(data["category_id"]):
        food.category_id = data["category_id"]
    if "name" in data and data["name"].strip():
        food.name = data["name"].strip()[:160]
    if "description" in data:
        food.description = (data["description"] or "").strip()
    if "image_url" in data:
        food.image_url = (data["image_url"] or "").strip()
    for bool_field in ["is_veg", "is_available", "is_popular", "is_special", "needs_admin_verification"]:
        if bool_field in data:
            setattr(food, bool_field, bool(data[bool_field]))
    if "verification_note" in data:
        food.verification_note = (data["verification_note"] or "").strip()
    if "prep_time_mins" in data:
        food.prep_time_mins = int(data["prep_time_mins"])

    if "variants" in data and isinstance(data["variants"], list) and len(data["variants"]) > 0:
        existing_map = {v.id: v for v in food.variants}
        keep_ids = set()
        for idx, v in enumerate(data["variants"]):
            size_label = (v.get("size_label") or "Single").strip()
            try:
                price = Decimal(str(v.get("price", 0)))
            except Exception:
                return jsonify({"error": "Invalid price value."}), 400
            if price <= 0:
                return jsonify({"error": "Variant price must be greater than 0."}), 400

            vid = v.get("id")
            if vid and vid in existing_map:
                var = existing_map[vid]
                var.size_label = size_label[:60]
                var.price = price
                var.is_available = bool(v.get("is_available", True))
                var.display_order = int(v.get("display_order", idx))
                keep_ids.add(vid)
            else:
                new_var = FoodVariant(
                    food_item_id=food.id,
                    size_label=size_label[:60],
                    price=price,
                    is_available=bool(v.get("is_available", True)),
                    display_order=int(v.get("display_order", idx)),
                )
                db.session.add(new_var)
        for vid, var in existing_map.items():
            if vid not in keep_ids:
                db.session.delete(var)

    db.session.commit()
    return jsonify({"item": food.to_dict(include_variants=True)}), 200


@admin_bp.delete("/food/<int:food_id>")
@admin_required(roles={"super_admin", "manager"})
def admin_delete_food(food_id):
    food = FoodItem.query.get(food_id)
    if not food:
        return jsonify({"error": "Food item not found."}), 404
    db.session.delete(food)
    db.session.commit()
    return jsonify({"message": "Dish deleted."}), 200


# --- Image Upload ---
@admin_bp.post("/upload")
@admin_required(roles={"super_admin", "manager"})
def admin_upload_image():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded."}), 400
    file = request.files["file"]
    if not file.filename:
        return jsonify({"error": "Empty filename."}), 400

    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in current_app.config["ALLOWED_IMAGE_EXTENSIONS"]:
        return jsonify({"error": "Only PNG, JPG, JPEG, and WEBP images are allowed."}), 400

    # Verify actual image bytes with Pillow
    try:
        img = Image.open(file.stream)
        img.verify()
        file.stream.seek(0)
    except Exception:
        return jsonify({"error": "Uploaded file is not a valid image."}), 400

    cloud_name = current_app.config.get("CLOUDINARY_CLOUD_NAME", "")
    cloud_key = current_app.config.get("CLOUDINARY_API_KEY", "")
    cloud_secret = current_app.config.get("CLOUDINARY_API_SECRET", "")
    if cloud_name and cloud_key and cloud_secret:
        timestamp = str(int(time.time()))
        signature_payload = f"folder=habibi/uploads&timestamp={timestamp}{cloud_secret}"
        signature = hashlib.sha1(signature_payload.encode("utf-8")).hexdigest()
        file.stream.seek(0)
        upload_response = requests.post(
            f"https://api.cloudinary.com/v1_1/{cloud_name}/image/upload",
            data={
                "api_key": cloud_key,
                "timestamp": timestamp,
                "folder": "habibi/uploads",
                "signature": signature,
            },
            files={"file": (file.filename, file.stream, file.mimetype)},
            timeout=30,
        )
        if upload_response.status_code >= 400:
            return jsonify({"error": "Cloud image upload failed."}), 502
        uploaded = upload_response.json()
        secure_url = uploaded.get("secure_url")
        if not secure_url:
            return jsonify({"error": "Cloud image upload did not return a URL."}), 502
        return jsonify({"url": secure_url}), 201

    os.makedirs(current_app.config["UPLOAD_FOLDER"], exist_ok=True)
    safe_name = f"{uuid.uuid4().hex[:12]}_{secure_filename(file.filename)}"
    save_path = os.path.join(current_app.config["UPLOAD_FOLDER"], safe_name)
    file.save(save_path)
    return jsonify({"url": f"/static/uploads/{safe_name}"}), 201


# --- Orders Management ---
@admin_bp.get("/orders")
@admin_required()
def admin_list_orders():
    status = (request.args.get("status") or "").strip()
    date_from = (request.args.get("date_from") or "").strip()
    date_to = (request.args.get("date_to") or "").strip()
    search = (request.args.get("search") or "").strip()
    page = max(1, int(request.args.get("page", 1)))
    per_page = min(50, max(1, int(request.args.get("per_page", 20))))

    query = Order.query
    if status and status != "All":
        query = query.filter_by(status=status)
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            (Order.order_number.ilike(like_term))
            | (Order.customer_name.ilike(like_term))
            | (Order.customer_phone.ilike(like_term))
        )
    if date_from:
        try:
            dt = datetime.strptime(date_from, "%Y-%m-%d").replace(tzinfo=timezone.utc)
            query = query.filter(Order.created_at >= dt)
        except ValueError:
            pass
    if date_to:
        try:
            dt = datetime.strptime(date_to, "%Y-%m-%d").replace(hour=23, minute=59, second=59, tzinfo=timezone.utc)
            query = query.filter(Order.created_at <= dt)
        except ValueError:
            pass

    pagination = query.order_by(Order.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify({
        "orders": [o.to_dict() for o in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
        "statuses": ORDER_STATUSES,
    }), 200


@admin_bp.patch("/orders/<int:order_id>/status")
@admin_required()
def admin_update_order_status(order_id):
    order = Order.query.get(order_id)
    if not order:
        return jsonify({"error": "Order not found."}), 404
    data = request.get_json(silent=True) or {}
    new_status = (data.get("status") or "").strip()
    if new_status not in ORDER_STATUSES:
        return jsonify({"error": f"Invalid status. Allowed: {', '.join(ORDER_STATUSES)}"}), 400
    order.status = new_status
    if "payment_status" in data and data["payment_status"] in {"pending", "paid", "test_paid", "failed", "refunded"}:
        order.payment_status = data["payment_status"]
    db.session.commit()
    return jsonify({"order": order.to_dict()}), 200


# --- Reservations Management ---
@admin_bp.get("/reservations")
@admin_required()
def admin_list_reservations():
    status = (request.args.get("status") or "").strip()
    query = Reservation.query
    if status and status != "All":
        query = query.filter_by(status=status)
    reservations = query.order_by(Reservation.reservation_date.desc(), Reservation.reservation_time.asc()).all()
    return jsonify({"reservations": [r.to_dict() for r in reservations]}), 200


@admin_bp.patch("/reservations/<int:res_id>")
@admin_required()
def admin_update_reservation(res_id):
    res = Reservation.query.get(res_id)
    if not res:
        return jsonify({"error": "Reservation not found."}), 404
    data = request.get_json(silent=True) or {}
    if "status" in data:
        if data["status"] not in {"Pending", "Approved", "Rejected", "Modified", "Cancelled"}:
            return jsonify({"error": "Invalid reservation status."}), 400
        res.status = data["status"]
    if "reservation_date" in data:
        try:
            res.reservation_date = datetime.strptime(data["reservation_date"], "%Y-%m-%d").date()
        except ValueError:
            return jsonify({"error": "Invalid date format."}), 400
    if "reservation_time" in data:
        res.reservation_time = data["reservation_time"].strip()[:10]
    if "guests_count" in data:
        res.guests_count = max(1, min(50, int(data["guests_count"])))
    if "admin_notes" in data:
        res.admin_notes = (data["admin_notes"] or "").strip()[:300]

    db.session.commit()
    return jsonify({"reservation": res.to_dict()}), 200


# --- Settings & Messages ---
@admin_bp.get("/settings")
@admin_required()
def admin_get_settings():
    settings = RestaurantSettings.query.get(1)
    return jsonify({"settings": settings.to_dict() if settings else {}}), 200


@admin_bp.patch("/settings")
@admin_required(roles={"super_admin", "manager"})
def admin_update_settings():
    settings = RestaurantSettings.query.get(1)
    if not settings:
        settings = RestaurantSettings(id=1)
        db.session.add(settings)
    data = request.get_json(silent=True) or {}

    text_fields = [
        "restaurant_name", "tagline", "logo_url", "hero_title", "hero_subtitle",
        "about_title", "about_story", "about_atmosphere", "about_quality",
        "address", "phone", "whatsapp", "email", "maps_embed_url",
        "payment_mode", "payment_provider_name",
    ]
    for f in text_fields:
        if f in data:
            setattr(settings, f, (data[f] or "").strip())

    for bf in [
        "enable_takeaway", "enable_dine_in",
        "enable_delivery", "enable_cod", "enable_pay_at_restaurant",
        "enable_online_payment", "reservations_open"
    ]:
        if bf in data:
            setattr(settings, bf, bool(data[bf]))

    for nf in ["tax_rate_percent", "delivery_fee", "free_delivery_above"]:
        if nf in data:
            setattr(settings, nf, Decimal(str(data[nf])))

    if "max_guests_per_slot" in data:
        settings.max_guests_per_slot = max(1, int(data["max_guests_per_slot"]))
    if "pickup_prep_minutes" in data:
        settings.pickup_prep_minutes = max(5, int(data["pickup_prep_minutes"]))
    if "available_tables" in data:
        settings.available_tables_json = json.dumps([str(t).strip() for t in data["available_tables"] if str(t).strip()])
    if "opening_hours" in data:
        settings.opening_hours_json = json.dumps(data["opening_hours"])
    if "social_links" in data:
        settings.social_links_json = json.dumps(data["social_links"])

    db.session.commit()
    return jsonify({"settings": settings.to_dict()}), 200


@admin_bp.get("/messages")
@admin_required()
def admin_list_messages():
    msgs = ContactMessage.query.order_by(ContactMessage.created_at.desc()).all()
    return jsonify({"messages": [m.to_dict() for m in msgs]}), 200


@admin_bp.patch("/messages/<int:msg_id>")
@admin_required()
def admin_update_message(msg_id):
    msg = ContactMessage.query.get(msg_id)
    if not msg:
        return jsonify({"error": "Message not found."}), 404
    data = request.get_json(silent=True) or {}
    if data.get("status") in {"new", "read", "replied"}:
        msg.status = data["status"]
    db.session.commit()
    return jsonify({"message": msg.to_dict()}), 200
