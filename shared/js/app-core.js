(function () {
  const DB_KEY = 'iuran_aman_db_v3';
  const SESSION_KEY = 'iuran_aman_session_v3';

  function samplePhotoSvg(title, color) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect width="320" height="180" fill="${color}"/><rect x="20" y="20" width="280" height="140" rx="10" fill="#ffffff" fill-opacity="0.9"/><text x="160" y="85" font-family="sans-serif" font-size="15" font-weight="bold" fill="#0f294a" text-anchor="middle">${title}</text><text x="160" y="110" font-family="sans-serif" font-size="12" fill="#475569" text-anchor="middle">Dokumentasi Kegiatan Lingkungan</text></svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function getPeriodOffset(monthsAgo) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - monthsAgo);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function getSeedData() {
    const houses = [
      { id: 'H-01', block: 'A', number: '01', residentName: 'Budi Santoso', phone: '6281234567801', isActive: true },
      { id: 'H-02', block: 'A', number: '02', residentName: 'Siti Rahayu', phone: '6281234567802', isActive: true },
      { id: 'H-03', block: 'A', number: '03', residentName: 'Agus Pratama', phone: '6281234567803', isActive: true },
      { id: 'H-04', block: 'B', number: '01', residentName: 'Dewi Lestari', phone: '6281234567804', isActive: true },
      { id: 'H-05', block: 'B', number: '02', residentName: 'Hendra Wijaya', phone: '6281234567805', isActive: true }
    ];

    const users = [
      { id: 'U-ADMIN', username: 'admin.nurmitamas23', email: 'admin@nurmitamas23.contoh', password: 'admin123', name: 'Admin Nurmita Mas 2 dan 3', role: 'admin', houseId: null, isActive: true },
      { id: 'U-W01', username: 'budi.nurmitamas23', email: 'budi@nurmitamas23.contoh', password: 'warga123', name: 'Budi Santoso', role: 'warga', houseId: 'H-01', isActive: true },
      { id: 'U-W02', username: 'siti.nurmitamas23', email: 'siti@nurmitamas23.contoh', password: 'warga123', name: 'Siti Rahayu', role: 'warga', houseId: 'H-02', isActive: true },
      { id: 'U-W03', username: 'agus.nurmitamas23', email: 'agus@nurmitamas23.contoh', password: 'warga123', name: 'Agus Pratama', role: 'warga', houseId: 'H-03', isActive: true },
      { id: 'U-W04', username: 'dewi.nurmitamas23', email: 'dewi@nurmitamas23.contoh', password: 'warga123', name: 'Dewi Lestari', role: 'warga', houseId: 'H-04', isActive: true },
      { id: 'U-W05', username: 'hendra.nurmitamas23', email: 'hendra@nurmitamas23.contoh', password: 'warga123', name: 'Hendra Wijaya', role: 'warga', houseId: 'H-05', isActive: true }
    ];

    const bills = [];
    const transactions = [];
    let kwtCounter = 1;

    // Seed 13 bulan ke belakang + bulan ini (total 14 bulan)
    for (let m = 13; m >= 0; m--) {
      const period = getPeriodOffset(m);
      houses.forEach((h, idx) => {
        const isCurrent = m === 0;
        const isLast = m === 1;
        let status = 'Lunas';
        if (isCurrent && idx !== 1) status = 'Belum Bayar';
        if (isLast && idx === 0) status = 'Belum Bayar'; // Budi punya 2 bulan belum bayar untuk demo rapel!
        if (isCurrent && idx === 4) status = 'Kedaluwarsa/Batal';

        const billId = `BILL-${period.replace('-', '')}-${h.id}`;
        if (status === 'Lunas') {
          const orderId = `ORD-SEED-${period.replace('-', '')}-${h.id}`;
          const receiptNo = `KWT-${period.replace('-', '')}-${String(kwtCounter++).padStart(4, '0')}`;
          const paidAt = new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)) - 1, 10, 9, 30).toISOString();
          bills.push({ id: billId, houseId: h.id, period, amount: 35000, status: 'Lunas', paidAt, transactionId: orderId, receiptNo });
          transactions.push({
            orderId, houseId: h.id, billIds: [billId], amount: 35000, status: 'paid',
            createdAt: paidAt, expiresAt: paidAt, paidAt,
            providerRef: `QRIS-REF-${10000 + kwtCounter}`, receiptNo
          });
        } else {
          bills.push({ id: billId, houseId: h.id, period, amount: 35000, status, paidAt: null, transactionId: null, receiptNo: null });
        }
      });
    }

    const p0 = getPeriodOffset(0);
    const p1 = getPeriodOffset(1);
    const p2 = getPeriodOffset(2);

    const expenses = [
      {
        id: 'EXP-1', period: p0, category: 'Gaji Satpam', description: 'Honorarium 2 petugas keamanan malam',
        amount: 100000, date: new Date().toISOString().slice(0, 10),
        photo: samplePhotoSvg('Pos Keamanan Blok A', '#dbeafe')
      },
      {
        id: 'EXP-2', period: p1, category: 'Perbaikan Jalan', description: 'Tambal aspal & pengecatan portal jalan utama',
        amount: 120000, date: p1 + '-18',
        photo: samplePhotoSvg('Perbaikan Jalan Utama', '#bfdbfe')
      },
      {
        id: 'EXP-3', period: p2, category: 'Listrik & CCTV', description: 'Token listrik pos satpam & perawatan CCTV',
        amount: 85000, date: p2 + '-12',
        photo: samplePhotoSvg('Perawatan CCTV Gerbang', '#dbeafe')
      }
    ];

    const reportComments = [
      {
        id: 'CMT-1', period: p1, authorName: 'Budi Santoso (Blok A-01)', authorRole: 'warga',
        text: 'Terima kasih pengurus, jalan di depan gerbang sudah rapi kembali.',
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        reply: 'Sama-sama Pak Budi, terima kasih atas partisipasi iuran tepat waktu.'
      }
    ];

    const announcements = [
      {
        id: 'ANN-1', title: 'Jadwal Ronda & Iuran Bulan Ini',
        content: 'Mohon seluruh warga melunasi iuran keamanan Rp35.000 sebelum akhir bulan melalui QRIS Dinamis.',
        createdAt: new Date().toISOString()
      }
    ];

    const complaints = [
      {
        id: 'CMP-1', houseId: 'H-01', houseLabel: 'Blok A-01', residentName: 'Budi Santoso',
        category: 'Keamanan & Fasilitas', title: 'Lampu jalan Blok A redup',
        description: 'Lampu PJU dekat rumah A-01 berkedip sejak kemarin malam.',
        status: 'Diproses', reply: 'Sudah diteruskan ke teknisi lingkungan, diganti sore ini.',
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
      }
    ];

    const notifications = [
      {
        id: 'NOTIF-1', targetRole: 'admin', houseId: null,
        title: 'Pembayaran Masuk', message: `Blok A-02 (Siti Rahayu) melunasi iuran ${p0} sebesar Rp35.000.`,
        isRead: false, createdAt: new Date().toISOString()
      }
    ];

    return {
      settings: {
        housingName: 'Nurmita Mas 2 dan 3',
        monthlyFee: 35000,
        qrExpiryMinutes: 15,
        initialBalance: 1500000,
        adminWaNumber: '6281299990001',
        adminContact: '0812-9999-0001 (Admin Nurmita Mas 2 dan 3)',
        securityContact: '0812-9999-0002 (Pos Satpam 24 Jam)'
      },
      houses, users, bills, transactions, expenses, reportComments, announcements, complaints, notifications,
      reminderLogs: [],
      pendingRegistrations: []
    };
  }

  function getDb() {
    let raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      const seed = getSeedData();
      localStorage.setItem(DB_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  }

  function saveDb(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function syncExpired(db) {
    const now = Date.now();
    let changed = false;
    for (const tx of db.transactions) {
      if (tx.status === 'pending' && new Date(tx.expiresAt).getTime() <= now) {
        tx.status = 'expired';
        changed = true;
        for (const bid of tx.billIds) {
          const bill = db.bills.find(b => b.id === bid);
          if (bill && bill.status === 'Menunggu Pembayaran QR' && bill.transactionId === tx.orderId) {
            bill.status = 'Kedaluwarsa/Batal';
          }
        }
      }
    }
    if (changed) saveDb(db);
    return db;
  }

  window.AppCore = {
    getDb() { return syncExpired(getDb()); },
    saveDb,
    formatRp(num) { return 'Rp' + Number(num || 0).toLocaleString('id-ID'); },
    showToast(msg) {
      const el = document.getElementById('toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden');
      setTimeout(() => el.classList.add('hidden'), 3200);
    },
    statusBadge(status) {
      if (status === 'Lunas' || status === 'Selesai') return `<span class="badge badge-success">${status}</span>`;
      if (status === 'Menunggu Pembayaran QR' || status === 'Diproses') return `<span class="badge badge-warning">${status}</span>`;
      if (status === 'Kedaluwarsa/Batal') return `<span class="badge badge-danger">${status}</span>`;
      return `<span class="badge badge-info">${status}</span>`;
    },
    login(identifier, password, expectedRole) {
      const db = this.getDb();
      const idLower = identifier.trim().toLowerCase();
      const user = db.users.find(u =>
        ((u.email && u.email.toLowerCase() === idLower) || (u.username && u.username.toLowerCase() === idLower)) &&
        u.password === password
      );
      if (!user) throw new Error('Email/username atau kata sandi salah.');
      if (!user.isActive) throw new Error('Akun Anda belum aktif atau dinonaktifkan oleh Admin.');
      if (user.role !== expectedRole) throw new Error(`Akun ini bukan akun ${expectedRole}.`);
      const house = user.houseId ? db.houses.find(h => h.id === user.houseId) : null;
      const session = {
        id: user.id, name: user.name, email: user.email || user.username, role: user.role,
        houseId: user.houseId, houseLabel: house ? `Blok ${house.block}-${house.number}` : null
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return session;
    },
    registerWarga({ block, number, name, username, password, phone }) {
      const db = this.getDb();
      if (!Array.isArray(db.users)) db.users = [];
      if (!Array.isArray(db.pendingRegistrations)) db.pendingRegistrations = [];
      const uLower = username.trim().toLowerCase();
      if (db.users.some(u => (u.username && u.username.toLowerCase() === uLower) || (u.email && u.email.toLowerCase() === uLower))) {
        throw new Error('Username sudah terdaftar.');
      }
      if (db.pendingRegistrations.some(r => r.username.toLowerCase() === uLower && r.status === 'Menunggu Konfirmasi')) {
        throw new Error('Username ini sedang menunggu konfirmasi Admin.');
      }
      const reg = {
        id: 'REG-' + Date.now(),
        block: block.trim().toUpperCase(),
        number: number.trim(),
        name: name.trim(),
        username: username.trim(),
        password,
        phone: phone.trim(),
        status: 'Menunggu Konfirmasi',
        createdAt: new Date().toISOString()
      };
      db.pendingRegistrations.unshift(reg);
      saveDb(db);
      return { reg, adminWaNumber: db.settings.adminWaNumber || '6281299990001' };
    },
    approveRegistration(regId) {
      const db = this.getDb();
      if (!Array.isArray(db.pendingRegistrations)) return;
      if (!Array.isArray(db.houses)) db.houses = [];
      if (!Array.isArray(db.users)) db.users = [];
      if (!Array.isArray(db.bills)) db.bills = [];
      const reg = db.pendingRegistrations.find(r => r.id === regId);
      if (!reg || reg.status !== 'Menunggu Konfirmasi') return;

      const houseId = 'H-' + String(db.houses.length + 1).padStart(2, '0');
      db.houses.push({
        id: houseId, block: reg.block, number: reg.number,
        residentName: reg.name, phone: reg.phone, isActive: true
      });
      db.users.push({
        id: 'U-W' + String(db.users.length + 1).padStart(2, '0'),
        username: reg.username, email: reg.username + '@nurmitamas23.contoh',
        password: reg.password, name: reg.name, role: 'warga', houseId, isActive: true
      });
      const now = new Date();
      const curPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      db.bills.push({
        id: `BILL-${curPeriod.replace('-', '')}-${houseId}`,
        houseId, period: curPeriod, amount: db.settings.monthlyFee,
        status: 'Belum Bayar', paidAt: null, transactionId: null, receiptNo: null
      });
      reg.status = 'Disetujui';
      saveDb(db);
    },
    findWargaForReset(query) {
      const db = this.getDb();
      const q = (query || '').trim().toLowerCase().replace(/^blok\s+/i, '');
      if (!q) throw new Error('Masukkan username, nomor WA, atau blok rumah.');
      const user = db.users.find(u => {
        if (u.role !== 'warga' || !u.isActive) return false;
        const house = db.houses.find(h => h.id === u.houseId);
        const blockNum = house ? `${house.block}-${house.number}`.toLowerCase() : '';
        const phone = house ? (house.phone || '').toLowerCase() : '';
        return (u.username && u.username.toLowerCase() === q) ||
               (u.email && u.email.toLowerCase() === q) ||
               phone === q ||
               blockNum === q;
      });
      if (!user) throw new Error('Data akun warga tidak ditemukan atau belum aktif.');
      const house = db.houses.find(h => h.id === user.houseId);
      return { user, house, adminWaNumber: db.settings.adminWaNumber || '6281299990001' };
    },
    resetWargaPassword(userId, newPassword) {
      if (!newPassword || newPassword.length < 6) {
        throw new Error('Password baru minimal 6 karakter.');
      }
      const db = this.getDb();
      const user = db.users.find(u => u.id === userId && u.role === 'warga');
      if (!user) throw new Error('Akun warga tidak ditemukan.');
      const house = db.houses.find(h => h.id === user.houseId);
      user.password = newPassword;
      db.notifications.unshift({
        id: 'NOTIF-RST-' + Date.now(),
        targetRole: 'admin',
        houseId: null,
        title: 'Reset Password Warga',
        message: `Warga ${user.name} (${house ? `Blok ${house.block}-${house.number}` : '-'}) telah mengatur ulang password.`,
        isRead: false,
        createdAt: new Date().toISOString()
      });
      saveDb(db);
    },
    changeWargaPassword(userId, oldPassword, newPassword) {
      const db = this.getDb();
      const user = db.users.find(u => u.id === userId && u.role === 'warga');
      if (!user) throw new Error('Akun tidak ditemukan.');
      if (user.password !== oldPassword) throw new Error('Password lama tidak sesuai.');
      if (!newPassword || newPassword.length < 6) throw new Error('Password baru minimal 6 karakter.');
      if (newPassword === oldPassword) throw new Error('Password baru harus berbeda dari password lama.');
      user.password = newPassword;
      saveDb(db);
    },
    rejectRegistration(regId) {
      const db = this.getDb();
      if (!db.pendingRegistrations) return;
      const reg = db.pendingRegistrations.find(r => r.id === regId);
      if (reg) { reg.status = 'Ditolak'; saveDb(db); }
    },
    deletePendingRegistration(regId) {
      const db = this.getDb();
      if (!db.pendingRegistrations) return;
      const reg = db.pendingRegistrations.find(r => r.id === regId);
      if (!reg) return;
      db.pendingRegistrations = db.pendingRegistrations.filter(r => r.id !== regId);
      db.notifications.unshift({
        id: 'NOTIF-DEL-' + Date.now(),
        targetRole: 'admin',
        houseId: null,
        title: 'Pendaftaran Akun Dihapus',
        message: `Permintaan akun ${reg.name} (Blok ${reg.block}-${reg.number}, username: ${reg.username}) telah dihapus.`,
        isRead: false,
        createdAt: new Date().toISOString()
      });
      saveDb(db);
    },
    findWargaForReset(query) {
      const db = this.getDb();
      const q = (query || '').trim().toLowerCase().replace(/^blok\s+/i, '');
      if (!q) throw new Error('Masukkan username, nomor WA, atau blok rumah.');
      const user = db.users.find(u => {
        if (u.role !== 'warga' || !u.isActive) return false;
        const house = db.houses.find(h => h.id === u.houseId);
        const blockNum = house ? `${house.block}-${house.number}`.toLowerCase() : '';
        const phone = house ? (house.phone || '').toLowerCase() : '';
        return (u.username && u.username.toLowerCase() === q) ||
               (u.email && u.email.toLowerCase() === q) ||
               phone === q ||
               blockNum === q;
      });
      if (!user) throw new Error('Data akun warga tidak ditemukan atau belum aktif.');
      const house = db.houses.find(h => h.id === user.houseId);
      return { user, house, adminWaNumber: db.settings.adminWaNumber || '6281299990001' };
    },
    resetWargaPassword(userId, newPassword) {
      if (!newPassword || newPassword.length < 6) {
        throw new Error('Password baru minimal 6 karakter.');
      }
      const db = this.getDb();
      const user = db.users.find(u => u.id === userId && u.role === 'warga');
      if (!user) throw new Error('Akun warga tidak ditemukan.');
      const house = db.houses.find(h => h.id === user.houseId);
      user.password = newPassword;
      db.notifications.unshift({
        id: 'NOTIF-RST-' + Date.now(),
        targetRole: 'admin',
        houseId: null,
        title: 'Reset Password Warga',
        message: `Warga ${user.name} (${house ? `Blok ${house.block}-${house.number}` : '-'}) telah mengatur ulang password.`,
        isRead: false,
        createdAt: new Date().toISOString()
      });
      saveDb(db);
    },
    changeWargaPassword(userId, oldPassword, newPassword) {
      const db = this.getDb();
      const user = db.users.find(u => u.id === userId && u.role === 'warga');
      if (!user) throw new Error('Akun tidak ditemukan.');
      if (user.password !== oldPassword) throw new Error('Password lama tidak sesuai.');
      if (!newPassword || newPassword.length < 6) throw new Error('Password baru minimal 6 karakter.');
      if (newPassword === oldPassword) throw new Error('Password baru harus berbeda dari password lama.');
      user.password = newPassword;
      saveDb(db);
    },
    deleteWargaAccount(houseId) {
      const db = this.getDb();
      const house = db.houses.find(h => h.id === houseId);
      const user = db.users.find(u => u.houseId === houseId && u.role === 'warga');
      if (!house && !user) return;

      const label = house ? `Blok ${house.block}-${house.number}` : houseId;
      const name = house ? house.residentName : (user ? user.name : '-');
      const uname = user ? (user.username || user.email) : '-';

      // Hapus user & rumah dari daftar aktif
      db.users = db.users.filter(u => !(u.houseId === houseId && u.role === 'warga'));
      db.houses = db.houses.filter(h => h.id !== houseId);

      // Bersihkan tagihan belum lunas & transaksi pending, namun pertahankan yang sudah Lunas/PAID
      db.bills = db.bills.filter(b => !(b.houseId === houseId && b.status !== 'Lunas'));
      db.transactions = db.transactions.filter(t => !(t.houseId === houseId && t.status !== 'paid'));

      // Paksa logout jika sesi warga yang dihapus sedang aktif
      const rawSession = localStorage.getItem(SESSION_KEY);
      if (rawSession) {
        const sess = JSON.parse(rawSession);
        if (sess.houseId === houseId && sess.role === 'warga') {
          localStorage.removeItem(SESSION_KEY);
        }
      }

      db.notifications.unshift({
        id: 'NOTIF-DEL-' + Date.now(),
        targetRole: 'admin',
        houseId: null,
        title: 'Akun Warga Dihapus',
        message: `Akun ${name} (${label}, username: ${uname}) telah dihapus. Riwayat pembayaran Lunas tetap tersimpan di laporan kas.`,
        isRead: false,
        createdAt: new Date().toISOString()
      });

      saveDb(db);
    },
    findWargaForReset(query) {
      const db = this.getDb();
      const q = (query || '').trim().toLowerCase().replace(/^blok\s+/i, '');
      if (!q) throw new Error('Masukkan username, nomor WA, atau blok rumah.');
      const user = db.users.find(u => {
        if (u.role !== 'warga' || !u.isActive) return false;
        const house = db.houses.find(h => h.id === u.houseId);
        const blockNum = house ? `${house.block}-${house.number}`.toLowerCase() : '';
        const phone = house ? (house.phone || '').toLowerCase() : '';
        return (u.username && u.username.toLowerCase() === q) ||
               (u.email && u.email.toLowerCase() === q) ||
               phone === q ||
               blockNum === q;
      });
      if (!user) throw new Error('Data akun warga tidak ditemukan atau belum aktif.');
      const house = db.houses.find(h => h.id === user.houseId);
      return { user, house, adminWaNumber: db.settings.adminWaNumber || '6281299990001' };
    },
    resetWargaPassword(userId, newPassword) {
      if (!newPassword || newPassword.length < 6) {
        throw new Error('Password baru minimal 6 karakter.');
      }
      const db = this.getDb();
      const user = db.users.find(u => u.id === userId && u.role === 'warga');
      if (!user) throw new Error('Akun warga tidak ditemukan.');
      const house = db.houses.find(h => h.id === user.houseId);
      user.password = newPassword;
      db.notifications.unshift({
        id: 'NOTIF-RST-' + Date.now(),
        targetRole: 'admin',
        houseId: null,
        title: 'Reset Password Warga',
        message: `Warga ${user.name} (${house ? `Blok ${house.block}-${house.number}` : '-'}) telah mengatur ulang password.`,
        isRead: false,
        createdAt: new Date().toISOString()
      });
      saveDb(db);
    },
    changeWargaPassword(userId, oldPassword, newPassword) {
      const db = this.getDb();
      const user = db.users.find(u => u.id === userId && u.role === 'warga');
      if (!user) throw new Error('Akun tidak ditemukan.');
      if (user.password !== oldPassword) throw new Error('Password lama tidak sesuai.');
      if (!newPassword || newPassword.length < 6) throw new Error('Password baru minimal 6 karakter.');
      if (newPassword === oldPassword) throw new Error('Password baru harus berbeda dari password lama.');
      user.password = newPassword;
      saveDb(db);
    },
    compressImage(file, maxWidth, quality, callback) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, maxWidth / img.width);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          callback(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    },
    requireSession(expectedRole, loginPath) {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) { window.location.href = loginPath; return null; }
      const session = JSON.parse(raw);
      if (session.role !== expectedRole) { window.location.href = loginPath; return null; }
      return session;
    },
    logout(loginPath) {
      localStorage.removeItem(SESSION_KEY);
      window.location.href = loginPath;
    },
    createOrGetQr(houseId, billIds) {
      const db = this.getDb();
      const activeTx = db.transactions.find(
        t => t.houseId === houseId && t.status === 'pending' && new Date(t.expiresAt).getTime() > Date.now()
      );
      if (activeTx) {
        return { reused: true, message: 'Menampilkan QRIS aktif yang sudah dibuat sebelumnya.', transaction: activeTx };
      }
      const selected = db.bills.filter(b => billIds.includes(b.id) && b.houseId === houseId && b.status !== 'Lunas');
      if (selected.length === 0) throw new Error('Pilih minimal 1 tagihan yang belum lunas.');

      const amount = selected.reduce((s, b) => s + b.amount, 0);
      const orderId = 'ORD-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
      const createdAt = new Date();
      const expiresAt = new Date(createdAt.getTime() + db.settings.qrExpiryMinutes * 60 * 1000);

      const newTx = {
        orderId, houseId, billIds: selected.map(b => b.id), amount,
        status: 'pending', createdAt: createdAt.toISOString(), expiresAt: expiresAt.toISOString(),
        paidAt: null, providerRef: null, receiptNo: null
      };

      selected.forEach(b => { b.status = 'Menunggu Pembayaran QR'; b.transactionId = orderId; });
      db.transactions.push(newTx);
      saveDb(db);
      return { reused: false, message: 'QRIS Dinamis berhasil dibuat.', transaction: newTx };
    },
    simulateWebhookPaid(orderId) {
      const db = this.getDb();
      const tx = db.transactions.find(t => t.orderId === orderId);
      if (!tx) throw new Error('Transaksi tidak ditemukan.');
      if (tx.status === 'paid') {
        return { idempotent: true, message: 'Transaksi sudah lunas sebelumnya (idempotent).' };
      }
      if (tx.status === 'expired' || new Date(tx.expiresAt).getTime() <= Date.now()) {
        tx.status = 'expired';
        saveDb(db);
        throw new Error('QR sudah kedaluwarsa dan tidak dapat digunakan.');
      }

      const paidAt = new Date().toISOString();
      const ym = `${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      const paidCount = db.transactions.filter(t => t.status === 'paid').length + 1;
      const receiptNo = `KWT-${ym}-${String(paidCount).padStart(4, '0')}`;

      tx.status = 'paid';
      tx.paidAt = paidAt;
      tx.providerRef = 'QRIS-REF-' + Date.now().toString().slice(-5);
      tx.receiptNo = receiptNo;

      const periods = [];
      tx.billIds.forEach(bid => {
        const bill = db.bills.find(b => b.id === bid);
        if (bill) {
          bill.status = 'Lunas'; bill.paidAt = paidAt;
          bill.transactionId = tx.orderId; bill.receiptNo = receiptNo;
          periods.push(bill.period);
        }
      });

      const house = db.houses.find(h => h.id === tx.houseId);
      const houseLabel = house ? `Blok ${house.block}-${house.number} (${house.residentName})` : tx.houseId;

      db.notifications.unshift({
        id: 'NOTIF-W-' + Date.now(), targetRole: 'warga', houseId: tx.houseId,
        title: 'Pembayaran Lunas',
        message: `Iuran (${periods.join(', ')}) sebesar ${this.formatRp(tx.amount)} lunas. Kwitansi: ${receiptNo}.`,
        isRead: false, createdAt: paidAt
      });

      db.notifications.unshift({
        id: 'NOTIF-A-' + Date.now(), targetRole: 'admin', houseId: null,
        title: 'Pembayaran Masuk Otomatis',
        message: `${houseLabel} melunasi iuran (${periods.join(', ')}) sebesar ${this.formatRp(tx.amount)}.`,
        isRead: false, createdAt: paidAt
      });

      saveDb(db);
      return { idempotent: false, message: 'Pembayaran berhasil diverifikasi otomatis!', receiptNo };
    },
    simulateExpire(orderId) {
      const db = this.getDb();
      const tx = db.transactions.find(t => t.orderId === orderId);
      if (!tx || tx.status !== 'pending') return;
      tx.expiresAt = new Date(Date.now() - 1000).toISOString();
      saveDb(db);
      syncExpired(db);
    },
    getCashSummary(db) {
      const totalIncome = db.bills.filter(b => b.status === 'Lunas').reduce((s, b) => s + b.amount, 0);
      const totalExpense = db.expenses.reduce((s, e) => s + e.amount, 0);
      const currentBalance = (db.settings.initialBalance || 0) + totalIncome - totalExpense;
      return { initialBalance: db.settings.initialBalance || 0, totalIncome, totalExpense, currentBalance };
    },
    getPlaceholderPhoto(label) {
      return samplePhotoSvg(label || 'Nurmita Mas 2 dan 3', '#dbeafe');
    },
    renderQrSvg(containerEl, text) {
      const size = 21;
      let hash = 0;
      for (let i = 0; i < text.length; i++) hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
      const isFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
      const finderPixel = (r, c) => {
        const lr = r < 7 ? r : r - (size - 7);
        const lc = c < 7 ? c : c - (size - 7);
        return lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      };
      let rects = '';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const dark = isFinder(r, c) ? finderPixel(r, c) : (((hash ^ (r * 31 + c * 17)) >>> ((r + c) % 16)) & 1) === 1;
          if (dark) rects += `<rect x="${c + 2}" y="${r + 2}" width="1" height="1" fill="#0f294a"/>`;
        }
      }
      containerEl.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size + 4} ${size + 4}" width="200" height="200" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff"/>${rects}</svg>`;
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    const iconMap = {
      'Beranda': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
      'Dashboard': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>',
      'Riwayat': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
      'Tagihan': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
      'Rumah': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>',
      'Pengingat': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
      'Laporan': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
      'Komplain': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
      'Pengumuman': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l18-5v12L3 14v-3z"/></svg>',
      'Bantuan': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
      'Keluar': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>'
    };
    const navbarInner = document.querySelector('.navbar-inner');
    const notifBtn = document.getElementById('btn-notif');
    if (navbarInner && notifBtn && notifBtn.closest('.nav-links')) {
      navbarInner.appendChild(notifBtn);
    }

    const isAdminPage = window.location.pathname.includes('/admin/') ||
      (document.querySelector('.brand-title') && document.querySelector('.brand-title').textContent.includes('Admin'));
    const navLinksEl = document.querySelector('.nav-links');

    if (isAdminPage && navbarInner && navLinksEl) {
      document.body.classList.add('admin-nav');
      const hamBtn = document.createElement('button');
      hamBtn.type = 'button';
      hamBtn.id = 'btn-admin-hamburger';
      hamBtn.className = 'admin-hamburger-btn';
      hamBtn.setAttribute('aria-label', 'Menu Admin');
      hamBtn.setAttribute('aria-expanded', 'false');
      hamBtn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
      navbarInner.appendChild(hamBtn);
      hamBtn.addEventListener('click', () => {
        const isOpen = navLinksEl.classList.toggle('open');
        hamBtn.setAttribute('aria-expanded', String(isOpen));
      });
    }

    document.querySelectorAll('.nav-links .nav-link, .nav-links #btn-logout').forEach(el => {
      if (el.querySelector('.nav-icon')) return;
      const label = el.textContent.trim();
      const svg = iconMap[label] || iconMap['Beranda'];
      el.setAttribute('title', label);
      el.setAttribute('aria-label', label);
      el.innerHTML = `<span class="nav-icon">${svg}</span><span class="nav-label">${label}</span>`;
    });
  });
})();
