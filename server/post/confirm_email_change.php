<?php
require_once 'config/create_db.php';
header('Content-Type: application/json');
function respond(int $status, array $data): void
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}
// Only accept GET requests
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['success' => false, 'error' => 'method not allowed']);
} // Retrieve input
$token = $_POST['token'] ?? '';
$type = $_POST['type'] ?? '';
if (!is_string($token) || !preg_match('/^[a-f0-9]{64}$/', $token)) {
    respond(400, ['success' => false, 'error' => 'invalid or expired token']);
}
// Validate confirmation type
if (!is_string($type) || !in_array($type, ['old', 'new'], true)) {
    respond(400, ['success' => false, 'error' => 'invalid confirmation type']);
}
try {
    $db->beginTransaction(); // Hash received token
    $tokenHash = hash('sha256', $token); // Find corresponding request
    if ($type === 'old') {
        $sth = $db->prepare('SELECT * FROM email_change_requests WHERE old_email_token_hash = :token_hash AND expires_at > CURRENT_TIMESTAMP');
    } else {
        $sth = $db->prepare('SELECT * FROM email_change_requests WHERE new_email_token_hash = :token_hash AND expires_at > CURRENT_TIMESTAMP');
    }
    $sth->execute(['token_hash' => $tokenHash]);
    $request = $sth->fetch(PDO::FETCH_ASSOC);
    if (!$request) {
        $db->rollBack();
        respond(400, ['success' => false, 'error' => 'invalid or expired token']);
    } // Consume confirmed token
    if ($type === 'old') {
        $sth = $db->prepare('UPDATE email_change_requests SET old_email_token_hash = NULL WHERE id = :id');
    } else {
        $sth = $db->prepare('UPDATE email_change_requests SET new_email_token_hash = NULL WHERE id = :id');
    }
    $sth->execute(['id' => $request['id']]); // Retrieve updated request
    $sth = $db->prepare('SELECT * FROM email_change_requests WHERE id = :id');
    $sth->execute(['id' => $request['id']]);
    $updatedRequest = $sth->fetch(PDO::FETCH_ASSOC);
    if (!$updatedRequest) {
        throw new RuntimeException('Email change request not found.');
    } // Check whether both addresses are confirmed
    if ($updatedRequest['old_email_token_hash'] === null && $updatedRequest['new_email_token_hash'] === null) { // Update user's email
        $sth = $db->prepare('UPDATE users SET email = :email WHERE id = :user_id');
        $sth->execute(['email' => $updatedRequest['new_email'], 'user_id' => $updatedRequest['user_id']]);
        if ($sth->rowCount() !== 1) {
            throw new RuntimeException('Email update failed.');
        } // Delete completed request
        $sth = $db->prepare('DELETE FROM email_change_requests WHERE id = :id');
        $sth->execute(['id' => $updatedRequest['id']]);
        $db->commit();
        respond(200, ['success' => true, 'message' => 'email successfully changed']);
    } // Only one address has been confirmed
    $db->commit();
    respond(200, ['success' => true, 'message' => 'email confirmation received', 'remaining_confirmation' => $updatedRequest['old_email_token_hash'] !== null ? 'old' : 'new']);
} catch (Throwable $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Email confirmation error: ' . $e->getMessage());
    respond(500, ['success' => false, 'error' => 'server error']);
}
