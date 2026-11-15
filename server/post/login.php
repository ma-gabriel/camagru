<?php

session_start();
require_once 'db_config/create_user_table.php';

header('Content-Type: application/json');

$username = trim($_POST['username'] ?? '');
$password = $_POST['password'] ?? '';

// Check that fields are provided
if (empty($username) || empty($password)) {
    echo json_encode([
        'success' => false,
        'status' => 'missing_fields'
    ]);
    exit;
}

// STEP 1: Find user using username only
$sth = $db->prepare(
    'SELECT * FROM users WHERE username = :username LIMIT 1'
);

$sth->execute([
    'username' => $username
]);

$user = $sth->fetch(PDO::FETCH_ASSOC);

// STEP 2: Check if user exists
if ($user === false) {
    echo json_encode([
        'success' => false,
        'status' => 'user_not_found'
    ]);
    exit;
}

// STEP 3: Verify password against stored hash
if (!password_verify($password, $user['password'] . getenv('PASSWORD_PEPPER') ?? '')) {
    echo json_encode([
        'success' => false,
        'status' => 'wrong_password'
    ]);
    exit;
}

// STEP 4: Login successful
session_regenerate_id(true);

$_SESSION['username'] = $user['username'];
$_SESSION['email'] = $user['email'];

echo json_encode([
    'success' => true,
    'status' => 'success'
]);

exit;
