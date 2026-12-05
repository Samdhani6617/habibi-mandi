import os
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from config import Config
from extensions import db, limiter
from routes.public import public_bp
from routes.auth_routes import auth_bp
from routes.cart import cart_bp
from routes.orders import orders_bp
from routes.reservations import reservations_bp
from routes.admin import admin_bp


def create_app(test_config=None):
    app = Flask(__name__, static_folder="static", static_url_path="/static")
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    os.makedirs(os.path.join(app.static_folder, "images"), exist_ok=True)

    db.init_app(app)
    limiter.init_app(app)
    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=False,
    )

    app.register_blueprint(public_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(cart_bp)
    app.register_blueprint(orders_bp)
    app.register_blueprint(reservations_bp)
    app.register_blueprint(admin_bp)

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Endpoint or resource not found."}), 404

    @app.errorhandler(413)
    def file_too_large(_err):
        return jsonify({"error": "Uploaded file exceeds maximum allowed size (5MB)."}), 413

    @app.errorhandler(429)
    def rate_limited(_err):
        return jsonify({"error": "Too many requests. Please slow down and try again shortly."}), 429

    @app.errorhandler(500)
    def internal_error(_err):
        return jsonify({"error": "An unexpected server error occurred."}), 500

    @app.get("/static/uploads/<path:filename>")
    def serve_uploaded_file(filename):
        return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

    # Serve frontend build if present in production
    dist_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
    if os.path.isdir(dist_dir):
        @app.get("/")
        def serve_index():
            return send_from_directory(dist_dir, "index.html")

        @app.get("/<path:path>")
        def serve_spa(path):
            target = os.path.join(dist_dir, path)
            if os.path.isfile(target):
                return send_from_directory(dist_dir, path)
            return send_from_directory(dist_dir, "index.html")

    return app


app = create_app()

if __name__ == "__main__":
    with app.app_context():
        db.create_all()
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_ENV", "development") == "development"
    app.run(host="0.0.0.0", port=port, debug=debug)
