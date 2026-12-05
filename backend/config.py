import os
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
ROOT_DIR = os.path.abspath(os.path.join(BASE_DIR, ".."))

load_dotenv(os.path.join(ROOT_DIR, ".env"))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def normalize_database_url(value):
    if value.startswith("postgres://"):
        return value.replace("postgres://", "postgresql+psycopg2://", 1)
    if value.startswith("postgresql://"):
        return value.replace("postgresql://", "postgresql+psycopg2://", 1)
    return value


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY") or os.urandom(32).hex()
    ADMIN_TOKEN_SECRET = os.environ.get("ADMIN_TOKEN_SECRET") or (SECRET_KEY + "_admin")

    _raw_db = os.environ.get("DATABASE_URL", "").strip()
    if os.environ.get("FLASK_ENV", "development").strip().lower() == "production" and not _raw_db:
        raise RuntimeError("DATABASE_URL must be configured when FLASK_ENV=production.")
    SQLALCHEMY_DATABASE_URI = normalize_database_url(_raw_db) if _raw_db else (
        f"sqlite:///{os.path.join(BASE_DIR, 'habibi_mandi.db')}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }

    CORS_ORIGINS = [
        o.strip().rstrip("/")
        for o in os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if o.strip().rstrip("/")
    ]

    STORAGE_BACKEND = os.environ.get("STORAGE_BACKEND", "local")
    _upload_folder = os.path.expanduser(os.environ.get("UPLOAD_FOLDER", "static/uploads").strip())
    UPLOAD_FOLDER = os.path.abspath(
        _upload_folder if os.path.isabs(_upload_folder) else os.path.join(BASE_DIR, _upload_folder)
    )
    MAX_CONTENT_LENGTH = int(os.environ.get("MAX_CONTENT_LENGTH_MB", "5")) * 1024 * 1024
    ALLOWED_IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}

    CUSTOMER_TOKEN_TTL = timedelta(days=7)
    ADMIN_TOKEN_TTL = timedelta(hours=12)

    PAYMENT_MODE = os.environ.get("PAYMENT_MODE", "test")
    PAYMENT_PROVIDER = os.environ.get("PAYMENT_PROVIDER", "razorpay")
    PAYMENT_KEY_ID = os.environ.get("PAYMENT_KEY_ID", "")
    PAYMENT_KEY_SECRET = os.environ.get("PAYMENT_KEY_SECRET", "")
    PAYMENT_WEBHOOK_SECRET = os.environ.get("PAYMENT_WEBHOOK_SECRET", "")

    CLOUDINARY_CLOUD_NAME = os.environ.get("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY = os.environ.get("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET = os.environ.get("CLOUDINARY_API_SECRET", "")

    CURRENCY_CODE = os.environ.get("CURRENCY_CODE", "INR")
    CURRENCY_SYMBOL = os.environ.get("CURRENCY_SYMBOL", "₹")
