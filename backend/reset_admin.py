from app import create_app
from extensions import db
from models import Admin
from auth import hash_password

app = create_app()

with app.app_context():
    email = "shaiksamdhani6617@gmail.com"
    new_password = input("Enter your new private admin password: ")

    admin = Admin.query.order_by(Admin.id).first()

    if not admin:
        print("No admin account found.")
    else:
        admin.email = email
        admin.password_hash = hash_password(new_password)
        admin.is_active = True
        db.session.commit()

        print("Admin credentials updated successfully!")
        print("Email:", admin.email)
        print("Username:", admin.username)
        print("Role:", admin.role)
