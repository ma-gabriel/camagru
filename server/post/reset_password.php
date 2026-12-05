<?php

session_start();

require_once 'config/create_db.php';

header('Content-Type: application/json');

function respond(int $status, array $data): void
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, [
        'success' => false,
        'error' => 'method_not_allowed'
    ]);
}

// Retrieve input
$token = $_POST['token'] ?? '';
$password = $_POST['password'] ?? '';

// Validate token
if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) {
    respond(400, [
        'success' => false,
        'error' => 'invalid_or_expired_token'
    ]);
}

// Validate passwords
if (!is_string($password)) {
    respond(400, [
        'success' => false,
        'error' => 'invalid_password'
    ]);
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

if (!validatePassword($password)) {
    respond(400, ['success' => false, 'error' => 'password invalid']);
}

if (strlen($password) < 8 || strlen($password) > 1024) {
    respond(400, [
        'success' => false,
        'error' => 'invalid_password'
    ]);
}

$pepper = getenv('PASSWORD_PEPPER') ?? '';

if ($pepper === '') {
    error_log('PASSWORD_PEPPER is not configured.');

    respond(500, [
        'success' => false,
        'error' => 'server_error'
    ]);
}

try {
    $db->beginTransaction();
    // Hash received token
    $tokenHash = hash('sha256', $token);
    // Find valid reset request
    $sth = $db->prepare(
        'SELECT user_id
         FROM password_resets
         WHERE token_hash = :token_hash
         AND expires_at > CURRENT_TIMESTAMP'
    );
    $sth->execute([
        'token_hash' => $tokenHash
    ]);
    $reset = $sth->fetch(PDO::FETCH_ASSOC);
    if (!$reset) {
        $db->rollBack();
        respond(400, [
            'success' => false,
            'error' => 'invalid_or_expired_token'
        ]);
    }
    // Hash new password
    $passwordHash = password_hash(
        $password . $pepper,
        PASSWORD_ARGON2ID
    );
    if ($passwordHash === false) {
        throw new RuntimeException('Password hashing failed.');
    }
    // Update password
    $sth = $db->prepare(
        'UPDATE users
         SET password = :password
         WHERE id = :user_id'
    );

    $sth->execute([
        'password' => $passwordHash,
        'user_id' => $reset['user_id']
    ]);

    if ($sth->rowCount() !== 1) {
        throw new RuntimeException('User password update failed.');
    }

    // Invalidate every outstanding reset token for this user
    $sth = $db->prepare(
        'DELETE FROM password_resets
         WHERE user_id = :user_id'
    );

    $sth->execute([
        'user_id' => $reset['user_id']
    ]);

    $db->commit();

    respond(200, [
        'success' => true
    ]);
} catch (Throwable $e) {

    if ($db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Password reset error: ' . $e->getMessage());
    respond(500, [
        'success' => false,
        'error' => 'server error'
    ]);
}
