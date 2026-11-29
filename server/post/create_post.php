<?php

session_start();
require_once 'config/create_db.php';

header('Content-Type: application/json');

// STEP 1: Check authentication

if (!isset($_SESSION['user_id'])) {
    echo json_encode([
        'success' => false,
        'error' => 'not_logged_in'
    ]);
    exit;
}

$user_id = $_SESSION['user_id'];

// STEP 2: Receive POST data

$title = trim($_POST['title'] ?? '');
$description = trim($_POST['description'] ?? '');
$image_url = trim($_POST['image_url'] ?? '');

// STEP 3: Validate fields

if (empty($title) || empty($image_url)) {
    echo json_encode([
        'success' => false,
        'error' => 'missing_fields'
    ]);
    exit;
}

// STEP 4: Insert post

$sth = $db->prepare(
    'INSERT INTO posts (user_id, title, description, image_url)
     VALUES (:user_id, :title, :description, :image_url)'
);

$sth->execute([
    'user_id' => $user_id,
    'title' => $title,
    'description' => $description,
    'image_url' => $image_url
]);

// STEP 5: Success

echo json_encode([
    'success' => true,
    'post_id' => $db->lastInsertId()
]);

exit;
