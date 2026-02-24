<?php
require_once 'settings-config.php';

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
    $error = validateSettingsData($data);
    if ($error) {
        sendError($error);
    }

    // Add metadata
    $data['lastUpdated'] = date('c');
    if (!isset($data['version'])) {
        $data['version'] = '1.0';
    }

    // Save to file
    $filePath = getSettingsFilePath($clientId);
    $jsonData = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

    if (file_put_contents($filePath, $jsonData) === false) {
        sendError('Failed to save settings file', 500);
    }

    // Return success response with saved data
    sendResponse([
        'success' => true,
        'message' => 'Settings saved successfully',
        'client' => $clientId,
        'lastUpdated' => $data['lastUpdated'],
        'data' => $data
    ]);
} catch (Exception $e) {
    error_log('Settings save error: ' . $e->getMessage());
    sendError('Internal server error', 500);
}
