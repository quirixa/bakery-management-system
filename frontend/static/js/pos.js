/**
 * Beka — POS Terminal JS
 * Handles: product tiles, cart management, numpad, charge flow, receipts, hold orders
 */

// ── State ─────────────────────────────────────────────────────
let posCart   = [];       // [{ product_id, name, price, emoji, quantity }]
let cashInput = '';       // raw numpad string e.g. "1500"
let heldOrders = [];      // [{customer, phone, cart}]

// ── Product search ────────────────────────────────────────────
function posSearch(query) {
  const q = query.toLowerCase().trim();
  document.querySelectorAll('.pos-tile').forEach(tile => {
    const name = tile.dataset.name || '';
    tile.style.display = (!q || name.includes(q)) ? '' : 'none';
  });
}

// ── Category filter ────────────────────────────────────────────
function posCatFilter(cat, btn) {
  document.querySelectorAll('.pos-cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.pos-tile').forEach(tile => {
    tile.style.display = (cat === 'all' || tile.dataset.cat === cat) ? '' : 'none';
  });
  // Clear search
  const srch = document.getElementById('pos-search');
  if (srch) srch.value = '';
}

// ── Add item to cart ──────────────────────────────────────────
function posAddItem(productId, name, price, emoji) {
  const existing = posCart.find(i => i.product_id === productId);
  if (existing) {
    existing.quantity++;
  } else {
    posCart.push({ product_id: productId, name, price, emoji, quantity: 1 });
  }
  renderPosCart();
  animateTile(productId);
  recalcCash();
}

function animateTile(productId) {
  // Flash the tile that was tapped
  document.querySelectorAll('.pos-tile').forEach(tile => {
    if (tile.getAttribute('onclick')?.includes(`${productId},`)) {
      tile.classList.add('pos-tile-flash');
      setTimeout(() => tile.classList.remove('pos-tile-flash'), 250);
    }
  });
}

// ── Change quantity ───────────────────────────────────────────
function posChangeQty(productId, delta) {
  const item = posCart.find(i => i.product_id === productId);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) posCart = posCart.filter(i => i.product_id !== productId);
  renderPosCart();
  recalcCash();
}

// ── Remove item ────────────────────────────────────────────────
function posRemoveItem(productId) {
  posCart = posCart.filter(i => i.product_id !== productId);
  renderPosCart();
  recalcCash();
}

// ── Render cart ────────────────────────────────────────────────
function renderPosCart() {
  const list    = document.getElementById('pos-items-list');
  const empty   = document.getElementById('pos-empty-state');
  const subEl   = document.getElementById('pos-subtotal');
  const totalEl = document.getElementById('pos-total');

  if (!list) return;

  if (posCart.length === 0) {
    list.innerHTML = '';
    empty?.classList.remove('hidden');
    if (subEl)   subEl.textContent   = '$0.00';
    if (totalEl) totalEl.textContent = '$0.00';
    return;
  }

  empty?.classList.add('hidden');

  const subtotal = posCart.reduce((s, i) => s + i.price * i.quantity, 0);
  if (subEl)   subEl.textContent   = '$' + subtotal.toFixed(2);
  if (totalEl) totalEl.textContent = '$' + subtotal.toFixed(2);

  list.innerHTML = posCart.map(item => `
    <div class="pos-item-row" data-pid="${item.product_id}">
      <span class="pos-item-emoji">${item.emoji}</span>
      <div class="pos-item-info">
        <span class="pos-item-name">${item.name}</span>
        <span class="pos-item-unit">$${item.price.toFixed(2)} each</span>
      </div>
      <div class="pos-item-qty">
        <button class="pos-qty-btn" onclick="posChangeQty(${item.product_id}, -1)">−</button>
        <span class="pos-qty-num">${item.quantity}</span>
        <button class="pos-qty-btn" onclick="posChangeQty(${item.product_id}, 1)">+</button>
      </div>
      <span class="pos-item-subtotal">$${(item.price * item.quantity).toFixed(2)}</span>
      <button class="pos-remove-btn" onclick="posRemoveItem(${item.product_id})" title="Remove">✕</button>
    </div>
  `).join('');
}

// ── Numpad ────────────────────────────────────────────────────
function numpadPress(key) {
  if (key === 'C') {
    cashInput = '';
  } else if (key === '.') {
    if (!cashInput.includes('.')) cashInput += '.';
  } else {
    // Prevent more than 2 decimal places
    const parts = cashInput.split('.');
    if (parts[1] && parts[1].length >= 2) return;
    cashInput += key;
  }
  updateCashDisplay();
  recalcCash();
}

function updateCashDisplay() {
  const el = document.getElementById('pos-cash-amount');
  if (!el) return;
  el.textContent = cashInput ? parseFloat(cashInput || 0).toFixed(2) : '0.00';
}

function setQuickCash(amount) {
  cashInput = String(amount);
  updateCashDisplay();
  recalcCash();
}

function recalcCash() {
  const total    = posCart.reduce((s, i) => s + i.price * i.quantity, 0);
  const cash     = parseFloat(cashInput || 0);
  const changeEl = document.getElementById('pos-change');
  const changeRow = document.getElementById('pos-change-row');

  if (cash > 0 && changeEl && changeRow) {
    const change = cash - total;
    changeEl.textContent = '$' + Math.max(change, 0).toFixed(2);
    changeEl.style.color = change < 0 ? 'var(--danger)' : 'var(--success)';
    changeRow.classList.remove('hidden');
  } else {
    changeRow?.classList.add('hidden');
  }
}

