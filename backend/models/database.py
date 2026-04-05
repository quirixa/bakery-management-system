"""
Database Models & Initialization
SQLite with raw SQL for lightweight, portable setup
"""
import sqlite3
import os
from datetime import datetime
from werkzeug.security import generate_password_hash

DB_PATH = os.path.join(os.path.dirname(__file__), '..', '..', 'bakery.db')

def get_db():
    """Get a database connection with row factory for dict-like access."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    """Initialize the database schema and seed demo data."""
    conn = get_db()
    cursor = conn.cursor()
    
    # ── Users ──────────────────────────────────────────────────────────────────
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'staff',  -- 'admin' or 'staff'
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # ── Inventory (Ingredients) ────────────────────────────────────────────────
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            unit TEXT NOT NULL,           -- kg, g, L, ml, pcs
            quantity REAL DEFAULT 0,
            low_stock_threshold REAL DEFAULT 1,
            cost_per_unit REAL DEFAULT 0,
            supplier TEXT DEFAULT '',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # ── Products (Bakery Items) ────────────────────────────────────────────────
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            category TEXT DEFAULT 'other', -- bread, cake, pastry, cookie, drink, other
            price REAL NOT NULL,
            description TEXT DEFAULT '',
            is_available INTEGER DEFAULT 1,
            image_emoji TEXT DEFAULT '🍞',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # ── Product → Ingredient Recipes ──────────────────────────────────────────
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS product_ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL,
            ingredient_id INTEGER NOT NULL,
            quantity_needed REAL NOT NULL,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
            FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE,
            UNIQUE(product_id, ingredient_id)
        )
    ''')
    
    # ── Orders ─────────────────────────────────────────────────────────────────
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_number TEXT UNIQUE NOT NULL,
            customer_name TEXT DEFAULT 'Walk-in',
            customer_phone TEXT DEFAULT '',
            status TEXT DEFAULT 'pending',  -- pending, completed, cancelled
            total_price REAL DEFAULT 0,
            notes TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # ── Order Items ────────────────────────────────────────────────────────────
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            product_name TEXT NOT NULL,   -- snapshot name in case product deleted
            product_price REAL NOT NULL,  -- snapshot price
            quantity INTEGER NOT NULL,
            subtotal REAL NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
        )
    ''')
    
    # ── Stock Movement Log ─────────────────────────────────────────────────────
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS stock_movements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            ingredient_id INTEGER NOT NULL,
            movement_type TEXT NOT NULL,  -- 'in' (restock) or 'out' (used)
            quantity REAL NOT NULL,
            reference TEXT DEFAULT '',    -- order_number or manual
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
        )
    ''')
    
    conn.commit()
    
    # Seed default admin user if not exists
    cursor.execute("SELECT id FROM users WHERE username = 'admin'")
    if not cursor.fetchone():
        _seed_demo_data(cursor)
        conn.commit()
    
    conn.close()

def _seed_demo_data(cursor):
    """Seed the database with realistic demo data."""
    
    # Admin user (password: admin123)
    cursor.execute(
        "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
        ('admin', generate_password_hash('admin123'), 'admin')
    )
    # Staff user (password: staff123)
    cursor.execute(
        "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
        ('staff', generate_password_hash('staff123'), 'staff')
    )
    
    # Ingredients
    ingredients = [
        ('All-Purpose Flour', 'kg', 25.0, 5.0, 0.80, 'Miller & Co'),
        ('Bread Flour', 'kg', 18.0, 4.0, 0.95, 'Miller & Co'),
        ('Sugar', 'kg', 12.0, 3.0, 1.20, 'SweetSupplies'),
        ('Butter', 'kg', 8.0, 2.0, 4.50, 'Dairy Fresh'),
        ('Eggs', 'pcs', 60, 12, 0.25, 'Farm Direct'),
        ('Milk', 'L', 10.0, 2.0, 1.10, 'Dairy Fresh'),
        ('Yeast', 'g', 500, 100, 0.02, 'BakePro'),
        ('Salt', 'kg', 3.0, 1.0, 0.40, 'Generic'),
        ('Vanilla Extract', 'ml', 200, 50, 0.08, 'FlavourCo'),
        ('Baking Powder', 'g', 400, 100, 0.015, 'BakePro'),
        ('Dark Chocolate', 'kg', 2.5, 0.5, 6.00, 'ChocoImport'),
        ('Cream Cheese', 'kg', 1.5, 0.3, 5.50, 'Dairy Fresh'),
        ('Heavy Cream', 'L', 3.0, 1.0, 2.80, 'Dairy Fresh'),
        ('Blueberries', 'kg', 1.2, 0.5, 8.00, 'FruitSupply'),
        ('Cinnamon', 'g', 300, 50, 0.025, 'SpiceMaster'),
    ]
    cursor.executemany(
        "INSERT INTO ingredients (name, unit, quantity, low_stock_threshold, cost_per_unit, supplier) VALUES (?, ?, ?, ?, ?, ?)",
        ingredients
    )
    
    # Products
    products = [
        ('Sourdough Loaf', 'bread', 5.50, 'Classic tangy sourdough, baked fresh daily', 1, '🍞'),
        ('Whole Wheat Bread', 'bread', 4.50, 'Hearty whole wheat loaf', 1, '🫓'),
        ('Baguette', 'bread', 2.50, 'Crispy French baguette', 1, '🥖'),
        ('Croissant', 'pastry', 3.00, 'Buttery, flaky croissant', 1, '🥐'),
        ('Butter Croissant', 'pastry', 3.50, 'Extra buttery croissant', 1, '🥐'),
        ('Pain au Chocolat', 'pastry', 4.00, 'Croissant with dark chocolate filling', 1, '🍫'),
        ('Chocolate Cake', 'cake', 28.00, 'Decadent 6-inch chocolate layer cake', 1, '🎂'),
        ('Cheesecake Slice', 'cake', 6.50, 'New York style cheesecake', 1, '🍰'),
        ('Blueberry Muffin', 'pastry', 3.50, 'Fresh blueberry muffin', 1, '🫐'),
        ('Cinnamon Roll', 'pastry', 4.00, 'Warm cinnamon roll with cream cheese frosting', 1, '🌀'),
        ('Chocolate Chip Cookie', 'cookie', 2.00, 'Classic chocolate chip cookie', 1, '🍪'),
        ('Macaron (6 pack)', 'cookie', 9.00, 'Assorted French macarons', 1, '🍬'),
        ('Birthday Cake (8")', 'cake', 45.00, 'Custom 8-inch birthday cake', 1, '🎂'),
        ('Eclair', 'pastry', 4.50, 'Chocolate éclair with cream filling', 1, '🍮'),
        ('Almond Tart', 'pastry', 5.00, 'French almond frangipane tart', 1, '🥧'),
    ]
    cursor.executemany(
        "INSERT INTO products (name, category, price, description, is_available, image_emoji) VALUES (?, ?, ?, ?, ?, ?)",
        products
    )
    
    # Product recipes (product_id, ingredient_id, quantity_needed)
    # Sourdough (id=1): flour, salt, water (no water ingredient), yeast
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (1, 2, 0.5)")  # Bread flour
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (1, 8, 0.01)")  # Salt
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (1, 7, 5)")   # Yeast (g)
    
    # Croissant (id=4): flour, butter, milk, eggs, yeast
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (4, 1, 0.15)")  # Flour
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (4, 4, 0.08)")  # Butter
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (4, 6, 0.05)")  # Milk
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (4, 5, 1)")    # Eggs
    
    # Chocolate Cake (id=7): flour, sugar, butter, eggs, chocolate
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (7, 1, 0.3)")  # Flour
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (7, 3, 0.25)")  # Sugar
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (7, 4, 0.15)")  # Butter
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (7, 5, 4)")   # Eggs
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (7, 11, 0.2)")  # Chocolate
    
    # Blueberry Muffin (id=9)
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (9, 1, 0.12)")  # Flour
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (9, 3, 0.08)")  # Sugar
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (9, 5, 1)")    # Eggs
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (9, 14, 0.05)") # Blueberries
    
    # Cinnamon Roll (id=10)
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (10, 1, 0.15)")  # Flour
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (10, 3, 0.06)")  # Sugar
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (10, 4, 0.04)")  # Butter
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (10, 15, 3)")    # Cinnamon (g)
    cursor.execute("INSERT INTO product_ingredients (product_id, ingredient_id, quantity_needed) VALUES (10, 12, 0.03)") # Cream Cheese
    
    # Seed some historical orders for the charts
    import random
    from datetime import timedelta
    
    statuses = ['completed', 'completed', 'completed', 'completed', 'pending', 'cancelled']
    product_ids = list(range(1, 16))
    
    for days_ago in range(30, 0, -1):
        date = (datetime.now() - timedelta(days=days_ago)).strftime('%Y-%m-%d')
        num_orders = random.randint(3, 12)
        for i in range(num_orders):
            order_num = f"ORD-{date.replace('-','')}-{i+1:03d}"
            customer = random.choice(['Walk-in', 'Sarah M.', 'John D.', 'Emma K.', 'Mike R.', 'Lisa P.'])
            status = random.choice(statuses)
            
            # Pick 1-4 random products
            items = []
            total = 0
            selected = random.sample(product_ids, random.randint(1, 4))
            for pid in selected:
                cursor.execute("SELECT price, name FROM products WHERE id=?", (pid,))
                p = cursor.fetchone()
                if p:
                    qty = random.randint(1, 3)
                    subtotal = round(p['price'] * qty, 2)
                    total += subtotal
                    items.append((pid, p['name'], p['price'], qty, subtotal))
            
            cursor.execute(
                "INSERT INTO orders (order_number, customer_name, status, total_price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (order_num, customer, status, round(total, 2), f"{date} 09:00:00", f"{date} 09:00:00")
            )
            order_id = cursor.lastrowid
            for (pid, pname, pprice, qty, subtotal) in items:
                cursor.execute(
                    "INSERT INTO order_items (order_id, product_id, product_name, product_price, quantity, subtotal) VALUES (?, ?, ?, ?, ?, ?)",
                    (order_id, pid, pname, pprice, qty, subtotal)
                )
