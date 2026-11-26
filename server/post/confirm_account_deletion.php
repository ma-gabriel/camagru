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

// Only POST requests
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, [
        'success' => false,
        'error' => 'method_not_allowed'
    ]);
}

// Retrieve token
$token = $_POST['token'] ?? '';

if (
    !is_string($token) ||
    !preg_match('/^[a-f0-9]{64}$/', $token)
) {
    respond(400, [
        'success' => false,
        'error' => 'invalid_or_expired_token'
    ]);
}

try {

    $db->beginTransaction();

    // Hash received token
    $tokenHash = hash('sha256', $token);

    // Find valid deletion request
    $sth = $db->prepare('SELECT user_id FROM account_deletion_requests WHERE token_hash = :token_hash AND expires_at > CURRENT_TIMESTAMP');
    $sth->execute(['token_hash' => $tokenHash]);

    $request = $sth->fetch(PDO::FETCH_ASSOC);

    if (!$request) {
        $db->rollBack();
        respond(400, ['success' => false, 'error' => 'invalid or expired token']);
    }

    // Delete deletion request
    $sth = $db->prepare(
        'DELETE FROM account_deletion_requests WHERE token_hash = :token_hash'
    );
    $sth->execute(['token_hash' => $tokenHash]);

    // Delete user
    $sth = $db->prepare('DELETE FROM users WHERE id = :user_id');
    $sth->execute(['user_id' => $request['user_id']]);
    if ($sth->rowCount() !== 1) {
        throw new RuntimeException('Account deletion failed.');
    }

    // Commit deletion
    $db->commit();

    // Destroy current session
    $_SESSION = [];

    if (session_status() === PHP_SESSION_ACTIVE) {
        session_destroy();
    }

    respond(200, [
        'success' => true,
        'message' => 'account successfully deleted'
    ]);
} catch (Throwable $e) {

    if ($db->inTransaction()) {
        $db->rollBack();
    }

    error_log('Account deletion error: ' . $e->getMessage());

    respond(500, [
        'success' => false,
        'error' => 'server error'
    ]);
}
