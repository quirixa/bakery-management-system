"""
POS (Point-of-Sale) Route
Full-screen quick-order terminal — optimised for front-counter staff
"""
from flask import Blueprint, render_template
from backend.models.database import get_db
from backend.routes.auth import login_required

pos_bp = Blueprint('pos', __name__)

@pos_bp.route('/pos')
@login_required
def index():
    db = get_db()

    # Products grouped by category for the tile grid
    products = db.execute(
        "SELECT * FROM products WHERE is_available=1 ORDER BY category, name"
    ).fetchall()

    # Group into dict  { category: [products] }
    from collections import defaultdict
    grouped = defaultdict(list)
    for p in products:
        grouped[p['category']].append(dict(p))

    # Recent completed orders (last 20) for the receipt sidebar
    recent = db.execute(
        """SELECT o.*, GROUP_CONCAT(oi.product_name || ' x' || oi.quantity, ', ') as items_summary
           FROM orders o
           LEFT JOIN order_items oi ON o.id = oi.order_id
           GROUP BY o.id
           ORDER BY o.created_at DESC LIMIT 20"""
    ).fetchall()

    db.close()

    return render_template('pos.html',
        grouped=dict(grouped),
        recent_orders=recent,
        page_name='pos'
    )
