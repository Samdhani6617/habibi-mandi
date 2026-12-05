from datetime import datetime, timezone
from sqlalchemy import CheckConstraint, UniqueConstraint
from extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    phone = db.Column(db.String(30), nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    reset_token_hash = db.Column(db.String(128), nullable=True)
    reset_token_expires_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    addresses = db.relationship("Address", backref="user", lazy=True, cascade="all, delete-orphan")
    cart_items = db.relationship("CartItem", backref="user", lazy=True, cascade="all, delete-orphan")
    orders = db.relationship("Order", backref="user", lazy=True)
    reservations = db.relationship("Reservation", backref="user", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "full_name": self.full_name,
            "email": self.email,
            "phone": self.phone,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Admin(db.Model):
    __tablename__ = "admins"

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False, index=True)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    full_name = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(40), default="super_admin", nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    last_login_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "email": self.email,
            "full_name": self.full_name,
            "role": self.role,
            "is_active": self.is_active,
            "last_login_at": self.last_login_at.isoformat() if self.last_login_at else None,
        }


class Address(db.Model):
    __tablename__ = "addresses"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    label = db.Column(db.String(50), default="Home", nullable=False)
    recipient_name = db.Column(db.String(120), nullable=False)
    phone = db.Column(db.String(30), nullable=False)
    street_address = db.Column(db.String(300), nullable=False)
    landmark = db.Column(db.String(160), default="", nullable=False)
    city = db.Column(db.String(100), default="", nullable=False)
    postal_code = db.Column(db.String(20), default="", nullable=False)
    is_default = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "label": self.label,
            "recipient_name": self.recipient_name,
            "phone": self.phone,
            "street_address": self.street_address,
            "landmark": self.landmark,
            "city": self.city,
            "postal_code": self.postal_code,
            "is_default": self.is_default,
        }


