<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'ok' => false,
        'message' => 'Metode tidak diizinkan. Gunakan POST.'
    ]);
    exit;
}

/**
 * Muat konfigurasi sederhana dari laravel_backend/.env jika tersedia.
 */
function loadEnvConfig(string $envPath): array
{
    $config = [
        'FONNTE_API_URL' => 'https://api.fonnte.com/send',
        'FONNTE_API_TOKEN' => 'bMtnxf4BKSHwKoHX9fMP',
        'WA_SEND_DELAY_MS' => '800',
    ];

    if (!is_file($envPath) || !is_readable($envPath)) {
        return $config;
    }

    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return $config;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $pos = strpos($trimmed, '=');
        if ($pos === false) {
            continue;
        }
        $key = trim(substr($trimmed, 0, $pos));
        $val = trim(substr($trimmed, $pos + 1));
        $val = trim($val, "\"'");
        if ($key !== '' && $val !== '') {
            $config[$key] = $val;
        }
    }

    return $config;
}

/**
 * Normalisasi nomor WhatsApp ke format 628...
 */
function normalizeWaNumber(string $raw): string
{
    $digits = preg_replace('/\D+/', '', $raw) ?? '';
    if ($digits === '') {
        return '';
    }
    if (str_starts_with($digits, '0')) {
        $digits = '62' . substr($digits, 1);
    } elseif (str_starts_with($digits, '8')) {
        $digits = '62' . $digits;
    }
    return strlen($digits) >= 9 ? $digits : '';
}

/**
 * Inisialisasi koneksi SQLite dan tabel log.
 */
function initSqlite(string $dbPath): ?PDO
{
    if (!extension_loaded('pdo_sqlite')) {
        return null;
    }

    $dir = dirname($dbPath);
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }

    try {
        $pdo = new PDO('sqlite:' . $dbPath);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->exec('
            CREATE TABLE IF NOT EXISTS wa_reminder_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                warga_id TEXT,
                nama TEXT,
                blok TEXT,
                nomor_wa TEXT,
                periode TEXT,
                nominal INTEGER DEFAULT 0,
                pesan TEXT,
                status TEXT,
                fonnte_response TEXT,
                created_at TEXT
            )
        ');
        return $pdo;
    } catch (Throwable $e) {
        return null;
    }
}

/**
 * Kirim satu pesan ke Fonnte API.
 */
function sendViaFonnte(string $apiUrl, string $token, string $target, string $message): array
{
    if (!function_exists('curl_init')) {
        return [
            'ok' => false,
            'reason' => 'Ekstensi PHP cURL tidak aktif.'
        ];
    }

    $ch = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL => $apiUrl,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => [
            'target' => $target,
            'message' => $message,
            'countryCode' => '62',
        ],
        CURLOPT_HTTPHEADER => [
            'Authorization: ' . $token,
        ],
        CURLOPT_TIMEOUT => 20,
        CURLOPT_CONNECTTIMEOUT => 10,
    ]);

    $response = curl_exec($ch);
    $curlErr = curl_error($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($response === false) {
        return [
            'ok' => false,
            'reason' => 'Gagal menghubungi Fonnte: ' . ($curlErr !== '' ? $curlErr : 'Unknown error')
        ];
    }

    $decoded = json_decode($response, true);
    if (is_array($decoded)) {
        $statusFlag = !empty($decoded['status']);
        $detail = $decoded['detail'] ?? $decoded['reason'] ?? $decoded['message'] ?? $response;
        return [
            'ok' => $statusFlag && $httpCode >= 200 && $httpCode < 300,
            'reason' => is_string($detail) ? $detail : json_encode($detail),
        ];
    }

    return [
        'ok' => $httpCode >= 200 && $httpCode < 300,
        'reason' => trim($response) !== '' ? trim($response) : ('HTTP ' . $httpCode),
    ];
}

$rawBody = file_get_contents('php://input');
$payload = json_decode($rawBody ?: '{}', true);
$items = is_array($payload['items'] ?? null) ? $payload['items'] : [];

if (count($items) === 0) {
    echo json_encode([
        'ok' => true,
        'total' => 0,
        'sent' => 0,
        'failed' => 0,
        'items' => [],
        'message' => 'Tidak ada tagihan belum lunas untuk dikirim.'
    ]);
    exit;
}

$rootDir = dirname(__DIR__, 2);
$env = loadEnvConfig($rootDir . '/laravel_backend/.env');
$apiUrl = $env['FONNTE_API_URL'] ?: 'https://api.fonnte.com/send';
$token = $env['FONNTE_API_TOKEN'] ?: 'bMtnxf4BKSHwKoHX9fMP';
$delayMs = max(0, (int) ($env['WA_SEND_DELAY_MS'] ?? 800));

$sqlitePath = $rootDir . '/laravel_backend/database/database.sqlite';
$pdo = initSqlite($sqlitePath);

$results = [];
$sentCount = 0;
$failedCount = 0;
$total = count($items);

foreach ($items as $index => $item) {
    $wargaId = (string) ($item['warga_id'] ?? '');
    $nama = (string) ($item['nama'] ?? '');
    $blok = (string) ($item['blok'] ?? '');
    $rawPhone = (string) ($item['nomor_wa'] ?? $item['nomor_wa_raw'] ?? '');
    $nomor62 = normalizeWaNumber($rawPhone);
    $periode = (string) ($item['periode'] ?? '');
    $nominal = (int) ($item['nominal'] ?? 0);
    $pesan = (string) ($item['pesan'] ?? '');

    if ($nomor62 === '' || $pesan === '') {
        $status = 'gagal';
        $reason = $nomor62 === '' ? 'Nomor WA tidak valid' : 'Pesan kosong';
        $failedCount++;
    } else {
        $sendResult = sendViaFonnte($apiUrl, $token, $nomor62, $pesan);
        if ($sendResult['ok']) {
            $status = 'terkirim';
            $reason = $sendResult['reason'];
            $sentCount++;
        } else {
            $status = 'gagal';
            $reason = $sendResult['reason'];
            $failedCount++;
        }
    }

    if ($pdo !== null) {
        try {
            $stmt = $pdo->prepare('
                INSERT INTO wa_reminder_logs
                (warga_id, nama, blok, nomor_wa, periode, nominal, pesan, status, fonnte_response, created_at)
                VALUES (:warga_id, :nama, :blok, :nomor_wa, :periode, :nominal, :pesan, :status, :fonnte_response, :created_at)
            ');
            $stmt->execute([
                ':warga_id' => $wargaId,
                ':nama' => $nama,
                ':blok' => $blok,
                ':nomor_wa' => $nomor62,
                ':periode' => $periode,
                ':nominal' => $nominal,
                ':pesan' => $pesan,
                ':status' => $status,
                ':fonnte_response' => $reason,
                ':created_at' => date('c'),
            ]);
        } catch (Throwable $e) {
            // Abaikan error tulis log agar proses tetap lanjut
        }
    }

    $results[] = [
        'warga_id' => $wargaId,
        'nama' => $nama,
        'blok' => $blok,
        'nomor_wa' => $nomor62,
        'status' => $status,
        'reason' => $reason,
    ];

    if ($delayMs > 0 && $index < $total - 1) {
        usleep($delayMs * 1000);
    }
}

echo json_encode([
    'ok' => true,
    'total' => $total,
    'sent' => $sentCount,
    'failed' => $failedCount,
    'sqlite_logged' => $pdo !== null,
    'items' => $results,
]);
