<?php
require_once 'config.php';

// Only allow POST requests
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendError('Method not allowed', 405);
}

try {
    // Get JSON input
    $input = file_get_contents('php://input');
    if (empty($input)) {
        sendError('No data provided');
    }

    $data = json_decode($input, true);
    if ($data === null) {
        sendError('Invalid JSON data');
    }

    $clientId = getClientId();

    // Validate structure
    if (!isset($data['services']) || !is_array($data['services'])) {
        sendError('Services array is required');
    }

    // Validate each service
    foreach ($data['services'] as $index => $service) {
        $error = validateServiceData($service);
        if ($error) {
            sendError("Service at index $index: $error");
        }
    }

    // Ensure required fields
    $data['categories'] = ['STANDARD', 'PREMIUM', 'VIP'];
    $data['lastUpdated'] = date('c');
    $data['version'] = '1.0';

    // Save to file
    $filePath = getServicesFilePath($clientId);
    $jsonData = json_encode($data, JSON_PRETTY_PRINT);

    if (file_put_contents($filePath, $jsonData) === false) {
        sendError('Failed to save services file', 500);
    }

    sendResponse([
        'success' => true,
        'message' => 'Services saved successfully',
        'client' => $clientId,
        'count' => count($data['services']),
        'lastUpdated' => $data['lastUpdated']
    ]);
} catch (Exception $e) {
    sendError('Internal server error: ' . $e->getMessage(), 500);
}
