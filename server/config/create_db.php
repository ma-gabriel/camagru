<?php

try {
    $db = new PDO("sqlite:../database/camagru.db");

    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $sql = "
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        activated INTEGER NOT NULL DEFAULT 0,
        verification_token_hash TEXT,
        verification_expires_at DATETIME,
        verification_last_sent_at DATETIME,
        profile_picture TEXT DEFAULT 'default.png',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS email_change_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL UNIQUE,
        new_email TEXT NOT NULL,
        new_email_token_hash TEXT,
        old_email_token_hash TEXT,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS account_deletion_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL UNIQUE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

";

    $db->exec($sql);
} catch (PDOException $e) {
    die("Database connection failed: " . $e->getMessage());
}

$db->exec(
    'DELETE FROM email_change_requests
     WHERE expires_at <= CURRENT_TIMESTAMP'
);
$db->exec(
    'DELETE FROM account_deletion_requests
     WHERE expires_at <= CURRENT_TIMESTAMP'
);
$db->exec(
    'DELETE FROM password_resets
     WHERE expires_at <= CURRENT_TIMESTAMP'
); // improvised clean up because didn't want to use crontab :D

