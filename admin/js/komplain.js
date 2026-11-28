function init() {
  if (!AppCore.requireSession('admin', 'login.html')) return;
  document.getElementById('cmp-filter').addEventListener('change', renderComplaints);
  document.getElementById('cmp-cat-filter').addEventListener('change', renderComplaints);
  renderComplaints();
}

function renderComplaints() {
  const db = AppCore.getDb();
  const filter = document.getElementById('cmp-filter').value;
  const catFilter = document.getElementById('cmp-cat-filter').value;
  let list = [...db.complaints].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (filter !== 'ALL') list = list.filter(c => c.status === filter);
  if (catFilter !== 'ALL') list = list.filter(c => c.category === catFilter);

  const el = document.getElementById('admin-complaints-list');
  if (list.length === 0) {
    el.innerHTML = '<div class="card"><p class="text-muted">Tidak ada komplain.</p></div>';
    return;
  }

  el.innerHTML = list.map(c => `
    <div class="cmp-card">
      <div class="cmp-head">
        <div>
          <strong>${c.title}</strong>
          <span class="text-muted text-sm"> • ${c.houseLabel} (${c.residentName}) • ${c.category}${c.category === 'Dll' && c.categoryOther ? ` (${c.categoryOther})` : ''}</span>
        </div>
        ${AppCore.statusBadge(c.status)}
      </div>
      <p class="text-sm mt-1">${c.description}</p>
      ${c.photo ? `<img src="${c.photo}" onerror="this.onerror=null;this.src=AppCore.getPlaceholderPhoto('Dokumentasi Warga')" alt="Foto dari warga" style="max-width:260px;width:100%;border-radius:8px;margin-top:0.65rem;border:1px solid var(--border);" />` : ''}
      ${c.replyPhoto ? `<div class="text-sm text-muted mt-1">Foto tindak lanjut saat ini:</div><img src="${c.replyPhoto}" onerror="this.onerror=null;this.src=AppCore.getPlaceholderPhoto('Tindak Lanjut Admin')" alt="Foto tindak lanjut" style="max-width:220px;width:100%;border-radius:8px;margin-top:0.25rem;border:1px solid var(--border);" />` : ''}
      <div class="cmp-actions">
        <input type="text" id="rep-${c.id}" class="input-sm" style="flex:1;min-width:200px;" value="${c.reply || ''}" placeholder="Tulis balasan tindak lanjut..." />
        <input type="file" id="rep-photo-${c.id}" accept="image/*" class="input-sm" />
        <select id="st-${c.id}" class="input-sm">
          <option value="Baru" ${c.status === 'Baru' ? 'selected' : ''}>Baru</option>
          <option value="Diproses" ${c.status === 'Diproses' ? 'selected' : ''}>Diproses</option>
          <option value="Selesai" ${c.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
        </select>
        <button class="btn btn-primary btn-sm" onclick="saveComplaint('${c.id}')">Simpan</button>
      </div>
    </div>
  `).join('');
}

window.saveComplaint = (id) => {
  const fileInput = document.getElementById('rep-photo-' + id);
  const applySave = async (replyPhotoData) => {
    const db = AppCore.getDb();
    const c = db.complaints.find(x => x.id === id);
    if (!c) return;
    c.reply = document.getElementById('rep-' + id).value.trim();
    c.status = document.getElementById('st-' + id).value;
    if (replyPhotoData) c.replyPhoto = replyPhotoData;
    AppCore.saveDb(db);

    try {
      await fetch('../../shared/api/complaints.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          id: c.id,
          reply: c.reply,
          status: c.status,
          reply_photo: c.replyPhoto || null
        })
      });
    } catch {
      // Abaikan jika offline
    }

    AppCore.showToast('Tindak lanjut komplain disimpan.');
    renderComplaints();
  };

  if (fileInput && fileInput.files && fileInput.files[0]) {
    AppCore.compressImage(fileInput.files[0], 640, 0.75, applySave);
  } else {
    applySave(null);
  }
};

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
