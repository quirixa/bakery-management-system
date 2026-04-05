/**
 * Beka — Core App JS
 * Handles: theme toggle, sidebar, modals, toasts, live stats
 */

// ── Theme Toggle ─────────────────────────────────────────────
const THEME_KEY = 'cc-theme';

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  document.documentElement.setAttribute('data-theme', saved);
}

document.getElementById('themeToggle')?.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
});

// ── Sidebar Mobile Toggle ─────────────────────────────────────
document.getElementById('sidebarToggle')?.addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
});

// Close sidebar when clicking outside on mobile
document.addEventListener('click', (e) => {
  const sidebar = document.getElementById('sidebar');
  const toggle = document.getElementById('sidebarToggle');
  if (window.innerWidth <= 768 && sidebar?.classList.contains('open')) {
    if (!sidebar.contains(e.target) && !toggle?.contains(e.target)) {
      sidebar.classList.remove('open');
    }
  }
});

// ── Modal System ──────────────────────────────────────────────
function openModal(id) {
  document.getElementById(id)?.classList.remove('hidden');
  document.getElementById('modal-overlay')?.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  document.getElementById(id)?.classList.add('hidden');
  // Hide overlay only if no other modals are open
  const openModals = document.querySelectorAll('.modal:not(.hidden)');
  if (openModals.length === 0) {
    document.getElementById('modal-overlay')?.classList.add('hidden');
    document.body.style.overflow = '';
  }
}

function closeAllModals() {
  document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
  document.getElementById('modal-overlay')?.classList.add('hidden');
  document.body.style.overflow = '';
}

// Escape key closes modals
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAllModals();
});

// ── Toast Notifications ───────────────────────────────────────
function showToast(message, type = 'success', duration = 3500) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  const icons = { success: '✓', error: '✕', warning: '⚠' };
  
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span style="font-size:1rem">${icons[type] || '•'}</span><span>${message}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.animation = 'fadeOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ── API Helper ────────────────────────────────────────────────
async function apiCall(url, method = 'GET', data = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (data) opts.body = JSON.stringify(data);
  
  const res = await fetch(url, opts);
  const json = await res.json();
  
  if (!res.ok) throw new Error(json.error || 'Request failed');
  return json;
}

// ── Live Stats (sidebar badges) ───────────────────────────────
async function refreshBadges() {
  try {
    const data = await apiCall('/api/dashboard-stats');
    
    // Pending orders badge
    const pb = document.getElementById('pending-badge');
    if (pb) {
      pb.textContent = data.pending;
      pb.style.display = data.pending > 0 ? 'inline-flex' : 'none';
    }
    
    // Low stock badge
    const sb = document.getElementById('stock-badge');
    if (sb) {
      sb.textContent = data.low_stock;
      sb.style.display = data.low_stock > 0 ? 'inline-flex' : 'none';
    }
    
    // Stock banner
    if (data.low_stock > 0) {
      const banner = document.getElementById('low-stock-banner');
      const text = document.getElementById('banner-text');
      if (banner && !sessionStorage.getItem('banner-dismissed')) {
        text.textContent = `⚠️ ${data.low_stock} ingredient${data.low_stock > 1 ? 's are' : ' is'} running low — check inventory`;
        banner.classList.remove('hidden');
      }
    }
  } catch (e) {
    // Silent fail for badge updates
  }
}

// Dismiss banner for session
document.querySelector('.banner-close')?.addEventListener('click', () => {
  sessionStorage.setItem('banner-dismissed', '1');
});

// New order shortcut from dashboard/other pages
function openNewOrderModal() {
  // If on orders page, open local modal; otherwise navigate
  const modal = document.getElementById('new-order-modal');
  if (modal) {
    openModal('new-order-modal');
  } else {
    window.location.href = '/orders';
  }
}

// ── Init ──────────────────────────────────────────────────────
initTheme();
refreshBadges();
// Refresh badges every 60s
setInterval(refreshBadges, 60000);
