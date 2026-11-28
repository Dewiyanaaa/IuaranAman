function init() {
  if (!AppCore.requireSession('admin', 'login.html')) return;
  const db = AppCore.getDb();
  const periods = [...new Set(db.bills.map(b => b.period))].sort().reverse();
  const sel = document.getElementById('rem-period');
  sel.innerHTML = periods.map(p => `<option value="${p}">Periode ${p}</option>`).join('');
  sel.addEventListener('change', renderUnpaid);
  renderUnpaid();
  renderLogs();
}

function normalizeWaNumber(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (digits.startsWith('8')) digits = '62' + digits;
  return digits.length >= 9 ? digits : '';
}

function buildMessage(house, period, amount) {
  return `Yth. Bapak/Ibu ${house.residentName} (Blok ${house.block}-${house.number}), mohon segera melunasi iuran keamanan Nurmita Mas 2 dan 3 periode ${period} sebesar ${AppCore.formatRp(amount)} sebelum akhir bulan melalui portal warga IuranAman. Terima kasih.`;
}

function renderUnpaid() {
  const db = AppCore.getDb();
  const period = document.getElementById('rem-period').value;
  const unpaid = db.bills.filter(b => b.period === period && b.status !== 'Lunas');
  const tbody = document.getElementById('rem-tbody');

  if (unpaid.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-muted" style="text-align:center;">Semua rumah sudah lunas pada periode ini!</td></tr>';
    return;
  }

  tbody.innerHTML = unpaid.map(b => {
    const h = db.houses.find(x => x.id === b.houseId);
    const lastLog = db.reminderLogs.find(l => l.houseId === b.houseId && l.period === period);
    return `
      <tr>
        <td><strong>Blok ${h ? `${h.block}-${h.number}` : b.houseId}</strong></td>
        <td>${h ? h.residentName : '-'}</td>
        <td>${AppCore.formatRp(b.amount)}</td>
        <td>${lastLog ? new Date(lastLog.sentAt).toLocaleString('id-ID') + ` (${lastLog.channel})` : '-'}</td>
        <td>
          <div class="action-group">
            <button type="button" class="btn btn-primary btn-sm" onclick="sendWa('${b.houseId}', '${period}', ${b.amount})">WhatsApp</button>
            <button type="button" class="btn btn-soft btn-sm" onclick="sendEmail('${b.houseId}', '${period}', ${b.amount})">Email</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function logReminder(houseId, period, channel, message) {
  const db = AppCore.getDb();
  db.reminderLogs.unshift({
    id: 'REM-' + Date.now(),
    houseId, period, channel, message,
    sentAt: new Date().toISOString()
  });
  AppCore.saveDb(db);
  renderUnpaid();
  renderLogs();
}

window.sendWa = (houseId, period, amount) => {
  const db = AppCore.getDb();
  const h = db.houses.find(x => x.id === houseId);
  if (!h) return;
  const nomor62 = normalizeWaNumber(h.phone);
  if (!nomor62) {
    AppCore.showToast(`Nomor WhatsApp untuk Blok ${h.block}-${h.number} kosong atau tidak valid.`);
    return;
  }
  const msg = buildMessage(h, period, amount);
  logReminder(houseId, period, 'WhatsApp', msg);
  AppCore.showToast(`Membuka WhatsApp untuk Blok ${h.block}-${h.number}...`);
  const waUrl = `https://wa.me/${nomor62}?text=${encodeURIComponent(msg)}`;
  const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
  if (!win) {
    window.location.href = waUrl;
  }
};

window.sendEmail = (houseId, period, amount) => {
  const db = AppCore.getDb();
  const h = db.houses.find(x => x.id === houseId);
  const u = db.users.find(x => x.houseId === houseId && x.role === 'warga');
  if (!h || !u) return;
  const msg = buildMessage(h, period, amount);
  logReminder(houseId, period, 'Email', msg);
  AppCore.showToast(`Pengingat Email dicatat untuk ${u.email}.`);
  window.open(`mailto:${u.email}?subject=${encodeURIComponent('Pengingat Iuran Keamanan ' + period)}&body=${encodeURIComponent(msg)}`);
};

document.getElementById('btn-remind-all').addEventListener('click', async () => {
  const db = AppCore.getDb();
  const period = document.getElementById('rem-period').value;
  const unpaid = db.bills.filter(b => b.period === period && b.status !== 'Lunas');
  if (unpaid.length === 0) {
    AppCore.showToast('Tidak ada warga dengan tagihan belum lunas pada periode ini.');
    return;
  }

  const queue = [];
  const payloadItems = [];
  unpaid.forEach(b => {
    const h = db.houses.find(x => x.id === b.houseId);
    if (!h) return;
    const nomor62 = normalizeWaNumber(h.phone);
    const msg = buildMessage(h, period, b.amount);
    queue.push({ house: h, period, amount: b.amount, nomor62, msg, status: nomor62 ? 'simulasi' : 'gagal' });
    payloadItems.push({
      warga_id: h.id,
      nama: h.residentName,
      blok: `Blok ${h.block}-${h.number}`,
      nomor_wa_raw: h.phone,
      nomor_wa: nomor62,
      periode: period,
      nominal: b.amount,
      pesan: msg
    });
    db.reminderLogs.unshift({
      id: 'REM-' + Date.now() + '-' + h.id,
      houseId: h.id, period, channel: 'Massal WA',
      message: msg,
      sentAt: new Date().toISOString()
    });
  });

  if (queue.length === 0) {
    AppCore.showToast('Data rumah untuk tagihan belum lunas tidak ditemukan.');
    return;
  }

  const btnRemindAll = document.getElementById('btn-remind-all');
  const origBtnText = btnRemindAll.textContent;
  btnRemindAll.disabled = true;
  btnRemindAll.textContent = 'Mengirim...';

  // Kirim batch ke endpoint PHP relatif agar jalan di XAMPP apa pun nama folder proyeknya
  const isStaticServer = ['5500', '5501'].includes(window.location.port) || window.location.protocol === 'file:';
  if (!isStaticServer) {
    try {
      const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
      const res = await fetch('../api/wa-reminders-mass.php', {
        method: 'POST',
        headers,
        body: JSON.stringify({ items: payloadItems })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items)) {
          data.items.forEach((srvItem, i) => {
            if (queue[i]) {
              queue[i].status = srvItem.status || queue[i].status;
              queue[i].reason = srvItem.reason || '';
            }
          });
        }
      } else {
        AppCore.showToast(`Server mengembalikan status ${res.status}. Menggunakan mode simulasi lokal.`);
      }
    } catch {
      // Offline / static mode: tetap gunakan hasil simulasi lokal tanpa error
    }
  }

  btnRemindAll.disabled = false;
  btnRemindAll.textContent = origBtnText;

  AppCore.saveDb(db);
  renderUnpaid();
  renderLogs();

  const queueCard = document.getElementById('mass-queue-card');
  const queueList = document.getElementById('mass-queue-list');
  queueList.innerHTML = queue.map((item, idx) => {
    const badgeCls = item.status === 'terkirim' ? 'badge-success' : (item.status === 'gagal' ? 'badge-danger' : (item.status === 'perlu_konfigurasi_api' ? 'badge-warning' : 'badge-info'));
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;padding:0.75rem;background:#fff;border:1px solid var(--border);border-radius:8px;margin-bottom:0.5rem;">
        <div>
          <strong>#${idx + 1} Blok ${item.house.block}-${item.house.number} (${item.house.residentName})</strong>
          <div class="text-sm text-muted">${item.nomor62 ? '+' + item.nomor62 : 'Nomor WA tidak valid'} • ${AppCore.formatRp(item.amount)}</div>
          ${item.reason ? `<div class="text-sm" style="color:var(--navy);margin-top:2px;">Info Fonnte: ${item.reason}</div>` : ''}
        </div>
        <div class="action-group">
          <span id="q-status-${idx}" class="badge ${badgeCls}">${item.status}</span>
        </div>
      </div>
    `;
  }).join('');

  window._massWaQueue = queue;
  queueCard.classList.remove('hidden');
  AppCore.showToast(`Peringatan massal selesai diproses untuk ${queue.length} warga.`);
});

function renderLogs() {
  const db = AppCore.getDb();
  const el = document.getElementById('rem-logs');
  if (db.reminderLogs.length === 0) {
    el.innerHTML = 'Belum ada log pengingat.';
    return;
  }
  el.innerHTML = db.reminderLogs.slice(0, 10).map(l => `
    <div style="padding:0.45rem 0;border-bottom:1px solid var(--border);">
      <strong>[${l.channel}]</strong> Periode ${l.period} • ${new Date(l.sentAt).toLocaleString('id-ID')}
      <div class="text-muted">${l.message}</div>
    </div>
  `).join('');
}

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
