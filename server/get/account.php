<?php

session_start();
require_once 'config/create_db.php';

header('Content-Type: application/JSON');

if (!isset($_SESSION["user_id"])) {
  echo json_encode([
    'success' => false,
    'error' => "you're not connected"
  ]);
  exit;
}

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
      'pfp' => $user['profile_picture'],
      'mail_comments' => $user['email_comment_notifications']
    ]
  ]);
} else {
  echo json_encode([
    'success' => false,
    'error' => 'account not found in db'
  ]);
}
