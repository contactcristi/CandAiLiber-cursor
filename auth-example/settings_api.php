<?php

/**
 * 🔐 API de autentificare cu coduri pentru Time Slot Engine
 * 
 * Endpoint: POST /autentificare/settings_api.php
 * Body: {"code": "COD_ACCES"}
 * 
 * Versiune producție cu suport pentru:
 * - Expirare configurabilă
 * - API keys pentru webhook-uri
 * - CORS dinamic bazat pe weburl
 * - Validare origine cerere
 */

// Headers CORS și content type
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-API-Key');
header('Content-Type: application/json; charset=utf-8');

// Încarcă configurarea din fișierul JSON
$configFile = __DIR__ . '/settings-codes.json';
$CODES = [];

if (file_exists($configFile)) {
    $jsonContent = file_get_contents($configFile);
    $decoded = json_decode($jsonContent, true);

    if (json_last_error() !== JSON_ERROR_NONE) {
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'error'   => 'Configurare invalidă pe server'
        ]);
        exit();
    }

    if (is_array($decoded)) {
        $CODES = $decoded;
    }
} else {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error'   => 'Fișier configurare lipsă'
    ]);
    exit();
}

// Colectează toate domeniile permise pentru CORS (extrage doar domeniul din weburl)
$allowedOrigins = [];
foreach ($CODES as $codeConfig) {
    if (!empty($codeConfig['weburl'])) {
        // Extrage doar schema + host din weburl
        $parsed = parse_url($codeConfig['weburl']);
        if (!empty($parsed['scheme']) && !empty($parsed['host'])) {
            $origin = $parsed['scheme'] . '://' . $parsed['host'];
            if (!empty($parsed['port'])) {
                $origin .= ':' . $parsed['port'];
            }
            $allowedOrigins[] = $origin;
        }
    }
}
// Elimină duplicatele
$allowedOrigins = array_unique($allowedOrigins);

// Setează CORS header bazat pe origine
$requestOrigin = $_SERVER['HTTP_ORIGIN'] ?? '';
$requestOrigin = rtrim($requestOrigin, '/');

if (in_array($requestOrigin, $allowedOrigins)) {
    header('Access-Control-Allow-Origin: ' . $requestOrigin);
} elseif (empty($allowedOrigins)) {
    // Fără configurare, permite toate (doar development)
    header('Access-Control-Allow-Origin: *');
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Citim inputul
$inputRaw = file_get_contents('php://input');
$input = json_decode($inputRaw, true) ?: [];
$code = isset($input['code']) ? trim($input['code']) : '';

if ($code === '' || !isset($CODES[$code])) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'error'   => 'Cod invalid'
    ]);
    exit();
}

$config = $CODES[$code];

// Verificăm de unde vine cererea, pentru a respecta weburl
$clientOrigin = '';
if (!empty($_SERVER['HTTP_ORIGIN'])) {
    $clientOrigin = rtrim($_SERVER['HTTP_ORIGIN'], '/');
} elseif (!empty($_SERVER['HTTP_REFERER'])) {
    $ref = $_SERVER['HTTP_REFERER'];
    $parts = parse_url($ref);
    if (!empty($parts['scheme']) && !empty($parts['host'])) {
        $clientOrigin = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');
        $clientOrigin = rtrim($clientOrigin, '/');
    }
}

$allowedBase = rtrim($config['weburl'], '/');
if ($clientOrigin !== '' && strpos($clientOrigin, $allowedBase) !== 0 && strpos($allowedBase, $clientOrigin) !== 0) {
    http_response_code(403);
    echo json_encode([
        'success' => false,
        'error'   => 'Cod valid, dar nu pentru acest site'
    ]);
    exit();
}

// Succes - returnăm toate datele necesare inclusiv expirare
$expiresInDays = isset($config['expires_in_days']) ? (int)$config['expires_in_days'] : 30;

$response = [
    'success'         => true,
    'weburl'          => $config['weburl'],
    'idprestator'     => $config['idprestator'],
    'admin'           => !empty($config['admin']),
    'expires_in_days' => $expiresInDays
];

// Include API key dacă există (pentru webhook-uri)
if (!empty($config['api_key'])) {
    $response['api_key'] = $config['api_key'];
}

// Include API base URL pentru convenientă (opțional în config)
if (!empty($config['api_base_url'])) {
    $response['api_base_url'] = $config['api_base_url'];
}

http_response_code(200);
echo json_encode($response, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
