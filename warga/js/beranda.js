let currentUser = null;
let selectedBills = new Set();
let activeQr = null;
let lastOrderId = null;
let countdownTimer = null;

function clearTimers() {
  if (countdownTimer) clearInterval(countdownTimer);
}

function init() {
  currentUser = AppCore.requireSession('warga', 'login.html');
  if (!currentUser) return;
  document.getElementById('nav-house').textContent = currentUser.houseLabel || 'Portal Warga';
  document.getElementById('warga-house-info').textContent = `Unit Rumah: ${currentUser.houseLabel || '-'} (${currentUser.name})`;
  renderAnnouncements();
  renderBills();
  renderNotifications();
}

function renderAnnouncements() {
  const db = AppCore.getDb();
  const el = document.getElementById('warga-announcements');
  if (!db.announcements || db.announcements.length === 0) {
    el.innerHTML = '';
    return;
  }
  const latest = db.announcements[0];
  el.innerHTML = `
    <div class="alert alert-info">
      <strong>Pengumuman: ${latest.title}</strong>
      <div class="text-sm">${latest.content}</div>
    </div>
  `;
}

function renderNotifications() {
  const db = AppCore.getDb();
  const notifs = db.notifications.filter(n => n.targetRole === 'warga' && n.houseId === currentUser.houseId);
  const unread = notifs.filter(n => !n.isRead).length;
  const badge = document.getElementById('notif-badge');
  badge.textContent = unread;
  badge.classList.toggle('hidden', unread === 0);

  const list = document.getElementById('notif-list');
  list.innerHTML = notifs.length === 0
    ? '<div class="text-muted text-sm" style="padding:1rem;text-align:center;">Belum ada notifikasi.</div>'
    : notifs.map(n => `
      <div class="notif-item ${n.isRead ? '' : 'unread'}">
        <strong>${n.title}</strong>
        <div>${n.message}</div>
        <div class="text-muted" style="font-size:0.72rem;margin-top:2px;">${new Date(n.createdAt).toLocaleString('id-ID')}</div>
      </div>
    `).join('');
}

function renderBills() {
  const db = AppCore.getDb();
  const unpaid = db.bills
    .filter(b => b.houseId === currentUser.houseId && b.status !== 'Lunas')
    .sort((a, b) => b.period.localeCompare(a.period));

  selectedBills.clear();
  updatePayButton();

  const list = document.getElementById('warga-bills-list');
  if (unpaid.length === 0) {
    list.innerHTML = '<p class="text-muted">Semua tagihan sudah lunas! Lihat menu <a href="riwayat.html">Riwayat</a> untuk kwitansi.</p>';
  } else {
    list.innerHTML = unpaid.map(b => {
      const canSelect = b.status === 'Belum Bayar' || b.status === 'Kedaluwarsa/Batal';
      return `
        <div class="bill-item">
          <div class="bill-left">
            ${canSelect ? `<input type="checkbox" onchange="toggleBill('${b.id}', this.checked)" />` : ''}
            <div>
              <div class="bill-period">Periode ${b.period}</div>
              <div class="text-muted text-sm">${AppCore.formatRp(b.amount)}</div>
            </div>
          </div>
          <div class="bill-right">${AppCore.statusBadge(b.status)}</div>
        </div>
      `;
    }).join('');
  }

  const pendingTx = db.transactions.find(
    t => t.houseId === currentUser.houseId && t.status === 'pending' && new Date(t.expiresAt).getTime() > Date.now()
  );
  if (pendingTx) showActiveQr(pendingTx);
  else hideActiveQr();
}

window.toggleBill = (id, checked) => {
  if (checked) selectedBills.add(id);
  else selectedBills.delete(id);
  updatePayButton();
};

function updatePayButton() {
  const btn = document.getElementById('btn-pay-selected');
  document.getElementById('selected-count').textContent = selectedBills.size;
  btn.classList.toggle('hidden', selectedBills.size === 0);
}

