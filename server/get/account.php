<?php

session_start();

header('Content-Type: application/JSON');

if (isset($_SESSION["username"])) {
  echo json_encode([
    'success' => true,
    'data' => [
      'username' => $_SESSION['username'],
      'pfp' => $_SESSION['pfp']
    ]
  ]);
} else {
  echo json_encode([
    'success' => false,
    'data' => $_SESSION
  ]);
}
