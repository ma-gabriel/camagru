<?php

session_start();
require_once 'db_config/create_user_table.php';

$email = $_POST['email'] ?? '';
$username = $_POST['username'] ?? '';
$password = $hash = password_hash($_POST['password'] ?? '' . getenv('PASSWORD_PEPPER') ?? '', PASSWORD_ARGON2ID);

try {
    $sth = $db->prepare(
        'INSERT INTO users(username, email, password)
         VALUES (:username, :email, :password)'
    );

    $success = $sth->execute([
        'username' => $username,
        'email' => $email,
        'password' => $password
    ]);

    if ($success) {
        $_SESSION["username"] = $username;
        $_SESSION["email"] = $email;
        $_SESSION["pfp"] = "default.png";
    }

    echo json_encode([
        'success' => $success
    ]);
} catch (PDOException $e) {

    echo json_encode([
        'success' => false,
        'error' => 'Could not create user'
    ]);
}
