"""
Dashboard Routes - Overview & Stats
"""
from flask import Blueprint, render_template, session, redirect, url_for
from backend.models.database import get_db
from backend.routes.auth import login_required
from datetime import datetime, timedelta

dashboard_bp = Blueprint('dashboard', __name__)

@dashboard_bp.route('/dashboard')
@login_required
def index():
    db = get_db()
    today = datetime.now().strftime('%Y-%m-%d')
    
    # Today's revenue (completed orders only)
    revenue_row = db.execute(
        "SELECT COALESCE(SUM(total_price), 0) as rev FROM orders WHERE DATE(created_at)=? AND status='completed'",
        (today,)
    ).fetchone()
    
    # Today's order count
    orders_today = db.execute(
        "SELECT COUNT(*) as cnt FROM orders WHERE DATE(created_at)=?", (today,)
    ).fetchone()
    
    # Pending orders
    pending = db.execute(
        "SELECT COUNT(*) as cnt FROM orders WHERE status='pending'"
    ).fetchone()
    
    # Low stock alerts
    low_stock = db.execute(
        "SELECT * FROM ingredients WHERE quantity <= low_stock_threshold ORDER BY (quantity/low_stock_threshold) ASC"
    ).fetchall()
    
    # Last 7 days revenue for chart
    chart_data = []
    for i in range(6, -1, -1):
        day = (datetime.now() - timedelta(days=i)).strftime('%Y-%m-%d')
        label = (datetime.now() - timedelta(days=i)).strftime('%a')
        row = db.execute(
            "SELECT COALESCE(SUM(total_price), 0) as rev, COUNT(*) as cnt FROM orders WHERE DATE(created_at)=? AND status='completed'",
            (day,)
        ).fetchone()
        chart_data.append({'label': label, 'revenue': round(row['rev'], 2), 'orders': row['cnt']})
    
    # Top products (last 30 days)
    top_products = db.execute(
        """SELECT product_name, SUM(quantity) as total_sold, SUM(subtotal) as total_revenue
           FROM order_items oi
           JOIN orders o ON oi.order_id = o.id
           WHERE o.status='completed' AND DATE(o.created_at) >= DATE('now', '-30 days')
           GROUP BY product_name ORDER BY total_sold DESC LIMIT 5"""
    ).fetchall()
    
    # Recent orders
    recent_orders = db.execute(
        "SELECT * FROM orders ORDER BY created_at DESC LIMIT 8"
    ).fetchall()
    
    # Category breakdown
    category_data = db.execute(
        """SELECT p.category, SUM(oi.subtotal) as revenue
           FROM order_items oi
           JOIN orders o ON oi.order_id = o.id
           JOIN products p ON oi.product_id = p.id
           WHERE o.status='completed' AND DATE(o.created_at) >= DATE('now', '-30 days')
           GROUP BY p.category"""
    ).fetchall()
    
    db.close()
    
    return render_template('dashboard.html',
        daily_revenue=round(revenue_row['rev'], 2),
        orders_today=orders_today['cnt'],
        pending_count=pending['cnt'],
        low_stock=low_stock,
        chart_data=chart_data,
        top_products=top_products,
        recent_orders=recent_orders,
        category_data=category_data,
        page='dashboard'
    )
