"""
Orders Routes - CRUD + Status Management + CSV Export
"""
from flask import Blueprint, render_template, request, redirect, url_for, jsonify, make_response
from backend.models.database import get_db
from backend.routes.auth import login_required
from datetime import datetime
import csv
import io

orders_bp = Blueprint('orders', __name__)

def generate_order_number():
    """Generate a unique order number like ORD-20240315-001."""
    db = get_db()
    today = datetime.now().strftime('%Y%m%d')
    count = db.execute(
        "SELECT COUNT(*) as cnt FROM orders WHERE order_number LIKE ?",
        (f'ORD-{today}-%',)
    ).fetchone()['cnt']
    db.close()
    return f"ORD-{today}-{count+1:03d}"

def deduct_inventory(order_id):
    """Deduct ingredients from inventory when an order is completed."""
    db = get_db()
    items = db.execute(
        "SELECT product_id, quantity FROM order_items WHERE order_id=?", (order_id,)
    ).fetchall()
    
    for item in items:
        recipe = db.execute(
            "SELECT ingredient_id, quantity_needed FROM product_ingredients WHERE product_id=?",
            (item['product_id'],)
        ).fetchall()
        for r in recipe:
            needed = r['quantity_needed'] * item['quantity']
            db.execute(
                "UPDATE ingredients SET quantity = MAX(0, quantity - ?), updated_at=CURRENT_TIMESTAMP WHERE id=?",
                (needed, r['ingredient_id'])
            )
            # Log stock movement
            order = db.execute("SELECT order_number FROM orders WHERE id=?", (order_id,)).fetchone()
            db.execute(
                "INSERT INTO stock_movements (ingredient_id, movement_type, quantity, reference) VALUES (?, 'out', ?, ?)",
                (r['ingredient_id'], needed, order['order_number'] if order else 'unknown')
            )
    db.commit()
    db.close()

@orders_bp.route('/orders')
@login_required
def index():
    db = get_db()
    
    # Filters
    status = request.args.get('status', '')
    search = request.args.get('search', '')
    date_from = request.args.get('date_from', '')
    date_to = request.args.get('date_to', '')
    page = int(request.args.get('page', 1))
    per_page = 15
    
    query = "SELECT * FROM orders WHERE 1=1"
    params = []
    
    if status:
        query += " AND status=?"
        params.append(status)
    if search:
        query += " AND (order_number LIKE ? OR customer_name LIKE ?)"
        params.extend([f'%{search}%', f'%{search}%'])
    if date_from:
        query += " AND DATE(created_at) >= ?"
        params.append(date_from)
    if date_to:
        query += " AND DATE(created_at) <= ?"
        params.append(date_to)
    
    total = db.execute(query.replace("SELECT *", "SELECT COUNT(*) as cnt"), params).fetchone()['cnt']
    
    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
    params.extend([per_page, (page-1)*per_page])
    
    orders = db.execute(query, params).fetchall()
    products = db.execute("SELECT * FROM products WHERE is_available=1 ORDER BY category, name").fetchall()
    db.close()
    
    total_pages = (total + per_page - 1) // per_page
    
    return render_template('orders.html',
        orders=orders,
        products=products,
        page=page,
        total_pages=total_pages,
        total=total,
        filters={'status': status, 'search': search, 'date_from': date_from, 'date_to': date_to},
        page_name='orders'
    )

@orders_bp.route('/orders/new', methods=['POST'])
@login_required
def create():
    data = request.get_json()
    customer = data.get('customer_name', 'Walk-in').strip() or 'Walk-in'
    customer_phone = data.get('customer_phone', '').strip()
    notes = data.get('notes', '').strip()
    items = data.get('items', [])
    
    if not items:
        return jsonify({'error': 'No items in order'}), 400
    
    db = get_db()
    order_number = generate_order_number()
    
    total = sum(float(i['price']) * int(i['quantity']) for i in items)
    
    db.execute(
        "INSERT INTO orders (order_number, customer_name, customer_phone, notes, total_price) VALUES (?, ?, ?, ?, ?)",
        (order_number, customer, customer_phone, notes, round(total, 2))
    )
    order_id = db.execute("SELECT last_insert_rowid() as id").fetchone()['id']
    
    for item in items:
        subtotal = round(float(item['price']) * int(item['quantity']), 2)
        db.execute(
            "INSERT INTO order_items (order_id, product_id, product_name, product_price, quantity, subtotal) VALUES (?, ?, ?, ?, ?, ?)",
            (order_id, item['product_id'], item['name'], float(item['price']), int(item['quantity']), subtotal)
        )
    
    db.commit()
    db.close()
    
    return jsonify({'success': True, 'order_number': order_number, 'order_id': order_id})

@orders_bp.route('/orders/<int:order_id>/status', methods=['POST'])
@login_required
def update_status(order_id):
    new_status = request.form.get('status') or request.get_json().get('status')
    
    db = get_db()
    old = db.execute("SELECT status FROM orders WHERE id=?", (order_id,)).fetchone()
    if not old:
        db.close()
        return jsonify({'error': 'Order not found'}), 404
    
    db.execute(
        "UPDATE orders SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
        (new_status, order_id)
    )
    db.commit()
    db.close()
    
    # Deduct inventory when order is marked completed
    if new_status == 'completed' and old['status'] != 'completed':
        deduct_inventory(order_id)
    
    return jsonify({'success': True})

@orders_bp.route('/orders/<int:order_id>')
@login_required
def detail(order_id):
    db = get_db()
    order = db.execute("SELECT * FROM orders WHERE id=?", (order_id,)).fetchone()
    if not order:
        db.close()
        return redirect(url_for('orders.index'))
    items = db.execute("SELECT * FROM order_items WHERE order_id=?", (order_id,)).fetchall()
    db.close()
    return jsonify({
        'order': dict(order),
        'items': [dict(i) for i in items]
    })

@orders_bp.route('/orders/<int:order_id>/delete', methods=['POST'])
@login_required
def delete(order_id):
    db = get_db()
    db.execute("DELETE FROM orders WHERE id=?", (order_id,))
    db.commit()
    db.close()
    return jsonify({'success': True})

@orders_bp.route('/orders/export')
@login_required
def export_csv():
    db = get_db()
    status = request.args.get('status', '')
    date_from = request.args.get('date_from', '')
    date_to = request.args.get('date_to', '')
    
    query = "SELECT * FROM orders WHERE 1=1"
    params = []
    if status:
        query += " AND status=?"; params.append(status)
    if date_from:
        query += " AND DATE(created_at) >= ?"; params.append(date_from)
    if date_to:
        query += " AND DATE(created_at) <= ?"; params.append(date_to)
    query += " ORDER BY created_at DESC"
    
    orders = db.execute(query, params).fetchall()
    db.close()
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Order #', 'Customer', 'Phone', 'Status', 'Total', 'Notes', 'Created At'])
    for o in orders:
        writer.writerow([o['order_number'], o['customer_name'], o['customer_phone'],
                         o['status'], o['total_price'], o['notes'], o['created_at']])
    
    response = make_response(output.getvalue())
    response.headers['Content-Type'] = 'text/csv'
    response.headers['Content-Disposition'] = f'attachment; filename=orders_{datetime.now().strftime("%Y%m%d")}.csv'
    return response