// ── Clear order ────────────────────────────────────────────────
function posClearOrder() {
  posCart = [];
  cashInput = '';
  renderPosCart();
  updateCashDisplay();
  recalcCash();
  const cust = document.getElementById('pos-customer');
  const phone = document.getElementById('pos-phone');
  if (cust)  cust.value  = '';
  if (phone) phone.value = '';
}

// ── Hold order ─────────────────────────────────────────────────
function posHoldOrder() {
  if (posCart.length === 0) {
    showToast('Cart is empty — nothing to hold', 'warning');
    return;
  }
  const customer = document.getElementById('pos-customer')?.value || 'Walk-in';
  heldOrders.push({ customer, cart: [...posCart.map(i => ({...i}))] });
  showToast(`Order held for ${customer}`, 'success');
  posClearOrder();
}

// ── Charge & complete ─────────────────────────────────────────
async function posCharge() {
  if (posCart.length === 0) {
    showToast('Add items before charging', 'warning');
    return;
  }

  const total = posCart.reduce((s, i) => s + i.price * i.quantity, 0);
  const cash  = parseFloat(cashInput || 0);

  if (cash > 0 && cash < total) {
    showToast('Cash tendered is less than total', 'warning');
    return;
  }

  const btn = document.getElementById('pos-charge-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Processing…'; }

  const customer = document.getElementById('pos-customer')?.value.trim() || 'Walk-in';
  const phone    = document.getElementById('pos-phone')?.value.trim()    || '';

  const payload = {
    customer_name:  customer,
    customer_phone: phone,
    notes: cash > 0 ? `Cash: $${cash.toFixed(2)}, Change: $${Math.max(cash - total, 0).toFixed(2)}` : '',
    items: posCart.map(i => ({
      product_id: i.product_id,
      name:       i.name,
      price:      i.price,
      quantity:   i.quantity
    }))
  };

  try {
    const result = await apiCall('/orders/new', 'POST', payload);

    // Mark as completed immediately (POS = over-the-counter sale)
    await apiCall(`/orders/${result.order_id}/status`, 'POST', { status: 'completed' });

    showReceipt(result.order_number, customer, total, cash);
    refreshBadges();

  } catch (err) {
    showToast('Charge failed: ' + err.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> Charge &amp; Complete'; }
  }
}

// ── Receipt ────────────────────────────────────────────────────
function showReceipt(orderNum, customer, total, cash) {
  const now   = new Date();
  const change = Math.max(cash - total, 0);

  // Meta
  document.getElementById('receipt-meta').innerHTML = `
    <div class="receipt-row"><span>Order:</span><span>${orderNum}</span></div>
    <div class="receipt-row"><span>Customer:</span><span>${customer}</span></div>
    <div class="receipt-row"><span>Date:</span><span>${now.toLocaleDateString()}</span></div>
    <div class="receipt-row"><span>Time:</span><span>${now.toLocaleTimeString()}</span></div>
  `;

  // Items
  document.getElementById('receipt-items').innerHTML = posCart.map(item => `
    <div class="receipt-item">
      <span>${item.emoji} ${item.name}</span>
      <span>${item.quantity} × $${item.price.toFixed(2)}</span>
      <span>$${(item.price * item.quantity).toFixed(2)}</span>
    </div>
  `).join('');

  // Totals
  document.getElementById('receipt-totals').innerHTML = `
    <div class="receipt-row receipt-row-total"><span>TOTAL</span><span>$${total.toFixed(2)}</span></div>
    ${cash > 0 ? `
    <div class="receipt-row"><span>Cash</span><span>$${cash.toFixed(2)}</span></div>
    <div class="receipt-row receipt-row-change"><span>Change</span><span>$${change.toFixed(2)}</span></div>
    ` : ''}
  `;

  openModal('receipt-modal');
}

// ── New order after receipt ────────────────────────────────────
function posNewOrder() {
  closeAllModals();
  posClearOrder();
}

// ── Recent orders drawer ───────────────────────────────────────
function toggleRecentDrawer() {
  const drawer = document.getElementById('recent-drawer');
  drawer?.classList.toggle('hidden');
}

// ── Keyboard shortcuts ─────────────────────────────────────────
document.addEventListener('keydown', e => {
  // F1 = charge
  if (e.key === 'F1') { e.preventDefault(); posCharge(); }
  // F2 = clear
  if (e.key === 'F2') { e.preventDefault(); posClearOrder(); }
  // F3 = hold
  if (e.key === 'F3') { e.preventDefault(); posHoldOrder(); }
  // Numpad digits when no input focused
  if (document.activeElement.tagName !== 'INPUT') {
    if (/^[0-9]$/.test(e.key)) numpadPress(e.key);
    if (e.key === '.') numpadPress('.');
    if (e.key === 'Backspace' || e.key === 'Delete') numpadPress('C');
  }
});

// ── Print receipt styles ───────────────────────────────────────
const printStyles = `
@media print {
  body > *:not(.receipt-paper) { display: none !important; }
  .modal-overlay, .receipt-actions { display: none !important; }
  .receipt-paper {
    position: fixed; inset: 0;
    width: 80mm; margin: 0 auto;
    font-family: monospace; font-size: 12px;
    background: white; color: black;
    padding: 8px;
  }
}`;
const styleEl = document.createElement('style');
styleEl.textContent = printStyles;
document.head.appendChild(styleEl);
