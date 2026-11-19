<?php

session_start();
require_once 'config/create_user_table.php';

header('Content-Type: application/JSON');

if (isset($_SESSION["user_id"])) {
  $sth = $db->prepare(
    'SELECT * FROM users WHERE id = :id LIMIT 1'
  );

  $sth->execute([
    'id' => $_SESSION["user_id"]
  ]);

  $user = $sth->fetch(PDO::FETCH_ASSOC);
  if ($user) {
    echo json_encode([
      'success' => true,
      'data' => [
        'username' => $user['username'],
        'pfp' => $user['profile_picture']
      ]
    ]);
  } else {
    echo json_encode([
      'success' => false,
      'error' => 'account not found in db'
    ]);
  }
} else {
  echo json_encode([
    'success' => false,
    'error' => 'no valid session'
  ]);
}
