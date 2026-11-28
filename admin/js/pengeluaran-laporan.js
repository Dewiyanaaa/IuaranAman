function init() {
  if (!AppCore.requireSession('admin', 'login.html')) return;
  const db = AppCore.getDb();
  const periods = [...new Set(db.bills.map(b => b.period))].sort().reverse();
  const sel = document.getElementById('rep-period');
  sel.innerHTML = periods.map(p => `<option value="${p}">Periode ${p}</option>`).join('');
  sel.addEventListener('change', renderAll);
  renderAll();
}

async function renderAll() {
  const db = AppCore.getDb();
  const period = document.getElementById('rep-period').value;
  const cash = AppCore.getCashSummary(db);

  let sqliteIncome = 0;
  try {
    const res = await fetch('../../shared/api/qris-transaction.php?action=summary', {
      headers: { 'Accept': 'application/json' }
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok && Number(data.total_lunas_amount) > 0) {
        sqliteIncome = Number(data.total_lunas_amount);
      }
    }
  } catch {
    // Abaikan jika backend PHP tidak tersedia
  }

  document.getElementById('kpi-initial').textContent = AppCore.formatRp(cash.initialBalance);
  document.getElementById('kpi-income').textContent = AppCore.formatRp(cash.totalIncome + sqliteIncome);
  document.getElementById('kpi-expense').textContent = AppCore.formatRp(cash.totalExpense);
  document.getElementById('kpi-balance').textContent = AppCore.formatRp(cash.currentBalance + sqliteIncome);

  const paidBills = db.bills.filter(b => b.period === period && b.status === 'Lunas');
  const monthIncome = paidBills.reduce((s, b) => s + b.amount, 0) + sqliteIncome;
  const exps = db.expenses.filter(e => e.period === period);
  const monthExpenseTotal = exps.reduce((s, e) => s + e.amount, 0);
  const uangSisa = monthIncome - monthExpenseTotal;

  const expEl = document.getElementById('admin-expense-list');
  const rows = [
    ...paidBills.map(b => {
      const h = db.houses.find(x => x.id === b.houseId);
      return {
        date: `${period}-01`,
        desc: `Iuran Warga (${h ? `Blok ${h.block}-${h.number}` : b.houseId})`,
        cat: 'Pemasukan',
        inAmt: b.amount,
        outAmt: 0
      };
    }),
    ...exps.map(e => ({
      date: e.date || `${period}-28`,
      desc: e.description || e.category,
      cat: e.category,
      inAmt: 0,
      outAmt: e.amount
    }))
  ].sort((a, b) => a.date.localeCompare(b.date));

  expEl.innerHTML = rows.length === 0
    ? '<p class="text-muted text-sm">Belum ada transaksi pemasukan atau pengeluaran pada periode ini.</p>'
    : `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Keterangan</th>
              <th>Kategori</th>
              <th>Pemasukan</th>
              <th>Terpakai</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td>${r.date}</td>
                <td>${r.desc}</td>
                <td>${r.cat}</td>
                <td class="text-success">${r.inAmt > 0 ? AppCore.formatRp(r.inAmt) : '-'}</td>
                <td class="text-danger">${r.outAmt > 0 ? AppCore.formatRp(r.outAmt) : '-'}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr>
              <th colspan="3">Total Periode ${period} (Uang Sisa: ${AppCore.formatRp(uangSisa)})</th>
              <th class="text-success">${AppCore.formatRp(monthIncome)}</th>
              <th class="text-danger">${AppCore.formatRp(monthExpenseTotal)}</th>
            </tr>
          </tfoot>
        </table>
      </div>
    `;

  const comments = db.reportComments.filter(c => c.period === period);
  const cmtEl = document.getElementById('admin-comments-list');
  cmtEl.innerHTML = comments.length === 0
    ? '<p class="text-muted text-sm">Belum ada komentar warga pada periode ini.</p>'
    : comments.map(c => `
      <div class="comment-box">
        <strong>${c.authorName}</strong>
        <div class="mt-1">${c.text}</div>
        ${c.reply
          ? `<div class="alert alert-info mt-1"><strong>Balasan Anda:</strong> ${c.reply}</div>`
          : `<div class="mt-1" style="display:flex;gap:0.5rem;">
              <input type="text" id="reply-${c.id}" class="input-sm" style="flex:1;" placeholder="Tulis balasan..." />
              <button class="btn btn-primary btn-sm" onclick="replyComment('${c.id}')">Balas</button>
            </div>`}
      </div>
    `).join('');

  const periods = [...new Set(db.bills.map(b => b.period))].sort().reverse();
  document.getElementById('annual-tbody').innerHTML = periods.map(p => {
    const inc = db.bills.filter(b => b.period === p && b.status === 'Lunas').reduce((s, b) => s + b.amount, 0);
    const exp = db.expenses.filter(e => e.period === p).reduce((s, e) => s + e.amount, 0);
    return `
      <tr>
        <td><strong>${p}</strong></td>
        <td class="text-success">${AppCore.formatRp(inc)}</td>
        <td class="text-danger">${AppCore.formatRp(exp)}</td>
        <td><strong>${AppCore.formatRp(inc - exp)}</strong></td>
      </tr>
    `;
  }).join('');
}

