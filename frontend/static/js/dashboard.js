/**
 * Beka — Dashboard JS
 * Renders Chart.js revenue + category charts
 */

document.addEventListener('DOMContentLoaded', () => {
  const raw = document.getElementById('chartData');
  if (!raw) return;

  let data;
  try { data = JSON.parse(raw.textContent); }
  catch (e) { console.error('Chart data parse error', e); return; }

  const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';

  // ── Colour helpers ──────────────────────────────────────────
  const accent      = () => isDark() ? '#e8a85a' : '#c8853a';
  const accentSoft  = () => isDark() ? 'rgba(232,168,90,0.15)' : 'rgba(200,133,58,0.12)';
  const gridColor   = () => isDark() ? 'rgba(245,237,224,0.07)' : 'rgba(44,31,18,0.07)';
  const textColor   = () => isDark() ? 'rgba(245,237,224,0.55)' : 'rgba(44,31,18,0.45)';

  // ── Shared Chart defaults ───────────────────────────────────
  Chart.defaults.font.family = "'DM Sans', system-ui, sans-serif";
  Chart.defaults.font.size   = 11;

  // ── Revenue Bar/Line Chart ──────────────────────────────────
  const revCtx = document.getElementById('revenueChart');
  if (revCtx && data.revenue?.length) {
    const labels   = data.revenue.map(d => d.label);
    const revenues = data.revenue.map(d => d.revenue);
    const orders   = data.revenue.map(d => d.orders);

    const revChart = new Chart(revCtx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Revenue ($)',
            data: revenues,
            backgroundColor: accentSoft(),
            borderColor: accent(),
            borderWidth: 2,
            borderRadius: 6,
            borderSkipped: false,
            yAxisID: 'y',
          },
          {
            label: 'Orders',
            data: orders,
            type: 'line',
            borderColor: isDark() ? '#7aadff' : '#4a7acc',
            backgroundColor: 'transparent',
            borderWidth: 2,
            pointBackgroundColor: isDark() ? '#7aadff' : '#4a7acc',
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.35,
            yAxisID: 'y2',
          }
        ]
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark() ? '#2c1f12' : '#fff',
            titleColor:  isDark() ? '#f5ede0' : '#2c1f12',
            bodyColor:   isDark() ? '#c8a882' : '#6b5240',
            borderColor: isDark() ? '#4a3520' : '#e8ddd0',
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: ctx => ctx.datasetIndex === 0
                ? ` $${ctx.raw.toFixed(2)}`
                : ` ${ctx.raw} orders`
            }
          }
        },
        scales: {
          x: {
            grid: { color: gridColor(), drawBorder: false },
            ticks: { color: textColor() }
          },
          y: {
            position: 'left',
            grid: { color: gridColor(), drawBorder: false },
            ticks: { color: textColor(), callback: v => '$' + v }
          },
          y2: {
            position: 'right',
            grid: { display: false },
            ticks: { color: textColor(), stepSize: 1 }
          }
        }
      }
    });

    // Re-render on theme change
    document.getElementById('themeToggle')?.addEventListener('click', () => {
      setTimeout(() => {
        revChart.data.datasets[0].backgroundColor = accentSoft();
        revChart.data.datasets[0].borderColor      = accent();
        revChart.options.scales.x.grid.color       = gridColor();
        revChart.options.scales.x.ticks.color      = textColor();
        revChart.options.scales.y.grid.color       = gridColor();
        revChart.options.scales.y.ticks.color      = textColor();
        revChart.options.scales.y2.ticks.color     = textColor();
        revChart.update();
      }, 50);
    });
  }

  // ── Category Doughnut Chart ─────────────────────────────────
  const catCtx = document.getElementById('categoryChart');
  if (catCtx && data.categories?.length) {
    const palette = ['#c8853a','#4a8c5c','#4a7acc','#d97706','#8b5cf6','#e85a7a'];

    new Chart(catCtx, {
      type: 'doughnut',
      data: {
        labels: data.categories.map(c => c.charAt(0).toUpperCase() + c.slice(1)),
        datasets: [{
          data: data.cat_values,
          backgroundColor: palette,
          borderColor: isDark() ? '#2c1f12' : '#ffffff',
          borderWidth: 3,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: textColor(),
              padding: 12,
              font: { size: 11 },
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true
            }
          },
          tooltip: {
            backgroundColor: isDark() ? '#2c1f12' : '#fff',
            titleColor:  isDark() ? '#f5ede0' : '#2c1f12',
            bodyColor:   isDark() ? '#c8a882' : '#6b5240',
            borderColor: isDark() ? '#4a3520' : '#e8ddd0',
            borderWidth: 1,
            callbacks: {
              label: ctx => ` $${ctx.raw.toFixed(2)}`
            }
          }
        }
      }
    });
  }
});
