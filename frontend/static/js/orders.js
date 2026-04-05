/**
 * Beka — Orders JS
 * Handles: new order builder, status updates, order detail modal, delete
 */

// ── Order State ───────────────────────────────────────────────
let orderItems = [];   // [{ product_id, name, price, emoji, quantity }]

// ── Open New Order Modal ──────────────────────────────────────
function openNewOrderModal() {
  orderItems = [];
  renderOrderItems();
  document.getElementById('order-customer').value = '';
  document.getElementById('order-phone').value    = '';
  document.getElementById('order-notes').value    = '';
  document.getElementById('product-search').value = '';
  filterProducts('');
  openModal('new-order-modal');
}

// ── Product search/filter in the tile grid ────────────────────
function filterProducts(query) {
  const q = query.toLowerCase().trim();
  document.querySelectorAll('#product-grid .product-tile').forEach(tile => {
    const name = tile.dataset.name.toLowerCase();
    const cat  = tile.dataset.category.toLowerCase();
    tile.style.display = (!q || name.includes(q) || cat.includes(q)) ? '' : 'none';
  });
}

// ── Add item to order ─────────────────────────────────────────
function addToOrder(productId, name, price, emoji) {
  const existing = orderItems.find(i => i.product_id === productId);
  if (existing) {
    existing.quantity += 1;
  } else {
    orderItems.push({ product_id: productId, name, price, emoji, quantity: 1 });
  }
  renderOrderItems();

  // Brief flash on tile
  const tiles = document.querySelectorAll('#product-grid .product-tile');
  tiles.forEach(t => {
    if (t.querySelector('.product-tile-name')?.textContent === name) {
      t.style.background = 'var(--accent-soft)';
      setTimeout(() => t.style.background = '', 300);
    }
  });
}

// ── Change quantity ───────────────────────────────────────────
function changeQty(productId, delta) {
  const item = orderItems.find(i => i.product_id === productId);
  if (!item) return;
  item.quantity += delta;
  if (item.quantity <= 0) orderItems = orderItems.filter(i => i.product_id !== productId);
  renderOrderItems();
}

// ── Remove item ───────────────────────────────────────────────
function removeItem(productId) {
  orderItems = orderItems.filter(i => i.product_id !== productId);
  renderOrderItems();
}

// ── Render order items list ───────────────────────────────────
function renderOrderItems() {
  const list      = document.getElementById('order-items-list');
  const cart      = document.getElementById('empty-cart');
  const totalRow  = document.getElementById('order-total-row');
  const totalDisp = document.getElementById('order-total-display');

  if (!list) return;

  if (orderItems.length === 0) {
    cart?.classList.remove('hidden');
    totalRow?.classList.add('hidden');
    list.innerHTML = '';
    list.appendChild(cart);
    return;
  }

  cart?.classList.add('hidden');
  totalRow?.classList.remove('hidden');

  const total = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  if (totalDisp) totalDisp.textContent = '$' + total.toFixed(2);

  // Build rows
  list.innerHTML = '';
  orderItems.forEach(item => {
    const row = document.createElement('div');
    row.className = 'order-item-row';
    row.innerHTML = `
      <span class="oi-emoji">${item.emoji}</span>
      <span class="oi-name">${item.name}</span>
      <span class="oi-price">$${item.price.toFixed(2)}</span>
      <span class="oi-qty">
        <button class="qty-btn" onclick="changeQty(${item.product_id}, -1)">−</button>
        <span class="qty-num">${item.quantity}</span>
        <button class="qty-btn" onclick="changeQty(${item.product_id}, 1)">+</button>
      </span>
      <span class="oi-subtotal" style="font-weight:600;color:var(--accent)">$${(item.price * item.quantity).toFixed(2)}</span>
      <button class="oi-remove" onclick="removeItem(${item.product_id})" title="Remove">✕</button>
    `;
    list.appendChild(row);
  });
}

