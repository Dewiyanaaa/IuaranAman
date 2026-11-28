let currentUser = null;

function init() {
  currentUser = AppCore.requireSession('warga', 'login.html');
  if (!currentUser) return;
  document.getElementById('nav-house').textContent = currentUser.houseLabel || 'Portal Warga';

  const db = AppCore.getDb();
  const periods = [...new Set(db.bills.map(b => b.period))].sort().reverse();
  const sel = document.getElementById('filter-period');
  sel.innerHTML = periods.map(p => `<option value="${p}">Periode ${p}</option>`).join('');
  sel.addEventListener('change', renderReport);
  renderReport();
}

function renderReport() {
  const db = AppCore.getDb();
  const period = document.getElementById('filter-period').value;
  const cash = AppCore.getCashSummary(db);

  const monthIncome = db.bills.filter(b => b.period === period && b.status === 'Lunas').reduce((s, b) => s + b.amount, 0);
  const monthExpenses = db.expenses.filter(e => e.period === period);
  const monthExpenseTotal = monthExpenses.reduce((s, e) => s + e.amount, 0);

  document.getElementById('lap-income').textContent = AppCore.formatRp(monthIncome);
  document.getElementById('lap-expense').textContent = AppCore.formatRp(monthExpenseTotal);
  document.getElementById('lap-balance').textContent = AppCore.formatRp(cash.currentBalance);
  document.getElementById('lap-initial').textContent = AppCore.formatRp(cash.initialBalance);

  const expEl = document.getElementById('expense-list');
  if (monthExpenses.length === 0) {
    expEl.innerHTML = '<p class="text-muted">Belum ada catatan pengeluaran pada periode ini.</p>';
  } else {
    expEl.innerHTML = monthExpenses.map(e => `
      <div class="expense-card">
        <img class="expense-photo" src="${e.photo || AppCore.getPlaceholderPhoto(e.category)}" onerror="this.onerror=null;this.src=AppCore.getPlaceholderPhoto('Nurmita Mas 2 dan 3')" alt="${e.category}" />
        <div class="expense-body">
          <div class="expense-cat">${e.category} • ${e.date}</div>
          <div class="expense-amount">${AppCore.formatRp(e.amount)}</div>
          <div class="text-muted text-sm">${e.description}</div>
        </div>
      </div>
    `).join('');
  }

  const comments = db.reportComments.filter(c => c.period === period);
  const cmtEl = document.getElementById('comments-list');
  if (comments.length === 0) {
    cmtEl.innerHTML = '<p class="text-muted text-sm">Belum ada komentar untuk periode ini.</p>';
  } else {
    cmtEl.innerHTML = comments.map(c => `
      <div class="comment-item">
        <strong>${c.authorName}</strong>
        <span class="text-muted text-sm"> • ${new Date(c.createdAt).toLocaleDateString('id-ID')}</span>
        <div class="mt-1">${c.text}</div>
        ${c.reply ? `<div class="comment-reply"><strong>Balasan Pengurus:</strong> ${c.reply}</div>` : ''}
      </div>
    `).join('');
  }
}

document.getElementById('comment-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = document.getElementById('comment-text').value.trim();
  if (!text) return;
  const db = AppCore.getDb();
  const period = document.getElementById('filter-period').value;
  db.reportComments.push({
    id: 'CMT-' + Date.now(),
    period,
    authorName: `${currentUser.name} (${currentUser.houseLabel})`,
    authorRole: 'warga',
    text,
    createdAt: new Date().toISOString(),
    reply: null
  });
  AppCore.saveDb(db);
  document.getElementById('comment-text').value = '';
  AppCore.showToast('Komentar berhasil dikirim.');
  renderReport();
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
