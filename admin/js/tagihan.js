function init() {
  if (!AppCore.requireSession('admin', 'login.html')) return;
  loadPeriods();
  document.getElementById('filter-period').addEventListener('change', renderBills);
  document.getElementById('filter-status').addEventListener('change', renderBills);
  renderBills();
}

function loadPeriods(selected) {
  const db = AppCore.getDb();
  const periods = [...new Set(db.bills.map(b => b.period))].sort().reverse();
  const sel = document.getElementById('filter-period');
  sel.innerHTML = periods.map(p => `<option value="${p}" ${p === selected ? 'selected' : ''}>Periode ${p}</option>`).join('');
}

function renderBills() {
  const db = AppCore.getDb();
  const period = document.getElementById('filter-period').value;
  const status = document.getElementById('filter-status').value;
  let bills = db.bills.filter(b => b.period === period);
  if (status !== 'ALL') bills = bills.filter(b => b.status === status);

  const tbody = document.getElementById('bills-tbody');
  if (bills.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-muted" style="text-align:center;">Tidak ada data tagihan.</td></tr>';
    return;
  }
  tbody.innerHTML = bills.map(b => {
    const h = db.houses.find(x => x.id === b.houseId);
    return `
      <tr>
        <td><strong>${h ? `Blok ${h.block}-${h.number}` : b.houseId}</strong></td>
        <td>${h ? h.residentName : '-'}</td>
        <td>${b.period}</td>
        <td>${AppCore.formatRp(b.amount)}</td>
        <td>${AppCore.statusBadge(b.status)}</td>
        <td>${b.receiptNo || '-'}</td>
      </tr>
    `;
  }).join('');
}

document.getElementById('btn-open-generate').addEventListener('click', () => {
  const now = new Date();
  document.getElementById('gen-period').value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  document.getElementById('modal-generate').classList.remove('hidden');
});

document.getElementById('form-generate').addEventListener('submit', (e) => {
  e.preventDefault();
  const period = document.getElementById('gen-period').value;
  const amount = Number(document.getElementById('gen-amount').value) || 35000;
  const db = AppCore.getDb();
  let created = 0;

  db.houses.filter(h => h.isActive).forEach(h => {
    if (!db.bills.some(b => b.houseId === h.id && b.period === period)) {
      db.bills.push({
        id: `BILL-${period.replace('-', '')}-${h.id}`,
        houseId: h.id, period, amount, status: 'Belum Bayar',
        paidAt: null, transactionId: null, receiptNo: null
      });
      created++;
    }
  });
  AppCore.saveDb(db);
  document.getElementById('modal-generate').classList.add('hidden');
  AppCore.showToast(`${created} tagihan baru untuk periode ${period} diterbitkan.`);
  loadPeriods(period);
  renderBills();
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
