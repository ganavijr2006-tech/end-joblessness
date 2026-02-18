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
        case 'apply_job':
            applyForJob($userId);
            break;

        case 'save_job':
            saveJob($userId);
            break;

        case 'unsave_job':
            unsaveJob($userId);
            break;

        case 'get_saved_jobs':
            getSavedJobs($userId);
            break;

        default:
            echo json_encode(['success' => false, 'message' => 'Invalid action.']);
            break;
    }
} elseif ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $action = $_GET['action'] ?? '';

    switch ($action) {
        case 'search_jobs':
            searchJobs();
            break;

        case 'get_job_details':
            getJobDetails();
            break;

        case 'get_applications':
            getUserApplications($userId);
            break;

        default:
            echo json_encode(['success' => false, 'message' => 'Invalid action.']);
            break;
    }
} else {
    echo json_encode(['success' => false, 'message' => 'Invalid request method.']);
}

function searchJobs() {
    $conn = getDBConnection();

    $searchTerm = sanitizeInput($_GET['q'] ?? '');
    $location = sanitizeInput($_GET['location'] ?? '');
    $jobType = sanitizeInput($_GET['job_type'] ?? '');
    $experience = sanitizeInput($_GET['experience'] ?? '');
    $limit = intval($_GET['limit'] ?? 20);
    $offset = intval($_GET['offset'] ?? 0);

    $conditions = ["is_active = 1"];
    $params = [];
    $types = '';

    if (!empty($searchTerm)) {
        $conditions[] = "(title LIKE ? OR company LIKE ? OR description LIKE ? OR skills_required LIKE ?)";
        $searchParam = "%$searchTerm%";
        $params = array_merge($params, [$searchParam, $searchParam, $searchParam, $searchParam]);
        $types .= 'ssss';
    }

    if (!empty($location)) {
        $conditions[] = "location LIKE ?";
        $params[] = "%$location%";
        $types .= 's';
    }

    if (!empty($jobType)) {
        $conditions[] = "job_type = ?";
        $params[] = $jobType;
        $types .= 's';
    }

    if (!empty($experience)) {
        $conditions[] = "experience_level = ?";
        $params[] = $experience;
        $types .= 's';
    }

    $whereClause = implode(' AND ', $conditions);

    // Get total count
    $countSql = "SELECT COUNT(*) as total FROM jobs WHERE $whereClause";
    $countStmt = $conn->prepare($countSql);
    if (!empty($params)) {
        $countStmt->bind_param($types, ...$params);
    }
    $countStmt->execute();
    $countResult = $countStmt->get_result();
    $totalCount = $countResult->fetch_assoc()['total'];

    // Get jobs with pagination
    $sql = "SELECT id, title, company, location, salary_range, job_type, experience_level, created_at FROM jobs WHERE $whereClause ORDER BY created_at DESC LIMIT ? OFFSET ?";
    $stmt = $conn->prepare($sql);
    $types .= 'ii';
    $params = array_merge($params, [$limit, $offset]);
    $stmt->bind_param($types, ...$params);
    $stmt->execute();
    $result = $stmt->get_result();

    $jobs = [];
    while ($row = $result->fetch_assoc()) {
        $jobs[] = $row;
    }

    echo json_encode([
        'success' => true,
        'jobs' => $jobs,
        'total' => $totalCount,
        'has_more' => ($offset + $limit) < $totalCount
    ]);
}

function getJobDetails() {
    $conn = getDBConnection();

    $jobId = intval($_GET['job_id'] ?? 0);

    if ($jobId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid job ID.']);
        return;
    }

    $stmt = $conn->prepare("SELECT * FROM jobs WHERE id = ? AND is_active = 1");
    $stmt->bind_param("i", $jobId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 0) {
        echo json_encode(['success' => false, 'message' => 'Job not found.']);
        return;
    }

    $job = $result->fetch_assoc();

    // Check if user has already applied
    $currentUser = getCurrentUser();
    if ($currentUser) {
        $stmt = $conn->prepare("SELECT status FROM job_applications WHERE user_id = ? AND job_id = ?");
        $stmt->bind_param("ii", $currentUser['id'], $jobId);
        $stmt->execute();
        $appResult = $stmt->get_result();

        if ($appResult->num_rows > 0) {
            $job['application_status'] = $appResult->fetch_assoc()['status'];
        }
    }

    echo json_encode(['success' => true, 'job' => $job]);
}

