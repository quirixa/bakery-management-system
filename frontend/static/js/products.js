/**
 * Beka — Products JS
 * Handles: add/edit/delete products, recipe builder, category filter
 */

// ── Load ingredients list from embedded JSON ──────────────────
const ingredientsList = (() => {
  try {
    const el = document.getElementById('ingredientsData');
    return el ? JSON.parse(el.textContent) : [];
  } catch { return []; }
})();

// ── Category Filter ───────────────────────────────────────────
function filterByCategory(cat, btn) {
  // Update tab styles
  document.querySelectorAll('.cat-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');

  // Filter product cards
  document.querySelectorAll('#products-grid .product-card').forEach(card => {
    const cardCat = card.dataset.category;
    card.style.display = (cat === 'all' || cardCat === cat) ? '' : 'none';
  });
}

// ── Recipe Row Builder ────────────────────────────────────────
function addRecipeRow(containerId, preIngId = '', preQty = '') {
  const container = document.getElementById(containerId);
  if (!container) return;

  const row = document.createElement('div');
  row.className = 'recipe-row';

  const options = ingredientsList.map(i =>
    `<option value="${i.id}" ${String(i.id) === String(preIngId) ? 'selected' : ''}>${i.name} (${i.unit})</option>`
  ).join('');

  row.innerHTML = `
    <select class="form-select recipe-ingredient-select">
      <option value="">Select ingredient…</option>
      ${options}
    </select>
    <input type="number" class="form-input recipe-qty-input" placeholder="Qty" min="0.001" step="0.001" value="${preQty}" style="width:90px">
    <button type="button" class="remove-recipe" onclick="this.closest('.recipe-row').remove()">✕</button>
  `;

  container.appendChild(row);
}

// ── Collect recipe rows from a container ─────────────────────
function collectRecipe(containerId) {
  const rows = document.querySelectorAll(`#${containerId} .recipe-row`);
  const recipe = [];
  rows.forEach(row => {
    const ingId = row.querySelector('.recipe-ingredient-select')?.value;
    const qty   = parseFloat(row.querySelector('.recipe-qty-input')?.value);
    if (ingId && qty > 0) recipe.push({ ingredient_id: ingId, quantity_needed: qty });
  });
  return recipe;
}

// ── Save New Product ──────────────────────────────────────────
async function saveProduct() {
  const name = document.getElementById('prod-name').value.trim();
  const price = parseFloat(document.getElementById('prod-price').value);

  if (!name) { showToast('Product name is required', 'warning'); return; }
  if (isNaN(price) || price < 0) { showToast('Enter a valid price', 'warning'); return; }

  const payload = {
    name,
    category:     document.getElementById('prod-category').value,
    price,
    description:  document.getElementById('prod-description').value.trim(),
    image_emoji:  document.getElementById('prod-emoji').value.trim() || '🍞',
    is_available: 1,
    ingredients:  collectRecipe('add-recipe-rows'),
  };

  try {
    await apiCall('/products/add', 'POST', payload);
    showToast(`${name} added to catalog`, 'success');
    closeModal('add-product-modal');
    location.reload();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

// ── Open Edit Product Modal ───────────────────────────────────
function openEditProduct(productId, itemData) {
  // itemData is { product: {...}, recipe: [...] }
  if (typeof itemData === 'string') {
    try { itemData = JSON.parse(itemData); } catch { return; }
  }

  const p = itemData.product;
  const recipe = itemData.recipe || [];

  document.getElementById('edit-prod-id').value           = productId;
  document.getElementById('edit-prod-name').value         = p.name || '';
  document.getElementById('edit-prod-category').value     = p.category || 'other';
  document.getElementById('edit-prod-price').value        = p.price || 0;
  document.getElementById('edit-prod-description').value  = p.description || '';
  document.getElementById('edit-prod-emoji').value        = p.image_emoji || '🍞';

  // Rebuild recipe rows
  const container = document.getElementById('edit-recipe-rows');
  container.innerHTML = '';
  recipe.forEach(r => addRecipeRow('edit-recipe-rows', r.ingredient_id, r.quantity_needed));

  openModal('edit-product-modal');
}

// ── Save Edited Product ───────────────────────────────────────
async function saveEditProduct() {
  const id    = document.getElementById('edit-prod-id').value;
  const name  = document.getElementById('edit-prod-name').value.trim();
  const price = parseFloat(document.getElementById('edit-prod-price').value);

  if (!name) { showToast('Product name is required', 'warning'); return; }
  if (isNaN(price) || price < 0) { showToast('Enter a valid price', 'warning'); return; }

  const payload = {
    name,
    category:    document.getElementById('edit-prod-category').value,
    price,
    description: document.getElementById('edit-prod-description').value.trim(),
    image_emoji: document.getElementById('edit-prod-emoji').value.trim() || '🍞',
    is_available: 1,
    ingredients: collectRecipe('edit-recipe-rows'),
  };

  try {
    await apiCall(`/products/${id}/edit`, 'POST', payload);
    showToast('Product updated', 'success');
    closeModal('edit-product-modal');
    location.reload();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}

// ── Toggle Availability ───────────────────────────────────────
async function toggleProduct(productId, checkbox) {
  try {
    const res = await apiCall(`/products/${productId}/toggle`, 'POST');
    const card = checkbox.closest('.product-card');
    if (card) {
      card.classList.toggle('unavailable', !res.is_available);
    }
    showToast(res.is_available ? 'Product set to available' : 'Product set to unavailable', 'success');
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
    checkbox.checked = !checkbox.checked; // revert
  }
}

// ── Delete Product ────────────────────────────────────────────
async function deleteProduct(productId, name) {
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;

  try {
    await apiCall(`/products/${productId}/delete`, 'POST');
    showToast(`${name} deleted`, 'success');
    location.reload();
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
}
