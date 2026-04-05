"""
Products Routes - Bakery Item Management
"""
from flask import Blueprint, render_template, request, jsonify
from backend.models.database import get_db
from backend.routes.auth import login_required

products_bp = Blueprint('products', __name__)

@products_bp.route('/products')
@login_required
def index():
    db = get_db()
    products = db.execute("SELECT * FROM products ORDER BY category, name").fetchall()
    ingredients = db.execute("SELECT * FROM ingredients ORDER BY name").fetchall()
    
    # Get recipe for each product
    product_list = []
    for p in products:
        recipe = db.execute(
            """SELECT pi.quantity_needed, i.name, i.unit, pi.ingredient_id
               FROM product_ingredients pi JOIN ingredients i ON pi.ingredient_id=i.id
               WHERE pi.product_id=?""",
            (p['id'],)
        ).fetchall()
        product_list.append({'product': dict(p), 'recipe': [dict(r) for r in recipe]})
    
    db.close()
    import json
    ingredients_json = json.dumps([dict(i) for i in ingredients])
    
    return render_template('products.html',
        product_list=product_list,
        ingredients=ingredients,
        ingredients_json=ingredients_json,
        page_name='products'
    )

@products_bp.route('/products/add', methods=['POST'])
@login_required
def add():
    data = request.get_json()
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'error': 'Name is required'}), 400
    
    db = get_db()
    db.execute(
        "INSERT INTO products (name, category, price, description, is_available, image_emoji) VALUES (?, ?, ?, ?, ?, ?)",
        (name, data.get('category', 'other'), float(data.get('price', 0)),
         data.get('description', ''), int(data.get('is_available', 1)),
         data.get('image_emoji', '🍞'))
    )
    product_id = db.execute("SELECT last_insert_rowid() as id").fetchone()['id']
    
    # Save recipe (ingredients)
    for ing in data.get('ingredients', []):
        db.execute(
            "INSERT OR REPLACE INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (?, ?, ?)",
            (product_id, int(ing['ingredient_id']), float(ing['quantity_needed']))
        )
    
    db.commit()
    db.close()
    return jsonify({'success': True, 'product_id': product_id})

@products_bp.route('/products/<int:product_id>/edit', methods=['POST'])
@login_required
def edit(product_id):
    data = request.get_json()
    db = get_db()
    db.execute(
        "UPDATE products SET name=?, category=?, price=?, description=?, is_available=?, image_emoji=? WHERE id=?",
        (data['name'], data['category'], float(data['price']),
         data.get('description', ''), int(data.get('is_available', 1)),
         data.get('image_emoji', '🍞'), product_id)
    )
    # Rebuild recipe
    db.execute("DELETE FROM product_ingredients WHERE product_id=?", (product_id,))
    for ing in data.get('ingredients', []):
        db.execute(
            "INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (?, ?, ?)",
            (product_id, int(ing['ingredient_id']), float(ing['quantity_needed']))
        )
    db.commit()
    db.close()
    return jsonify({'success': True})

@products_bp.route('/products/<int:product_id>/toggle', methods=['POST'])
@login_required
def toggle_availability(product_id):
    db = get_db()
    db.execute("UPDATE products SET is_available = 1-is_available WHERE id=?", (product_id,))
    db.commit()
    new_val = db.execute("SELECT is_available FROM products WHERE id=?", (product_id,)).fetchone()['is_available']
    db.close()
    return jsonify({'success': True, 'is_available': new_val})

@products_bp.route('/products/<int:product_id>/delete', methods=['POST'])
@login_required
def delete(product_id):
    db = get_db()
    db.execute("DELETE FROM products WHERE id=?", (product_id,))
    db.commit()
    db.close()
    return jsonify({'success': True})

@products_bp.route('/products/<int:product_id>')
@login_required
def get_one(product_id):
    db = get_db()
    p = db.execute("SELECT * FROM products WHERE id=?", (product_id,)).fetchone()
    if not p:
        db.close()
        return jsonify({'error': 'Not found'}), 404
    recipe = db.execute(
        """SELECT pi.ingredient_id, pi.quantity_needed, i.name, i.unit
           FROM product_ingredients pi JOIN ingredients i ON pi.ingredient_id=i.id
           WHERE pi.product_id=?""",
        (product_id,)
    ).fetchall()
    db.close()
    return jsonify({'product': dict(p), 'recipe': [dict(r) for r in recipe]})
