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

// STEP 2: Check if user still exists

$sth = $db->prepare(
    'SELECT id FROM users WHERE id = :id LIMIT 1'
);

$sth->execute([
    'id' => $user_id
]);

if (!$sth->fetch()) {
    echo json_encode([
        'success' => false,
        'error' => 'account not found in db'
    ]);
    exit;
}

// STEP 3: Receive pagination parameters

$last_created_at = $_GET['last_created_at'] ?? null;
$last_id = $_GET['last_id'] ?? null;

// STEP 4: Base query

$sql = '
    SELECT
        posts.id,
        posts.title,
        posts.description,
        posts.image,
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

    WHERE EXISTS (
        SELECT 1
        FROM post_likes my_likes
        WHERE my_likes.post_id = posts.id
        AND my_likes.user_id = :user_id
    )
';

// STEP 5: Pagination condition

if ($last_created_at !== null && $last_id !== null) {
    $sql .= '
        AND (
            posts.created_at < :last_created_at
            OR (
                posts.created_at = :last_created_at
                AND posts.id < :last_id
            )
        )
    ';
}

// STEP 6: Group and sort

$sql .= '
    GROUP BY posts.id
    ORDER BY posts.created_at DESC, posts.id DESC
    LIMIT 16
';

// STEP 7: Execute query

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

// STEP 8: Return results

echo json_encode([
    'success' => true,
    'posts' => $posts,
    'has_more' => count($posts) === 16
]);

exit;
