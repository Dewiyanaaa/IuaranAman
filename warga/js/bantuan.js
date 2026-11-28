let currentUser = null;

function init() {
  currentUser = AppCore.requireSession('warga', 'login.html');
  if (!currentUser) return;
  const db = AppCore.getDb();

  document.getElementById('nav-house').textContent = currentUser.houseLabel || 'Portal Warga';
  document.getElementById('prof-name').textContent = currentUser.name;
  document.getElementById('prof-house').textContent = currentUser.houseLabel || '-';
  document.getElementById('prof-email').textContent = currentUser.email;
  document.getElementById('prof-housing').textContent = db.settings.housingName;
  document.getElementById('cnt-admin').textContent = db.settings.adminContact;
  document.getElementById('cnt-sec').textContent = db.settings.securityContact;
}

document.getElementById('change-pass-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const errEl = document.getElementById('chg-error');
  const okEl = document.getElementById('chg-success');
  errEl.classList.add('hidden');
  okEl.classList.add('hidden');

  const oldPass = document.getElementById('old-pass').value;
  const newPass = document.getElementById('new-pass').value;
  const confirmPass = document.getElementById('confirm-pass').value;

  if (newPass !== confirmPass) {
    errEl.textContent = 'Konfirmasi password baru tidak cocok.';
    errEl.classList.remove('hidden');
    return;
  }

  try {
    AppCore.changeWargaPassword(currentUser.id, oldPass, newPass);
    okEl.textContent = 'Password berhasil diperbarui.';
    okEl.classList.remove('hidden');
    e.target.reset();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
