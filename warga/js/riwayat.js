let currentUser = null;

function init() {
  currentUser = AppCore.requireSession('warga', 'login.html');
  if (!currentUser) return;
  document.getElementById('nav-house').textContent = currentUser.houseLabel || 'Portal Warga';
  renderHistory();
}

function renderHistory() {
  const db = AppCore.getDb();
  const paidBills = db.bills
    .filter(b => b.houseId === currentUser.houseId && b.status === 'Lunas')
    .sort((a, b) => b.period.localeCompare(a.period));

  const list = document.getElementById('riwayat-list');
  if (paidBills.length === 0) {
    list.innerHTML = '<p class="text-muted">Belum ada riwayat pembayaran lunas.</p>';
    return;
  }

  list.innerHTML = paidBills.map(b => `
    <div class="bill-item">
      <div>
        <div class="bill-period">Periode ${b.period}</div>
        <div class="text-muted text-sm">${AppCore.formatRp(b.amount)} • Dibayar ${b.paidAt ? new Date(b.paidAt).toLocaleDateString('id-ID') : '-'}</div>
      </div>
      <div class="bill-right">
        ${AppCore.statusBadge(b.status)}
        ${b.transactionId ? `<button class="btn btn-soft btn-sm" onclick="openReceipt('${b.transactionId}')">Lihat Kwitansi</button>` : ''}
      </div>
    </div>
  `).join('');
}

window.openReceipt = (orderId) => {
  const db = AppCore.getDb();
  const tx = db.transactions.find(t => t.orderId === orderId && t.houseId === currentUser.houseId && t.status === 'paid');
  if (!tx) return;
  const house = db.houses.find(h => h.id === tx.houseId);
  const bills = db.bills.filter(b => tx.billIds.includes(b.id));

  document.getElementById('rcp-housing').textContent = db.settings.housingName;
  document.getElementById('rcp-no').textContent = tx.receiptNo;
  document.getElementById('rcp-order').textContent = tx.orderId;
  document.getElementById('rcp-ref').textContent = tx.providerRef;
  document.getElementById('rcp-house').textContent = house ? `Blok ${house.block}-${house.number}` : '-';
  document.getElementById('rcp-name').textContent = house ? house.residentName : currentUser.name;
  document.getElementById('rcp-periods').textContent = bills.map(b => b.period).join(', ');
  document.getElementById('rcp-date').textContent = new Date(tx.paidAt).toLocaleString('id-ID');
  document.getElementById('rcp-amount').textContent = AppCore.formatRp(tx.amount);
  document.getElementById('modal-receipt').classList.remove('hidden');
};

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
