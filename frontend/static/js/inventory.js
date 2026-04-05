/**
 * Beka — Inventory JS
 * Handles: add/edit/delete ingredients, restock modal
 */

// ── Add Ingredient ────────────────────────────────────────────
async function addIngredient() {
  const name      = document.getElementById('ing-name').value.trim();
  const unit      = document.getElementById('ing-unit').value;
  const quantity  = parseFloat(document.getElementById('ing-quantity').value) || 0;
  const threshold = parseFloat(document.getElementById('ing-threshold').value) || 1;
  const cost      = parseFloat(document.getElementById('ing-cost').value) || 0;
  const supplier  = document.getElementById('ing-supplier').value.trim();

  if (!name) { showToast('Ingredient name is required', 'warning'); return; }

  try {
    await apiCall('/inventory/add', 'POST', { name, unit, quantity, low_stock_threshold: threshold, cost_per_unit: cost, supplier });
    showToast(`${name} added to inventory`, 'success');
    closeModal('add-ingredient-modal');
    location.reload();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

// ── Open Edit Ingredient ──────────────────────────────────────
function openEditIngredient(id, ing) {
  // ing comes from server-rendered JSON attr — parse if string
  if (typeof ing === 'string') {
    try { ing = JSON.parse(ing); } catch { return; }
  }

  document.getElementById('edit-ing-id').value        = id;
  document.getElementById('edit-ing-name').value      = ing.name || '';
  document.getElementById('edit-ing-unit').value      = ing.unit || 'kg';
  document.getElementById('edit-ing-quantity').value  = ing.quantity ?? 0;
  document.getElementById('edit-ing-threshold').value = ing.low_stock_threshold ?? 1;
  document.getElementById('edit-ing-cost').value      = ing.cost_per_unit ?? 0;
  document.getElementById('edit-ing-supplier').value  = ing.supplier || '';

  openModal('edit-ingredient-modal');
}

// ── Save Edit Ingredient ──────────────────────────────────────
async function saveEditIngredient() {
  const id = document.getElementById('edit-ing-id').value;
  const payload = {
    name:               document.getElementById('edit-ing-name').value.trim(),
    unit:               document.getElementById('edit-ing-unit').value,
    quantity:           parseFloat(document.getElementById('edit-ing-quantity').value) || 0,
    low_stock_threshold: parseFloat(document.getElementById('edit-ing-threshold').value) || 1,
    cost_per_unit:      parseFloat(document.getElementById('edit-ing-cost').value) || 0,
    supplier:           document.getElementById('edit-ing-supplier').value.trim(),
  };

  if (!payload.name) { showToast('Name is required', 'warning'); return; }

  try {
    await apiCall(`/inventory/${id}/edit`, 'POST', payload);
    showToast('Ingredient updated', 'success');
    closeModal('edit-ingredient-modal');
    location.reload();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

// ── Open Restock Modal ────────────────────────────────────────
function openRestockModal(id, name, currentQty, unit) {
  document.getElementById('restock-id').value    = id;
  document.getElementById('restock-info').textContent =
    `Current stock of "${name}": ${currentQty} ${unit}`;
  document.getElementById('restock-amount').value = '';
  openModal('restock-modal');
}

// ── Submit Restock ────────────────────────────────────────────
async function submitRestock() {
  const id     = document.getElementById('restock-id').value;
  const amount = parseFloat(document.getElementById('restock-amount').value);

  if (!amount || amount <= 0) {
    showToast('Enter a valid quantity to add', 'warning');
    return;
  }

  try {
    const res = await apiCall(`/inventory/${id}/restock`, 'POST', { amount });
    showToast(`Stock updated — new quantity: ${res.new_quantity}`, 'success');
    closeModal('restock-modal');
    refreshBadges();
    location.reload();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

// ── Delete Ingredient ─────────────────────────────────────────
async function deleteIngredient(id, name) {
  if (!confirm(`Delete "${name}" from inventory? This cannot be undone.`)) return;

  try {
    await apiCall(`/inventory/${id}/delete`, 'POST');
    showToast(`${name} removed`, 'success');
    location.reload();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

// ── Allow Enter key in restock amount ────────────────────────
document.getElementById('restock-amount')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') submitRestock();
});
