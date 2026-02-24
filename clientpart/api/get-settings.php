<?php
require_once 'settings-config.php';

// Only allow GET requests
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    sendError('Method not allowed', 405);
}

try {
    $clientId = getClientId();
    $filePath = getSettingsFilePath($clientId);

    // If file doesn't exist, return default structure
    if (!file_exists($filePath)) {
        $defaultData = getDefaultSettingsData();
        sendResponse($defaultData);
    }

    // Read and return existing data
    $content = file_get_contents($filePath);
    if ($content === false) {
        sendError('Failed to read settings file', 500);
    }

    $data = json_decode($content, true);
    if ($data === null) {
        // If file is corrupted, return default data
        $defaultData = getDefaultSettingsData();
        sendResponse($defaultData);
    }

    // Merge with defaults to ensure all fields are present
    $defaultData = getDefaultSettingsData();
    $mergedData = mergeSettingsRecursive($defaultData, $data);

    // Update timestamp
    $mergedData['lastUpdated'] = date('c');
    sendResponse($mergedData);
} catch (Exception $e) {
    error_log('Settings retrieval error: ' . $e->getMessage());
    sendError('Internal server error', 500);
}
