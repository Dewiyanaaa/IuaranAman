let deleteTarget = null;

function init() {
  if (!AppCore.requireSession('admin', 'login.html')) return;
  renderPending();
  renderHouses();
}

function renderPending() {
  const db = AppCore.getDb();
  const list = (db.pendingRegistrations || []).filter(r => r.status === 'Menunggu Konfirmasi');
  const tbody = document.getElementById('pending-tbody');
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-muted" style="text-align:center;">Tidak ada permintaan akun baru.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(r => `
    <tr>
      <td><strong>Blok ${r.block}-${r.number}</strong></td>
      <td>${r.name}</td>
      <td>${r.username}</td>
      <td>${r.phone}</td>
      <td><span class="badge badge-warning">${r.status}</span></td>
      <td>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" onclick="accReg('${r.id}')">ACC / Aktifkan</button>
          <button class="btn btn-soft btn-sm" onclick="rejectReg('${r.id}')">Tolak</button>
          <button class="btn btn-outline-danger btn-sm" onclick="confirmDelete('pending', '${r.id}', '${r.name}', 'Blok ${r.block}-${r.number}', '${r.username}')">Hapus Akun</button>
        </div>
      </td>
    </tr>
  `).join('');
}

window.accReg = (id) => {
  AppCore.approveRegistration(id);
  AppCore.showToast('Akun warga berhasil di-ACC dan diaktifkan.');
  renderPending();
  renderHouses();
};

window.rejectReg = (id) => {
  AppCore.rejectRegistration(id);
  AppCore.showToast('Permintaan akun ditolak.');
  renderPending();
};

function renderHouses() {
  const db = AppCore.getDb();
  const tbody = document.getElementById('houses-tbody');
  tbody.innerHTML = db.houses.map(h => {
    const user = db.users.find(u => u.houseId === h.id && u.role === 'warga');
    return `
      <tr>
        <td><strong>Blok ${h.block}-${h.number}</strong></td>
        <td>${h.residentName}</td>
        <td>${user ? user.email : '-'}</td>
        <td>${h.phone}</td>
        <td>${h.isActive ? '<span class="badge badge-success">Aktif</span>' : '<span class="badge badge-danger">Nonaktif</span>'}</td>
        <td>
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
            <button class="btn btn-soft btn-sm" onclick="toggleHouse('${h.id}')">
              ${h.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
            <button class="btn btn-outline-danger btn-sm" onclick="confirmDelete('active', '${h.id}', '${h.residentName}', 'Blok ${h.block}-${h.number}', '${user ? (user.username || user.email) : '-'}')">
              Hapus Akun
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.toggleHouse = (id) => {
  const db = AppCore.getDb();
  const house = db.houses.find(h => h.id === id);
  if (!house) return;
  house.isActive = !house.isActive;
  const user = db.users.find(u => u.houseId === id && u.role === 'warga');
  if (user) user.isActive = house.isActive;
  AppCore.saveDb(db);
  AppCore.showToast('Status rumah & akun diperbarui.');
  renderHouses();
};

document.getElementById('btn-open-add').addEventListener('click', () => {
  document.getElementById('modal-house').classList.remove('hidden');
});

document.getElementById('form-house').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = AppCore.getDb();
  const email = document.getElementById('h-email').value.trim().toLowerCase();
  if (db.users.some(u => u.email.toLowerCase() === email)) {
    AppCore.showToast('Email sudah terdaftar.');
    return;
  }
  const houseId = 'H-' + String(db.houses.length + 1).padStart(2, '0');
  const name = document.getElementById('h-name').value.trim();
  db.houses.push({
    id: houseId,
    block: document.getElementById('h-block').value.trim().toUpperCase(),
    number: document.getElementById('h-number').value.trim(),
    residentName: name,
    phone: document.getElementById('h-phone').value.trim(),
    isActive: true
  });
  db.users.push({
    id: 'U-W' + String(db.users.length + 1).padStart(2, '0'),
    email, password: 'warga123', name, role: 'warga', houseId, isActive: true
  });
  AppCore.saveDb(db);
  document.getElementById('modal-house').classList.add('hidden');
  e.target.reset();
  AppCore.showToast('Rumah & akun warga ditambahkan (password: warga123).');
  renderHouses();
});

window.confirmDelete = (type, id, name, houseLabel, username) => {
  deleteTarget = { type, id };
  document.getElementById('del-name').textContent = name;
  document.getElementById('del-house').textContent = houseLabel;
  document.getElementById('del-username').textContent = username;
  document.getElementById('modal-delete-warga').classList.remove('hidden');
};

document.getElementById('btn-confirm-delete').addEventListener('click', () => {
  if (!deleteTarget) return;
  if (deleteTarget.type === 'pending') {
    AppCore.deletePendingRegistration(deleteTarget.id);
  } else {
    AppCore.deleteWargaAccount(deleteTarget.id);
  }
  deleteTarget = null;
  document.getElementById('modal-delete-warga').classList.add('hidden');
  AppCore.showToast('Akun warga berhasil dihapus.');
  renderPending();
  renderHouses();
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
