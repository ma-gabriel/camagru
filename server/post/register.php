<?php

session_start();

require_once 'config/create_db.php';
require_once 'config/mail_config.php';

header('Content-Type: application/json');

function respond(array $data): void
{
    echo json_encode($data);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    respond(['success' => false, 'error' => 'method_not_allowed']);
}

$email = strtolower(trim($_POST['email'] ?? ''));
$username = trim($_POST['username'] ?? '');
$plainPassword = $_POST['password'] ?? '';

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(['success' => false, 'error' => 'invalid_email']);
}

if (mb_strlen($email) > 256) {
    respond(['success' => false, 'error' => 'Email max size 256 characters']);
}

if ($username === '' || mb_strlen($username) > 30) {
    respond(['success' => false, 'error' => 'Username must be between 1 and 30 chars long']);
}

if (!preg_match('/^[a-zA-Z0-9._-]+$/', $username)) {
    respond(['success' => false, 'error' => "Only digits, letters, '_', '-' or '.'"]);
}


if (strlen($plainPassword) < 8) {
    respond(['success' => false, 'error' => 'password too short']);
}

function validatePassword(string $password) {
    return
        strlen($password) >= 8 &&
        strlen($password) <= 128 &&
        preg_match('/[a-z]/', $password) &&
        preg_match('/[A-Z]/', $password) &&
        preg_match('/[0-9]/', $password) &&
        preg_match('/[^a-zA-Z0-9]/', $password);
}

if (!validatePassword($plainPassword)) {
    respond(['success' => false, 'error' => 'password invalid']);
}

$pepper = getenv('PASSWORD_PEPPER') ?: '';

$password = password_hash(
    $plainPassword . $pepper,
    PASSWORD_ARGON2ID
);

if ($password === false) {
    respond(['success' => false, 'error' => 'registration_failed']);
}

$token = bin2hex(random_bytes(32));
$tokenHash = hash('sha256', $token);

$expiresAt = gmdate('Y-m-d H:i:s', time() + 86400);

try {

    $sth = $db->prepare("
        INSERT INTO users (
            username,
            email,
            password,
            verification_token_hash,
            verification_expires_at,
            verification_last_sent_at
        )
        VALUES (
            :username,
            :email,
            :password,
            :token_hash,
            :expires_at,
            CURRENT_TIMESTAMP
        )
    ");

    $sth->execute([
        'username' => $username,
        'email' => $email,
        'password' => $password,
        'token_hash' => $tokenHash,
        'expires_at' => $expiresAt
    ]);

    $mailSent = sendVerificationEmail($email, $username, $token);

    if (!$mailSent) {
        error_log("Failed to send verification email for a new account.");
    }

    // No session is created here.
    respond([
        'success' => true,
        'message' => 'You will receive a verification email.'
    ]);
} catch (PDOException $e) {
    $error = $e->getMessage();
    // SQLite UNIQUE constraint violation.
    if (
        ($e->errorInfo[1] ?? null) === 19 ||
        str_contains($error, 'UNIQUE constraint failed')
    ) {
        // Username collisions are intentionally disclosed.
        if (str_contains($error, 'users.username')) {
            respond([
                'success' => false,
                'error' => 'username already exists'
            ]);
        }
        // Never reveal whether an email is already registered.
        if (str_contains($error, 'users.email')) {
            sendWarningEmail($email);
            respond([
                'success' => true,
                'message' => 'You will receive a verification email.'
            ]);
        }
    }
    error_log('Registration error: ' . $e->getMessage());
    respond([
        'success' => false,
        'error' => 'registration failed'
    ]);
}
