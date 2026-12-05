<?php

if ($_SERVER['REQUEST_METHOD'] === 'GET')
    $dir = '/get/';
else if ($_SERVER['REQUEST_METHOD'] === 'POST')
    $dir = '/post/';
else if ($_SERVER['REQUEST_METHOD'] === 'DELETE')
    $dir = '/delete/';
else {
    http_response_code(404);
    require __DIR__ . '/error/404.php';
    exit;
}

$file = __DIR__ . $dir . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) . '.php';

if (is_file($file)) {
    require $file;
} else {
    http_response_code(404);
    require __DIR__ . '/error/404.php';
}
