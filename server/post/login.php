<?php

session_start();
require_once 'config/create_user_table.php';

header('Content-Type: application/json');

$username = trim($_POST['username'] ?? '');
$password = $_POST['password'] ?? '';

// Check that fields are provided
if (empty($username) || empty($password)) {
    echo json_encode([
        'success' => false,
        'error' => 'missing_fields'
    ]);
    exit;
}

// STEP 1: Find user using username only
$sth = $db->prepare(
    'SELECT * FROM users WHERE username = :username AND activated = 1 LIMIT 1'
);

$sth->execute([
    'username' => $username
]);

$user = $sth->fetch(PDO::FETCH_ASSOC);

// STEP 2: Check if user exists
if ($user === false) {
    echo json_encode([
        'success' => false,
        'error' => 'wrong username'
    ]);
    exit;
}

// STEP 3: Verify password against stored hash
$pepper = getenv('PASSWORD_PEPPER') ?? '';
if (!password_verify($password . $pepper, $user['password'])) {
    echo json_encode([
        'success' => false,
        'error' => 'wrong password'
    ]);
    exit;
}

// STEP 4: Login successful
session_regenerate_id(true);

$_SESSION['user_id'] = $user['id'];

echo json_encode([
    'success' => true
]);

exit;
