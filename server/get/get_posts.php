<?php

session_start();
require_once 'config/create_db.php';

header('Content-Type: application/json');

// STEP 1: Get current user

$user_id = $_SESSION['user_id'] ?? 0;

// STEP 2: Receive pagination parameters

$last_created_at = $_GET['last_created_at'] ?? null;
$last_id = $_GET['last_id'] ?? null;

// STEP 3: Base query

$sql = '
    SELECT
        posts.id,
        posts.title,
        posts.description,
        posts.image_url,
        posts.created_at,

        users.id AS author_id,
        users.username,
        users.profile_picture,

        COUNT(DISTINCT post_likes.id) AS likes,

        MAX(
            CASE
                WHEN post_likes.user_id = :user_id THEN 1
                ELSE 0
            END
        ) AS liked_by_me

    FROM posts

    JOIN users ON users.id = posts.user_id

    LEFT JOIN post_likes ON post_likes.post_id = posts.id
';

// STEP 4: Pagination condition

if ($last_created_at !== null && $last_id !== null) {
    $sql .= '
        WHERE (
            posts.created_at < :last_created_at
            OR (
                posts.created_at = :last_created_at
                AND posts.id < :last_id
            )
        )
    ';
}

// STEP 5: Group and sort

$sql .= '
    GROUP BY posts.id
    ORDER BY posts.created_at DESC, posts.id DESC
    LIMIT 16
';

// STEP 6: Execute query

$sth = $db->prepare($sql);

$sth->execute([
    'user_id' => $user_id
] + (
    $last_created_at !== null && $last_id !== null
    ? [
        'last_created_at' => $last_created_at,
        'last_id' => $last_id
    ]
    : []
));

$posts = $sth->fetchAll(PDO::FETCH_ASSOC);

// STEP 7: Return results
echo json_encode([
    'success' => true,
    'posts' => $posts,
    'has_more' => count($posts) === 16
]);
exit;
