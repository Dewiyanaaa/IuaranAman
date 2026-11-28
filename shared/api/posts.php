<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

$rootDir = dirname(__DIR__, 2);
$dbPath = $rootDir . '/laravel_backend/database/database.sqlite';
$uploadDir = $rootDir . '/shared/uploads/posts';

function getPostsPdo(string $dbPath): ?PDO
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
            CREATE TABLE IF NOT EXISTS posts (
                id TEXT PRIMARY KEY,
                author_id TEXT NOT NULL,
                author_name TEXT NOT NULL,
                house_label TEXT,
                caption TEXT NOT NULL,
                photos TEXT NOT NULL DEFAULT "[]",
                created_at TEXT NOT NULL
            )
        ');
        $pdo->exec('
            CREATE TABLE IF NOT EXISTS post_likes (
                post_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                PRIMARY KEY (post_id, user_id)
            )
        ');
        $pdo->exec('
            CREATE TABLE IF NOT EXISTS post_comments (
                id TEXT PRIMARY KEY,
                post_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                author_name TEXT NOT NULL,
                comment TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        ');
        return $pdo;
    } catch (Throwable $e) {
        return null;
    }
}

$pdo = getPostsPdo($dbPath);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    if ($pdo === null) {
        echo json_encode(['ok' => true, 'items' => []]);
        exit;
    }
    $userId = trim((string) ($_GET['user_id'] ?? ''));
    $posts = $pdo->query('SELECT * FROM posts ORDER BY created_at DESC')->fetchAll(PDO::FETCH_ASSOC) ?: [];
    $likesStmt = $pdo->query('SELECT post_id, user_id FROM post_likes')->fetchAll(PDO::FETCH_ASSOC) ?: [];
    $commentsStmt = $pdo->query('SELECT * FROM post_comments ORDER BY created_at ASC')->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $likesByPost = [];
    foreach ($likesStmt as $lk) {
        $pid = $lk['post_id'];
        if (!isset($likesByPost[$pid])) {
            $likesByPost[$pid] = [];
        }
        $likesByPost[$pid][] = $lk['user_id'];
    }

    $commentsByPost = [];
    foreach ($commentsStmt as $cm) {
        $pid = $cm['post_id'];
        if (!isset($commentsByPost[$pid])) {
            $commentsByPost[$pid] = [];
        }
        $commentsByPost[$pid][] = $cm;
    }

    $items = [];
    foreach ($posts as $p) {
        $pid = $p['id'];
        $likers = $likesByPost[$pid] ?? [];
        $items[] = [
            'id' => $pid,
            'author_id' => $p['author_id'],
            'author_name' => $p['author_name'],
            'house_label' => $p['house_label'],
            'caption' => $p['caption'],
            'photos' => json_decode($p['photos'] ?: '[]', true) ?: [],
            'created_at' => $p['created_at'],
            'likes_count' => count($likers),
            'liked_by_me' => $userId !== '' && in_array($userId, $likers, true),
            'comments' => $commentsByPost[$pid] ?? [],
        ];
    }

    echo json_encode(['ok' => true, 'items' => $items]);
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

$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
if (str_contains($contentType, 'multipart/form-data')) {
    $action = (string) ($_POST['action'] ?? 'create');
    if ($action === 'create') {
        $authorRole = trim((string) ($_POST['author_role'] ?? ''));
        if ($authorRole !== 'admin') {
            http_response_code(403);
            echo json_encode(['ok' => false, 'message' => 'Hanya Admin yang dapat membuat postingan kegiatan.']);
            exit;
        }
        $authorId = trim((string) ($_POST['author_id'] ?? ''));
        $authorName = trim((string) ($_POST['author_name'] ?? 'Warga'));
        $houseLabel = trim((string) ($_POST['house_label'] ?? ''));
        $caption = trim((string) ($_POST['caption'] ?? ''));

        if ($authorId === '' || $caption === '') {
            http_response_code(422);
            echo json_encode(['ok' => false, 'message' => 'Keterangan postingan wajib diisi.']);
            exit;
        }

        $savedPhotos = [];
        if (isset($_FILES['photos']) && is_array($_FILES['photos']['name'])) {
            $count = count($_FILES['photos']['name']);
            if ($count > 10) {
                http_response_code(422);
                echo json_encode(['ok' => false, 'message' => 'Maksimal 10 foto dalam satu postingan.']);
                exit;
            }
            if (!is_dir($uploadDir)) {
                @mkdir($uploadDir, 0775, true);
            }
            $allowedExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
            for ($i = 0; $i < $count; $i++) {
                if ($_FILES['photos']['error'][$i] !== UPLOAD_ERR_OK) {
                    continue;
                }
                $origName = (string) $_FILES['photos']['name'][$i];
                $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
                if (!in_array($ext, $allowedExt, true)) {
                    continue;
                }
                $newName = 'post_' . time() . '_' . $i . '_' . bin2hex(random_bytes(3)) . '.' . $ext;
                $dest = $uploadDir . '/' . $newName;
                if (move_uploaded_file($_FILES['photos']['tmp_name'][$i], $dest)) {
                    $savedPhotos[] = '../../shared/uploads/posts/' . $newName;
                }
            }
        }

        $id = 'POST-' . time() . '-' . bin2hex(random_bytes(2));
        $stmt = $pdo->prepare('
            INSERT INTO posts (id, author_id, author_name, house_label, caption, photos, created_at)
            VALUES (:id, :author_id, :author_name, :house_label, :caption, :photos, :created_at)
        ');
        $stmt->execute([
            ':id' => $id,
            ':author_id' => $authorId,
            ':author_name' => $authorName,
            ':house_label' => $houseLabel,
            ':caption' => $caption,
            ':photos' => json_encode($savedPhotos),
            ':created_at' => date('c'),
        ]);

        echo json_encode(['ok' => true, 'id' => $id, 'message' => 'Postingan berhasil diterbitkan.']);
        exit;
    }
}

$payload = json_decode(file_get_contents('php://input') ?: '{}', true);
$action = (string) ($payload['action'] ?? '');

if ($action === 'like') {
    $postId = trim((string) ($payload['post_id'] ?? ''));
    $userId = trim((string) ($payload['user_id'] ?? ''));
    if ($postId === '' || $userId === '') {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'Data like tidak lengkap.']);
        exit;
    }
    $chk = $pdo->prepare('SELECT 1 FROM post_likes WHERE post_id = :post_id AND user_id = :user_id');
    $chk->execute([':post_id' => $postId, ':user_id' => $userId]);
    if ($chk->fetchColumn()) {
        $del = $pdo->prepare('DELETE FROM post_likes WHERE post_id = :post_id AND user_id = :user_id');
        $del->execute([':post_id' => $postId, ':user_id' => $userId]);
        $liked = false;
    } else {
        $ins = $pdo->prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (:post_id, :user_id, :created_at)');
        $ins->execute([':post_id' => $postId, ':user_id' => $userId, ':created_at' => date('c')]);
        $liked = true;
    }
    $cnt = $pdo->prepare('SELECT COUNT(*) FROM post_likes WHERE post_id = :post_id');
    $cnt->execute([':post_id' => $postId]);
    echo json_encode(['ok' => true, 'liked' => $liked, 'likes_count' => (int) $cnt->fetchColumn()]);
    exit;
}

