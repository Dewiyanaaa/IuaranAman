window.switchAuthMode = function (mode) {
  document.querySelectorAll('.auth-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.mode === mode);
  });
  const loginForm = document.getElementById('login-form');
  const regForm = document.getElementById('register-form');
  const regSuccess = document.getElementById('reg-success');
  if (loginForm) loginForm.classList.toggle('hidden', mode !== 'login');
  if (regForm) regForm.classList.toggle('hidden', mode !== 'register');
  if (regSuccess) regSuccess.classList.add('hidden');
};

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => window.switchAuthMode(tab.dataset.mode));
  });

  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const errEl = document.getElementById('login-error');
      if (errEl) errEl.classList.add('hidden');
      try {
        AppCore.login(
          document.getElementById('login-email').value,
          document.getElementById('login-password').value,
          'warga'
        );
        window.location.href = 'beranda.html';
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
        }
      }
    });
  }

  const registerForm = document.getElementById('register-form');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('reg-error');
      if (errEl) errEl.classList.add('hidden');
      const password = document.getElementById('reg-password').value;
      if (password.length < 6) {
        if (errEl) {
          errEl.textContent = 'Password minimal 6 karakter.';
          errEl.classList.remove('hidden');
        }
        return;
      }
      try {
        const nameVal = document.getElementById('reg-name').value.trim();
        const houseRaw = document.getElementById('reg-house').value.trim();
        const phoneVal = document.getElementById('reg-phone').value.trim();
        const parts = houseRaw.split(/[-/\s]+/).filter(Boolean);
        const block = (parts[0] || houseRaw || 'A').toUpperCase();
        const number = parts[1] || '01';
        const autoUsername = nameVal.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) + number;

        const { reg, adminWaNumber } = AppCore.registerWarga({
          block,
          number,
          name: nameVal,
          username: autoUsername,
          password,
          phone: phoneVal
        });

        try {
          await fetch('../../shared/api/accounts.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
              name: nameVal,
              house_label: houseRaw,
              phone: phoneVal,
              username: reg.username,
              password
            })
          });
        } catch {
          // Abaikan jika offline
        }

        const msg = `Halo Admin Nurmita Mas 2 dan 3, saya warga baru ingin konfirmasi aktivasi akun:\n- Nama: ${reg.name}\n- Rumah: Blok ${reg.block}-${reg.number}\n- Username: ${reg.username}\n- No. WA: ${reg.phone}\nMohon di-ACC. Terima kasih.`;
        const waBtn = document.getElementById('btn-wa-admin');
        if (waBtn) waBtn.href = `https://wa.me/${adminWaNumber}?text=${encodeURIComponent(msg)}`;
        const regSuccess = document.getElementById('reg-success');
        if (regSuccess) regSuccess.classList.remove('hidden');
        e.target.reset();
      } catch (err) {
        if (errEl) {
          errEl.textContent = err.message;
          errEl.classList.remove('hidden');
        }
      }
    });
  }

  let foundResetUserId = null;

  const btnOpenForgot = document.getElementById('btn-open-forgot');
  if (btnOpenForgot) {
    btnOpenForgot.addEventListener('click', () => {
      foundResetUserId = null;
      document.getElementById('forgot-find-error').classList.add('hidden');
      document.getElementById('forgot-result').classList.add('hidden');
      document.getElementById('forgot-find-form').reset();
      document.getElementById('forgot-reset-form').reset();
      document.getElementById('modal-forgot').classList.remove('hidden');
    });
  }

  const forgotFindForm = document.getElementById('forgot-find-form');
  if (forgotFindForm) {
    forgotFindForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const errEl = document.getElementById('forgot-find-error');
      errEl.classList.add('hidden');
      document.getElementById('forgot-result').classList.add('hidden');
      try {
        const { user, house, adminWaNumber } = AppCore.findWargaForReset(document.getElementById('forgot-query').value);
        foundResetUserId = user.id;
        const label = house ? `Blok ${house.block}-${house.number}` : '-';
        document.getElementById('forgot-acc-info').textContent = `${user.name} (${label})`;
        const msg = `Halo Admin Nurmita Mas 2 dan 3, saya ${user.name} (${label}, username: ${user.username || user.email}) mengajukan reset password akun IuranAman.`;
        document.getElementById('btn-forgot-wa').href = `https://wa.me/${adminWaNumber}?text=${encodeURIComponent(msg)}`;
        document.getElementById('forgot-reset-error').classList.add('hidden');
        document.getElementById('forgot-reset-ok').classList.add('hidden');
        document.getElementById('forgot-result').classList.remove('hidden');
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });
  }

  const forgotResetForm = document.getElementById('forgot-reset-form');
  if (forgotResetForm) {
    forgotResetForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const errEl = document.getElementById('forgot-reset-error');
      const okEl = document.getElementById('forgot-reset-ok');
      errEl.classList.add('hidden');
      okEl.classList.add('hidden');
      const p1 = document.getElementById('forgot-new-pass').value;
      const p2 = document.getElementById('forgot-confirm-pass').value;
      if (p1 !== p2) {
        errEl.textContent = 'Konfirmasi password baru tidak cocok.';
        errEl.classList.remove('hidden');
        return;
      }
      try {
        AppCore.resetWargaPassword(foundResetUserId, p1);
        okEl.textContent = 'Password berhasil diperbarui. Silakan tutup jendela ini dan login menggunakan password baru.';
        okEl.classList.remove('hidden');
        e.target.reset();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });
  }
});
