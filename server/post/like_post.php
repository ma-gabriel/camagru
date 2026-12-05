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

$post_id = $_POST['post_id'] ?? null;

if (!$post_id || !filter_var($post_id, FILTER_VALIDATE_INT)) {
    echo json_encode([
        'success' => false,
        'error' => 'invalid post id'
    ]);
    exit;
}

// STEP 3: Insert like and retrieve updated count

try {

    $sth = $db->prepare('
        INSERT INTO post_likes (user_id, post_id)
        VALUES (:user_id, :post_id)
        RETURNING
            post_id,
            (
                SELECT COUNT(*)
                FROM post_likes
                WHERE post_id = :post_id
            ) AS likes
    ');

    $sth->execute([
        'user_id' => $user_id,
        'post_id' => $post_id
    ]);

    $result = $sth->fetch(PDO::FETCH_ASSOC);

    if (!$result) {
        throw new RuntimeException('Like insertion failed');
    }

    echo json_encode([
        'success' => true,
        'liked_by_me' => true,
        'likes' => (int) $result['likes']
    ]);

} catch (PDOException $e) {

    // STEP 4: Handle database constraints

    if ($e->getCode() === '23000') {

        http_response_code(409);

        echo json_encode([
            'success' => false,
            'error' => 'like already exists or invalid post/user'
        ]);

    } else {

        http_response_code(500);

        echo json_encode([
            'success' => false,
            'error' => 'database error'
        ]);
    }
}

exit;