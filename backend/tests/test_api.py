import json
import os
import sys
import pytest
from sqlalchemy import inspect

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from extensions import db
from models import Admin, Category, FoodItem, FoodVariant, Order, RestaurantSettings
from auth import hash_password
from seed import seed_database
from config import normalize_database_url
from sqlalchemy.engine import URL
from init_db import initialize_database


def test_postgres_database_url_normalization():
    assert normalize_database_url("postgres://db.example/habibi") == (
        "postgresql+psycopg2://db.example/habibi"
    )
    assert normalize_database_url("postgresql://db.example/habibi") == (
        "postgresql+psycopg2://db.example/habibi"
    )
    explicit = "postgresql+psycopg2://db.example/habibi"
    assert normalize_database_url(explicit) == explicit


def test_app_initializes_with_postgres_engine_without_connecting():
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": URL.create("postgresql+psycopg2", database="habibi"),
        "SECRET_KEY": "test-customer-secret-key",
        "ADMIN_TOKEN_SECRET": "test-admin-secret-key",
    })
    with app.app_context():
        assert db.engine.dialect.name == "postgresql"


def test_initialize_database_creates_missing_tables_and_preserves_existing_rows(tmp_path):
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": f"sqlite:///{tmp_path / 'init-test.db'}",
        "UPLOAD_FOLDER": str(tmp_path / "uploads"),
        "SECRET_KEY": "test-customer-secret-key",
        "ADMIN_TOKEN_SECRET": "test-admin-secret-key",
    })
    with app.app_context():
        Category.__table__.create(db.engine)
        db.session.add(Category(name="Existing Category", slug="existing-category"))
        db.session.commit()

    initialize_database(app)

    with app.app_context():
        assert Category.query.filter_by(slug="existing-category").one().name == "Existing Category"
        assert set(db.metadata.tables).issubset(set(inspect(db.engine).get_table_names()))
        db.session.remove()
        db.drop_all()


def test_uploaded_image_route_serves_files_from_configured_upload_folder(tmp_path):
    upload_folder = tmp_path / "persistent-uploads"
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": f"sqlite:///{tmp_path / 'uploads-test.db'}",
        "UPLOAD_FOLDER": str(upload_folder),
        "SECRET_KEY": "test-customer-secret-key",
        "ADMIN_TOKEN_SECRET": "test-admin-secret-key",
    })
    upload_folder.mkdir(exist_ok=True)
    (upload_folder / "dish.webp").write_bytes(b"test-image")

    response = app.test_client().get("/static/uploads/dish.webp")

    assert response.status_code == 200
    assert response.data == b"test-image"


@pytest.fixture
def client(tmp_path):
    db_file = tmp_path / "test_habibi.db"
    os.environ["INITIAL_ADMIN_PASSWORD"] = "TestAdmin#2026"
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_file}",
        "SECRET_KEY": "test-customer-secret-key",
        "ADMIN_TOKEN_SECRET": "test-admin-secret-key",
        "RATELIMIT_ENABLED": False,
    })
    with app.app_context():
        db.create_all()
        seed_database(silent=True)
        yield app.test_client()
        db.session.remove()
        db.drop_all()


def test_menu_and_categories_loaded(client):
    res = client.get("/api/categories")
    assert res.status_code == 200
    cats = res.get_json()["categories"]
    names = {c["name"] for c in cats}
    assert {"Soups", "Biryani", "Mandi", "Non-Veg Starters", "Fish and Seafood", "Special Dishes"}.issubset(names)

    menu_res = client.get("/api/menu")
    assert menu_res.status_code == 200
    items = menu_res.get_json()["items"]
    assert len(items) >= 50
    # Verify overlapping photo 2 & photo 3 entries are flagged for verification instead of blindly merged
    flagged = [i for i in items if i["needs_admin_verification"]]
    assert len(flagged) >= 8


def test_menu_search_filter_and_sort(client):
    res = client.get("/api/menu?category=mandi&search=Mutton&sort=price_asc")
    assert res.status_code == 200
    items = res.get_json()["items"]
    assert len(items) >= 4
    prices = [i["min_price"] for i in items]
    assert prices == sorted(prices)

    veg_res = client.get("/api/menu?veg=true")
    assert veg_res.status_code == 200
    veg_items = veg_res.get_json()["items"]
    assert any("Paneer Mandi" in i["name"] for i in veg_items)


