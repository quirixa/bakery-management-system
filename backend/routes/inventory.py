"""
Inventory Routes - Ingredients CRUD + Stock Management
"""
from flask import Blueprint, render_template, request, jsonify, redirect, url_for
from backend.models.database import get_db
from backend.routes.auth import login_required
from datetime import datetime

inventory_bp = Blueprint('inventory', __name__)

@inventory_bp.route('/inventory')
@login_required
def index():
    db = get_db()
    search = request.args.get('search', '')
    
    if search:
        ingredients = db.execute(
            "SELECT * FROM ingredients WHERE name LIKE ? ORDER BY name",
            (f'%{search}%',)
        ).fetchall()
    else:
        ingredients = db.execute("SELECT * FROM ingredients ORDER BY name").fetchall()
    
    # Recent stock movements
    movements = db.execute(
        """SELECT sm.*, i.name as ingredient_name, i.unit
           FROM stock_movements sm JOIN ingredients i ON sm.ingredient_id=i.id
           ORDER BY sm.created_at DESC LIMIT 20"""
    ).fetchall()
    
    low_stock_count = db.execute(
        "SELECT COUNT(*) as cnt FROM ingredients WHERE quantity <= low_stock_threshold"
    ).fetchone()['cnt']
    
    db.close()
    return render_template('inventory.html',
        ingredients=ingredients,
        movements=movements,
        low_stock_count=low_stock_count,
        search=search,
        page_name='inventory'
    )

@inventory_bp.route('/inventory/add', methods=['POST'])
@login_required
def add():
    data = request.get_json()
    name = data.get('name', '').strip()
    unit = data.get('unit', 'kg')
    quantity = float(data.get('quantity', 0))
    threshold = float(data.get('low_stock_threshold', 1))
    cost = float(data.get('cost_per_unit', 0))
    supplier = data.get('supplier', '').strip()
    
    if not name:
        return jsonify({'error': 'Name is required'}), 400
    
    db = get_db()
    try:
        db.execute(
            "INSERT INTO ingredients (name, unit, quantity, low_stock_threshold, cost_per_unit, supplier) VALUES (?, ?, ?, ?, ?, ?)",
            (name, unit, quantity, threshold, cost, supplier)
        )
        db.commit()
        ing_id = db.execute("SELECT last_insert_rowid() as id").fetchone()['id']
        if quantity > 0:
            db.execute("INSERT INTO stock_movements (ingredient_id, movement_type, quantity, reference) VALUES (?, 'in', ?, 'Initial stock')", (ing_id, quantity))
            db.commit()
        db.close()
        return jsonify({'success': True})
    except Exception as e:
        db.close()
        return jsonify({'error': str(e)}), 400

@inventory_bp.route('/inventory/<int:ing_id>/edit', methods=['POST'])
@login_required
def edit(ing_id):
    data = request.get_json()
    db = get_db()
    db.execute(
        """UPDATE ingredients SET name=?, unit=?, quantity=?, low_stock_threshold=?,
           cost_per_unit=?, supplier=?, updated_at=CURRENT_TIMESTAMP WHERE id=?""",
        (data['name'], data['unit'], float(data['quantity']), float(data['low_stock_threshold']),
         float(data.get('cost_per_unit', 0)), data.get('supplier', ''), ing_id)
    )
    db.commit()
    db.close()
    return jsonify({'success': True})

@inventory_bp.route('/inventory/<int:ing_id>/restock', methods=['POST'])
@login_required
def restock(ing_id):
    data = request.get_json()
    amount = float(data.get('amount', 0))
    if amount <= 0:
        return jsonify({'error': 'Amount must be positive'}), 400
    
    db = get_db()
    db.execute(
        "UPDATE ingredients SET quantity = quantity + ?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
        (amount, ing_id)
    )
    db.execute(
        "INSERT INTO stock_movements (ingredient_id, movement_type, quantity, reference) VALUES (?, 'in', ?, 'Manual restock')",
        (ing_id, amount)
    )
    db.commit()
    new_qty = db.execute("SELECT quantity FROM ingredients WHERE id=?", (ing_id,)).fetchone()['quantity']
    db.close()
    return jsonify({'success': True, 'new_quantity': new_qty})

@inventory_bp.route('/inventory/<int:ing_id>/delete', methods=['POST'])
@login_required
def delete(ing_id):
    db = get_db()
    db.execute("DELETE FROM ingredients WHERE id=?", (ing_id,))
    db.commit()
    db.close()
    return jsonify({'success': True})

@inventory_bp.route('/inventory/<int:ing_id>')
@login_required
def get_one(ing_id):
    db = get_db()
    ing = db.execute("SELECT * FROM ingredients WHERE id=?", (ing_id,)).fetchone()
    db.close()
    if not ing:
        return jsonify({'error': 'Not found'}), 404
    return jsonify(dict(ing))
