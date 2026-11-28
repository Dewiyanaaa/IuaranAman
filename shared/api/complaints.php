<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

$dbPath = dirname(__DIR__, 2) . '/laravel_backend/database/database.sqlite';

function getComplaintsPdo(string $dbPath): ?PDO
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
            CREATE TABLE IF NOT EXISTS complaints (
                id TEXT PRIMARY KEY,
                house_id TEXT NOT NULL,
                house_label TEXT,
                resident_name TEXT,
                category TEXT NOT NULL,
                category_other TEXT,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                photo TEXT,
                status TEXT NOT NULL DEFAULT "Baru",
                reply TEXT,
                reply_photo TEXT,
                created_at TEXT NOT NULL
            )
        ');
        return $pdo;
    } catch (Throwable $e) {
        return null;
    }
}

$allowedCategories = [
    'Tagihan & Pembayaran',
    'QRIS & Status Lunas',
    'Keamanan Lingkungan',
    'Jalan & Fasilitas',
    'Data Rumah & Akun',
    'Dll',
];

$pdo = getComplaintsPdo($dbPath);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    if ($pdo === null) {
        echo json_encode(['ok' => true, 'items' => []]);
        exit;
    }
    $rows = $pdo->query('SELECT * FROM complaints ORDER BY created_at DESC')->fetchAll(PDO::FETCH_ASSOC);
    echo json_encode(['ok' => true, 'items' => $rows ?: []]);
    exit;
}

if ($method !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'message' => 'Metode tidak diizinkan.']);
    exit;
}

$payload = json_decode(file_get_contents('php://input') ?: '{}', true);
$action = (string) ($payload['action'] ?? 'create');

if ($pdo === null) {
    echo json_encode(['ok' => false, 'message' => 'Ekstensi SQLite PHP tidak aktif.']);
    exit;
}

if ($action === 'create') {
    $id = trim((string) ($payload['id'] ?? ('CMP-' . time())));
    $houseId = trim((string) ($payload['house_id'] ?? ''));
    $houseLabel = trim((string) ($payload['house_label'] ?? ''));
    $residentName = trim((string) ($payload['resident_name'] ?? ''));
    $category = trim((string) ($payload['category'] ?? ''));
    $categoryOther = trim((string) ($payload['category_other'] ?? ''));
    $title = trim((string) ($payload['title'] ?? ''));
    $description = trim((string) ($payload['description'] ?? ''));
    $photo = $payload['photo'] ?? null;
    $createdAt = trim((string) ($payload['created_at'] ?? date('c')));

    if (!in_array($category, $allowedCategories, true)) {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'Kategori keluhan tidak valid.']);
        exit;
    }

    if ($category === 'Dll' && $categoryOther === '') {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'Jenis keluhan lainnya wajib diisi untuk kategori Dll.']);
        exit;
    }

    if ($category !== 'Dll') {
        $categoryOther = '';
    }

    if ($houseId === '' || $title === '' || $description === '') {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'Data keluhan belum lengkap.']);
        exit;
    }

    $stmt = $pdo->prepare('
        INSERT OR REPLACE INTO complaints
        (id, house_id, house_label, resident_name, category, category_other, title, description, photo, status, reply, reply_photo, created_at)
        VALUES (:id, :house_id, :house_label, :resident_name, :category, :category_other, :title, :description, :photo, "Baru", NULL, NULL, :created_at)
    ');
    $stmt->execute([
        ':id' => $id,
        ':house_id' => $houseId,
        ':house_label' => $houseLabel,
        ':resident_name' => $residentName,
        ':category' => $category,
        ':category_other' => $categoryOther !== '' ? $categoryOther : null,
        ':title' => $title,
        ':description' => $description,
        ':photo' => is_string($photo) ? $photo : null,
        ':created_at' => $createdAt,
    ]);

    echo json_encode(['ok' => true, 'id' => $id, 'message' => 'Keluhan berhasil disimpan ke SQLite.']);
    exit;
}

if ($action === 'update') {
    $id = trim((string) ($payload['id'] ?? ''));
    $reply = trim((string) ($payload['reply'] ?? ''));
    $status = trim((string) ($payload['status'] ?? 'Baru'));
    $replyPhoto = $payload['reply_photo'] ?? null;

    if ($id === '') {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'ID keluhan wajib diisi.']);
        exit;
    }

    $stmt = $pdo->prepare('
        UPDATE complaints
        SET reply = :reply,
            status = :status,
            reply_photo = COALESCE(:reply_photo, reply_photo)
        WHERE id = :id
    ');
    $stmt->execute([
        ':reply' => $reply,
        ':status' => $status,
        ':reply_photo' => is_string($replyPhoto) ? $replyPhoto : null,
        ':id' => $id,
    ]);

    echo json_encode(['ok' => true, 'message' => 'Tindak lanjut keluhan diperbarui di SQLite.']);
    exit;
}

http_response_code(400);
echo json_encode(['ok' => false, 'message' => 'Aksi tidak dikenal.']);