class Category(db.Model):
    __tablename__ = "categories"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)
    slug = db.Column(db.String(120), unique=True, nullable=False, index=True)
    description = db.Column(db.Text, default="", nullable=False)
    image_url = db.Column(db.String(500), default="", nullable=False)
    display_order = db.Column(db.Integer, default=0, nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    food_items = db.relationship("FoodItem", backref="category", lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "image_url": self.image_url,
            "display_order": self.display_order,
            "is_active": self.is_active,
        }


class FoodItem(db.Model):
    __tablename__ = "food_items"

    id = db.Column(db.Integer, primary_key=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False, index=True)
    name = db.Column(db.String(160), nullable=False, index=True)
    slug = db.Column(db.String(180), unique=True, nullable=False, index=True)
    description = db.Column(db.Text, default="", nullable=False)
    image_url = db.Column(db.String(500), default="", nullable=False)
    is_veg = db.Column(db.Boolean, default=False, nullable=False)
    is_available = db.Column(db.Boolean, default=True, nullable=False)
    is_popular = db.Column(db.Boolean, default=False, nullable=False)
    is_special = db.Column(db.Boolean, default=False, nullable=False)
    source_photo = db.Column(db.String(40), default="admin", nullable=False)
    needs_admin_verification = db.Column(db.Boolean, default=False, nullable=False)
    verification_note = db.Column(db.Text, default="", nullable=False)
    prep_time_mins = db.Column(db.Integer, default=20, nullable=False)
    display_order = db.Column(db.Integer, default=0, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    variants = db.relationship(
        "FoodVariant",
        backref="food_item",
        lazy=True,
        cascade="all, delete-orphan",
        order_by="FoodVariant.display_order, FoodVariant.price",
    )

    def to_dict(self, include_variants=True):
        variants_list = [v.to_dict() for v in self.variants] if include_variants else []
        prices = [v["price"] for v in variants_list if v["is_available"]] or [v["price"] for v in variants_list]
        return {
            "id": self.id,
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else None,
            "category_slug": self.category.slug if self.category else None,
            "name": self.name,
            "slug": self.slug,
            "description": self.description,
            "image_url": self.image_url,
            "is_veg": self.is_veg,
            "is_available": self.is_available,
            "is_popular": self.is_popular,
            "is_special": self.is_special,
            "source_photo": self.source_photo,
            "needs_admin_verification": self.needs_admin_verification,
            "verification_note": self.verification_note,
            "prep_time_mins": self.prep_time_mins,
            "display_order": self.display_order,
            "min_price": min(prices) if prices else None,
            "max_price": max(prices) if prices else None,
            "variants": variants_list,
        }


class FoodVariant(db.Model):
    __tablename__ = "food_variants"
    __table_args__ = (
        CheckConstraint("price > 0", name="ck_food_variant_price_positive"),
    )

    id = db.Column(db.Integer, primary_key=True)
    food_item_id = db.Column(db.Integer, db.ForeignKey("food_items.id", ondelete="CASCADE"), nullable=False, index=True)
    size_label = db.Column(db.String(60), nullable=False)
    price = db.Column(db.Numeric(10, 2), nullable=False)
    is_available = db.Column(db.Boolean, default=True, nullable=False)
    display_order = db.Column(db.Integer, default=0, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "food_item_id": self.food_item_id,
            "size_label": self.size_label,
            "price": float(self.price),
            "is_available": self.is_available,
            "display_order": self.display_order,
        }


class CartItem(db.Model):
    __tablename__ = "cart_items"
    __table_args__ = (
        CheckConstraint("quantity >= 1 AND quantity <= 50", name="ck_cart_item_qty_valid"),
        UniqueConstraint("user_id", "food_item_id", "variant_id", name="uq_cart_user_food_variant"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    food_item_id = db.Column(db.Integer, db.ForeignKey("food_items.id", ondelete="CASCADE"), nullable=False)
    variant_id = db.Column(db.Integer, db.ForeignKey("food_variants.id", ondelete="CASCADE"), nullable=False)
    quantity = db.Column(db.Integer, default=1, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    food_item = db.relationship("FoodItem", lazy=True)
    variant = db.relationship("FoodVariant", lazy=True)

    def to_dict(self):
        unit_price = float(self.variant.price) if self.variant else 0.0
        return {
            "id": self.id,
            "food_item_id": self.food_item_id,
            "variant_id": self.variant_id,
            "name": self.food_item.name if self.food_item else "",
            "slug": self.food_item.slug if self.food_item else "",
            "image_url": self.food_item.image_url if self.food_item else "",
            "is_veg": self.food_item.is_veg if self.food_item else False,
            "is_available": bool(self.food_item and self.food_item.is_available and self.variant and self.variant.is_available),
            "size_label": self.variant.size_label if self.variant else "",
            "unit_price": unit_price,
            "quantity": self.quantity,
            "line_total": round(unit_price * self.quantity, 2),
            "available_variants": [v.to_dict() for v in self.food_item.variants] if self.food_item else [],
        }


ORDER_STATUSES = [
    "Order Placed",
    "Confirmed",
    "Preparing",
    "Food Ready",
    "Out for Delivery",
    "Ready for Pickup",
    "Delivered",
    "Completed",
    "Cancelled",
]


class Order(db.Model):
    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint("subtotal >= 0", name="ck_order_subtotal_nonneg"),
        CheckConstraint("tax_amount >= 0", name="ck_order_tax_nonneg"),
        CheckConstraint("delivery_fee >= 0", name="ck_order_delivery_nonneg"),
        CheckConstraint("total_amount > 0", name="ck_order_total_positive"),
    )

    id = db.Column(db.Integer, primary_key=True)
    order_number = db.Column(db.String(40), unique=True, nullable=False, index=True)
    idempotency_key = db.Column(db.String(100), unique=True, nullable=True, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    customer_name = db.Column(db.String(120), nullable=False)
    customer_phone = db.Column(db.String(30), nullable=False, index=True)
    order_type = db.Column(db.String(30), nullable=False)
    delivery_address = db.Column(db.String(350), default="", nullable=False)
    landmark = db.Column(db.String(160), default="", nullable=False)
    delivery_instructions = db.Column(db.String(300), default="", nullable=False)
    table_number = db.Column(db.String(30), default="", nullable=False)
    pickup_instructions = db.Column(db.String(300), default="", nullable=False)
    preferred_pickup_time = db.Column(db.String(30), default="", nullable=False)
    estimated_ready_at = db.Column(db.DateTime(timezone=True), nullable=True)
    status = db.Column(db.String(40), default="Order Placed", nullable=False, index=True)
    subtotal = db.Column(db.Numeric(10, 2), nullable=False)
    tax_amount = db.Column(db.Numeric(10, 2), nullable=False)
    delivery_fee = db.Column(db.Numeric(10, 2), nullable=False)
    total_amount = db.Column(db.Numeric(10, 2), nullable=False)
    payment_method = db.Column(db.String(40), nullable=False)  # cod, pay_at_restaurant, online
    payment_status = db.Column(db.String(40), default="pending", nullable=False)
    admin_notified = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    items = db.relationship("OrderItem", backref="order", lazy=True, cascade="all, delete-orphan")
    payments = db.relationship("Payment", backref="order", lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "order_number": self.order_number,
            "user_id": self.user_id,
            "customer_name": self.customer_name,
            "customer_phone": self.customer_phone,
            "order_type": self.order_type,
            "delivery_address": self.delivery_address,
            "landmark": self.landmark,
            "delivery_instructions": self.delivery_instructions,
            "table_number": self.table_number,
            "pickup_instructions": self.pickup_instructions,
            "preferred_pickup_time": self.preferred_pickup_time,
            "estimated_ready_at": self.estimated_ready_at.isoformat() if self.estimated_ready_at else None,
            "status": self.status,
            "subtotal": float(self.subtotal),
            "tax_amount": float(self.tax_amount),
            "delivery_fee": float(self.delivery_fee),
            "total_amount": float(self.total_amount),
            "payment_method": self.payment_method,
            "payment_status": self.payment_status,
            "items": [i.to_dict() for i in self.items],
            "payments": [p.to_dict() for p in self.payments],
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class OrderItem(db.Model):
    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("quantity >= 1", name="ck_order_item_qty_positive"),
        CheckConstraint("unit_price > 0", name="ck_order_item_price_positive"),
    )

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    food_item_id = db.Column(db.Integer, db.ForeignKey("food_items.id", ondelete="SET NULL"), nullable=True)
    variant_id = db.Column(db.Integer, db.ForeignKey("food_variants.id", ondelete="SET NULL"), nullable=True)
    dish_name = db.Column(db.String(160), nullable=False)
    size_label = db.Column(db.String(60), nullable=False)
    unit_price = db.Column(db.Numeric(10, 2), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    line_total = db.Column(db.Numeric(10, 2), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "food_item_id": self.food_item_id,
            "variant_id": self.variant_id,
            "dish_name": self.dish_name,
            "size_label": self.size_label,
            "unit_price": float(self.unit_price),
            "quantity": self.quantity,
            "line_total": float(self.line_total),
        }


class Payment(db.Model):
    __tablename__ = "payments"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = db.Column(db.String(60), nullable=False)
    transaction_ref = db.Column(db.String(120), nullable=False)
    provider_order_id = db.Column(db.String(120), nullable=True)
    provider_payment_id = db.Column(db.String(120), nullable=True)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    currency = db.Column(db.String(10), default="INR", nullable=False)
    status = db.Column(db.String(40), nullable=False)
    mode = db.Column(db.String(20), default="test", nullable=False)
    raw_response_json = db.Column(db.Text, default="{}", nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "provider": self.provider,
            "transaction_ref": self.transaction_ref,
            "provider_order_id": self.provider_order_id,
            "provider_payment_id": self.provider_payment_id,
            "amount": float(self.amount),
            "currency": self.currency,
            "status": self.status,
            "mode": self.mode,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Reservation(db.Model):
    __tablename__ = "reservations"
    __table_args__ = (
        CheckConstraint("guests_count >= 1 AND guests_count <= 50", name="ck_reservation_guests_valid"),
    )

    id = db.Column(db.Integer, primary_key=True)
    reservation_code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    customer_name = db.Column(db.String(120), nullable=False)
    customer_phone = db.Column(db.String(30), nullable=False, index=True)
    reservation_date = db.Column(db.Date, nullable=False, index=True)
    reservation_time = db.Column(db.String(10), nullable=False)
    guests_count = db.Column(db.Integer, nullable=False)
    special_requests = db.Column(db.String(400), default="", nullable=False)
    status = db.Column(db.String(30), default="Pending", nullable=False, index=True)
    admin_notes = db.Column(db.String(300), default="", nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "reservation_code": self.reservation_code,
            "user_id": self.user_id,
            "customer_name": self.customer_name,
            "customer_phone": self.customer_phone,
            "reservation_date": self.reservation_date.isoformat() if self.reservation_date else None,
            "reservation_time": self.reservation_time,
            "guests_count": self.guests_count,
            "special_requests": self.special_requests,
            "status": self.status,
            "admin_notes": self.admin_notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Review(db.Model):
    __tablename__ = "reviews"
    __table_args__ = (
        CheckConstraint("rating >= 1 AND rating <= 5", name="ck_review_rating_range"),
    )

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    customer_name = db.Column(db.String(100), nullable=False)
    rating = db.Column(db.Integer, nullable=False)
    comment = db.Column(db.Text, nullable=False)
    dish_name = db.Column(db.String(140), default="", nullable=False)
    is_approved = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "customer_name": self.customer_name,
            "rating": self.rating,
            "comment": self.comment,
            "dish_name": self.dish_name,
            "is_approved": self.is_approved,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class ContactMessage(db.Model):
    __tablename__ = "contact_messages"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), nullable=False)
    phone = db.Column(db.String(30), default="", nullable=False)
    subject = db.Column(db.String(180), default="", nullable=False)
    message = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(30), default="new", nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "phone": self.phone,
            "subject": self.subject,
            "message": self.message,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class RestaurantSettings(db.Model):
    __tablename__ = "restaurant_settings"

    id = db.Column(db.Integer, primary_key=True)
    restaurant_name = db.Column(db.String(140), default="HABIBI ARABIAN MANDI", nullable=False)
    tagline = db.Column(db.String(220), default="Authentic Arabian Mandi & Multi-Cuisine Dining", nullable=False)
    logo_url = db.Column(db.String(500), default="", nullable=False)
    hero_title = db.Column(db.String(200), default="Experience the Authentic Taste of Arabian Mandi", nullable=False)
    hero_subtitle = db.Column(db.Text, default="", nullable=False)
    about_title = db.Column(db.String(200), default="Hospitality Rooted in Arabian Tradition", nullable=False)
    about_story = db.Column(db.Text, default="", nullable=False)
    about_atmosphere = db.Column(db.Text, default="", nullable=False)
    about_quality = db.Column(db.Text, default="", nullable=False)
    address = db.Column(db.String(300), default="Address configurable in Admin Settings", nullable=False)
    phone = db.Column(db.String(50), default="Phone configurable in Admin Settings", nullable=False)
    whatsapp = db.Column(db.String(50), default="WhatsApp configurable in Admin Settings", nullable=False)
    email = db.Column(db.String(150), default="Email configurable in Admin Settings", nullable=False)
    maps_embed_url = db.Column(db.String(500), default="", nullable=False)
    opening_hours_json = db.Column(db.Text, default="[]", nullable=False)
    social_links_json = db.Column(db.Text, default="{}", nullable=False)
    tax_rate_percent = db.Column(db.Numeric(5, 2), default=5.00, nullable=False)
    delivery_fee = db.Column(db.Numeric(10, 2), default=40.00, nullable=False)
    free_delivery_above = db.Column(db.Numeric(10, 2), default=799.00, nullable=False)
    enable_delivery = db.Column(db.Boolean, default=True, nullable=False)
    enable_takeaway = db.Column(db.Boolean, default=True, nullable=False)
    enable_dine_in = db.Column(db.Boolean, default=True, nullable=False)
    enable_cod = db.Column(db.Boolean, default=True, nullable=False)
    enable_pay_at_restaurant = db.Column(db.Boolean, default=True, nullable=False)
    enable_online_payment = db.Column(db.Boolean, default=False, nullable=False)
    payment_mode = db.Column(db.String(20), default="test", nullable=False)
    payment_provider_name = db.Column(db.String(60), default="Razorpay (Test Mode)", nullable=False)
    reservations_open = db.Column(db.Boolean, default=True, nullable=False)
    max_guests_per_slot = db.Column(db.Integer, default=40, nullable=False)
    available_tables_json = db.Column(db.Text, default="[]", nullable=False)
    pickup_prep_minutes = db.Column(db.Integer, default=20, nullable=False)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    def to_dict(self):
        import json
        try:
            opening_hours = json.loads(self.opening_hours_json or "[]")
        except Exception:
            opening_hours = []
        try:
            social_links = json.loads(self.social_links_json or "{}")
        except Exception:
            social_links = {}
        try:
            available_tables = json.loads(self.available_tables_json or "[]")
        except Exception:
            available_tables = []
        return {
            "restaurant_name": self.restaurant_name,
            "tagline": self.tagline,
            "logo_url": self.logo_url,
            "hero_title": self.hero_title,
            "hero_subtitle": self.hero_subtitle,
            "about_title": self.about_title,
            "about_story": self.about_story,
            "about_atmosphere": self.about_atmosphere,
            "about_quality": self.about_quality,
            "address": self.address,
            "phone": self.phone,
            "whatsapp": self.whatsapp,
            "email": self.email,
            "maps_embed_url": self.maps_embed_url,
            "opening_hours": opening_hours,
            "social_links": social_links,
            "tax_rate_percent": float(self.tax_rate_percent),
            "delivery_fee": float(self.delivery_fee),
            "free_delivery_above": float(self.free_delivery_above),
            "enable_delivery": self.enable_delivery,
            "enable_takeaway": self.enable_takeaway,
            "enable_dine_in": self.enable_dine_in,
            "available_tables": available_tables,
            "pickup_prep_minutes": self.pickup_prep_minutes,
            "enable_cod": self.enable_cod,
            "enable_pay_at_restaurant": self.enable_pay_at_restaurant,
            "enable_online_payment": self.enable_online_payment,
            "payment_mode": self.payment_mode,
            "payment_provider_name": self.payment_provider_name,
            "reservations_open": self.reservations_open,
            "max_guests_per_slot": self.max_guests_per_slot,
        }
