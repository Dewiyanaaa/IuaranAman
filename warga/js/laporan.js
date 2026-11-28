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

  const paidBills = db.bills.filter(b => b.period === period && b.status === 'Lunas');
  const monthIncome = paidBills.reduce((s, b) => s + b.amount, 0);
  const monthExpenses = db.expenses.filter(e => e.period === period);
  const monthExpenseTotal = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const uangSisa = monthIncome - monthExpenseTotal;

  document.getElementById('lap-income').textContent = AppCore.formatRp(monthIncome);
  document.getElementById('lap-expense').textContent = AppCore.formatRp(monthExpenseTotal);
  document.getElementById('lap-balance').textContent = AppCore.formatRp(uangSisa);
  document.getElementById('lap-initial').textContent = AppCore.formatRp(cash.initialBalance);

  const expEl = document.getElementById('expense-list');
  const rows = [
    ...paidBills.map(b => {
      const h = db.houses.find(x => x.id === b.houseId);
      return {
        date: `${period}-01`,
        desc: `Iuran Warga (${h ? `Blok ${h.block}-${h.number}` : b.houseId})`,
        cat: 'Pemasukan',
        inAmt: b.amount,
        outAmt: 0
      };
    }),
    ...monthExpenses.map(e => ({
      date: e.date || `${period}-28`,
      desc: e.description || e.category,
      cat: e.category,
      inAmt: 0,
      outAmt: e.amount
    }))
  ].sort((a, b) => a.date.localeCompare(b.date));

  if (rows.length === 0) {
    expEl.innerHTML = '<p class="text-muted">Belum ada transaksi pemasukan atau pengeluaran pada periode ini.</p>';
  } else {
    expEl.innerHTML = `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Keterangan</th>
              <th>Kategori</th>
              <th>Pemasukan</th>
              <th>Terpakai</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${r.date}</td>
                <td>${r.desc}</td>
                <td>${r.cat}</td>
                <td class="text-success">${r.inAmt > 0 ? AppCore.formatRp(r.inAmt) : '-'}</td>
                <td class="text-danger">${r.outAmt > 0 ? AppCore.formatRp(r.outAmt) : '-'}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr>
              <th colspan="3">Total Periode ${period} (Uang Sisa: ${AppCore.formatRp(uangSisa)})</th>
              <th class="text-success">${AppCore.formatRp(monthIncome)}</th>
              <th class="text-danger">${AppCore.formatRp(monthExpenseTotal)}</th>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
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
