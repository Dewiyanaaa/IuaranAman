function init() {
  const user = AppCore.requireSession('admin', 'login.html');
  if (!user) return;
  const db = AppCore.getDb();
  const periods = [...new Set(db.bills.map(b => b.period))].sort().reverse();
  const sel = document.getElementById('dash-period');
  sel.innerHTML = periods.map(p => `<option value="${p}">Periode ${p}</option>`).join('');
  sel.addEventListener('change', renderDashboard);
  renderDashboard();
  renderNotifications();
}

function renderDashboard() {
  const db = AppCore.getDb();
  const period = document.getElementById('dash-period').value;
  const bills = db.bills.filter(b => b.period === period);
  const paid = bills.filter(b => b.status === 'Lunas');
  const unpaid = bills.filter(b => b.status !== 'Lunas');

  document.getElementById('kpi-income').textContent = AppCore.formatRp(paid.reduce((s, b) => s + b.amount, 0));
  document.getElementById('kpi-paid').textContent = paid.length;
  document.getElementById('kpi-unpaid').textContent = unpaid.length;
  document.getElementById('kpi-arrears').textContent = AppCore.formatRp(unpaid.reduce((s, b) => s + b.amount, 0));
}

function renderNotifications() {
  const db = AppCore.getDb();
  const notifs = db.notifications.filter(n => n.targetRole === 'admin');
  const unread = notifs.filter(n => !n.isRead).length;
  const badge = document.getElementById('notif-badge');
  badge.textContent = unread;
  badge.classList.toggle('hidden', unread === 0);

  const list = document.getElementById('notif-list');
  const feed = document.getElementById('dash-notif-feed');
  const html = notifs.length === 0
    ? '<div class="text-muted text-sm" style="padding:1rem;text-align:center;">Belum ada notifikasi.</div>'
    : notifs.slice(0, 8).map(n => `
      <div class="notif-item ${n.isRead ? '' : 'unread'}">
        <strong>${n.title}</strong>
        <div>${n.message}</div>
        <div class="text-muted" style="font-size:0.72rem;margin-top:2px;">${new Date(n.createdAt).toLocaleString('id-ID')}</div>
      </div>
    `).join('');
  list.innerHTML = html;
  feed.innerHTML = html;
}

document.getElementById('btn-notif').addEventListener('click', () => {
  document.getElementById('notif-drawer').classList.toggle('hidden');
});

document.getElementById('btn-read-notifs').addEventListener('click', () => {
  const db = AppCore.getDb();
  db.notifications.forEach(n => { if (n.targetRole === 'admin') n.isRead = true; });
  AppCore.saveDb(db);
  renderNotifications();
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

const adminPostForm = document.getElementById('admin-post-form');
if (adminPostForm) {
  adminPostForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const caption = document.getElementById('admin-post-caption').value.trim();
    const filesInput = document.getElementById('admin-post-photos');
    const files = filesInput && filesInput.files ? [...filesInput.files] : [];
    if (files.length > 10) {
      AppCore.showToast('Maksimal 10 foto dalam satu postingan.');
      return;
    }
    const adminUser = AppCore.requireSession('admin', 'login.html');
    if (!adminUser) return;

    const fd = new FormData();
    fd.append('action', 'create');
    fd.append('author_role', 'admin');
    fd.append('author_id', adminUser.id);
    fd.append('author_name', adminUser.name);
    fd.append('house_label', 'Pengurus RT');
    fd.append('caption', caption);
    files.forEach(f => fd.append('photos[]', f));

    try {
      const res = await fetch('../../shared/api/posts.php', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        AppCore.showToast(data.message || 'Gagal menerbitkan postingan.');
        return;
      }
      adminPostForm.reset();
      AppCore.showToast(data.message || 'Postingan berhasil diterbitkan.');
    } catch {
      AppCore.showToast('Gagal terhubung ke server.');
    }
  });
}

init();
