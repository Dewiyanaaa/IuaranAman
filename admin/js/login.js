document.getElementById('login-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');
  try {
    AppCore.login(
      document.getElementById('login-email').value,
      document.getElementById('login-password').value,
      'admin'
    );
    window.location.href = 'dashboard.html';
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
});
