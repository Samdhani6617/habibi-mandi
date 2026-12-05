from decimal import Decimal, ROUND_HALF_UP
from flask import Blueprint, g, jsonify, request
from extensions import db
from models import CartItem, FoodItem, FoodVariant, RestaurantSettings
from auth import customer_required

cart_bp = Blueprint("cart", __name__, url_prefix="/api/cart")


def quantize_money(value: Decimal) -> Decimal:
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def calculate_totals(line_items, order_type="takeaway", settings=None):
    if settings is None:
        settings = RestaurantSettings.query.get(1)
    subtotal = Decimal("0.00")
    for item in line_items:
        subtotal += Decimal(str(item["unit_price"])) * int(item["quantity"])
    subtotal = quantize_money(subtotal)

    tax_rate = Decimal(str(settings.tax_rate_percent)) if settings else Decimal("5.00")
    tax_amount = quantize_money((subtotal * tax_rate) / Decimal("100"))

    delivery_fee = Decimal("0.00")
    if order_type == "delivery" and settings and subtotal > 0:
        free_above = Decimal(str(settings.free_delivery_above or 0))
        if free_above <= 0 or subtotal < free_above:
            delivery_fee = quantize_money(Decimal(str(settings.delivery_fee or 0)))

    total = quantize_money(subtotal + tax_amount + delivery_fee)
    return {
        "subtotal": float(subtotal),
        "tax_rate_percent": float(tax_rate),
        "tax_amount": float(tax_amount),
        "delivery_fee": float(delivery_fee),
        "free_delivery_above": float(settings.free_delivery_above) if settings else 0.0,
        "total": float(total),
    }


def _build_user_cart_payload(user_id: int, order_type: str = "delivery"):
    cart_rows = CartItem.query.filter_by(user_id=user_id).order_by(CartItem.id.asc()).all()
    items = [row.to_dict() for row in cart_rows if row.food_item and row.variant]
    totals = calculate_totals(items, order_type=order_type)
    item_count = sum(i["quantity"] for i in items)
    return {
        "items": items,
        "item_count": item_count,
        "summary": totals,
    }


@cart_bp.get("")
@customer_required
def get_cart():
    order_type = request.args.get("order_type", "takeaway")
    return jsonify(_build_user_cart_payload(g.current_user.id, order_type=order_type)), 200


@cart_bp.post("/items")
@customer_required
def add_cart_item():
    data = request.get_json(silent=True) or {}
    food_item_id = data.get("food_item_id")
    variant_id = data.get("variant_id")
    try:
        quantity = int(data.get("quantity", 1))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid quantity."}), 400

    if quantity < 1 or quantity > 50:
        return jsonify({"error": "Quantity must be between 1 and 50."}), 400

    food = FoodItem.query.get(food_item_id)
    variant = FoodVariant.query.filter_by(id=variant_id, food_item_id=food_item_id).first()
    if not food or not variant:
        return jsonify({"error": "Dish or selected pack size not found."}), 404
    if not food.is_available or not variant.is_available:
        return jsonify({"error": "This dish or pack size is currently unavailable."}), 400

    existing = CartItem.query.filter_by(
        user_id=g.current_user.id,
        food_item_id=food.id,
        variant_id=variant.id,
    ).first()
    if existing:
        existing.quantity = min(50, existing.quantity + quantity)
    else:
        existing = CartItem(
            user_id=g.current_user.id,
            food_item_id=food.id,
            variant_id=variant.id,
            quantity=quantity,
        )
        db.session.add(existing)

    db.session.commit()
    return jsonify(_build_user_cart_payload(g.current_user.id)), 200


@cart_bp.patch("/items/<int:cart_item_id>")
@customer_required
def update_cart_item(cart_item_id):
    cart_item = CartItem.query.filter_by(id=cart_item_id, user_id=g.current_user.id).first()
    if not cart_item:
        return jsonify({"error": "Cart item not found."}), 404

    data = request.get_json(silent=True) or {}

    if "variant_id" in data:
        new_variant = FoodVariant.query.filter_by(
            id=data["variant_id"], food_item_id=cart_item.food_item_id
        ).first()
        if not new_variant or not new_variant.is_available:
            return jsonify({"error": "Selected pack size is unavailable."}), 400

        if new_variant.id != cart_item.variant_id:
            duplicate = CartItem.query.filter_by(
                user_id=g.current_user.id,
                food_item_id=cart_item.food_item_id,
                variant_id=new_variant.id,
            ).first()
            if duplicate:
                duplicate.quantity = min(50, duplicate.quantity + cart_item.quantity)
                db.session.delete(cart_item)
                db.session.commit()
                return jsonify(_build_user_cart_payload(g.current_user.id)), 200
            cart_item.variant_id = new_variant.id

    if "quantity" in data:
        try:
            qty = int(data["quantity"])
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid quantity."}), 400
        if qty <= 0:
            db.session.delete(cart_item)
        elif qty > 50:
            return jsonify({"error": "Maximum quantity per item is 50."}), 400
        else:
            cart_item.quantity = qty

    db.session.commit()
    return jsonify(_build_user_cart_payload(g.current_user.id)), 200


@cart_bp.delete("/items/<int:cart_item_id>")
@customer_required
def remove_cart_item(cart_item_id):
    cart_item = CartItem.query.filter_by(id=cart_item_id, user_id=g.current_user.id).first()
    if not cart_item:
        return jsonify({"error": "Cart item not found."}), 404
    db.session.delete(cart_item)
    db.session.commit()
    return jsonify(_build_user_cart_payload(g.current_user.id)), 200


@cart_bp.delete("")
@customer_required
def clear_cart():
    CartItem.query.filter_by(user_id=g.current_user.id).delete()
    db.session.commit()
    return jsonify(_build_user_cart_payload(g.current_user.id)), 200


@cart_bp.post("/calculate")
def calculate_cart_preview():
    data = request.get_json(silent=True) or {}
    raw_items = data.get("items") or []
    order_type = (data.get("order_type") or "takeaway").strip()
    if order_type not in {"delivery", "takeaway", "dine_in"}:
        return jsonify({"error": "Invalid order type."}), 400

    resolved_items = []
    for entry in raw_items:
        food_id = entry.get("food_item_id")
        variant_id = entry.get("variant_id")
        try:
            qty = int(entry.get("quantity", 1))
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid item quantity."}), 400
        if qty < 1 or qty > 50:
            return jsonify({"error": "Quantity must be between 1 and 50."}), 400

        food = FoodItem.query.get(food_id)
        variant = FoodVariant.query.filter_by(id=variant_id, food_item_id=food_id).first()
        if not food or not variant:
            return jsonify({"error": f"Menu item {food_id}/{variant_id} not found."}), 404
        if not food.is_available or not variant.is_available:
            return jsonify({"error": f"{food.name} ({variant.size_label}) is currently unavailable."}), 400

        unit_price = float(variant.price)
        resolved_items.append({
            "food_item_id": food.id,
            "variant_id": variant.id,
            "name": food.name,
            "size_label": variant.size_label,
            "unit_price": unit_price,
            "quantity": qty,
            "line_total": round(unit_price * qty, 2),
        })

    summary = calculate_totals(resolved_items, order_type=order_type)
    return jsonify({"items": resolved_items, "summary": summary}), 200
