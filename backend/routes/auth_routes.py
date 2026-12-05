import hashlib
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from flask import Blueprint, current_app, g, jsonify, request
from extensions import db, limiter
from models import User, Address
from auth import create_token, customer_required, hash_password, verify_password

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^[0-9+\-\s()]{7,20}$")


@auth_bp.post("/register")
@limiter.limit("20 per hour")
def register():
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    password = data.get("password") or ""

    if len(full_name) < 2:
        return jsonify({"error": "Full name must be at least 2 characters."}), 400
    if not EMAIL_RE.match(email):
        return jsonify({"error": "Please provide a valid email address."}), 400
    if not PHONE_RE.match(phone):
        return jsonify({"error": "Please provide a valid phone number."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        full_name=full_name[:120],
        email=email[:180],
        phone=phone[:30],
        password_hash=hash_password(password),
    )
    db.session.add(user)
    db.session.commit()

    ttl = int(current_app.config["CUSTOMER_TOKEN_TTL"].total_seconds())
    token = create_token(user.id, "customer", ttl, {"email": user.email})
    return jsonify({"token": token, "user": user.to_dict()}), 201


@auth_bp.post("/login")
@limiter.limit("30 per 15 minutes")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    user = User.query.filter_by(email=email).first()
    if not user or not verify_password(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401
    if not user.is_active:
        return jsonify({"error": "This account has been deactivated."}), 403

    ttl = int(current_app.config["CUSTOMER_TOKEN_TTL"].total_seconds())
    token = create_token(user.id, "customer", ttl, {"email": user.email})
    return jsonify({"token": token, "user": user.to_dict()}), 200


@auth_bp.post("/logout")
def logout():
    # Stateless signed bearer tokens; client discards token.
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.post("/forgot-password")
@limiter.limit("10 per hour")
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    user = User.query.filter_by(email=email).first()
    response_payload = {
        "message": "If an account exists for that email, a password reset link/token has been prepared."
    }
    if user:
        raw_token = secrets.token_urlsafe(24)
        user.reset_token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(minutes=30)
        db.session.commit()
        if os.environ.get("FLASK_ENV", "development") == "development" or current_app.config.get("TESTING"):
            response_payload["dev_reset_token"] = raw_token
            response_payload["note"] = "Development mode only: configure SMTP/email provider to send reset links in production."
    return jsonify(response_payload), 200


@auth_bp.post("/reset-password")
@limiter.limit("15 per hour")
def reset_password():
    data = request.get_json(silent=True) or {}
    token = (data.get("token") or "").strip()
    new_password = data.get("new_password") or ""

    if not token or len(new_password) < 8:
        return jsonify({"error": "Valid reset token and new password (8+ chars) are required."}), 400

    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    user = User.query.filter_by(reset_token_hash=token_hash).first()
    if not user or not user.reset_token_expires_at:
        return jsonify({"error": "Invalid or expired reset token."}), 400

    expires = user.reset_token_expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        return jsonify({"error": "Reset token has expired. Please request a new one."}), 400

    user.password_hash = hash_password(new_password)
    user.reset_token_hash = None
    user.reset_token_expires_at = None
    db.session.commit()
    return jsonify({"message": "Password reset successfully. You may now sign in."}), 200


@auth_bp.get("/me")
@customer_required
def get_me():
    addresses = Address.query.filter_by(user_id=g.current_user.id).order_by(Address.is_default.desc(), Address.id.desc()).all()
    return jsonify({
        "user": g.current_user.to_dict(),
        "addresses": [a.to_dict() for a in addresses],
    }), 200


@auth_bp.patch("/me")
@customer_required
def update_me():
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    phone = (data.get("phone") or "").strip()

    if full_name:
        if len(full_name) < 2:
            return jsonify({"error": "Full name must be at least 2 characters."}), 400
        g.current_user.full_name = full_name[:120]
    if phone:
        if not PHONE_RE.match(phone):
            return jsonify({"error": "Invalid phone number."}), 400
        g.current_user.phone = phone[:30]

    db.session.commit()
    return jsonify({"user": g.current_user.to_dict()}), 200


@auth_bp.get("/addresses")
@customer_required
def list_addresses():
    addresses = Address.query.filter_by(user_id=g.current_user.id).order_by(Address.is_default.desc(), Address.id.desc()).all()
    return jsonify({"addresses": [a.to_dict() for a in addresses]}), 200


@auth_bp.post("/addresses")
@customer_required
def add_address():
    data = request.get_json(silent=True) or {}
    label = (data.get("label") or "Home").strip()
    recipient_name = (data.get("recipient_name") or g.current_user.full_name).strip()
    phone = (data.get("phone") or g.current_user.phone).strip()
    street_address = (data.get("street_address") or "").strip()
    landmark = (data.get("landmark") or "").strip()
    city = (data.get("city") or "").strip()
    postal_code = (data.get("postal_code") or "").strip()
    is_default = bool(data.get("is_default", False))

    if len(street_address) < 5:
        return jsonify({"error": "Street address must be at least 5 characters."}), 400
    if not PHONE_RE.match(phone):
        return jsonify({"error": "Valid phone number is required."}), 400

    if is_default:
        Address.query.filter_by(user_id=g.current_user.id).update({"is_default": False})

    addr = Address(
        user_id=g.current_user.id,
        label=label[:50],
        recipient_name=recipient_name[:120],
        phone=phone[:30],
        street_address=street_address[:300],
        landmark=landmark[:160],
        city=city[:100],
        postal_code=postal_code[:20],
        is_default=is_default,
    )
    db.session.add(addr)
    db.session.commit()
    return jsonify({"address": addr.to_dict()}), 201


@auth_bp.delete("/addresses/<int:address_id>")
@customer_required
def delete_address(address_id):
    addr = Address.query.filter_by(id=address_id, user_id=g.current_user.id).first()
    if not addr:
        return jsonify({"error": "Address not found."}), 404
    db.session.delete(addr)
    db.session.commit()
    return jsonify({"message": "Address removed."}), 200
