<?php

$request = $_SERVER[ 'REQUEST_URI' ];
$getDir = '/get/';
$postDir = '/post/';
$errorDir = '/error/';

switch ( $request ) {
    case '':
    case '/':
    require __DIR__ . $getDir . 'home.php';
    break;

    case '/users':
    require __DIR__ . $getDir . 'users.php';
    break;

    case '/account':
    require __DIR__ . $getDir . 'account.php';
    break;

    case '/contact':
    require __DIR__ . $getDir . 'contact.php';
    break;

    case '/Plogin':
    require __DIR__ . $postDir . 'login.php';
    break;

    case '/Pregister':
    require __DIR__ . $postDir . 'register.php';
    break;

    case '/Plogout':
    require __DIR__ . $postDir . 'logout.php';
    break;

    default:
    http_response_code( 404 );
    require __DIR__ . $errorDir . '404.php';
}