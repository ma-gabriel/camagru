<?php
session_start();
require_once 'config/create_db.php';

header('Content-Type: application/json');

// STEP 1: Check session

if (!isset($_SESSION['user_id'])) {
    echo json_encode([
        'success' => false,
        'error' => "you're not connected"
    ]);
    exit;
}

$user_id = $_SESSION['user_id'];

// STEP 2: Receive post ID

parse_str(file_get_contents('php://input'), $data);

$post_id = $data['post_id'] ?? null;

if (!$post_id || !filter_var($post_id, FILTER_VALIDATE_INT)) {
    echo json_encode([
        'success' => false,
        'error' => 'invalid post id'
    ]);
    exit;
}

// STEP 3: Delete post (only if owned by user)

try {

    $sth = $db->prepare('
        DELETE FROM posts
        WHERE id = :post_id
        AND user_id = :user_id
    ');

    $sth->execute([
        'post_id' => $post_id,
        'user_id' => $user_id
    ]);

    if ($sth->rowCount() === 0) {
        echo json_encode([
            'success' => false,
            'error' => 'post not found or not owned by you'
        ]);

        exit;
    }

    echo json_encode([
        'success' => true
    ]);

} catch (PDOException $e) {
    echo json_encode([
        'success' => false,
        'error' => 'database error'
    ]);
}

exit;