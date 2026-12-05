import json
import re
import secrets
import hmac
import hashlib
import requests
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from flask import Blueprint, current_app, g, jsonify, request
from extensions import db, limiter
from models import CartItem, FoodItem, FoodVariant, Order, OrderItem, Payment, RestaurantSettings
from auth import customer_required, get_optional_customer
from routes.cart import calculate_totals, quantize_money

orders_bp = Blueprint("orders", __name__, url_prefix="/api")

PHONE_RE = re.compile(r"^[0-9+\-\s()]{7,20}$")


def generate_order_number() -> str:
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    rand_part = secrets.token_hex(3).upper()
    return f"HBM-{date_part}-{rand_part}"


@orders_bp.get("/payments/config")
def payment_config():
    settings = RestaurantSettings.query.get(1)
    has_live_creds = bool(
        current_app.config.get("PAYMENT_KEY_ID") and current_app.config.get("PAYMENT_KEY_SECRET")
    )
    return jsonify({
        "enable_cod": settings.enable_cod if settings else True,
        "enable_pay_at_restaurant": settings.enable_pay_at_restaurant if settings else True,
        "enable_online_payment": settings.enable_online_payment if settings else False,
        "payment_mode": settings.payment_mode if settings else current_app.config.get("PAYMENT_MODE", "test"),
        "payment_provider_name": settings.payment_provider_name if settings else "Razorpay (Test Mode)",
        "live_credentials_configured": has_live_creds,
        "key_id": current_app.config.get("PAYMENT_KEY_ID", "") if settings and settings.enable_online_payment else "",
        "setup_note": (
            "Online payments run in test mode unless PAYMENT_KEY_ID and PAYMENT_KEY_SECRET are configured "
            "in environment variables and enabled in Admin Settings."
        ),
    }), 200


