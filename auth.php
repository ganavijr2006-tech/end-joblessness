<?php
require_once 'config.php';

class Auth {
    private $conn;

    public function __construct() {
        $this->conn = getDBConnection();
    }

    // Register a new user
    public function register($email, $password, $firstName, $lastName, $phone = null, $location = null) {
        // Validate input
        if (empty($email) || empty($password) || empty($firstName) || empty($lastName)) {
            return ['success' => false, 'message' => 'All required fields must be filled.'];
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return ['success' => false, 'message' => 'Invalid email format.'];
        }

        if (strlen($password) < 6) {
            return ['success' => false, 'message' => 'Password must be at least 6 characters long.'];
        }

        // Check if email already exists
        $stmt = $this->conn->prepare("SELECT id FROM users WHERE email = ?");
        $stmt->bind_param("s", $email);
        $stmt->execute();
        $result = $stmt->get_result();

        if ($result->num_rows > 0) {
            return ['success' => false, 'message' => 'Email already registered.'];
        }

        // Hash password
        $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

        // Insert new user
        $stmt = $this->conn->prepare("INSERT INTO users (email, password, first_name, last_name, phone, location) VALUES (?, ?, ?, ?, ?, ?)");
        $stmt->bind_param("ssssss", $email, $hashedPassword, $firstName, $lastName, $phone, $location);

        if ($stmt->execute()) {
            $userId = $this->conn->insert_id;
            $this->loginUser($userId);
            return ['success' => true, 'message' => 'Registration successful!', 'user_id' => $userId];
        } else {
            return ['success' => false, 'message' => 'Registration failed. Please try again.'];
        }
    }

    // Login user
    public function login($email, $password) {
        if (empty($email) || empty($password)) {
            return ['success' => false, 'message' => 'Email and password are required.'];
        }

        $stmt = $this->conn->prepare("SELECT id, password FROM users WHERE email = ?");
        $stmt->bind_param("s", $email);
        $stmt->execute();
        $result = $stmt->get_result();

        if ($result->num_rows === 1) {
            $user = $result->fetch_assoc();
            if (password_verify($password, $user['password'])) {
                $this->loginUser($user['id']);
                return ['success' => true, 'message' => 'Login successful!'];
            }
        }

        return ['success' => false, 'message' => 'Invalid email or password.'];
    }

    // Login user by setting session
    private function loginUser($userId) {
        startSession();
        $_SESSION['user_id'] = $userId;
        $_SESSION['login_time'] = time();

        // Generate session token for additional security
        $sessionToken = bin2hex(random_bytes(32));
        $_SESSION['session_token'] = $sessionToken;

        // Store session in database
        $expiresAt = date('Y-m-d H:i:s', time() + (24 * 60 * 60)); // 24 hours
        $stmt = $this->conn->prepare("INSERT INTO user_sessions (user_id, session_token, expires_at) VALUES (?, ?, ?)");
        $stmt->bind_param("iss", $userId, $sessionToken, $expiresAt);
        $stmt->execute();
    }

    // Logout user
    public function logout() {
        startSession();

        // Remove session from database
        if (isset($_SESSION['session_token'])) {
            $stmt = $this->conn->prepare("DELETE FROM user_sessions WHERE session_token = ?");
            $stmt->bind_param("s", $_SESSION['session_token']);
            $stmt->execute();
        }

        // Clear session
        session_unset();
        session_destroy();

        return ['success' => true, 'message' => 'Logged out successfully.'];
    }

    // Check if user is logged in and session is valid
    public function isLoggedIn() {
        startSession();

        if (!isset($_SESSION['user_id']) || !isset($_SESSION['session_token'])) {
            return false;
        }

        // Check if session exists in database and hasn't expired
        $stmt = $this->conn->prepare("SELECT id FROM user_sessions WHERE session_token = ? AND expires_at > NOW()");
        $stmt->bind_param("s", $_SESSION['session_token']);
        $stmt->execute();
        $result = $stmt->get_result();

        if ($result->num_rows === 0) {
            $this->logout();
            return false;
        }

        return true;
    }

    // Get current user data
    public function getCurrentUser() {
        if (!$this->isLoggedIn()) {
            return null;
        }

        $stmt = $this->conn->prepare("SELECT * FROM users WHERE id = ?");
        $stmt->bind_param("i", $_SESSION['user_id']);
        $stmt->execute();
        $result = $stmt->get_result();

        return $result->num_rows > 0 ? $result->fetch_assoc() : null;
    }

    // Update user profile
    public function updateProfile($userId, $data) {
        if (!$this->isLoggedIn() || $_SESSION['user_id'] != $userId) {
            return ['success' => false, 'message' => 'Unauthorized access.'];
        }

        $allowedFields = ['first_name', 'last_name', 'phone', 'location'];
        $updateFields = [];
        $types = '';
        $values = [];

        foreach ($data as $field => $value) {
            if (in_array($field, $allowedFields)) {
                $updateFields[] = "$field = ?";
                $types .= 's';
                $values[] = sanitizeInput($value);
            }
        }

        if (empty($updateFields)) {
            return ['success' => false, 'message' => 'No valid fields to update.'];
        }

        $values[] = $userId;
        $types .= 'i';

        $sql = "UPDATE users SET " . implode(', ', $updateFields) . " WHERE id = ?";
        $stmt = $this->conn->prepare($sql);

        $stmt->bind_param($types, ...$values);

        if ($stmt->execute()) {
            return ['success' => true, 'message' => 'Profile updated successfully.'];
        } else {
            return ['success' => false, 'message' => 'Failed to update profile.'];
        }
    }

    // Change password
    public function changePassword($userId, $currentPassword, $newPassword) {
        if (!$this->isLoggedIn() || $_SESSION['user_id'] != $userId) {
            return ['success' => false, 'message' => 'Unauthorized access.'];
        }

        if (strlen($newPassword) < 6) {
            return ['success' => false, 'message' => 'New password must be at least 6 characters long.'];
        }

        // Verify current password
        $stmt = $this->conn->prepare("SELECT password FROM users WHERE id = ?");
        $stmt->bind_param("i", $userId);
        $stmt->execute();
        $result = $stmt->get_result();

        if ($result->num_rows === 0) {
            return ['success' => false, 'message' => 'User not found.'];
        }

        $user = $result->fetch_assoc();
        if (!password_verify($currentPassword, $user['password'])) {
            return ['success' => false, 'message' => 'Current password is incorrect.'];
        }

        // Update password
        $hashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);
        $stmt = $this->conn->prepare("UPDATE users SET password = ? WHERE id = ?");
        $stmt->bind_param("si", $hashedPassword, $userId);

        if ($stmt->execute()) {
            return ['success' => true, 'message' => 'Password changed successfully.'];
        } else {
            return ['success' => false, 'message' => 'Failed to change password.'];
        }
    }
}

// Initialize auth object
$auth = new Auth();
?>
