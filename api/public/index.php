<?php

/**
 * 🎯 TIME SLOT ENGINE - ENTRY POINT
 * 
 * Pure temporal scheduling API optimized for shared hosting
 * Handles only time slot operations with gravitational physics
 */

// Error reporting pentru development
error_reporting(E_ALL);
ini_set('display_errors', 1);

// Force OPcache reset pentru development (remove in production)
if (function_exists('opcache_reset')) {
    opcache_reset();
}

// Define application root outside public directory pentru securitate
define('APP_ROOT', dirname(__DIR__));
define('VENDOR_PATH', APP_ROOT . '/vendor');
define('CONFIG_PATH', APP_ROOT . '/config');

// Check if Composer autoloader exists
if (!file_exists(VENDOR_PATH . '/autoload.php')) {
    die(json_encode([
        'error' => 'Dependencies not installed',
        'message' => 'Run: composer install --no-dev --optimize-autoloader',
        'status' => 500
    ]));
}

// Load Composer autoloader
require VENDOR_PATH . '/autoload.php';

// Load environment variables
$dotenv = \Dotenv\Dotenv::createImmutable(APP_ROOT);
if (file_exists(APP_ROOT . '/.env')) {
    $dotenv->load();
} else {
    die(json_encode([
        'error' => 'Configuration missing',
        'message' => 'Copy .env.example to .env and configure',
        'status' => 500
    ]));
}

// Set timezone
date_default_timezone_set($_ENV['APP_TIMEZONE'] ?? 'Europe/Bucharest');

// Initialize and run the application
try {
    $app = require APP_ROOT . '/src/bootstrap.php';
    $app->run();
} catch (\Throwable $e) {
    // Handle critical errors
    http_response_code(500);

    if ($_ENV['APP_DEBUG'] ?? false) {
        echo json_encode([
            'error' => 'Application Error',
            'message' => $e->getMessage(),
            'file' => $e->getFile(),
            'line' => $e->getLine(),
            'trace' => $e->getTraceAsString()
        ], JSON_PRETTY_PRINT);
    } else {
        echo json_encode([
            'error' => 'Internal Server Error',
            'status' => 500
        ]);
    }
}
