<?php
require_once 'config.php';

// Only allow GET requests
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    sendError('Method not allowed', 405);
}

try {
    $clientId = getClientId();
    $filePath = getServicesFilePath($clientId);

    // If file doesn't exist, return default structure
    if (!file_exists($filePath)) {
        $defaultData = getDefaultServicesData();
        sendResponse($defaultData);
    }

    // Read and return existing data
    $content = file_get_contents($filePath);
    if ($content === false) {
        sendError('Failed to read services file', 500);
    }

    $data = json_decode($content, true);
    if ($data === null) {
        // If file is corrupted, return default data
        $defaultData = getDefaultServicesData();
        sendResponse($defaultData);
    }

    // Ensure data has required structure
    if (!isset($data['services'])) {
        $data['services'] = [];
    }
    if (!isset($data['categories'])) {
        $data['categories'] = ['STANDARD', 'PREMIUM', 'VIP'];
    }
    if (!isset($data['version'])) {
        $data['version'] = '1.0';
    }

    sendResponse($data);
} catch (Exception $e) {
    sendError('Internal server error: ' . $e->getMessage(), 500);
}
