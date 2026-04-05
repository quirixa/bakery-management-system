# 🥐 Beka — Bakery Management System

A full-featured, commercial-grade bakery POS and management system built with Flask + SQLite.

---

## 🚀 Quick Start

### 1. Clone / Extract the project
```
cd bakery/
```

### 2. Create a virtual environment (recommended)
```bash
python -m venv venv

# macOS / Linux
source venv/bin/activate

# Windows
venv\Scripts\activate
```

### 3. Install dependencies
```bash
pip install -r requirements.txt
```

### 4. Run the application
```bash
python app.py
```

### 5. Open in browser
```
http://localhost:5000
```

---

## 🔑 Demo Credentials

| Role  | Username | Password  |
|-------|----------|-----------|
| Admin | admin    | admin123  |
| Staff | staff    | staff123  |

---

## 📁 Project Structure

```
bakery/
├── app.py                         # Flask entry point
├── requirements.txt
├── bakery.db                      # SQLite DB (auto-created on first run)
│
├── backend/
│   ├── models/
│   │   └── database.py            # DB init, schema, seed data
│   └── routes/
│       ├── auth.py                # Login / logout
│       ├── dashboard.py           # Dashboard stats
│       ├── orders.py              # Order CRUD + CSV export
│       ├── inventory.py           # Ingredient CRUD + restock
│       ├── products.py            # Product CRUD + recipes
│       └── api.py                 # JSON API endpoints
│
└── frontend/
    ├── templates/
    │   ├── base.html              # Sidebar layout
    │   ├── login.html
    │   ├── dashboard.html
    │   ├── orders.html
    │   ├── inventory.html
    │   └── products.html
    └── static/
        ├── css/
        │   └── main.css           # Full design system
        └── js/
            ├── app.js             # Core: theme, modals, toasts, badges
            ├── dashboard.js       # Chart.js charts
            ├── orders.js          # Order builder + status management
            ├── inventory.js       # Ingredient management
            └── products.js        # Product + recipe management
```

---

## ✨ Features

### Dashboard
- Daily revenue, orders today, pending count, low-stock alerts
- 7-day revenue + orders bar/line chart (Chart.js)
- Category doughnut chart (30-day sales)
- Top 5 products by quantity sold
- Recent orders list
- Low-stock progress bars

### Order Management
- Create orders with multi-item cart builder
- Click products to add, +/− to adjust quantities
- Customer name + phone capture
- Auto-calculated totals
- Status management: Pending → Completed → Cancelled
- Inventory auto-deducted when order marked Completed
- Order detail modal
- Search/filter by status, date range, customer
- Paginated order history
- Export filtered orders to CSV

### Inventory
- Add/edit/delete ingredients
- Track quantity with unit (kg, g, L, ml, pcs, lb)
- Low-stock threshold with visual progress bar
- One-click restock modal
- Stock movement log (in/out with references)
- Cost per unit + supplier tracking

### Products
- Add/edit/delete bakery products
- Emoji icon picker
- Category tabs (Bread, Cake, Pastry, Cookie, Other)
- Price management
- Recipe builder — link ingredients with quantities
- Availability toggle (shows/hides from order builder)

### UI/UX
- Warm artisan bakery aesthetic (cream, walnut, amber)
- Dark mode toggle (persisted via localStorage)
- Responsive sidebar navigation
- Mobile-friendly (hamburger menu)
- Live sidebar badges (pending orders, low stock)
- Toast notifications for all actions
- Low-stock warning banner

---

## 🔧 Configuration

To change the secret key for production, set an environment variable:
```bash
export SECRET_KEY="your-very-secret-key"
python app.py
```

To reset the database and re-seed demo data:
```bash
rm bakery.db
python app.py
```

---

## 🛠 Tech Stack

- **Backend:** Python 3.8+ / Flask 3.0
- **Database:** SQLite (via Python's built-in `sqlite3`)
- **Frontend:** Vanilla HTML/CSS/JS
- **Charts:** Chart.js (CDN)
- **Fonts:** Fraunces (display) + DM Sans (body) via Google Fonts
- **Auth:** Werkzeug password hashing + Flask sessions
