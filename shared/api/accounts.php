<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

$dbPath = dirname(__DIR__, 2) . '/laravel_backend/database/database.sqlite';

function getAccountsPdo(string $dbPath): ?PDO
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
            CREATE TABLE IF NOT EXISTS accounts (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                house_label TEXT NOT NULL,
                phone TEXT NOT NULL,
                username TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT "pending",
                created_at TEXT NOT NULL
            )
        ');
        return $pdo;
    } catch (Throwable $e) {
        return null;
    }
}

$pdo = getAccountsPdo($dbPath);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    if ($pdo === null) {
        echo json_encode(['ok' => true, 'items' => []]);
        exit;
    }
    $rows = $pdo->query('SELECT id, name, house_label, phone, username, status, created_at FROM accounts ORDER BY created_at DESC')->fetchAll(PDO::FETCH_ASSOC);
    echo json_encode(['ok' => true, 'items' => $rows ?: []]);
    exit;
}

if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Metode tidak diizinkan.']);
    exit;
}

if ($pdo === null) {
    echo json_encode(['ok' => false, 'message' => 'Ekstensi SQLite PHP tidak aktif.']);
    exit;
}

$payload = json_decode(file_get_contents('php://input') ?: '{}', true);
$name = trim((string) ($payload['name'] ?? ''));
$houseLabel = trim((string) ($payload['house_label'] ?? ''));
$phoneRaw = trim((string) ($payload['phone'] ?? ''));
$password = (string) ($payload['password'] ?? '');
$username = trim((string) ($payload['username'] ?? ''));

$digits = preg_replace('/\D+/', '', $phoneRaw) ?? '';
if (str_starts_with($digits, '0')) {
    $digits = '62' . substr($digits, 1);
} elseif (str_starts_with($digits, '8')) {
    $digits = '62' . $digits;
}

if ($name === '' || $houseLabel === '' || strlen($digits) < 9 || strlen($password) < 6) {
    http_response_code(422);
    echo json_encode(['ok' => false, 'message' => 'Lengkapi Nama, Nomor Rumah/Blok, WhatsApp valid, dan Kata Sandi minimal 6 karakter.']);
    exit;
}

$id = 'ACC-' . time();
$stmt = $pdo->prepare('
    INSERT INTO accounts (id, name, house_label, phone, username, password_hash, status, created_at)
    VALUES (:id, :name, :house_label, :phone, :username, :password_hash, "pending", :created_at)
');
$stmt->execute([
    ':id' => $id,
    ':name' => $name,
    ':house_label' => $houseLabel,
    ':phone' => $digits,
    ':username' => $username !== '' ? $username : strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $name)),
    ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
    ':created_at' => date('c'),
]);

echo json_encode([
    'ok' => true,
    'id' => $id,
    'message' => 'Akun baru berhasil disimpan ke SQLite.'
]);