def test_customer_auth_cart_and_checkout_transaction(client):
    # 1. Register
    reg = client.post("/api/auth/register", json={
        "full_name": "Zaid Tariq",
        "email": "zaid@example.com",
        "phone": "+919876543210",
        "password": "StrongPassword123!",
    })
    assert reg.status_code == 201
    token = reg.get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Fetch Mutton Juicy Mandi & add Family Pack to cart
    menu = client.get("/api/menu?search=Mutton%20Juicy%20Mandi").get_json()["items"]
    dish = menu[0]
    family_variant = next(v for v in dish["variants"] if v["size_label"] == "Family Pack")
    assert family_variant["price"] == 649.0

    add_res = client.post("/api/cart/items", headers=headers, json={
        "food_item_id": dish["id"],
        "variant_id": family_variant["id"],
        "quantity": 2,
    })
    assert add_res.status_code == 200
    cart_data = add_res.get_json()
    assert cart_data["item_count"] == 2
    assert cart_data["summary"]["subtotal"] == 1298.0
    # No delivery charge
    # 5% tax on 1298 = 64.90 -> total 1362.90
    assert cart_data["summary"]["tax_amount"] == 64.9
    assert cart_data["summary"]["total"] == 1362.9

    # 3. Switch pack size in persisted cart & verify recalculation
    cart_item_id = cart_data["items"][0]["id"]
    jumbo_variant = next(v for v in dish["variants"] if v["size_label"] == "Jumbo")
    upd_cart = client.patch(f"/api/cart/items/{cart_item_id}", headers=headers, json={
        "variant_id": jumbo_variant["id"],
        "quantity": 1,
    })
    assert upd_cart.status_code == 200
    assert upd_cart.get_json()["items"][0]["size_label"] == "Jumbo"

    # Switch back to Family Pack qty 2 for deterministic checkout math
    client.patch(f"/api/cart/items/{cart_item_id}", headers=headers, json={
        "variant_id": family_variant["id"],
        "quantity": 2,
    })

    # 4. Checkout with idempotency key
    order_payload = {
        "customer_name": "Zaid Tariq",
        "customer_phone": "+919876543210",
        "order_type": "takeaway",
        "pickup_instructions": "Call at pickup desk",
        "preferred_pickup_time": "20:30",
        "payment_method": "pay_at_restaurant",
        "idempotency_key": "idem-test-001",
    }
    ord_res = client.post("/api/orders", headers=headers, json=order_payload)
    assert ord_res.status_code == 201
    order = ord_res.get_json()["order"]
    assert order["order_number"].startswith("HBM-")
    assert order["total_amount"] == 1362.9
    assert order["status"] == "Order Placed"

    # Duplicate idempotency key should not create a second order
    dup_res = client.post("/api/orders", headers=headers, json=order_payload)
    assert dup_res.status_code == 200
    assert dup_res.get_json()["duplicate_prevented"] is True
    assert dup_res.get_json()["order"]["id"] == order["id"]

    # Cart should be cleared
    assert client.get("/api/cart", headers=headers).get_json()["item_count"] == 0

    # Tracking works
    trk = client.get(f"/api/orders/track/{order['order_number']}", headers=headers)
    assert trk.status_code == 200
    assert trk.get_json()["order"]["order_number"] == order["order_number"]


def test_delivery_cod_and_payment_verification_rejected(client):
    menu = client.get("/api/menu?search=Mutton%20Juicy%20Mandi").get_json()["items"]
    dish = menu[0]
    family_variant = next(v for v in dish["variants"] if v["size_label"] == "Family Pack")

    order_res = client.post("/api/orders", json={
        "customer_name": "Aisha Khan",
        "customer_phone": "9876543210",
        "order_type": "delivery",
        "delivery_address": "12 Crescent Road, Banjara Hills",
        "landmark": "Near Central Mosque",
        "delivery_instructions": "Call before arrival",
        "payment_method": "cod",
        "idempotency_key": "delivery-cod-test",
        "items": [{"food_item_id": dish["id"], "variant_id": family_variant["id"], "quantity": 1}],
    })
    assert order_res.status_code == 201
    order = order_res.get_json()["order"]
    assert order["order_type"] == "delivery"
    assert order["delivery_address"]
    assert order["delivery_fee"] == 40.0
    assert order["payment_method"] == "cod"

    verify_res = client.post("/api/payments/razorpay/verify", json={
        "order_number": order["order_number"],
        "razorpay_order_id": "order_test",
        "razorpay_payment_id": "pay_test",
        "razorpay_signature": "invalid",
    })
    assert verify_res.status_code == 400


