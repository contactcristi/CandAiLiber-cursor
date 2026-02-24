<?php
require __DIR__ . '/../vendor/autoload.php';

// Simple diagnostic endpoint
header('Content-Type: application/json');

$body = file_get_contents('php://input');
$decoded = json_decode($body, true);

echo json_encode([
    'raw_body' => $body,
    'decoded' => $decoded,
    'expected_version_from_body' => $decoded['expected_version'] ?? 'NOT SET',
    'slot_date_from_body' => $decoded['slot_date'] ?? 'NOT SET',
    'server_time' => date('Y-m-d H:i:s')
], JSON_PRETTY_PRINT);