function applyForJob($userId) {
    $conn = getDBConnection();

    $jobId = intval($_POST['job_id'] ?? 0);

    if ($jobId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid job ID.']);
        return;
    }

    // Check if job exists and is active
    $stmt = $conn->prepare("SELECT id FROM jobs WHERE id = ? AND is_active = 1");
    $stmt->bind_param("i", $jobId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 0) {
        echo json_encode(['success' => false, 'message' => 'Job not found or no longer available.']);
        return;
    }

    // Check if user has already applied
    $stmt = $conn->prepare("SELECT id FROM job_applications WHERE user_id = ? AND job_id = ?");
    $stmt->bind_param("ii", $userId, $jobId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows > 0) {
        echo json_encode(['success' => false, 'message' => 'You have already applied for this job.']);
        return;
    }

    // Insert application
    $stmt = $conn->prepare("INSERT INTO job_applications (user_id, job_id) VALUES (?, ?)");
    $stmt->bind_param("ii", $userId, $jobId);

    if ($stmt->execute()) {
        echo json_encode(['success' => true, 'message' => 'Application submitted successfully!']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Failed to submit application.']);
    }
}

function saveJob($userId) {
    $conn = getDBConnection();

    $jobId = intval($_POST['job_id'] ?? 0);

    if ($jobId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid job ID.']);
        return;
    }

    // Check if job exists
    $stmt = $conn->prepare("SELECT id FROM jobs WHERE id = ? AND is_active = 1");
    $stmt->bind_param("i", $jobId);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 0) {
        echo json_encode(['success' => false, 'message' => 'Job not found.']);
        return;
    }

    // Check if already saved (we'll use a simple approach - you might want to create a saved_jobs table)
    // For now, we'll use a session-based approach or you can create a saved_jobs table
    startSession();

    if (!isset($_SESSION['saved_jobs'])) {
        $_SESSION['saved_jobs'] = [];
    }

    if (!in_array($jobId, $_SESSION['saved_jobs'])) {
        $_SESSION['saved_jobs'][] = $jobId;
        echo json_encode(['success' => true, 'message' => 'Job saved successfully!']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Job already saved.']);
    }
}

function unsaveJob($userId) {
    $jobId = intval($_POST['job_id'] ?? 0);

    if ($jobId <= 0) {
        echo json_encode(['success' => false, 'message' => 'Invalid job ID.']);
        return;
    }

    startSession();

    if (isset($_SESSION['saved_jobs']) && ($key = array_search($jobId, $_SESSION['saved_jobs'])) !== false) {
        unset($_SESSION['saved_jobs'][$key]);
        $_SESSION['saved_jobs'] = array_values($_SESSION['saved_jobs']); // Reindex array
        echo json_encode(['success' => true, 'message' => 'Job removed from saved list.']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Job not found in saved list.']);
    }
}

function getSavedJobs($userId) {
    startSession();

    $savedJobIds = $_SESSION['saved_jobs'] ?? [];

    if (empty($savedJobIds)) {
        echo json_encode(['success' => true, 'jobs' => []]);
        return;
    }

    $conn = getDBConnection();

    // Create placeholders for IN clause
    $placeholders = str_repeat('?,', count($savedJobIds) - 1) . '?';
    $types = str_repeat('i', count($savedJobIds));

    $sql = "SELECT id, title, company, location, salary_range, job_type FROM jobs WHERE id IN ($placeholders) AND is_active = 1";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$savedJobIds);
    $stmt->execute();
    $result = $stmt->get_result();

    $jobs = [];
    while ($row = $result->fetch_assoc()) {
        $jobs[] = $row;
    }

    echo json_encode(['success' => true, 'jobs' => $jobs]);
}

function getUserApplications($userId) {
    $conn = getDBConnection();

    $stmt = $conn->prepare("
        SELECT ja.*, j.title, j.company, j.location
        FROM job_applications ja
        JOIN jobs j ON ja.job_id = j.id
        WHERE ja.user_id = ?
        ORDER BY ja.applied_at DESC
    ");
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $result = $stmt->get_result();

    $applications = [];
    while ($row = $result->fetch_assoc()) {
        $applications[] = $row;
    }

    echo json_encode(['success' => true, 'applications' => $applications]);
}
?>
