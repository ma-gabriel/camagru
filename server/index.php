<?php

$request = $_SERVER['REQUEST_URI'];
$getDir = '/get/';
$errorDir = '/error/';

switch ($request) {
    case '':
    case '/':
        require __DIR__ . $getDir . 'home.php';
        break;

    case '/users':
        require __DIR__ . $getDir . 'users.php';
        break;

    case '/contact':
        require __DIR__ . $getDir . 'contact.php';
        break;

    default:
        http_response_code(404);
        require __DIR__ . $errorDir . '404.php';
}