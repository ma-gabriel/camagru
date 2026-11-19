<?php

function sendVerificationEmail(string $email, string $username, string $token): bool
{
    $baseUrl = rtrim(
        getenv('APP_BASE_URL') ?: 'https://camagru.gaeym.com',
        '/'
    );

    $from = getenv('MAIL_FROM') ?: 'noreply@gaeym.com';

    $verificationUrl = $baseUrl . '/_backend/verify?token=' . urlencode($token);

    $subject = 'Verify your Camagru account';

    $message = "
Hello $username,

Thank you for registering on Camagru!

Please verify your email address by clicking this link:

$verificationUrl

This link expires in 24 hours.

If you didn't create this account, you can ignore this email.

Camagru
";

    $headers = [
        "From: Camagru <$from>",
        "Reply-To: $from",
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8"
    ];

    return mail(
        $email,
        $subject,
        $message,
        implode("\r\n", $headers)
    );
}

function sendWarningEmail(string $email): bool
{
    $baseUrl = rtrim(
        getenv('APP_BASE_URL') ?: 'https://camagru.gaeym.com',
        '/'
    );
    $from = getenv('MAIL_FROM') ?: 'noreply@gaeym.com';
    $subject = 'Someone Created an account again';
    $message = "
Hello,

Just so you know, you already have an account on $baseUrl, 

and now someone used that address mail to create a new one

Please access your previous account instead, if you still want a new one delete the first or use another email address

If you didn't create this account, you can ignore this email.

Camagru
";

    $headers = [
        "From: Camagru <$from>",
        "Reply-To: $from",
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8"
    ];

    return mail(
        $email,
        $subject,
        $message,
        implode("\r\n", $headers)
    );
}

function sendResetPasswordEmail(string $email, string $username, string $token): bool
{

    // Build reset URL
    $resetUrl = (getenv('APP_BASE_URL') ?: 'https://camagru.gaeym.com') . '?token=' . urlencode($token);

    // Email
    $subject = 'Camagru - Password reset';

    $message = "
Hello $username,

Someone requested a password reset for your Camagru account.

If that was you, click the link below:

{$resetUrl}

This link expires in 30 minutes.

If you didn't request this, simply ignore this email.

Camagru
";

    $headers = [
        'From' => 'Camagru <noreply@gaeym.com>',
        'Reply-To' => 'support@gaeym.com',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'X-Mailer' => 'PHP/' . PHP_VERSION
    ];

    $headerString = '';

    foreach ($headers as $key => $value) {
        $headerString .= "$key: $value\r\n";
    }

    // Send email
    return mail(
        $email,
        $subject,
        $message,
        $headerString
    );
}
