<?php
declare(strict_types=1);

/**
 * Konfigurasi Pembayaran QRIS IuranAman (Nurmita Mas 2 dan 3).
 *
 * CATATAN PENTING ARSITEKTUR QRIS:
 * - QRIS Dinamis Otomatis: Memerlukan integrasi layanan payment gateway
 *   (misalnya Midtrans, Xendit, atau DOKU) yang mendukung pembuatan QRIS per
 *   nominal dan pengiriman notifikasi pembayaran (webhook) secara real-time.
 * - QRIS Statis: Tidak memiliki webhook otomatis dari bank/e-wallet; sistem
 *   hanya mengunci sesi transaksi di database SQLite setelah status disahkan
 *   (manual/simulasi), sehingga 1 sesi QRIS tetap terkunci untuk 1 transaksi.
 */
return [
    'qris_mode' => 'static', // 'static' atau 'gateway'
    'gateway' => [
        'provider' => 'placeholder_gateway', // Contoh: midtrans | xendit | doku
        'merchant_id' => 'ID-NURMITA-MAS-23',
        'client_key' => 'PLACEHOLDER_CLIENT_KEY',
        'server_key' => 'PLACEHOLDER_SERVER_KEY',
        'webhook_secret' => 'PLACEHOLDER_WEBHOOK_SECRET',
    ],
    'receiver' => [
        'merchant_name' => 'Kas RT Nurmita Mas 2 dan 3',
        'nmid' => 'ID1020030040050',
        'bank_name' => 'Bank Sulselbar (Contoh)',
        'account_number' => '0123-4567-8901',
        'account_holder' => 'Bendahara RT Nurmita Mas 2 dan 3',
    ],
    'sqlite_path' => dirname(__DIR__, 2) . '/laravel_backend/database/database.sqlite',
];
