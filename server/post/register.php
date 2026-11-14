<?php

session_start();
require_once 'db_config/create_user_table.php';

$email = $_POST[ 'email' ] ?? '';
$username = $_POST[ 'username' ] ?? '';
$password = $_POST[ 'password' ] ?? '';

$sth = $db->prepare( 'INSERT INTO users(username, email, password) VALUES (:username, :email, :password)' );
$sth->execute( [ 'username' => $username, 'email' => $email, 'password' => $password ] );


$_SESSION["username"] = $username;
$_SESSION["email"] = $email;

