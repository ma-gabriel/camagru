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
    respond(405, ['success' => false, 'error' => 'method not allowed']);
}

// Check authentication 
$userId = $_SESSION['user_id'] ?? null;
if (!$userId) {
    respond(401, ['success' => false, 'error' => 'unauthorized']);
}

// Retrieve input 
$newEmail = $_POST['new_email'] ?? '';
if (!is_string($newEmail)) {
    respond(400, ['success' => false, 'error' => 'invalid email']);
}
$newEmail = strtolower(trim($newEmail));
if (!filter_var($newEmail, FILTER_VALIDATE_EMAIL)) {
    respond(400, ['success' => false, 'error' => 'invalid email']);
}

if (mb_strlen($newEmail) > 256) {
    respond(400, ['success' => false, 'error' => 'Email max size 256 characters']);
}

// Application URL
$appUrl = getenv('APP_BASE_URL');
if (!$appUrl) {
    error_log('APP_BASE_URL is not configured.');
    respond(500, ['success' => false, 'error' => 'server error']);
}
try { // Retrieve current user
    $sth = $db->prepare('SELECT id, email FROM users WHERE id = :user_id');
    $sth->execute(['user_id' => $userId]);
    $user = $sth->fetch(PDO::FETCH_ASSOC);
    if (!$user) {
        respond(404, ['success' => false, 'error' => 'user not found']);
    }
    $oldEmail = $user['email']; // Check whether email is unchanged
    if (strcasecmp($oldEmail, $newEmail) === 0) {
        respond(400, ['success' => false, 'error' => 'this is the current email']);
    } // Check whether new email already exists
    $sth = $db->prepare('SELECT id FROM users WHERE email = :email');
    $sth->execute(['email' => $newEmail]);
    if ($sth->fetch()) {
        respond(409, ['success' => false, 'error' => 'email already exists']);
    } // Generate secure tokens
    $oldToken = bin2hex(random_bytes(32));
    $newToken = bin2hex(random_bytes(32)); // Hash tokens before storing them
    $oldTokenHash = hash('sha256', $oldToken);
    $newTokenHash = hash('sha256', $newToken);
    $db->beginTransaction(); // Remove previous pending requests
    $sth = $db->prepare('DELETE FROM email_change_requests WHERE user_id = :user_id');
    $sth->execute(['user_id' => $userId]); // Create new email change request
    $sth = $db->prepare('INSERT INTO email_change_requests ( user_id, new_email, new_email_token_hash, old_email_token_hash, expires_at ) VALUES ( :user_id, :new_email, :new_token_hash, :old_token_hash, datetime(CURRENT_TIMESTAMP, "+1 hour") )');
    $sth->execute(['user_id' => $userId, 'new_email' => $newEmail, 'new_token_hash' => $newTokenHash, 'old_token_hash' => $oldTokenHash]);
    $db->commit(); // Build confirmation links
    $baseUrl = rtrim($appUrl, '/');
    $oldLink = $baseUrl . '/confirm_change?token=' . urlencode($oldToken) . '&type=old';
    $newLink = $baseUrl . '/confirm_change?token=' . urlencode($newToken) . '&type=new';

    //that stuff below is mails, not very readable, if you want a clearer function go to mail_config.php
    $from = getenv('MAIL_FROM') ?: 'noreply@gaeym.com';
    $headers = [
        "From: Camagru <$from>",
        "Reply-To: $from",
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8"
    ];
    $oldSubject = 'Confirm your email address change';
    $oldMessage = " Hello, Someone requested to change the email address associated with your account. To authorize this change, click the following link: $oldLink If you did not request this change, you can ignore this email. This link expires in one hour. ";
    $newSubject = 'Verify your new email address';
    $newMessage = " Hello, A request was made to use this email address for an account. To verify your new email address, click the following link: $newLink If you did not request this change, you can ignore this email. This link expires in one hour. ";
    $oldSent = mail($oldEmail, $oldSubject, $oldMessage, implode("\r\n", $headers));
    $newSent = mail($newEmail, $newSubject, $newMessage, implode("\r\n", $headers));


    if (!$oldSent || !$newSent) { // Remove incomplete email change request
        $sth = $db->prepare('DELETE FROM email_change_requests WHERE user_id = :user_id');
        $sth->execute(['user_id' => $userId]);
        error_log('Email change confirmation email failed.');
        respond(500, ['success' => false, 'error' => 'email sending failed']);
    }
    respond(200, ['success' => true, 'message' => 'confirmation emails sent']);
} catch (Throwable $e) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Email change request error: ' . $e->getMessage());
    respond(500, ['success' => false, 'error' => 'server error']);
}