@orders_bp.post("/orders")
@limiter.limit("30 per hour")
def place_order():
    data = request.get_json(silent=True) or {}
    user = get_optional_customer()
    settings = RestaurantSettings.query.get(1)

    idempotency_key = (data.get("idempotency_key") or "").strip()[:100] or None
    if idempotency_key:
        existing_order = Order.query.filter_by(idempotency_key=idempotency_key).first()
        if existing_order:
            return jsonify({"order": existing_order.to_dict(), "duplicate_prevented": True}), 200

    customer_name = (data.get("customer_name") or (user.full_name if user else "")).strip()
    customer_phone = (data.get("customer_phone") or (user.phone if user else "")).strip()
    order_type = (data.get("order_type") or "takeaway").strip()
    table_number = (data.get("table_number") or "").strip()
    pickup_instructions = (data.get("pickup_instructions") or "").strip()
    preferred_pickup_time = (data.get("preferred_pickup_time") or "").strip()
    delivery_address = (data.get("delivery_address") or "").strip()
    landmark = (data.get("landmark") or "").strip()
    delivery_instructions = (data.get("delivery_instructions") or "").strip()
    payment_method = (data.get("payment_method") or "cod").strip()

    if len(customer_name) < 2:
        return jsonify({"error": "Customer name is required."}), 400
    if not PHONE_RE.match(customer_phone):
        return jsonify({"error": "Valid customer phone number is required."}), 400
    if order_type not in {"delivery", "takeaway", "dine_in"}:
        return jsonify({"error": "Invalid order type."}), 400

    if settings:
        if order_type == "delivery" and not settings.enable_delivery:
            return jsonify({"error": "Home delivery is currently disabled."}), 400
        if order_type == "takeaway" and not settings.enable_takeaway:
            return jsonify({"error": "Takeaway is currently disabled."}), 400
        if order_type == "dine_in" and not settings.enable_dine_in:
            return jsonify({"error": "Dine-in ordering is currently disabled."}), 400

    if order_type == "dine_in" and not table_number:
        return jsonify({"error": "Please select or enter a table number."}), 400
    if order_type == "delivery" and len(delivery_address) < 8:
        return jsonify({"error": "A complete delivery address is required."}), 400

    if payment_method not in {"cod", "pay_at_restaurant", "online"}:
        return jsonify({"error": "Invalid payment method."}), 400

    if settings:
        if payment_method == "cod" and (not settings.enable_cod or order_type != "delivery"):
            return jsonify({"error": "Cash on Delivery is only available for delivery orders."}), 400
        if payment_method == "pay_at_restaurant" and not settings.enable_pay_at_restaurant:
            return jsonify({"error": "Pay at Restaurant is currently disabled."}), 400
        if payment_method == "online" and not settings.enable_online_payment:
            return jsonify({
                "error": "Online payment is currently disabled. Enable Test/Live mode in Admin Settings or choose Pay at Restaurant."
            }), 400

    raw_items = data.get("items")
    # If logged in and items omitted, pull from persisted cart
    if raw_items is None and user:
        cart_rows = CartItem.query.filter_by(user_id=user.id).all()
        raw_items = [
            {"food_item_id": c.food_item_id, "variant_id": c.variant_id, "quantity": c.quantity}
            for c in cart_rows
        ]

    if not raw_items or not isinstance(raw_items, list):
        return jsonify({"error": "Your cart is empty."}), 400

    resolved = []
    for entry in raw_items:
        food_id = entry.get("food_item_id")
        variant_id = entry.get("variant_id")
        try:
            qty = int(entry.get("quantity", 0))
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid item quantity."}), 400
        if qty < 1 or qty > 50:
            return jsonify({"error": "Item quantity must be between 1 and 50."}), 400

        food = FoodItem.query.get(food_id)
        variant = FoodVariant.query.filter_by(id=variant_id, food_item_id=food_id).first()
        if not food or not variant:
            return jsonify({"error": "One or more menu items no longer exist."}), 400
        if not food.is_available or not variant.is_available:
            return jsonify({"error": f"{food.name} ({variant.size_label}) is currently unavailable."}), 400

        unit_price = quantize_money(Decimal(str(variant.price)))
        resolved.append({
            "food": food,
            "variant": variant,
            "unit_price": unit_price,
            "quantity": qty,
            "line_total": quantize_money(unit_price * qty),
        })

    totals = calculate_totals(
        [{"unit_price": r["unit_price"], "quantity": r["quantity"]} for r in resolved],
        order_type=order_type,
        settings=settings,
    )
    if totals["total"] <= 0:
        return jsonify({"error": "Order total must be greater than zero."}), 400

    payment_mode = settings.payment_mode if settings else "test"
    has_live_creds = bool(
        current_app.config.get("PAYMENT_KEY_ID") and current_app.config.get("PAYMENT_KEY_SECRET")
    )

    if payment_method == "online":
        if not has_live_creds:
            return jsonify({
                "error": "Razorpay credentials (PAYMENT_KEY_ID / PAYMENT_KEY_SECRET) are not configured on the server."
            }), 503
        payment_status = "pending"
    else:
        payment_status = "pending"

    try:
        order_number = generate_order_number()
        while Order.query.filter_by(order_number=order_number).first():
            order_number = generate_order_number()
        prep_minutes = settings.pickup_prep_minutes if settings else 20
        estimated_ready_at = datetime.now(timezone.utc) + timedelta(minutes=max(5, prep_minutes))

        order = Order(
            order_number=order_number,
            idempotency_key=idempotency_key,
            user_id=user.id if user else None,
            customer_name=customer_name[:120],
            customer_phone=customer_phone[:30],
            order_type=order_type,
            delivery_address=delivery_address[:350] if order_type == "delivery" else "",
            landmark=landmark[:160] if order_type == "delivery" else "",
            delivery_instructions=delivery_instructions[:300] if order_type == "delivery" else "",
            table_number=table_number[:30],
            pickup_instructions=pickup_instructions[:300],
            preferred_pickup_time=preferred_pickup_time[:30],
            estimated_ready_at=estimated_ready_at,
            status="Order Placed",
            subtotal=Decimal(str(totals["subtotal"])),
            tax_amount=Decimal(str(totals["tax_amount"])),
            delivery_fee=Decimal(str(totals["delivery_fee"])),
            total_amount=Decimal(str(totals["total"])),
            payment_method=payment_method,
            payment_status=payment_status,
            admin_notified=True,
        )
        db.session.add(order)
        db.session.flush()

        for r in resolved:
            db.session.add(
                OrderItem(
                    order_id=order.id,
                    food_item_id=r["food"].id,
                    variant_id=r["variant"].id,
                    dish_name=r["food"].name,
                    size_label=r["variant"].size_label,
                    unit_price=r["unit_price"],
                    quantity=r["quantity"],
                    line_total=r["line_total"],
                )
            )

        provider = (
            settings.payment_provider_name if (settings and payment_method == "online") else payment_method
        )
        provider_order_id = None
        if payment_method == "online":
            razorpay_response = requests.post(
                "https://api.razorpay.com/v1/orders",
                auth=(
                    current_app.config["PAYMENT_KEY_ID"],
                    current_app.config["PAYMENT_KEY_SECRET"],
                ),
                json={
                    "amount": int(Decimal(str(totals["total"])) * 100),
                    "currency": current_app.config.get("CURRENCY_CODE", "INR"),
                    "receipt": order_number,
                    "payment_capture": 1,
                    "notes": {"order_number": order_number, "mode": payment_mode},
                },
                timeout=15,
            )
            if razorpay_response.status_code >= 400:
                db.session.rollback()
                return jsonify({"error": "Could not initialize Razorpay payment. Please try again."}), 502
            razorpay_data = razorpay_response.json()
            provider_order_id = razorpay_data.get("id")
            if not provider_order_id:
                db.session.rollback()
                return jsonify({"error": "Razorpay did not return a valid payment order."}), 502

        db.session.add(
            Payment(
                order_id=order.id,
                provider=provider,
                transaction_ref=provider_order_id or f"TXN-{secrets.token_hex(5).upper()}",
                provider_order_id=provider_order_id,
                amount=Decimal(str(totals["total"])),
                currency=current_app.config.get("CURRENCY_CODE", "INR"),
                status=payment_status,
                mode=payment_mode if payment_method == "online" else "offline",
                raw_response_json=json.dumps({
                    "method": payment_method,
                    "mode": payment_mode,
                    "note": "Simulated test payment" if payment_method == "online" and payment_mode == "test" else "Offline payment",
                }),
            )
        )

        if user:
            CartItem.query.filter_by(user_id=user.id).delete()

        db.session.commit()
        response_payload = {
            "order": order.to_dict(),
            "message": f"Order {order.order_number} placed successfully!",
        }
        if payment_method == "online":
            response_payload["razorpay"] = {
                "key_id": current_app.config["PAYMENT_KEY_ID"],
                "order_id": provider_order_id,
                "amount": int(Decimal(str(totals["total"])) * 100),
                "currency": current_app.config.get("CURRENCY_CODE", "INR"),
                "name": settings.restaurant_name if settings else "HABIBI ARABIAN MANDI",
                "description": f"Order {order.order_number}",
                "prefill": {
                    "name": customer_name,
                    "contact": customer_phone,
                },
            }
        return jsonify(response_payload), 201
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to place order. Please try again."}), 500