if ($action === 'comment') {
    $postId = trim((string) ($payload['post_id'] ?? ''));
    $userId = trim((string) ($payload['user_id'] ?? ''));
    $authorName = trim((string) ($payload['author_name'] ?? 'Warga'));
    $comment = trim((string) ($payload['comment'] ?? ''));
    if ($postId === '' || $userId === '' || $comment === '') {
        http_response_code(422);
        echo json_encode(['ok' => false, 'message' => 'Komentar tidak boleh kosong.']);
        exit;
    }
    $id = 'CM-' . time() . '-' . bin2hex(random_bytes(2));
    $ins = $pdo->prepare('
        INSERT INTO post_comments (id, post_id, user_id, author_name, comment, created_at)
        VALUES (:id, :post_id, :user_id, :author_name, :comment, :created_at)
    ');
    $ins->execute([
        ':id' => $id,
        ':post_id' => $postId,
        ':user_id' => $userId,
        ':author_name' => $authorName,
        ':comment' => $comment,
        ':created_at' => date('c'),
    ]);
    echo json_encode(['ok' => true, 'id' => $id, 'message' => 'Komentar ditambahkan.']);
    exit;
}

http_response_code(400);
echo json_encode(['ok' => false, 'message' => 'Aksi tidak dikenal.']);
