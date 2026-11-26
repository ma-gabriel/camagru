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
        'error' => 'method not allowed'
    ]);
}

// Authentication
$userId = $_SESSION['user_id'] ?? null;

if (!$userId) {
    respond(401, [
        'success' => false,
        'error' => 'unauthorized'
    ]);
}

// Application URL
$appUrl = getenv('APP_BASE_URL') ?: 'http://localhost:8000';

try {

    // Retrieve user
    $sth = $db->prepare('SELECT email FROM users WHERE id = :user_id');
    $sth->execute(['user_id' => $userId]);
    $user = $sth->fetch(PDO::FETCH_ASSOC);
    if (!$user) {
        respond(404, [
            'success' => false,
            'error' => 'user not found'
        ]);
    }
    // Generate secure token
    $token = bin2hex(random_bytes(32));
    // Hash token
    $tokenHash = hash('sha256', $token);
    $db->beginTransaction();
    // Remove previous deletion request
    $sth = $db->prepare('DELETE FROM account_deletion_requests WHERE user_id = :user_id');
    $sth->execute(['user_id' => $userId]);

    // Create new deletion request
    $sth = $db->prepare(
        'INSERT INTO account_deletion_requests
         (
             user_id,
             token_hash,
             expires_at
         )
         VALUES
         (
             :user_id,
             :token_hash,
             datetime(CURRENT_TIMESTAMP, "+1 hour")
         )'
    );

    $sth->execute([
        'user_id' => $userId,
        'token_hash' => $tokenHash
    ]);

    $db->commit();

    // Build confirmation link
    $confirmationLink = rtrim($appUrl, '/') .
        '/confirm_account_deletion?token=' .
        urlencode($token);

    // Email
    $subject = 'Confirm your Camagru account deletion';

    $message = "
Hello,

We received a request to permanently delete your Camagru account.

If you really want to delete your account, click the link below:

$confirmationLink

This link expires in one hour.

If you did not request this deletion, simply ignore this email.
Your account will remain untouched.

Camagru Team
";

    $from = getenv('MAIL_FROM') ?: 'noreply@gaeym.com';
    $headers = [
        "From: Camagru <$from>",
        "Reply-To: $from",
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8"
    ];

    // Send email
    if (!mail(
        $user['email'],
        $subject,
        $message,
        implode("\r\n", $headers)
    )) {

        // Remove request if email sending failed
        $sth = $db->prepare(
            'DELETE FROM account_deletion_requests
             WHERE user_id = :user_id'
        );

        $sth->execute([
            'user_id' => $userId
        ]);

        error_log('Account deletion email failed.');

        respond(500, [
            'success' => false,
            'error' => 'email sending failed'
        ]);
    }

    respond(200, [
        'success' => true,
        'message' => 'deletion confirmation sent'
    ]);
} catch (Throwable $e) {

    if ($db->inTransaction()) {
        $db->rollBack();
    }

    error_log('Account deletion request error: ' . $e->getMessage());

    respond(500, [
        'success' => false,
        'error' => 'server error'
    ]);
}
