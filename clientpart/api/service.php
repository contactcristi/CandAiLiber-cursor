<?php
require_once 'config.php';

$method = $_SERVER['REQUEST_METHOD'];
$clientId = getClientId();
$filePath = getServicesFilePath($clientId);

// Load existing data
function loadServicesData($filePath)
{
    if (!file_exists($filePath)) {
        return getDefaultServicesData();
    }

    $content = file_get_contents($filePath);
    if ($content === false) {
        return getDefaultServicesData();
    }

    $data = json_decode($content, true);
    return $data ?: getDefaultServicesData();
}

// Save data
function saveServicesData($filePath, $data)
{
    $data['lastUpdated'] = date('c');
    $jsonData = json_encode($data, JSON_PRETTY_PRINT);
    return file_put_contents($filePath, $jsonData) !== false;
}

try {
    $data = loadServicesData($filePath);

    switch ($method) {
        case 'POST': // Add new service
            $input = json_decode(file_get_contents('php://input'), true);
            if (!$input) {
                sendError('Invalid JSON data');
            }

            $error = validateServiceData($input);
            if ($error) {
                sendError($error);
            }

            // Generate ID
            $input['id'] = 'service_' . uniqid();
            $input['active'] = $input['active'] ?? true;
            $input['createdAt'] = date('c');

            $data['services'][] = $input;

            if (!saveServicesData($filePath, $data)) {
                sendError('Failed to save service', 500);
            }

            sendResponse([
                'success' => true,
                'message' => 'Service added successfully',
                'service' => $input
            ]);
            break;

        case 'PUT': // Update service
            $serviceId = $_GET['id'] ?? null;
            if (!$serviceId) {
                sendError('Service ID is required');
            }

            $input = json_decode(file_get_contents('php://input'), true);
            if (!$input) {
                sendError('Invalid JSON data');
            }

            // Find service
            $serviceIndex = -1;
            foreach ($data['services'] as $index => $service) {
                if ($service['id'] === $serviceId) {
                    $serviceIndex = $index;
                    break;
                }
            }

            if ($serviceIndex === -1) {
                sendError('Service not found', 404);
            }

            $error = validateServiceData($input);
            if ($error) {
                sendError($error);
            }

            // Update service
            $input['id'] = $serviceId;
            $input['updatedAt'] = date('c');
            $data['services'][$serviceIndex] = array_merge($data['services'][$serviceIndex], $input);

            if (!saveServicesData($filePath, $data)) {
                sendError('Failed to update service', 500);
            }

            sendResponse([
                'success' => true,
                'message' => 'Service updated successfully',
                'service' => $data['services'][$serviceIndex]
            ]);
            break;

        case 'DELETE': // Delete service
            $serviceId = $_GET['id'] ?? null;
            if (!$serviceId) {
                sendError('Service ID is required');
            }

            // Find and remove service
            $serviceIndex = -1;
            foreach ($data['services'] as $index => $service) {
                if ($service['id'] === $serviceId) {
                    $serviceIndex = $index;
                    break;
                }
            }

            if ($serviceIndex === -1) {
                sendError('Service not found', 404);
            }

            $deletedService = $data['services'][$serviceIndex];
            array_splice($data['services'], $serviceIndex, 1);

            if (!saveServicesData($filePath, $data)) {
                sendError('Failed to delete service', 500);
            }

            sendResponse([
                'success' => true,
                'message' => 'Service deleted successfully',
                'deletedService' => $deletedService
            ]);
            break;

        default:
            sendError('Method not allowed', 405);
    }
} catch (Exception $e) {
    sendError('Internal server error: ' . $e->getMessage(), 500);
}
