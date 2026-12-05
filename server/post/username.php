<?php

session_start();

require_once 'config/create_db.php';

header('Content-Type: application/json');

// STEP 1: Check if user is logged in

if (!isset($_SESSION['user_id'])) {
    echo json_encode([
        'success' => false,
        'error' => 'not_logged_in'
    ]);
    exit;
}

// STEP 2: Get nickname

$nickname = trim($_POST['nickname'] ?? '');

// STEP 3: Validate nickname length

if ($nickname === '' || mb_strlen($nickname) > 30) {
    echo json_encode(['success' => false, 'error' => 'Username must be between 1 and 30 chars long']);
    exit;
}

if (!preg_match('/^[a-zA-Z0-9._-]+$/', $nickname)) {
    echo json_encode(['success' => false, 'error' => "Only digits, letters, '_', '-' or '.'"]);
    exit;
}

// STEP 4: Update username
try {
    $sth = $db->prepare(
        'UPDATE users SET username = :username WHERE id = :user_id'
    );
    $sth->execute([
        'username' => $nickname,
        'user_id' => $_SESSION['user_id']
    ]);
} catch (PDOException $e) {
    // SQLite UNIQUE constraint violation
    if ($e->getCode() === '23000') {
        echo json_encode([
            'success' => false,
            'error' => 'username taken'
        ]);
        exit;
    }
    echo json_encode([
        'success' => false,
        'error' => 'database error'
    ]);
    exit;
}

// STEP 5: Check if user exists

if ($sth->rowCount() === 0) {

    // Check whether the user exists and already has this username
    $check = $db->prepare(
        'SELECT id FROM users WHERE id = :user_id LIMIT 1'
    );

    $check->execute([
        'user_id' => $_SESSION['user_id']
    ]);

    if (!$check->fetch()) {
        echo json_encode([
            'success' => false,
            'error' => 'user_not_found'
        ]);
        exit;
    }
}

// STEP 6: Success

echo json_encode([
    'success' => true,
    'username' => $nickname
]);

exit;