@orders_bp.post("/payments/razorpay/verify")
@limiter.limit("30 per hour")
def verify_razorpay_payment():
    data = request.get_json(silent=True) or {}
    order_number = (data.get("order_number") or "").strip().upper()
    provider_order_id = (data.get("razorpay_order_id") or "").strip()
    provider_payment_id = (data.get("razorpay_payment_id") or "").strip()
    signature = (data.get("razorpay_signature") or "").strip()
    if not all([order_number, provider_order_id, provider_payment_id, signature]):
        return jsonify({"error": "Incomplete Razorpay verification details."}), 400

    order = Order.query.filter_by(order_number=order_number).first()
    if not order:
        return jsonify({"error": "Order not found."}), 404
    payment = Payment.query.filter_by(order_id=order.id).first()
    if not payment or payment.provider_order_id != provider_order_id:
        return jsonify({"error": "Payment order mismatch."}), 400

    secret = current_app.config.get("PAYMENT_KEY_SECRET", "")
    expected = hmac.new(
        secret.encode("utf-8"),
        f"{provider_order_id}|{provider_payment_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, signature):
        payment.status = "failed"
        order.payment_status = "failed"
        db.session.commit()
        return jsonify({"error": "Razorpay signature verification failed."}), 400

    payment.provider_payment_id = provider_payment_id
    payment.status = "paid"
    payment.raw_response_json = json.dumps({
        "razorpay_order_id": provider_order_id,
        "razorpay_payment_id": provider_payment_id,
        "verified": True,
    })
    order.payment_status = "paid"
    db.session.commit()
    return jsonify({"order": order.to_dict(), "verified": True}), 200


@orders_bp.post("/payments/razorpay/webhook")
def razorpay_webhook():
    signature = request.headers.get("X-Razorpay-Signature", "")
    webhook_secret = current_app.config.get("PAYMENT_WEBHOOK_SECRET", "")
    if not webhook_secret:
        return jsonify({"error": "Webhook secret is not configured."}), 503
    expected = hmac.new(
        webhook_secret.encode("utf-8"),
        request.get_data(),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, signature):
        return jsonify({"error": "Invalid webhook signature."}), 400

    payload = request.get_json(silent=True) or {}
    entity = payload.get("payload", {})
    event = payload.get("event", "")
    payment_entity = entity.get("payment", {}).get("entity", {})
    provider_order_id = payment_entity.get("order_id")
    provider_payment_id = payment_entity.get("id")
    if not provider_order_id:
        return jsonify({"received": True}), 200

    payment = Payment.query.filter_by(provider_order_id=provider_order_id).first()
    if not payment:
        return jsonify({"received": True}), 200

    if event == "payment.captured":
        payment.status = "paid"
        payment.provider_payment_id = provider_payment_id
        payment.order.payment_status = "paid"
    elif event == "payment.failed":
        payment.status = "failed"
        payment.provider_payment_id = provider_payment_id
        payment.order.payment_status = "failed"
    elif event == "refund.processed":
        payment.status = "refunded"
        payment.order.payment_status = "refunded"
    db.session.commit()
    return jsonify({"received": True}), 200


@orders_bp.get("/orders")
@customer_required
def list_my_orders():
    page = max(1, int(request.args.get("page", 1)))
    per_page = min(50, max(1, int(request.args.get("per_page", 15))))
    pagination = (
        Order.query.filter_by(user_id=g.current_user.id)
        .order_by(Order.created_at.desc())
        .paginate(page=page, per_page=per_page, error_out=False)
    )
    return jsonify({
        "orders": [o.to_dict() for o in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
    }), 200


@orders_bp.get("/orders/track/<order_number>")
def track_order(order_number):
    user = get_optional_customer()
    phone = (request.args.get("phone") or "").strip()
    order = Order.query.filter_by(order_number=order_number.strip().upper()).first()
    if not order:
        return jsonify({"error": "Order not found."}), 404

    if user and order.user_id == user.id:
        return jsonify({"order": order.to_dict()}), 200
    if phone and phone[-6:] == order.customer_phone[-6:]:
        return jsonify({"order": order.to_dict()}), 200

    return jsonify({"error": "Provide matching phone number or sign in to view this order."}), 403


@orders_bp.post("/orders/<order_number>/cancel")
@customer_required
def cancel_my_order(order_number):
    order = Order.query.filter_by(
        order_number=order_number.strip().upper(), user_id=g.current_user.id
    ).first()
    if not order:
        return jsonify({"error": "Order not found."}), 404
    if order.status not in {"Order Placed", "Confirmed"}:
        return jsonify({"error": f"Cannot cancel order once it is '{order.status}'."}), 400

    order.status = "Cancelled"
    db.session.commit()
    return jsonify({"order": order.to_dict(), "message": "Order cancelled."}), 200