window.replyComment = (id) => {
  const input = document.getElementById('reply-' + id);
  if (!input || !input.value.trim()) return;
  const db = AppCore.getDb();
  const c = db.reportComments.find(x => x.id === id);
  if (c) {
    c.reply = input.value.trim();
    AppCore.saveDb(db);
    AppCore.showToast('Balasan komentar disimpan.');
    renderAll();
  }
};

document.getElementById('btn-edit-initial').addEventListener('click', () => {
  const db = AppCore.getDb();
  const val = prompt('Masukkan Saldo Awal Kas (Rp):', db.settings.initialBalance);
  if (val !== null && !isNaN(Number(val))) {
    db.settings.initialBalance = Number(val);
    AppCore.saveDb(db);
    AppCore.showToast('Saldo awal kas diperbarui.');
    renderAll();
  }
});

document.getElementById('form-expense').addEventListener('submit', (e) => {
  e.preventDefault();
  const period = document.getElementById('rep-period').value;
  const fileInput = document.getElementById('exp-photo');
  const saveExpense = (photoDataUrl) => {
    const db = AppCore.getDb();
    db.expenses.unshift({
      id: 'EXP-' + Date.now(),
      period,
      category: document.getElementById('exp-cat').value.trim(),
      amount: Number(document.getElementById('exp-amount').value),
      description: document.getElementById('exp-desc').value.trim(),
      date: new Date().toISOString().slice(0, 10),
      photo: photoDataUrl || null
    });
    AppCore.saveDb(db);
    e.target.reset();
    AppCore.showToast('Pengeluaran berhasil dicatat.');
    renderAll();
  };

  if (fileInput.files && fileInput.files[0]) {
    const reader = new FileReader();
    reader.onload = () => saveExpense(reader.result);
    reader.readAsDataURL(fileInput.files[0]);
  } else {
    saveExpense(null);
  }
});

document.getElementById('btn-export-csv').addEventListener('click', () => {
  const db = AppCore.getDb();
  const period = document.getElementById('rep-period').value;
  const bills = db.bills.filter(b => b.period === period);
  const header = 'Periode,Blok/Rumah,Nama Warga,Nominal,Status,No Kwitansi\n';
  const rows = bills.map(b => {
    const h = db.houses.find(x => x.id === b.houseId);
    return `"${b.period}","${h ? `Blok ${h.block}-${h.number}` : b.houseId}","${h ? h.residentName : '-'}",${b.amount},"${b.status}","${b.receiptNo || '-'}"`;
  }).join('\n');
  const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `laporan-iuran-${period}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('btn-logout').addEventListener('click', () => AppCore.logout('login.html'));

init();
