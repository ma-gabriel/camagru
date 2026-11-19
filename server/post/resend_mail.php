<?php

require_once 'config/create_user_table.php';
require_once 'config/mail_config.php';

header('Content-Type: application/json');

function respond(array $data): void
{
    echo json_encode($data);
    exit;
}

$email = strtolower(trim($_POST['email'] ?? ''));

$genericResponse = [
    'success' => true,
    'message' => 'If an unverified account exists with this email, a verification email will be sent.'
];

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond($genericResponse);
}

try {
    $sth = $db->prepare("
        SELECT id, username
        FROM users
        WHERE email = :email
        AND activated = 0
    ");
    $sth->execute(['email' => $email]);
    $user = $sth->fetch(PDO::FETCH_ASSOC);
    if (!$user) {
        respond($genericResponse);
    }
    $token = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $token);
    $expiresAt = gmdate('Y-m-d H:i:s', time() + 86400);
    $update = $db->prepare("
        UPDATE users
        SET
            verification_token_hash = :token_hash,
            verification_expires_at = :expires_at,
            verification_last_sent_at = CURRENT_TIMESTAMP
        WHERE id = :id
        AND activated = 0
    ");
    $update->execute([
        'token_hash' => $tokenHash,
        'expires_at' => $expiresAt,
        'id' => $user['id']
    ]);
    if ($update->rowCount() === 1) {
        $sent = sendVerificationEmail(
            $email,
            $user['username'],
            $token
        );
        if (!$sent) {
            error_log('Failed to resend verification email.');
        }
    }
    respond($genericResponse);
} catch (PDOException $e) {
    error_log('Resend verification error: ' . $e->getMessage());
    respond($genericResponse);
}
