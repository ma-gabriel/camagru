<?php

session_start();

require_once 'config/create_user_table.php';
require_once 'config/mail_config.php';

header('Content-Type: application/json');

function respond(): void
{
    echo json_encode([
        'success' => true,
        'message' => 'If an account exists with this email, you will receive further instructions.'
    ]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'method_not_allowed']);
    exit;
}

$email = trim($_POST['email'] ?? '');

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => 'invalid_email'
    ]);
    exit;
}

try {

    // Find account
    $sth = $db->prepare(
        'SELECT id, email, username
         FROM users
         WHERE email = :email
         AND activated = 1'
    );

    $sth->execute(['email' => $email]);

    $user = $sth->fetch(PDO::FETCH_ASSOC);

    // Never reveal whether the email exists
    if (!$user) {
        respond();
    }
    // Generate secure token
    $token = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $token);
    // Token expires in 30 minutes
    $expiresAt = date('Y-m-d H:i:s', time() + 1800);
    // Remove previous reset tokens
    $sth = $db->prepare(
        'DELETE FROM password_resets WHERE user_id = :user_id'
    );
    $sth->execute(['user_id' => $user['id']]);
    // Store hashed token
    $sth = $db->prepare(
        'INSERT INTO password_resets (user_id, token_hash, expires_at)
         VALUES (:user_id, :token_hash, :expires_at)'
    );
    $sth->execute([
        'user_id' => $user['id'],
        'token_hash' => $tokenHash,
        'expires_at' => $expiresAt
    ]);
    $sent = sendResetPasswordEmail($user['email'], $user['username'], $token);
    if (!$sent) {
        // Remove unusable token if email couldn't be queued
        $sth = $db->prepare(
            'DELETE FROM password_resets WHERE token_hash = :token_hash'
        );

        $sth->execute(['token_hash' => $tokenHash]);
    }

    // Same response whether email exists or not
    respond();
} catch (PDOException $e) {

    error_log('Password reset database error: ' . $e->getMessage());

    http_response_code(500);

    echo json_encode([
        'success' => false,
        'error' => 'server error'
    ]);
} catch (Throwable $e) {
    error_log('Password reset error: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'server error'
    ]);
}
