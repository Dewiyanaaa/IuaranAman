let currentUser = null;

function init() {
  currentUser = AppCore.requireSession('warga', 'login.html');
  if (!currentUser) return;
  document.getElementById('nav-house').textContent = currentUser.houseLabel || 'Portal Warga';

  const catSelect = document.getElementById('cmp-cat');
  const otherGroup = document.getElementById('cmp-cat-other-group');
  const otherInput = document.getElementById('cmp-cat-other');
  if (catSelect && otherGroup && otherInput) {
    catSelect.addEventListener('change', () => {
      const isDll = catSelect.value === 'Dll';
      otherGroup.classList.toggle('hidden', !isDll);
      otherInput.required = isDll;
      if (!isDll) otherInput.value = '';
    });
  }

  renderComplaints();
}

function renderComplaints() {
  const db = AppCore.getDb();
  const list = db.complaints
    .filter(c => c.houseId === currentUser.houseId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const el = document.getElementById('my-complaints');
  if (list.length === 0) {
    el.innerHTML = '<p class="text-muted text-sm">Belum ada komplain yang dikirim.</p>';
    return;
  }

  el.innerHTML = list.map(c => `
    <div class="complaint-item">
      <div class="complaint-head">
        <div>
          <strong>${c.title}</strong>
          <span class="text-muted text-sm"> • ${c.category}${c.category === 'Dll' && c.categoryOther ? ` (${c.categoryOther})` : ''}</span>
        </div>
        ${AppCore.statusBadge(c.status)}
      </div>
      <p class="text-sm mt-1">${c.description}</p>
      ${c.photo ? `<img src="${c.photo}" onerror="this.onerror=null;this.src=AppCore.getPlaceholderPhoto('Dokumentasi Komplain')" alt="Foto keluhan" style="max-width:260px;width:100%;border-radius:8px;margin-top:0.65rem;border:1px solid var(--border);" />` : ''}
      ${c.reply || c.replyPhoto ? `
        <div class="complaint-reply">
          ${c.reply ? `<div><strong>Balasan Admin:</strong> ${c.reply}</div>` : ''}
          ${c.replyPhoto ? `<img src="${c.replyPhoto}" onerror="this.onerror=null;this.src=AppCore.getPlaceholderPhoto('Tindak Lanjut Admin')" alt="Foto tindak lanjut" style="max-width:260px;width:100%;border-radius:8px;margin-top:0.5rem;border:1px solid var(--border);" />` : ''}
        </div>
      ` : ''}
    </div>
  `).join('');
}

document.getElementById('complaint-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const fileInput = document.getElementById('cmp-photo');
  const saveComplaint = async (photoData) => {
    const db = AppCore.getDb();
    const category = document.getElementById('cmp-cat').value;
    const categoryOther = category === 'Dll' ? document.getElementById('cmp-cat-other').value.trim() : '';
    const item = {
      id: 'CMP-' + Date.now(),
      houseId: currentUser.houseId,
      houseLabel: currentUser.houseLabel,
      residentName: currentUser.name,
      category,
      categoryOther,
      title: document.getElementById('cmp-title').value.trim(),
      description: document.getElementById('cmp-desc').value.trim(),
      photo: photoData || null,
      status: 'Baru',
      reply: null,
      replyPhoto: null,
      createdAt: new Date().toISOString()
    };
    db.complaints.unshift(item);
    AppCore.saveDb(db);

    try {
      await fetch('../../shared/api/complaints.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          id: item.id,
          house_id: item.houseId,
          house_label: item.houseLabel,
          resident_name: item.residentName,
          category: item.category,
          category_other: item.categoryOther,
          title: item.title,
          description: item.description,
          photo: item.photo,
          created_at: item.createdAt
        })
      });
    } catch {
      // Abaikan jika offline
    }

    e.target.reset();
    const otherGroup = document.getElementById('cmp-cat-other-group');
    const otherInput = document.getElementById('cmp-cat-other');
    if (otherGroup && otherInput) {
      otherGroup.classList.add('hidden');
      otherInput.required = false;
      otherInput.value = '';
    }
    AppCore.showToast('Komplain berhasil dikirim ke pengurus.');
    renderComplaints();
  };

  if (fileInput.files && fileInput.files[0]) {
    AppCore.compressImage(fileInput.files[0], 640, 0.75, saveComplaint);
  } else {
    saveComplaint(null);
  }
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