async function syncQrisBackend(payload) {
  try {
    const res = await fetch('../../shared/api/qris-transaction.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

document.getElementById('btn-pay-selected').addEventListener('click', async () => {
  try {
    const res = AppCore.createOrGetQr(currentUser.houseId, [...selectedBills]);
    if (res.transaction) {
      await syncQrisBackend({
        action: 'create',
        order_id: res.transaction.orderId,
        house_id: currentUser.houseId,
        bill_ids: res.transaction.billIds || [...selectedBills],
        amount: res.transaction.amount
      });
    }
    AppCore.showToast(res.message);
    renderBills();
  } catch (err) {
    AppCore.showToast(err.message);
  }
});

function showActiveQr(tx) {
  clearTimers();
  activeQr = tx;
  lastOrderId = tx.orderId;
  document.getElementById('warga-qr-section').classList.remove('hidden');
  document.getElementById('qr-order-id').textContent = tx.orderId;
  document.getElementById('qr-amount').textContent = AppCore.formatRp(tx.amount);
  AppCore.renderQrSvg(document.getElementById('qr-svg-box'), tx.orderId + '|' + tx.amount);

  const updateCountdown = () => {
    const diff = Math.max(0, Math.floor((new Date(tx.expiresAt).getTime() - Date.now()) / 1000));
    const m = String(Math.floor(diff / 60)).padStart(2, '0');
    const s = String(diff % 60).padStart(2, '0');
    document.getElementById('qr-countdown').textContent = `${m}:${s}`;
    if (diff === 0) {
      clearTimers();
      AppCore.showToast('QRIS telah kedaluwarsa. Silakan buat QR baru.');
      renderBills();
    }
  };
  updateCountdown();
  countdownTimer = setInterval(updateCountdown, 1000);
}

function hideActiveQr() {
  clearTimers();
  activeQr = null;
  document.getElementById('warga-qr-section').classList.add('hidden');
}

document.getElementById('btn-sim-pay').addEventListener('click', async () => {
  if (!activeQr) return;
  try {
    const srv = await syncQrisBackend({
      action: 'pay',
      order_id: activeQr.orderId,
      house_id: currentUser.houseId,
      bill_ids: activeQr.billIds || [],
      amount: activeQr.amount
    });
    if (srv && srv.locked && !srv.ok) {
      AppCore.showToast(srv.message);
      return;
    }
    const res = AppCore.simulateWebhookPaid(activeQr.orderId);
    AppCore.showToast((srv && srv.message) ? srv.message : ('Transaksi berhasil. ' + res.message));
    renderBills();
    renderNotifications();
  } catch (err) {
    AppCore.showToast(err.message);
  }
});

document.getElementById('btn-sim-dup').addEventListener('click', async () => {
  const targetOrder = activeQr ? activeQr.orderId : lastOrderId;
  if (!targetOrder) return;
  try {
    const srv = await syncQrisBackend({ action: 'pay', order_id: targetOrder });
    if (srv && srv.locked && !srv.ok) {
      AppCore.showToast(srv.message);
      return;
    }
    const res = AppCore.simulateWebhookPaid(targetOrder);
    AppCore.showToast(res.idempotent ? 'Idempotent OK: ' + res.message : res.message);
  } catch (err) {
    AppCore.showToast(err.message);
  }
});

document.getElementById('btn-sim-expire').addEventListener('click', async () => {
  if (!activeQr) return;
  await syncQrisBackend({ action: 'expire', order_id: activeQr.orderId });
  AppCore.simulateExpire(activeQr.orderId);
  AppCore.showToast('QR disimulasikan kedaluwarsa dan dikunci.');
  renderBills();
});

document.getElementById('btn-notif').addEventListener('click', () => {
  document.getElementById('notif-drawer').classList.toggle('hidden');
});

document.getElementById('btn-read-notifs').addEventListener('click', () => {
  const db = AppCore.getDb();
  db.notifications.forEach(n => {
    if (n.targetRole === 'warga' && n.houseId === currentUser.houseId) n.isRead = true;
  });
  AppCore.saveDb(db);
  renderNotifications();
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
