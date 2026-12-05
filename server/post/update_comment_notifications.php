<?php

session_start();
require_once 'config/create_db.php';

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

// STEP 2: Receive preference

$enabled = $_POST['enabled'] ?? null;

if (!in_array($enabled, ['0', '1', 0, 1], true)) {
    http_response_code(400);

    echo json_encode([
        'success' => false,
        'error' => 'invalid preference'
    ]);
    exit;
}

// STEP 3: Update database

$sth = $db->prepare('
    UPDATE users
    SET email_comment_notifications = :enabled
    WHERE id = :user_id
');

$sth->execute([
    'enabled' => (int) $enabled,
    'user_id' => $_SESSION['user_id']
]);

echo json_encode([
    'success' => true
]);

exit;
