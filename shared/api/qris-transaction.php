<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

$config = require __DIR__ . '/qris-config.php';

function getQrisPdo(string $dbPath): ?PDO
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
            CREATE TABLE IF NOT EXISTS qris_transactions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id TEXT UNIQUE NOT NULL,
                house_id TEXT NOT NULL,
                bill_ids TEXT NOT NULL,
                amount INTEGER NOT NULL DEFAULT 0,
                status TEXT NOT NULL DEFAULT "pending",
                qr_locked INTEGER NOT NULL DEFAULT 0,
                qr_payload TEXT,
                created_at TEXT NOT NULL,
                paid_at TEXT
            )
        ');
        return $pdo;
    } catch (Throwable $e) {
        return null;
    }
}

function getIncomeSummary(?PDO $pdo): array
{
    if ($pdo === null) {
        return ['total_lunas_amount' => 0, 'total_lunas_count' => 0];
    }
    $row = $pdo->query('
        SELECT COALESCE(SUM(amount), 0) AS total_amount, COUNT(*) AS total_count
        FROM qris_transactions
        WHERE status = "lunas"
    ')->fetch(PDO::FETCH_ASSOC);

    return [
        'total_lunas_amount' => (int) ($row['total_amount'] ?? 0),
        'total_lunas_count' => (int) ($row['total_count'] ?? 0),
    ];
}

$pdo = getQrisPdo($config['sqlite_path']);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $action = (string) ($_GET['action'] ?? 'summary');
    if ($action === 'summary') {
        $summary = getIncomeSummary($pdo);
        echo json_encode([
            'ok' => true,
            'qris_mode' => $config['qris_mode'],
            'receiver' => $config['receiver']['merchant_name'],
            'total_lunas_amount' => $summary['total_lunas_amount'],
            'total_lunas_count' => $summary['total_lunas_count'],
        ]);
        exit;
    }
    http_response_code(400);
    echo json_encode(['ok' => false, 'message' => 'Aksi GET tidak dikenal.']);
    exit;
}

if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Metode tidak diizinkan.']);
    exit;
}

$payload = json_decode(file_get_contents('php://input') ?: '{}', true);
$action = (string) ($payload['action'] ?? '');
$orderId = trim((string) ($payload['order_id'] ?? ''));

if ($pdo === null) {
    echo json_encode([
        'ok' => false,
        'message' => 'Ekstensi SQLite PHP tidak aktif.'
    ]);
    exit;
}

