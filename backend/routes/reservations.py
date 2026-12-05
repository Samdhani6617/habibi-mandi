import re
import secrets
from datetime import date, datetime
from flask import Blueprint, g, jsonify, request
from extensions import db, limiter
from models import Reservation, RestaurantSettings
from auth import customer_required, get_optional_customer

reservations_bp = Blueprint("reservations", __name__, url_prefix="/api/reservations")

PHONE_RE = re.compile(r"^[0-9+\-\s()]{7,20}$")
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


@reservations_bp.post("")
@limiter.limit("20 per hour")
def create_reservation():
    data = request.get_json(silent=True) or {}
    user = get_optional_customer()
    settings = RestaurantSettings.query.get(1)

    if settings and not settings.reservations_open:
        return jsonify({"error": "Table reservations are currently closed."}), 400

    customer_name = (data.get("customer_name") or (user.full_name if user else "")).strip()
    customer_phone = (data.get("customer_phone") or (user.phone if user else "")).strip()
    date_str = (data.get("reservation_date") or "").strip()
    time_str = (data.get("reservation_time") or "").strip()
    special_requests = (data.get("special_requests") or "").strip()

    try:
        guests_count = int(data.get("guests_count", 0))
    except (TypeError, ValueError):
        guests_count = 0

    if len(customer_name) < 2:
        return jsonify({"error": "Customer name is required."}), 400
    if not PHONE_RE.match(customer_phone):
        return jsonify({"error": "Valid phone number is required."}), 400
    if not (1 <= guests_count <= 50):
        return jsonify({"error": "Number of guests must be between 1 and 50."}), 400
    if not TIME_RE.match(time_str):
        return jsonify({"error": "Reservation time must be in HH:MM (24-hour) format."}), 400

    try:
        res_date = datetime.strptime(date_str, "%Y-%m-%d").date()
    except ValueError:
        return jsonify({"error": "Reservation date must be in YYYY-MM-DD format."}), 400

    if res_date < date.today():
        return jsonify({"error": "Reservation date cannot be in the past."}), 400

    # Prevent duplicate active bookings for the same phone + date + time
    duplicate = Reservation.query.filter(
        Reservation.customer_phone == customer_phone,
        Reservation.reservation_date == res_date,
        Reservation.reservation_time == time_str,
        Reservation.status.in_(["Pending", "Approved", "Modified"]),
    ).first()
    if duplicate:
        return jsonify({
            "error": f"You already have a reservation ({duplicate.reservation_code}) for this date and time."
        }), 409

    # Check slot capacity
    max_guests = settings.max_guests_per_slot if settings else 40
    existing_slot_guests = (
        db.session.query(db.func.coalesce(db.func.sum(Reservation.guests_count), 0))
        .filter(
            Reservation.reservation_date == res_date,
            Reservation.reservation_time == time_str,
            Reservation.status.in_(["Pending", "Approved", "Modified"]),
        )
        .scalar()
    )
    if (existing_slot_guests or 0) + guests_count > max_guests:
        return jsonify({
            "error": "Selected time slot is at capacity for that party size. Please try an adjacent time."
        }), 409

    code = f"RES-{secrets.token_hex(3).upper()}"
    while Reservation.query.filter_by(reservation_code=code).first():
        code = f"RES-{secrets.token_hex(3).upper()}"

    reservation = Reservation(
        reservation_code=code,
        user_id=user.id if user else None,
        customer_name=customer_name[:120],
        customer_phone=customer_phone[:30],
        reservation_date=res_date,
        reservation_time=time_str,
        guests_count=guests_count,
        special_requests=special_requests[:400],
        status="Pending",
    )
    db.session.add(reservation)
    db.session.commit()
    return jsonify({
        "reservation": reservation.to_dict(),
        "message": f"Reservation request {code} received! Our team will confirm shortly.",
    }), 201


@reservations_bp.get("")
@customer_required
def list_my_reservations():
    reservations = (
        Reservation.query.filter_by(user_id=g.current_user.id)
        .order_by(Reservation.reservation_date.desc(), Reservation.created_at.desc())
        .all()
    )
    return jsonify({"reservations": [r.to_dict() for r in reservations]}), 200


@reservations_bp.get("/lookup")
def lookup_reservation():
    code = (request.args.get("code") or "").strip().upper()
    phone = (request.args.get("phone") or "").strip()
    if not code or not phone:
        return jsonify({"error": "Reservation code and phone number are required."}), 400
    reservation = Reservation.query.filter_by(reservation_code=code).first()
    if not reservation or reservation.customer_phone[-6:] != phone[-6:]:
        return jsonify({"error": "Reservation not found for the supplied code and phone."}), 404
    return jsonify({"reservation": reservation.to_dict()}), 200
