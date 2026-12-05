import base64
import hashlib
import hmac
import json
import time
from functools import wraps
from flask import current_app, g, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from models import User, Admin


def hash_password(password: str) -> str:
    return generate_password_hash(password, method="scrypt")


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_token(subject_id: int, subject_type: str, ttl_seconds: int, extra: dict | None = None) -> str:
    secret = (
        current_app.config["ADMIN_TOKEN_SECRET"]
        if subject_type == "admin"
        else current_app.config["SECRET_KEY"]
    )
    now = int(time.time())
    payload = {
        "sub": subject_id,
        "typ": subject_type,
        "iat": now,
        "exp": now + ttl_seconds,
    }
    if extra:
        payload.update(extra)
    header_b64 = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(sig)}"


def decode_token(token: str, expected_type: str) -> dict | None:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header_b64, payload_b64, sig_b64 = parts
        secret = (
            current_app.config["ADMIN_TOKEN_SECRET"]
            if expected_type == "admin"
            else current_app.config["SECRET_KEY"]
        )
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if payload.get("typ") != expected_type:
            return None
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def _extract_bearer_token() -> str | None:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    return None


def get_optional_customer() -> User | None:
    token = _extract_bearer_token()
    if not token:
        return None
    payload = decode_token(token, "customer")
    if not payload:
        return None
    user = User.query.get(payload.get("sub"))
    if user and user.is_active:
        return user
    return None


def customer_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = _extract_bearer_token()
        if not token:
            return jsonify({"error": "Authentication required."}), 401
        payload = decode_token(token, "customer")
        if not payload:
            return jsonify({"error": "Invalid or expired session token."}), 401
        user = User.query.get(payload.get("sub"))
        if not user or not user.is_active:
            return jsonify({"error": "Customer account not found or inactive."}), 401
        g.current_user = user
        return fn(*args, **kwargs)
    return wrapper


def admin_required(roles=None):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            token = _extract_bearer_token()
            if not token:
                return jsonify({"error": "Admin authentication required."}), 401
            payload = decode_token(token, "admin")
            if not payload:
                return jsonify({"error": "Invalid or expired admin token."}), 401
            admin = Admin.query.get(payload.get("sub"))
            if not admin or not admin.is_active:
                return jsonify({"error": "Admin account not found or inactive."}), 401
            if roles and admin.role not in roles:
                return jsonify({"error": "Insufficient admin permissions."}), 403
            g.current_admin = admin
            return fn(*args, **kwargs)
        return wrapper
    return decorator
