"""
API Routes - JSON endpoints for frontend AJAX
"""
from flask import Blueprint, jsonify
from backend.models.database import get_db
from backend.routes.auth import login_required

api_bp = Blueprint('api', __name__, url_prefix='/api')

@api_bp.route('/low-stock')
@login_required
def low_stock():
    db = get_db()
    items = db.execute(
        "SELECT name, quantity, low_stock_threshold, unit FROM ingredients WHERE quantity <= low_stock_threshold"
    ).fetchall()
    db.close()
    return jsonify([dict(i) for i in items])

@api_bp.route('/products')
@login_required
def products():
    db = get_db()
    products = db.execute("SELECT * FROM products WHERE is_available=1 ORDER BY category, name").fetchall()
    db.close()
    return jsonify([dict(p) for p in products])

@api_bp.route('/dashboard-stats')
@login_required
def dashboard_stats():
    from datetime import datetime
    db = get_db()
    today = datetime.now().strftime('%Y-%m-%d')
    revenue = db.execute(
        "SELECT COALESCE(SUM(total_price), 0) as rev FROM orders WHERE DATE(created_at)=? AND status='completed'",
        (today,)
    ).fetchone()['rev']
    pending = db.execute("SELECT COUNT(*) as cnt FROM orders WHERE status='pending'").fetchone()['cnt']
    low_stock = db.execute("SELECT COUNT(*) as cnt FROM ingredients WHERE quantity <= low_stock_threshold").fetchone()['cnt']
    db.close()
    return jsonify({'revenue': revenue, 'pending': pending, 'low_stock': low_stock})
