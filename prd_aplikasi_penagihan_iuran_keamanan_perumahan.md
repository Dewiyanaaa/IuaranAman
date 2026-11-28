# Product Requirements Document (PRD)
## Aplikasi Penagihan Iuran Keamanan Perumahan (QRIS Dinamis Otomatis)

---

### 1. Ringkasan Produk (Product Overview)
* **Nama Produk (Draft):** IuranAman / SiBayar Warga
* **Cakupan:** 1 area perumahan (single-tenant / satu lingkungan perumahan).
* **Nominal Iuran Standar:** Rp35.000 per bulan per unit rumah/tagihan (dapat dikonfigurasi oleh Admin).
* **Tujuan Utama:** Mengotomatisasi penagihan dan pencatatan pembayaran iuran keamanan warga melalui **1 Kode QRIS Dinamis per 1 transaksi**, lengkap dengan **notifikasi & pembaruan status otomatis** setelah pembayaran berhasil guna menghilangkan risiko pemalsuan bukti transfer.

---

### 2. Target Pengguna & Role (2 Role)

| Role | Deskripsi | Tanggung Jawab Utama |
| :--- | :--- | :--- |
| **Warga** | Penghuni/Kepala Keluarga (1 akun/unit rumah) | Melihat tagihan bulanan & riwayat bayar, menghasilkan QRIS unik per pembayaran, menerima notifikasi lunas otomatis, dan mengunduh kwitansi digital. |
| **Admin** | Pengurus / Bendahara / Pengelola Keamanan | Mengelola data rumah & warga, menerbitkan/mengatur tagihan bulanan, memantau dashboard pemasukan & tunggakan, serta mengekspor laporan. |

---

### 3. Ruang Lingkup (In-Scope & Out-of-Scope)

#### In-Scope (MVP / Versi 1)
* Autentikasi login berbasis role (**Warga** dan **Admin**).
* Manajemen master data rumah/blok dan akun warga.
* Penerbitan tagihan bulanan (nominal default **Rp35.000**) serta riwayat tagihan per periode bulan.
* Pembuatan **QRIS Dinamis unik** (1 QR = 1 transaksi/invoice dengan batas waktu kedaluwarsa).
* Penerimaan sinyal pembayaran otomatis (**webhook**) untuk mengubah status tagihan menjadi **Lunas** dan mengirim notifikasi ke Warga serta Admin.
* Riwayat transaksi, kwitansi digital, dashboard ringkasan keuangan, dan ekspor laporan (CSV/Excel/PDF).

#### Out-of-Scope (Ditunda ke Versi Berikutnya)
* Dukungan multi-perumahan / multi-tenant.
* Upload bukti transfer manual sebagai jalur utama (dihindari agar tidak membuka celah bukti palsu).
* Fitur forum obrolan warga atau marketplace internal perumahan.

---

### 4. Kebutuhan Fungsional (Functional Requirements)

#### 4.1 Modul Autentikasi & Profil
* **FR-01:** Pengguna dapat masuk menggunakan kredensial terdaftar dan diarahkan ke dashboard sesuai role (**Warga** atau **Admin**).
* **FR-02:** Admin dapat membuat/menonaktifkan akun warga dan menghubungkannya dengan unit rumah (misalnya Blok + Nomor Rumah).

#### 4.2 Modul Manajemen Rumah & Tagihan (Admin)
* **FR-03:** Admin dapat menambah, mengubah, dan menonaktifkan data rumah/warga.
* **FR-04:** Admin dapat menerbitkan tagihan bulanan (otomatis terjadwal tiap awal bulan atau manual) dengan nominal standar **Rp35.000**.
* **FR-05:** Admin dapat melihat daftar status seluruh rumah per bulan (`Belum Bayar`, `Menunggu Pembayaran QR`, `Lunas`, `Kedaluwarsa/Batal`).

#### 4.3 Modul Pembayaran 1 QR = 1 Transaksi (Warga & Sistem)
* **FR-06:** Warga memilih tagihan yang belum lunas (bisa 1 bulan atau beberapa bulan sekaligus bila didukung) dan menekan tombol **Bayar via QR**.
* **FR-07:** Sistem membuat **1 transaksi unik** (`order_id`/referensi unik) bernilai nominal tagihan dan menghasilkan **QRIS Dinamis** beserta timer kedaluwarsa (misalnya 15–30 menit).
* **FR-08:** Kode QR yang dihasilkan terikat pada **1 tagihan/transaksi spesifik**; jika waktu habis sebelum dibayar, transaksi ditandai `Expired` dan QR tidak dapat digunakan untuk menyelesaikan pembayaran setelah kedaluwarsa.
* **FR-09:** Jika Warga menutup halaman lalu membuka kembali sebelum QR kedaluwarsa, sistem menampilkan QR aktif yang sama (tidak menggandakan tagihan aktif).

