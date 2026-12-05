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
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'error' => 'invalid post id'
    ]);
    exit;
}

// STEP 3: Delete like and retrieve updated count

try {

    $sth = $db->prepare('
        DELETE FROM post_likes
        WHERE user_id = :user_id
        AND post_id = :post_id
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

    // STEP 4: Return result

    if (!$result) {
        // Already unliked (or post does not exist)
        $sth = $db->prepare('
            SELECT COUNT(*)
            FROM post_likes
            WHERE post_id = :post_id
        ');

        $sth->execute([
            'post_id' => $post_id
        ]);

        $likes = (int) $sth->fetchColumn();

    } else {
        $likes = (int) $result['likes'];
    }

    echo json_encode([
        'success' => true,
        'liked_by_me' => false,
        'likes' => $likes
    ]);

} catch (PDOException $e) {
    echo json_encode([
        'success' => false,
        'error' => 'database error'
    ]);
}

exit;