if ($action === 'create') {
    $houseId = trim((string) ($payload['house_id'] ?? ''));
    $billIds = is_array($payload['bill_ids'] ?? null) ? $payload['bill_ids'] : [];
    $amount = (int) ($payload['amount'] ?? 0);

    if ($orderId === '' || $houseId === '' || $amount <= 0) {
        echo json_encode(['ok' => false, 'message' => 'Data transaksi QRIS tidak lengkap.']);
        exit;
    }

    $stmt = $pdo->prepare('SELECT * FROM qris_transactions WHERE order_id = :order_id LIMIT 1');
    $stmt->execute([':order_id' => $orderId]);
    $existing = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($existing) {
        if ((int) $existing['qr_locked'] === 1 || $existing['status'] === 'lunas') {
            echo json_encode([
                'ok' => false,
                'locked' => true,
                'status' => $existing['status'],
                'message' => 'Kode QRIS sudah terpakai/hangus dan tidak dapat digunakan ulang.'
            ]);
            exit;
        }
        echo json_encode([
            'ok' => true,
            'order_id' => $existing['order_id'],
            'status' => $existing['status'],
            'qr_locked' => (int) $existing['qr_locked'],
            'message' => 'Sesi QRIS aktif ditemukan.'
        ]);
        exit;
    }

    $qrPayload = $orderId . '|' . $amount . '|' . $config['receiver']['nmid'];
    $ins = $pdo->prepare('
        INSERT INTO qris_transactions (order_id, house_id, bill_ids, amount, status, qr_locked, qr_payload, created_at)
        VALUES (:order_id, :house_id, :bill_ids, :amount, "pending", 0, :qr_payload, :created_at)
    ');
    $ins->execute([
        ':order_id' => $orderId,
        ':house_id' => $houseId,
        ':bill_ids' => json_encode($billIds),
        ':amount' => $amount,
        ':qr_payload' => $qrPayload,
        ':created_at' => date('c'),
    ]);

    echo json_encode([
        'ok' => true,
        'order_id' => $orderId,
        'status' => 'pending',
        'qr_locked' => 0,
        'message' => 'Sesi QRIS sekali pakai berhasil dibuat.'
    ]);
    exit;
}

if ($action === 'pay') {
    if ($orderId === '') {
        echo json_encode(['ok' => false, 'message' => 'Order ID wajib diisi.']);
        exit;
    }

    $stmt = $pdo->prepare('SELECT * FROM qris_transactions WHERE order_id = :order_id LIMIT 1');
    $stmt->execute([':order_id' => $orderId]);
    $tx = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$tx) {
        // Jika belum ada di SQLite (misal dibuat dari mode lokal), catat langsung lalu lunaskan
        $houseId = trim((string) ($payload['house_id'] ?? 'UNKNOWN'));
        $billIds = is_array($payload['bill_ids'] ?? null) ? $payload['bill_ids'] : [];
        $amount = (int) ($payload['amount'] ?? 0);
        $ins = $pdo->prepare('
            INSERT INTO qris_transactions (order_id, house_id, bill_ids, amount, status, qr_locked, qr_payload, created_at, paid_at)
            VALUES (:order_id, :house_id, :bill_ids, :amount, "lunas", 1, :qr_payload, :created_at, :paid_at)
        ');
        $ins->execute([
            ':order_id' => $orderId,
            ':house_id' => $houseId,
            ':bill_ids' => json_encode($billIds),
            ':amount' => $amount,
            ':qr_payload' => $orderId . '|' . $amount,
            ':created_at' => date('c'),
            ':paid_at' => date('c'),
        ]);
        $summary = getIncomeSummary($pdo);
        echo json_encode([
            'ok' => true,
            'status' => 'lunas',
            'qr_locked' => 1,
            'message' => 'Transaksi berhasil. Kode QRIS dikunci (terpakai/hangus).',
            'summary' => $summary,
        ]);
        exit;
    }

    if ((int) $tx['qr_locked'] === 1 || $tx['status'] === 'lunas') {
        echo json_encode([
            'ok' => false,
            'locked' => true,
            'status' => $tx['status'],
            'message' => 'Kode QRIS sudah terpakai/hangus (1 QRIS = 1 transaksi).'
        ]);
        exit;
    }

    $upd = $pdo->prepare('
        UPDATE qris_transactions
        SET status = "lunas", qr_locked = 1, paid_at = :paid_at
        WHERE order_id = :order_id AND qr_locked = 0
    ');
    $upd->execute([
        ':paid_at' => date('c'),
        ':order_id' => $orderId,
    ]);

    $summary = getIncomeSummary($pdo);
    echo json_encode([
        'ok' => true,
        'status' => 'lunas',
        'qr_locked' => 1,
        'message' => 'Transaksi berhasil. Kode QRIS dikunci (terpakai/hangus).',
        'summary' => $summary,
    ]);
    exit;
}

if ($action === 'expire') {
    if ($orderId !== '') {
        $upd = $pdo->prepare('
            UPDATE qris_transactions
            SET status = "kedaluwarsa", qr_locked = 1
            WHERE order_id = :order_id AND status = "pending"
        ');
        $upd->execute([':order_id' => $orderId]);
    }
    echo json_encode([
        'ok' => true,
        'status' => 'kedaluwarsa',
        'qr_locked' => 1,
        'message' => 'Sesi QRIS kedaluwarsa dan dikunci.'
    ]);
    exit;
}

http_response_code(400);
echo json_encode(['ok' => false, 'message' => 'Aksi POST tidak dikenal.']);
