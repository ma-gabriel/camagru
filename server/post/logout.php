<?php

session_start();

try {
    // Remove all session variables
    $_SESSION = [];

    // Destroy the session
    session_destroy();

    echo json_encode([
        'success' => true
    ]);

} catch (Exception $e) {

    echo json_encode([
        'success' => false,
        'error' => 'Could not log out'
    ]);
}
