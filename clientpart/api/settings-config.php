<?php
// API Configuration for Settings Management
// Frontend Settings Storage API

// 🌐 API Configuration Constants
define('API_MAIN_BASE_URL', 'https://api.pentru.casa');
define('API_AUTH_BASE_URL', 'https://api.emeniu.com');

// CORS Headers pentru frontend
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Configuration
define('SETTINGS_DATA_DIR', dirname(__FILE__) . '/../data/');
define('DEFAULT_CLIENT_ID', 'default');

// Ensure data directory exists and is writable
if (!file_exists(SETTINGS_DATA_DIR)) {
    mkdir(SETTINGS_DATA_DIR, 0755, true);
}

/**
 * Get client ID from request
 */
function getClientId()
{
    $clientId = $_GET['client'] ?? $_POST['client'] ?? DEFAULT_CLIENT_ID;
    // Sanitize client ID for security
    return preg_replace('/[^a-zA-Z0-9_-]/', '', $clientId);
}

/**
 * Get settings file path for client
 */
function getSettingsFilePath($clientId)
{
    return SETTINGS_DATA_DIR . $clientId . '-settings.json';
}

/**
 * Send JSON response
 */
function sendResponse($data, $status = 200)
{
    http_response_code($status);
    echo json_encode($data);
    exit();
}

/**
 * Send error response
 */
function sendError($message, $status = 400)
{
    sendResponse(['error' => $message], $status);
}

/**
 * Validate settings data structure
 */
function validateSettingsData($settings)
{
    // Basic structure validation
    if (!is_array($settings)) {
        return "Settings must be an object";
    }

    // Validate prestator section if present
    if (isset($settings['prestator'])) {
        $prestator = $settings['prestator'];
        if (!is_array($prestator)) {
            return "Prestator must be an object";
        }

        $required = ['id', 'name'];
        foreach ($required as $field) {
            if (!isset($prestator[$field]) || $prestator[$field] === '') {
                return "Prestator field '$field' is required";
            }
        }
    }

    // Validate timeline section if present
    if (isset($settings['timeline'])) {
        $timeline = $settings['timeline'];
        if (!is_array($timeline)) {
            return "Timeline must be an object";
        }

        if (isset($timeline['startHour']) && (!is_numeric($timeline['startHour']) || $timeline['startHour'] < 0 || $timeline['startHour'] > 23)) {
            return "Start hour must be between 0 and 23";
        }

        if (isset($timeline['endHour']) && (!is_numeric($timeline['endHour']) || $timeline['endHour'] < 1 || $timeline['endHour'] > 24)) {
            return "End hour must be between 1 and 24";
        }
    }

    return null;
}

/**
 * Get default settings structure
 */
function getDefaultSettingsData()
{
    return [
        'prestator' => [
            'id' => 'default-provider',
            'name' => 'Provider Name',
            'email' => 'provider@example.com'
        ],
        'timeline' => [
            'startHour' => 0,
            'endHour' => 24,
            'gravityDirection' => 'up',
            'gravityEnabled' => true
        ],
        'ui' => [
            'refreshInterval' => 180000,
            'autoRefresh' => true,
            'showAnimations' => true,
            'defaultViewDate' => date('Y-m-d')
        ],
        'api' => [
            'baseUrl' => API_MAIN_BASE_URL,
            'timeout' => 30000,
            'retryAttempts' => 3
        ],
        'mobile' => [
            'bottomMargin' => 50
        ],
        'sms' => [
            'intervalMinim' => 20,
            'offsetNegativ' => 20,
            'offsetPozitiv' => 20,
            'automat' => true
        ],
        'lastUpdated' => date('c'),
        'version' => '1.0'
    ];
}

/**
 * Recursively merge arrays and objects
 */
function mergeSettingsRecursive($defaults, $custom)
{
    $result = $defaults;

    foreach ($custom as $key => $value) {
        if (is_array($value) && isset($result[$key]) && is_array($result[$key])) {
            // If both are arrays and the default array is associative (not indexed)
            if (isAssocArray($result[$key]) && isAssocArray($value)) {
                $result[$key] = mergeSettingsRecursive($result[$key], $value);
            } else {
                // For indexed arrays (like availablePrestators), use custom value
                $result[$key] = $value;
            }
        } else {
            $result[$key] = $value;
        }
    }

    return $result;
}

/**
 * Check if array is associative (not indexed)
 */
function isAssocArray($array)
{
    if (!is_array($array)) return false;
    return array_keys($array) !== range(0, count($array) - 1);
}
