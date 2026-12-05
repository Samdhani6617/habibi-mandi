from flask import Blueprint, jsonify, request
from sqlalchemy import or_
from extensions import db, limiter
from models import Category, FoodItem, FoodVariant, RestaurantSettings, Review, ContactMessage

public_bp = Blueprint("public", __name__, url_prefix="/api")


@public_bp.get("/health")
def health():
    try:
        db.session.execute(__import__("sqlalchemy").text("SELECT 1"))
        db.session.commit()
        return jsonify({
            "status": "ok",
            "service": "habibi-arabian-mandi-api",
            "database": "connected",
        })
    except Exception:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "service": "habibi-arabian-mandi-api",
            "database": "unavailable",
        }), 503


@public_bp.get("/settings")
def get_public_settings():
    settings = RestaurantSettings.query.get(1)
    if not settings:
        return jsonify({}), 200
    return jsonify(settings.to_dict()), 200


@public_bp.get("/categories")
def list_categories():
    categories = (
        Category.query.filter_by(is_active=True)
        .order_by(Category.display_order.asc(), Category.id.asc())
        .all()
    )
    return jsonify({"categories": [c.to_dict() for c in categories]}), 200


@public_bp.get("/menu")
def list_menu():
    category_slug = request.args.get("category", "").strip()
    search = request.args.get("search", "").strip()
    sort = request.args.get("sort", "default").strip()
    popular_only = request.args.get("popular", "").lower() == "true"
    special_only = request.args.get("special", "").lower() == "true"
    veg_filter = request.args.get("veg", "").lower()
    available_only = request.args.get("available_only", "false").lower() == "true"

    query = FoodItem.query.join(Category).filter(Category.is_active.is_(True))

    if category_slug and category_slug.lower() != "all":
        query = query.filter(or_(Category.slug == category_slug, Category.name.ilike(category_slug)))

    if search:
        like_term = f"%{search}%"
        query = query.filter(
            or_(
                FoodItem.name.ilike(like_term),
                FoodItem.description.ilike(like_term),
                Category.name.ilike(like_term),
            )
        )

    if popular_only:
        query = query.filter(FoodItem.is_popular.is_(True))
    if special_only:
        query = query.filter(FoodItem.is_special.is_(True))
    if veg_filter == "true":
        query = query.filter(FoodItem.is_veg.is_(True))
    elif veg_filter == "false":
        query = query.filter(FoodItem.is_veg.is_(False))
    if available_only:
        query = query.filter(FoodItem.is_available.is_(True))

    items = query.order_by(FoodItem.display_order.asc(), FoodItem.id.asc()).all()
    result = [item.to_dict(include_variants=True) for item in items]

    if sort == "price_asc":
        result.sort(key=lambda x: (x["min_price"] is None, x["min_price"] or 0))
    elif sort == "price_desc":
        result.sort(key=lambda x: (x["min_price"] is None, -(x["min_price"] or 0)))
    elif sort == "popular":
        result.sort(key=lambda x: (not x["is_popular"], x["display_order"]))
    elif sort == "name":
        result.sort(key=lambda x: x["name"].lower())

    return jsonify({"items": result, "count": len(result)}), 200


@public_bp.get("/food/<id_or_slug>")
def get_food_detail(id_or_slug):
    item = None
    if id_or_slug.isdigit():
        item = FoodItem.query.get(int(id_or_slug))
    if not item:
        item = FoodItem.query.filter_by(slug=id_or_slug).first()
    if not item:
        return jsonify({"error": "Dish not found."}), 404
    return jsonify({"item": item.to_dict(include_variants=True)}), 200


@public_bp.get("/reviews")
def list_reviews():
    reviews = (
        Review.query.filter_by(is_approved=True)
        .order_by(Review.created_at.desc())
        .limit(20)
        .all()
    )
    return jsonify({"reviews": [r.to_dict() for r in reviews]}), 200


@public_bp.post("/reviews")
@limiter.limit("10 per hour")
def create_review():
    data = request.get_json(silent=True) or {}
    customer_name = (data.get("customer_name") or "").strip()
    comment = (data.get("comment") or "").strip()
    dish_name = (data.get("dish_name") or "").strip()
    try:
        rating = int(data.get("rating", 0))
    except (TypeError, ValueError):
        rating = 0

    if len(customer_name) < 2 or len(comment) < 5 or not (1 <= rating <= 5):
        return jsonify({"error": "Provide name (2+ chars), rating (1-5), and comment (5+ chars)."}), 400

    review = Review(
        customer_name=customer_name[:100],
        rating=rating,
        comment=comment[:1000],
        dish_name=dish_name[:140],
        is_approved=True,
    )
    db.session.add(review)
    db.session.commit()
    return jsonify({"review": review.to_dict(), "message": "Thank you for your review!"}), 201


@public_bp.post("/contact")
@limiter.limit("15 per hour")
def submit_contact():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip()
    phone = (data.get("phone") or "").strip()
    subject = (data.get("subject") or "General Inquiry").strip()
    message = (data.get("message") or "").strip()

    if len(name) < 2 or "@" not in email or len(message) < 10:
        return jsonify({"error": "Please enter a valid name, email, and message (10+ characters)."}), 400

    msg = ContactMessage(
        name=name[:120],
        email=email[:180],
        phone=phone[:30],
        subject=subject[:180],
        message=message[:2000],
    )
    db.session.add(msg)
    db.session.commit()
    return jsonify({"message": "Your message has been received. Our team will reach out shortly."}), 201
