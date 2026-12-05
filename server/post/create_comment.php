<?php

session_start();
require_once 'config/create_db.php';
require_once 'config/mail_config.php';
header('Content-Type: application/json');

// STEP 1: Check session
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error' => "you're not connected"
    ]);
    exit;
}

$user_id = $_SESSION['user_id'];

// STEP 2: Receive data

parse_str(file_get_contents('php://input'), $data);

$post_id = $data['post_id'] ?? null;
$content = trim($data['content'] ?? '');

// STEP 3: Validate data

if (!$post_id || !filter_var($post_id, FILTER_VALIDATE_INT)) {
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'error' => 'invalid post id'
    ]);
    exit;
}

if ($content === '' || mb_strlen($content) > 1000) {
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'error' => 'invalid comment'
    ]);
    exit;
}

// STEP 4: Insert comment

try {

    $sth = $db->prepare('
        INSERT INTO post_comments (post_id, user_id, content)
        VALUES (:post_id, :user_id, :content)
    ');

    $sth->execute([
        'post_id' => $post_id,
        'user_id' => $user_id,
        'content' => $content
    ]);

    $comment_id = $db->lastInsertId();

    // STEP 5: Retrieve created comment

    $sth = $db->prepare('
    SELECT
        post_comments.id,
        post_comments.content,
        post_comments.created_at,

        commenter.id AS user_id,
        commenter.username,
        commenter.profile_picture,

        posts.title AS post_title,

        owner.id AS owner_id,
        owner.username AS owner_username,
        owner.email AS owner_email,
        owner.email_comment_notifications

    FROM post_comments

    JOIN users AS commenter
        ON commenter.id = post_comments.user_id

    JOIN posts
        ON posts.id = post_comments.post_id

    JOIN users AS owner
        ON owner.id = posts.user_id

    WHERE post_comments.id = :id

    LIMIT 1
    ');

    $sth->execute([
        'id' => $comment_id
    ]);

    $comment = $sth->fetch(PDO::FETCH_ASSOC);



    // STEP 6: Return result

    echo json_encode([
        'success' => true,
        'comment' => [
            "id" => $comment["id"],
            "content" => $comment["content"],
            "created_at" => $comment["created_at"],
            "user_id" => $comment["user_id"],
            "username" => $comment["username"],
            "profile_picture" => $comment["profile_picture"],
        ]
    ]);

    if ($comment["email_comment_notifications"])
        sendNewCommentEmail(
            $comment["owner_email"],
            $comment["owner_username"],
            $comment["post_title"],
            $comment["content"],
            $comment["username"]
        );
} catch (PDOException $e) {

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'error' => 'database error'
    ]);
}

exit;
