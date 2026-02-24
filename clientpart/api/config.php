<?php
// API Configuration for Services Management
// Frontend Services Storage API

// CORS Headers pentru frontend
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, Cache-Control, Pragma');
header('Content-Type: application/json');

// NO CACHE - datele trebuie să fie întotdeauna fresh
header('Cache-Control: no-cache, no-store, must-revalidate');
header('Pragma: no-cache');
header('Expires: 0');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Configuration
define('SERVICES_DATA_DIR', dirname(__FILE__) . '/../data/');
define('DEFAULT_CLIENT_ID', 'default');

// Ensure data directory exists and is writable
if (!file_exists(SERVICES_DATA_DIR)) {
    mkdir(SERVICES_DATA_DIR, 0755, true);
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
 * Get services file path for client
 */
function getServicesFilePath($clientId)
{
    return SERVICES_DATA_DIR . $clientId . '-services.json';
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
 * Validate service data
 */
function validateServiceData($service)
{
    $required = ['name', 'duration', 'price', 'category'];
    foreach ($required as $field) {
        if (!isset($service[$field]) || $service[$field] === '') {
            return "Field '$field' is required";
        }
    }

    if (!is_numeric($service['duration']) || $service['duration'] <= 0) {
        return "Duration must be a positive number";
    }

    if (!is_numeric($service['price']) || $service['price'] < 0) {
        return "Price must be a non-negative number";
    }

    if (!in_array($service['category'], ['STANDARD', 'PREMIUM', 'VIP'])) {
        return "Category must be STANDARD, PREMIUM, or VIP";
    }

    return null;
}

/**
 * Get default services structure
 */
function getDefaultServicesData()
{
    return [
        'services' => [],
        'categories' => ['STANDARD', 'PREMIUM', 'VIP'],
        'lastUpdated' => date('c'),
        'version' => '1.0'
    ];
}
