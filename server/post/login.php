<?php

session_start();
require_once 'db_config/create_user_table.php';

$email = $_POST[ 'email' ] ?? '';
$password = $_POST[ 'password' ] ?? '';

$sth = $db->prepare( 'SELECT * FROM users WHERE email=:email AND password=:password' );
$sth->execute( [ 'email' => $email, 'password' => $password ] );

header( 'Content-Type: application/JSON' );
echo
json_encode( [
    'success' => count( $sth->fetchall() ) != 0
] );

if (count( $sth->fetchall() )) {
$_SESSION["username"] = $sth->fetchall()[0]['username'];
$_SESSION["email"] = $email;
}