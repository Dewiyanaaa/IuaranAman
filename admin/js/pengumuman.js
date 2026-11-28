function init() {
  if (!AppCore.requireSession('admin', 'login.html')) return;
  renderAnnouncements();
}

function renderAnnouncements() {
  const db = AppCore.getDb();
  const el = document.getElementById('ann-list');
  if (db.announcements.length === 0) {
    el.innerHTML = '<p class="text-muted text-sm">Belum ada pengumuman.</p>';
    return;
  }
  el.innerHTML = db.announcements.map(a => `
    <div class="ann-item">
      <div>
        <strong>${a.title}</strong>
        <div class="text-sm mt-1">${a.content}</div>
        <div class="text-muted" style="font-size:0.75rem;margin-top:4px;">${new Date(a.createdAt).toLocaleString('id-ID')}</div>
      </div>
      <button class="btn btn-outline-danger btn-sm" onclick="deleteAnn('${a.id}')">Hapus</button>
    </div>
  `).join('');
}

window.deleteAnn = (id) => {
  const db = AppCore.getDb();
  db.announcements = db.announcements.filter(a => a.id !== id);
  AppCore.saveDb(db);
  AppCore.showToast('Pengumuman dihapus.');
  renderAnnouncements();
};

document.getElementById('ann-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const db = AppCore.getDb();
  db.announcements.unshift({
    id: 'ANN-' + Date.now(),
    title: document.getElementById('ann-title').value.trim(),
    content: document.getElementById('ann-content').value.trim(),
    createdAt: new Date().toISOString()
  });
  AppCore.saveDb(db);
  e.target.reset();
  AppCore.showToast('Pengumuman diterbitkan.');
  renderAnnouncements();
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
