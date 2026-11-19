<?php

require_once 'config/create_user_table.php';

header('Content-Type: text/html; charset=UTF-8');

function showResult(string $title, string $message): void
{
    echo '<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>' . htmlspecialchars($title) . '</title>
    </head>
    <body>
        <h1>' . htmlspecialchars($title) . '</h1>
        <p>' . htmlspecialchars($message) . '</p>
        <a href="/">Return to Camagru</a>
    </body>
    </html>';

    exit;
}

$token = $_GET['token'] ?? '';

if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
    showResult('Invalid link', 'This verification link is invalid.');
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
        showResult(
            'Account activated!',
            'Your email address has been verified. You can now log in to Camagru.'
        );
    }

    showResult(
        'Invalid or expired link',
        'This verification link is invalid, expired, or has already been used.'
    );

} catch (PDOException $e) {

    error_log('Verification error: ' . $e->getMessage());

    showResult(
        'Something went wrong',
        'We could not verify your account. Please try again later.'
    );
}
