"""
Bakery Management System - Main Application Entry Point
"""
from flask import Flask, redirect, url_for
from backend.models.database import init_db
from backend.routes.auth import auth_bp
from backend.routes.dashboard import dashboard_bp
from backend.routes.orders import orders_bp
from backend.routes.inventory import inventory_bp
from backend.routes.products import products_bp
from backend.routes.api import api_bp
from backend.routes.pos import pos_bp
import os

def create_app():
    app = Flask(
        __name__,
        template_folder='frontend/templates',
        static_folder='frontend/static'
    )
    
    # Secret key for sessions
    app.secret_key = os.environ.get('SECRET_KEY', 'bakery-secret-key-2024-change-in-production')
    
    # Register blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(orders_bp)
    app.register_blueprint(inventory_bp)
    app.register_blueprint(products_bp)
    app.register_blueprint(api_bp)
    app.register_blueprint(pos_bp)
    
    # Root redirect
    @app.route('/')
    def index():
        return redirect(url_for('dashboard.index'))
    
    # Initialize database on first run
    with app.app_context():
        init_db()
    
    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, port=5000)