#### 4.4 Modul Notifikasi & Konfirmasi Otomatis
* **FR-10:** Sistem menyediakan endpoint **webhook** aman untuk menerima notifikasi status pembayaran dari penyedia pembayaran/payment gateway.
* **FR-11:** Setelah webhook memvalidasi pembayaran sukses (`PAID`/`SETTLEMENT`), sistem secara otomatis:
  1. Mengubah status tagihan menjadi **Lunas** dan mencatat waktu bayar serta ID referensi transaksi.
  2. Mengunci transaksi agar tidak bisa diproses ulang (*idempotent*).
  3. Mengirimkan **notifikasi otomatis** ke Warga (status lunas + kwitansi) dan ke Admin (notifikasi pembayaran masuk baru).

#### 4.5 Modul Riwayat, Kwitansi & Laporan
* **FR-12:** Warga dapat melihat riwayat pembayaran per bulan dan membuka/mengunduh **kwitansi digital** bernomor unik untuk setiap tagihan lunas.
* **FR-13:** Admin dapat melihat **Dashboard Keuangan** (total pemasukan bulan ini, jumlah rumah lunas vs belum lunas, total tunggakan) serta mengekspor rekap data ke format **CSV/Excel/PDF**.

---

### 5. Alur Pengguna Utama (User Flows)

#### Alur Pembayaran Warga
1. Warga login -> masuk ke menu **Tagihan**.
2. Warga melihat tagihan bulan berjalan (**Rp35.000**, status `Belum Bayar`) -> klik **Bayar**.
3. Sistem menampilkan **1 QR unik** dengan nominal pas dan batas waktu.
4. Warga memindai QR lewat aplikasi bank/e-wallet dan menyelesaikan pembayaran.
5. Penyedia pembayaran mengirim notifikasi ke server -> server memverifikasi -> status tagihan berubah jadi **Lunas** -> notifikasi lunas tampil di aplikasi Warga dan masuk ke daftar lunas Admin.

#### Alur Monitoring Admin
1. Admin login -> membuka **Dashboard**.
2. Admin melihat ringkasan pemasukan, daftar rumah yang sudah/belum bayar, serta notifikasi pembayaran masuk real-time.
3. Admin memfilter rumah menunggak atau mengunduh rekap bulanan untuk pertanggungjawaban pengurus.

---

### 6. Kebutuhan Non-Fungsional (Non-Functional Requirements)
* **Keamanan Webhook & Anti-Manipulasi:** Endpoint webhook wajib memverifikasi *signature*/keaslian payload dari penyedia pembayaran, menggunakan HTTPS, dan menerapkan *idempotency* agar notifikasi ganda tidak memproses data dua kali.
* **Keamanan Akses (RBAC):** Warga hanya dapat mengakses data tagihan dan riwayat miliknya sendiri; Admin memiliki hak akses penuh ke data operasional perumahan.
* **Kinerja & Ketersediaan:** Halaman pembuatan QR dan pembaruan status notifikasi merespons dengan cepat (target < 3 detik setelah callback diterima).
* **Kompatibilitas Perangkat:** Tampilan responsif dan nyaman digunakan di layar HP (mobile-first) untuk Warga, serta nyaman dipantau di HP maupun layar laptop/desktop untuk Admin.

---

### 7. Metrik Keberhasilan (Success Metrics)
* **0 kasus** tagihan berstatus lunas akibat bukti transfer palsu/editan.
* **> 95% pembayaran** terkonfirmasi otomatis tanpa intervensi input manual oleh Admin.
* **Waktu rekap bulanan Admin** berkurang signifikan dibandingkan pencatatan manual.

---

### 8. Tahapan Pengembangan yang Disarankan (Milestone)
1. **Tahap 1 – Fondasi & Data:** Auth 2 role, CRUD data rumah/warga, dan generator tagihan bulanan (Rp35.000).
2. **Tahap 2 – Integrasi QRIS Dinamis & Webhook:** Pembuatan 1 QR per transaksi, masa berlaku QR, endpoint webhook + verifikasi signature, serta notifikasi otomatis lunas.
3. **Tahap 3 – Laporan & Penyempurnaan:** Kwitansi digital, dashboard rekap & ekspor laporan, uji coba *end-to-end* (termasuk skenario QR expired dan notifikasi duplikat).