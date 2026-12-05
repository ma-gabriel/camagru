<?php
session_start();
require_once 'config/create_db.php';
header('Content-Type: application/json');

// STEP 1: Check authentication 
if (!isset($_SESSION['user_id'])) {
    echo json_encode(['success' => false, 'error' => 'not logged in']);
    exit;
}
$user_id = $_SESSION['user_id'];

// STEP 2: Receive POST data 
$title = trim($_POST['title'] ?? '');
$description = trim($_POST['description'] ?? ''); // STEP 3: Validate fields
if (empty($title) || !isset($_FILES['image'])) {
    echo json_encode(['success' => false, 'error' => 'missing fields']);
    exit;
}

if (mb_strlen($_POST['title']) > 100) {
    echo json_encode(['success' => false, 'error' => 'title must be 100 chars max']);
    exit;
}

if (mb_strlen($_POST['description']) > 5000) {
    echo json_encode(['success' => false, 'error' => 'description must be 5000 chars max']);
    exit;
}

// STEP 4: Validate uploaded image
$image = $_FILES['image'];
if ($image['error'] !== UPLOAD_ERR_OK) {
    echo json_encode(['success' => false, 'error' => 'upload failed']);
    exit;
}

// Maximum file size: 5 MB
$max_size = 5 * 1024 * 1024;
$image_size = $image['size'];
if ($image_size > $max_size) {
    echo json_encode(['success' => false, 'error' => "image too large (5MB max, yours is $($image_size)"]);
    exit;
}

// Check actual image type
$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime_type = $finfo->file($image['tmp_name']);
$allowed_types = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
if (!isset($allowed_types[$mime_type]) || getimagesize($image['tmp_name']) === false) {
    echo json_encode(['success' => false, 'error' => 'invalid image']);
    exit;
}

// STEP 5: Create upload directory
$upload_dir = '../images/';
if (!is_dir($upload_dir)) {
    mkdir($upload_dir, 0755, true);
}

// STEP 6: Generate unique filename
$filename = bin2hex(random_bytes(16)) . '.' . $allowed_types[$mime_type];
$file_path = $upload_dir . $filename;

// STEP 7: Move uploaded image
if (!move_uploaded_file($image['tmp_name'], $file_path)) {
    echo json_encode(['success' => false, 'error' => 'image save failed']);
    exit;
}

// STEP 8: Insert post into database
try {
    $sth = $db->prepare('INSERT INTO posts (user_id, title, description, image) VALUES (:user_id, :title, :description, :image)');
    $sth->execute(['user_id' => $user_id, 'title' => $title, 'description' => $description, 'image' => $filename]); // STEP 9: Success
    echo json_encode(['success' => true, 'post_id' => $db->lastInsertId(), 'image' => $filename]);
} catch (PDOException $e) {
    // Remove uploaded image if database insertion fails
    if (file_exists($file_path)) {
        unlink($file_path);
    }
    echo json_encode(['success' => false, 'error' => 'database error']);
}
exit;