// ── Submit new order ──────────────────────────────────────────
async function submitOrder() {
  if (orderItems.length === 0) {
    showToast('Please add at least one item', 'warning');
    return;
  }

  const payload = {
    customer_name:  document.getElementById('order-customer').value.trim() || 'Walk-in',
    customer_phone: document.getElementById('order-phone').value.trim(),
    notes:          document.getElementById('order-notes').value.trim(),
    items: orderItems.map(i => ({
      product_id: i.product_id,
      name:       i.name,
      price:      i.price,
      quantity:   i.quantity
    }))
  };

  try {
    const result = await apiCall('/orders/new', 'POST', payload);
    showToast(`Order ${result.order_number} created!`, 'success');
    closeAllModals();
    // Reload page to show new order in list
    setTimeout(() => location.reload(), 800);
  } catch (err) {
    showToast('Failed to create order: ' + err.message, 'error');
  }
}

// ── Update order status ───────────────────────────────────────
async function updateOrderStatus(orderId, newStatus, selectEl) {
  // Optimistically update select styling
  selectEl.className = `status-select status-${newStatus}`;

  try {
    await apiCall(`/orders/${orderId}/status`, 'POST', { status: newStatus });
    showToast(`Order updated to ${newStatus}`, 'success');

    // If newly completed, refresh badges (inventory changed)
    if (newStatus === 'completed') {
      refreshBadges();
    }
  } catch (err) {
    showToast('Failed to update status', 'error');
    // Revert — reload page to restore DB state
    location.reload();
  }
}

// ── View order detail ─────────────────────────────────────────
async function viewOrderDetail(orderId) {
  const content = document.getElementById('order-detail-content');
  const titleEl = document.getElementById('detail-order-num');
  if (!content) return;

  content.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-muted)">Loading…</div>';
  openModal('order-detail-modal');

  try {
    const data = await apiCall(`/orders/${orderId}`);
    const o    = data.order;
    const items = data.items;

    if (titleEl) titleEl.textContent = o.order_number;

    const statusColors = { pending: 'warning', completed: 'success', cancelled: 'danger' };
    const sc = statusColors[o.status] || 'warning';

    let itemsHTML = items.map(i => `
      <div class="detail-item">
        <span>${i.product_name} × ${i.quantity}</span>
        <span>$${parseFloat(i.subtotal).toFixed(2)}</span>
      </div>
    `).join('');

    content.innerHTML = `
      <div class="detail-header">
        <div class="detail-meta">
          <div class="detail-meta-item">
            <label>Customer</label>
            <strong>${o.customer_name}</strong>
          </div>
          ${o.customer_phone ? `<div class="detail-meta-item"><label>Phone</label><strong>${o.customer_phone}</strong></div>` : ''}
          <div class="detail-meta-item">
            <label>Status</label>
            <span class="badge badge-${sc}">${o.status}</span>
          </div>
          <div class="detail-meta-item">
            <label>Date</label>
            <strong>${o.created_at.slice(0, 16)}</strong>
          </div>
        </div>
        ${o.notes ? `<p style="font-size:0.82rem;color:var(--text-muted);background:var(--bg-secondary);padding:8px 12px;border-radius:8px;">📝 ${o.notes}</p>` : ''}
      </div>
      <div class="detail-items">
        ${itemsHTML}
        <div class="detail-total">
          <span>Total</span>
          <span>$${parseFloat(o.total_price).toFixed(2)}</span>
        </div>
      </div>
    `;
  } catch (err) {
    content.innerHTML = `<p style="color:var(--danger);padding:20px">Failed to load order details.</p>`;
  }
}

// ── Delete order ──────────────────────────────────────────────
async function deleteOrder(orderId, orderNumber) {
  if (!confirm(`Delete order ${orderNumber}? This cannot be undone.`)) return;

  try {
    await apiCall(`/orders/${orderId}/delete`, 'POST');
    showToast(`Order ${orderNumber} deleted`, 'success');
    // Remove table row
    const row = document.querySelector(`tr[data-order-id="${orderId}"]`);
    if (row) {
      row.style.opacity = '0';
      row.style.transition = 'opacity 0.3s';
      setTimeout(() => row.remove(), 300);
    }
  } catch (err) {
    showToast('Failed to delete order', 'error');
  }
}

// ── Auto-submit filter form on select change ──────────────────
document.querySelector('select[name="status"]')?.addEventListener('change', () => {
  document.getElementById('filtersForm')?.submit();
});
