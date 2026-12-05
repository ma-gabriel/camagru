<?php

session_start();
require_once 'config/create_db.php';

header('Content-Type: application/json');

// STEP 1: Check session

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);

    echo json_encode([
        'success' => false,
        'error' => 'no valid session'
    ]);
    exit;
}

// STEP 2: Receive post ID

$post_id = $_GET['post_id'] ?? null;

if (!$post_id || !filter_var($post_id, FILTER_VALIDATE_INT)) {
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'error' => 'invalid post id'
    ]);
    exit;
}

// STEP 3: Retrieve comments

try {

    $sth = $db->prepare('
        SELECT
            post_comments.id,
            post_comments.content,
            post_comments.created_at,

            users.id AS user_id,
            users.username,
            users.profile_picture

        FROM post_comments

        JOIN users ON users.id = post_comments.user_id

        WHERE post_comments.post_id = :post_id

        ORDER BY
            post_comments.created_at ASC,
            post_comments.id ASC

        LIMIT 100
    ');

    $sth->execute([
        'post_id' => $post_id
    ]);

    $comments = $sth->fetchAll(PDO::FETCH_ASSOC);

    // STEP 4: Return result

    echo json_encode([
        'success' => true,
        'comments' => $comments
    ]);

} catch (PDOException $e) {

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'error' => 'database error'
    ]);
}

exit;
