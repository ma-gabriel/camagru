<?php

require_once 'config/create_db.php';

header('Content-Type: text/html; charset=UTF-8');

$token = $_POST['token'] ?? '';

function respond(int $status, array $data): void
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
    respond(400, ['success' => false, 'error' => 'the link is invalid']);
}

$tokenHash = hash('sha256', $token);

try {

    $sth = $db->prepare("
        UPDATE users
        SET
            activated = 1,
            verification_token_hash = NULL,
            verification_expires_at = NULL
        WHERE
            verification_token_hash = :token_hash
            AND verification_expires_at > CURRENT_TIMESTAMP
            AND activated = 0
    ");

    $sth->execute([
        'token_hash' => $tokenHash
    ]);

    if ($sth->rowCount() === 1) {
        respond(200, ['success' => true]);
    }

    respond(400, ['success' => false, 'error' => 'invalid or expired token']);

} catch (PDOException $e) {
    error_log('Verification error: ' . $e->getMessage());
    respond(500, ['success' => false, 'error' => 'server error']);
}
