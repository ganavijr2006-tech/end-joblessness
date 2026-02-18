<?php
require_once 'config.php';
require_once 'auth.php';

header('Content-Type: application/json');

// Check if user is logged in
if (!isLoggedIn()) {
    echo json_encode(['success' => false, 'message' => 'Please login to continue.']);
    exit();
}

$currentUser = getCurrentUser();
$userId = $currentUser['id'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';

    switch ($action) {
        case 'save_basic_info':
            saveBasicInfo($userId);
            break;

        case 'save_education':
            saveEducation($userId);
            break;

        case 'save_skills':
            saveSkills($userId);
            break;

        case 'upload_proof':
            uploadProof($userId);
            break;

        case 'complete_profile':
            completeProfile($userId);
            break;

        default:
            echo json_encode(['success' => false, 'message' => 'Invalid action.']);
            break;
    }
} else {
    echo json_encode(['success' => false, 'message' => 'Invalid request method.']);
}

function saveBasicInfo($userId) {
    global $auth;

    $firstName = sanitizeInput($_POST['first_name'] ?? '');
    $lastName = sanitizeInput($_POST['last_name'] ?? '');
    $email = sanitizeInput($_POST['email'] ?? '');
    $phone = sanitizeInput($_POST['phone'] ?? '');
    $location = sanitizeInput($_POST['location'] ?? '');

    // Validate required fields
    if (empty($firstName) || empty($lastName) || empty($email)) {
        echo json_encode(['success' => false, 'message' => 'First name, last name, and email are required.']);
        return;
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        echo json_encode(['success' => false, 'message' => 'Invalid email format.']);
        return;
    }

    // Update user basic info
    $result = $auth->updateProfile($userId, [
        'first_name' => $firstName,
        'last_name' => $lastName,
        'phone' => $phone,
        'location' => $location
    ]);

    echo json_encode($result);
}

function saveEducation($userId) {
    $conn = getDBConnection();

    $degree = sanitizeInput($_POST['degree'] ?? '');
    $specialization = sanitizeInput($_POST['specialization'] ?? '');
    $university = sanitizeInput($_POST['university'] ?? '');
    $graduationYear = sanitizeInput($_POST['graduation_year'] ?? '');
    $cgpa = sanitizeInput($_POST['cgpa'] ?? '');

    // Check if profile already exists
    $stmt = $conn->prepare("SELECT id FROM profiles WHERE user_id = ?");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        // Update existing profile
        $stmt = $conn->prepare("UPDATE profiles SET degree = ?, specialization = ?, university = ?, graduation_year = ?, cgpa = ? WHERE user_id = ?");
        $stmt->bind_param("sssssi", $degree, $specialization, $university, $graduationYear, $cgpa, $userId);
    } else {
        // Insert new profile
        $stmt = $conn->prepare("INSERT INTO profiles (user_id, degree, specialization, university, graduation_year, cgpa) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->bind_param("isssss", $userId, $degree, $specialization, $university, $graduationYear, $cgpa);
    }

    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'message' => 'Education information saved successfully.']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Failed to save education information.']);
    }
}

function saveSkills($userId) {
    $conn = getDBConnection();

    $skills = $_POST['skills'] ?? [];
    $skillsString = is_array($skills) ? implode(', ', array_map('sanitizeInput', $skills)) : sanitizeInput($skills);

    // Check if profile exists
    $stmt = $conn->prepare("SELECT id FROM profiles WHERE user_id = ?");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        // Update existing profile
        $stmt = $conn->prepare("UPDATE profiles SET skills = ? WHERE user_id = ?");
        $stmt->bind_param("si", $skillsString, $userId);
    } else {
        // Insert new profile
        $stmt = $conn->prepare("INSERT INTO profiles (user_id, skills) VALUES (?, ?)");
        $stmt->bind_param("is", $userId, $skillsString);
    }

    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'message' => 'Skills saved successfully.']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Failed to save skills.']);
    }
}

function uploadProof($userId) {
    $conn = getDBConnection();

    $proofType = sanitizeInput($_POST['proof_type'] ?? '');
    $allowedTypes = ['Certificate', 'Aadhaar', 'GitHub', 'Portfolio', 'Document'];

    if (!in_array($proofType, $allowedTypes)) {
        echo json_encode(['success' => false, 'message' => 'Invalid proof type.']);
        return;
    }

    // Handle file upload
    if (!isset($_FILES['proof_file']) || $_FILES['proof_file']['error'] !== UPLOAD_ERR_OK) {
        echo json_encode(['success' => false, 'message' => 'File upload failed.']);
        return;
    }

    $file = $_FILES['proof_file'];
    $fileName = $file['name'];
    $fileTmp = $file['tmp_name'];
    $fileSize = $file['size'];

    // Validate file size (max 5MB)
    if ($fileSize > 5 * 1024 * 1024) {
        echo json_encode(['success' => false, 'message' => 'File size too large. Maximum 5MB allowed.']);
        return;
    }

    // Validate file type
    $allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'ppt', 'pptx'];
    $fileExtension = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));

    if (!in_array($fileExtension, $allowedExtensions)) {
        echo json_encode(['success' => false, 'message' => 'Invalid file type.']);
        return;
    }

    // Create uploads directory if it doesn't exist
    $uploadDir = 'uploads/' . $userId . '/';
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }

    // Generate unique filename
    $uniqueFileName = uniqid() . '_' . $fileName;
    $filePath = $uploadDir . $uniqueFileName;

    if (move_uploaded_file($fileTmp, $filePath)) {
        // Save to database
        $stmt = $conn->prepare("INSERT INTO proofs (user_id, proof_type, file_name, file_path) VALUES (?, ?, ?, ?)");
        $stmt->bind_param("isss", $userId, $proofType, $fileName, $filePath);

        if ($stmt->execute()) {
            echo json_encode(['success' => true, 'message' => 'Proof uploaded successfully.']);
        } else {
            // Delete uploaded file if database insert fails
            unlink($filePath);
            echo json_encode(['success' => false, 'message' => 'Failed to save proof information.']);
        }
    } else {
        echo json_encode(['success' => false, 'message' => 'Failed to upload file.']);
    }
}

function completeProfile($userId) {
    $conn = getDBConnection();

    // Check if profile is complete
    $stmt = $conn->prepare("SELECT * FROM profiles WHERE user_id = ?");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 0) {
        echo json_encode(['success' => false, 'message' => 'Please complete your profile information first.']);
        return;
    }

    $profile = $result->fetch_assoc();

    // Check required fields
    $requiredFields = ['degree', 'university', 'graduation_year'];
    $missingFields = [];

    foreach ($requiredFields as $field) {
        if (empty($profile[$field])) {
            $missingFields[] = $field;
        }
    }

    if (!empty($missingFields)) {
        echo json_encode(['success' => false, 'message' => 'Please complete: ' . implode(', ', $missingFields)]);
        return;
    }

    // Mark profile as complete (you can add a status field to profiles table)
    echo json_encode(['success' => true, 'message' => 'Profile completed successfully!']);
}
?>