def test_invalid_inputs_rejected(client):
    # Dine-in requires a table number
    res = client.post("/api/orders", json={
        "customer_name": "Ali",
        "customer_phone": "9988776655",
        "order_type": "dine_in",
        "table_number": "",
        "payment_method": "pay_at_restaurant",
        "items": [{"food_item_id": 1, "variant_id": 1, "quantity": 1}],
    })
    assert res.status_code == 400

    # Customer token cannot access admin endpoints
    reg = client.post("/api/auth/register", json={
        "full_name": "User One",
        "email": "u1@example.com",
        "phone": "9988776655",
        "password": "Password123!",
    })
    cust_token = reg.get_json()["token"]
    adm_res = client.get("/api/admin/dashboard", headers={"Authorization": f"Bearer {cust_token}"})
    assert adm_res.status_code == 401


def test_reservations_duplicate_and_admin_workflow(client):
    from datetime import date, timedelta
    tomorrow = (date.today() + timedelta(days=1)).isoformat()

    r1 = client.post("/api/reservations", json={
        "customer_name": "Sana Begum",
        "customer_phone": "9123456789",
        "reservation_date": tomorrow,
        "reservation_time": "20:00",
        "guests_count": 6,
        "special_requests": "Family booth",
    })
    assert r1.status_code == 201
    code = r1.get_json()["reservation"]["reservation_code"]

    # Duplicate slot for same phone rejected
    r2 = client.post("/api/reservations", json={
        "customer_name": "Sana Begum",
        "customer_phone": "9123456789",
        "reservation_date": tomorrow,
        "reservation_time": "20:00",
        "guests_count": 4,
    })
    assert r2.status_code == 409

    # Admin login & approve reservation + edit dish + update order status
    adm_login = client.post("/api/admin/login", json={
        "identifier": "habibi_admin",
        "password": "TestAdmin#2026",
    })
    assert adm_login.status_code == 200
    adm_headers = {"Authorization": f"Bearer {adm_login.get_json()['token']}"}

    dash = client.get("/api/admin/dashboard", headers=adm_headers)
    assert dash.status_code == 200

    res_list = client.get("/api/admin/reservations", headers=adm_headers).get_json()["reservations"]
    target = next(r for r in res_list if r["reservation_code"] == code)
    upd = client.patch(f"/api/admin/reservations/{target['id']}", headers=adm_headers, json={
        "status": "Approved",
        "admin_notes": "Corner Majlis table reserved",
    })
    assert upd.status_code == 200
    assert upd.get_json()["reservation"]["status"] == "Approved"

    # Admin creates a new dish
    cats = client.get("/api/admin/categories", headers=adm_headers).get_json()["categories"]
    cat_id = cats[0]["id"]
    new_food = client.post("/api/admin/food", headers=adm_headers, json={
        "category_id": cat_id,
        "name": "Royal Kunafa Dessert",
        "description": "Warm crispy kataifi pastry with sweet cream and pistachios.",
        "is_veg": True,
        "variants": [{"size_label": "Standard", "price": 249}],
    })
    assert new_food.status_code == 201
    assert new_food.get_json()["item"]["name"] == "Royal Kunafa Dessert"

    # Admin rejects invalid image upload
    bad_upload = client.post(
        "/api/admin/upload",
        headers=adm_headers,
        data={"file": (open(__file__, "rb"), "malicious.png")},
        content_type="multipart/form-data",
    )
    assert bad_upload.status_code == 400


def test_forgot_reset_password_and_contact(client):
    client.post("/api/auth/register", json={
        "full_name": "Nadia Hasan",
        "email": "nadia@example.com",
        "phone": "9876543210",
        "password": "OldPassword123",
    })
    forgot = client.post("/api/auth/forgot-password", json={"email": "nadia@example.com"})
    assert forgot.status_code == 200
    reset_token = forgot.get_json()["dev_reset_token"]

    reset = client.post("/api/auth/reset-password", json={
        "token": reset_token,
        "new_password": "NewPassword456",
    })
    assert reset.status_code == 200

    bad_login = client.post("/api/auth/login", json={"email": "nadia@example.com", "password": "OldPassword123"})
    assert bad_login.status_code == 401
    good_login = client.post("/api/auth/login", json={"email": "nadia@example.com", "password": "NewPassword456"})
    assert good_login.status_code == 200

    contact = client.post("/api/contact", json={
        "name": "Nadia Hasan",
        "email": "nadia@example.com",
        "phone": "9876543210",
        "subject": "Family Event Catering",
        "message": "Looking to book a Jumbo Mandi platter for 25 guests.",
    })
    assert contact.status_code == 201
