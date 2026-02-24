<?php

/**
 * 🚀 TIME SLOT ENGINE - APPLICATION BOOTSTRAP
 * 
 * Configurează și inițializează aplicația Slim pentru API-ul temporal
 */

// Define APP_ROOT constant
if (!defined('APP_ROOT')) {
    define('APP_ROOT', dirname(__DIR__));
}

use Slim\Factory\AppFactory;
use Slim\Factory\ServerRequestCreatorFactory;
use DI\Container;
use TimeSlotEngine\Database\DatabaseConnection;
use TimeSlotEngine\Services\GravitationalEngine;
use TimeSlotEngine\Services\SlotService;
use TimeSlotEngine\Services\AvailabilityService;
use TimeSlotEngine\Services\OptimizationService;
use Monolog\Logger;
use Monolog\Handler\StreamHandler;
use Monolog\Handler\RotatingFileHandler;

// Create DI Container
$container = new Container();

// Configure database connection - both ways for compatibility
$container->set('database', function () {
    return new DatabaseConnection([
        'host' => $_ENV['DB_HOST'],
        'dbname' => $_ENV['DB_NAME'],
        'username' => $_ENV['DB_USERNAME'] ?? $_ENV['DB_USER'],
        'password' => $_ENV['DB_PASSWORD'] ?? $_ENV['DB_PASS'],
        'charset' => $_ENV['DB_CHARSET'] ?? 'utf8mb4'
    ]);
});
$container->set(DatabaseConnection::class, function ($container) {
    return $container->get('database');
});

// Configure logger - both ways for compatibility
$container->set('logger', function () {
    $logger = new Logger('time-slot-engine');

    $logFile = __DIR__ . '/../storage/logs/' . date('Y-m-d') . '.log';
    $logDir = dirname($logFile);

    if (!is_dir($logDir)) {
        mkdir($logDir, 0777, true);
    }

    if (($_ENV['APP_ENV'] ?? 'production') === 'production') {
        // Rotating log files în producție
        $handler = new RotatingFileHandler($logFile, 30, Logger::INFO);
    } else {
        // Simple file handler pentru development
        $handler = new StreamHandler($logFile, Logger::DEBUG);
    }

    $logger->pushHandler($handler);
    return $logger;
});
$container->set('Psr\Log\LoggerInterface', function ($container) {
    return $container->get('logger');
});

// Configure gravitational engine - both ways for compatibility
$container->set('gravitationalEngine', function ($container) {
    return new GravitationalEngine(
        $container->get('Psr\Log\LoggerInterface'),
        [
            'enabled' => filter_var($_ENV['GRAVITY_ENABLED'] ?? true, FILTER_VALIDATE_BOOLEAN),
            'force_multiplier' => (float)($_ENV['GRAVITY_FORCE_MULTIPLIER'] ?? 1.0),
            'max_iterations' => (int)($_ENV['GRAVITY_MAX_ITERATIONS'] ?? 50),
            'convergence_threshold' => (float)($_ENV['GRAVITY_CONVERGENCE_THRESHOLD'] ?? 0.01)
        ]
    );
});
$container->set(GravitationalEngine::class, function ($container) {
    return $container->get('gravitationalEngine');
});

// Configure slot service - both ways for compatibility  
$container->set('slotService', function ($container) {
    return new SlotService(
        $container->get('database'),
        $container->get('gravitationalEngine'),
        $container->get('Psr\Log\LoggerInterface')
    );
});
$container->set(SlotService::class, function ($container) {
    return $container->get('slotService');
});

// Configure availability service - both ways for compatibility
$container->set('availabilityService', function ($container) {
    return new AvailabilityService(
        $container->get('slotService')
    );
});
$container->set(AvailabilityService::class, function ($container) {
    return $container->get('availabilityService');
});

// Configure optimization service - both ways for compatibility
$container->set('optimizationService', function ($container) {
    return new OptimizationService(
        $container->get('database'),
        $container->get('slotService'),
        $container->get('Psr\Log\LoggerInterface')
    );
});
$container->set(OptimizationService::class, function ($container) {
    return $container->get('optimizationService');
});

// Configure timestamp service pentru polling inteligent
$container->set('timestampService', function () {
    return new \TimeSlotEngine\Services\TimestampService();
});
$container->set(\TimeSlotEngine\Services\TimestampService::class, function ($container) {
    return $container->get('timestampService');
});

// Configure timestamp controller explicit
$container->set(\TimeSlotEngine\Controllers\TimestampController::class, function ($container) {
    return new \TimeSlotEngine\Controllers\TimestampController(
        $container->get('timestampService')
    );
});

// Configure slot controller explicit cu TimestampService
$container->set(\TimeSlotEngine\Controllers\SlotController::class, function ($container) {
    return new \TimeSlotEngine\Controllers\SlotController(
        $container->get('slotService'),
        $container->get('timestampService')
    );
});

// Configure optimization controller with TimestampService for polling detection
$container->set(\TimeSlotEngine\Controllers\OptimizationController::class, function ($container) {
    return new \TimeSlotEngine\Controllers\OptimizationController(
        $container->get('optimizationService'),
        $container->get('timestampService')
    );
});

// Create Slim app with container
AppFactory::setContainer($container);
$app = AppFactory::create();

// Set base path pentru deployment în subdirector /api
// Detectează automat dacă rulează în /api sau în rădăcină
$basePath = '';
$scriptName = $_SERVER['SCRIPT_NAME'] ?? '';
$requestUri = $_SERVER['REQUEST_URI'] ?? '';

// Dacă REQUEST_URI începe cu /api, setăm base path
if (strpos($requestUri, '/api/') === 0 || $requestUri === '/api') {
    $basePath = '/api';
} elseif (preg_match('#^(/[^/]+)?/public/index\.php#', $scriptName, $matches)) {
    // Fallback: detectează din SCRIPT_NAME
    $basePath = $matches[1] ?? '';
}

if ($basePath) {
    $app->setBasePath($basePath);
}

// Add middleware
$app->addRoutingMiddleware();

// UPLOAD CHECK: v2025-12-03-cors-fix
// CORS Middleware - cu origini configurabile din .env și settings-codes.json
$app->add(function ($request, $handler) {
    // Obține originile permise din configurare .env
    $allowedOriginsEnv = $_ENV['CORS_ALLOWED_ORIGINS'] ?? '';
    $allowedOrigins = array_filter(array_map('trim', explode(',', $allowedOriginsEnv)));

    // Adaugă și originile din settings-codes.json (pentru a nu duplica configurarea)
    $configPaths = [
        APP_ROOT . '/../autentificare/settings-codes.json',
        dirname(APP_ROOT) . '/auth-example/settings-codes.json'
    ];

    foreach ($configPaths as $configPath) {
        if (file_exists($configPath)) {
            $configContent = file_get_contents($configPath);
            $config = json_decode($configContent, true);
            if ($config) {
                foreach ($config as $codeData) {
                    if (!empty($codeData['weburl'])) {
                        // Extrage doar domeniul din weburl
                        $parsed = parse_url($codeData['weburl']);
                        if (!empty($parsed['scheme']) && !empty($parsed['host'])) {
                            $origin = $parsed['scheme'] . '://' . $parsed['host'];
                            if (!empty($parsed['port'])) {
                                $origin .= ':' . $parsed['port'];
                            }
                            if (!in_array($origin, $allowedOrigins)) {
                                $allowedOrigins[] = $origin;
                            }
                        }
                    }
                }
            }
            break; // Folosește primul fișier găsit
        }
    }

    // Obține originea cererii
    $origin = $request->getHeaderLine('Origin');

    // Determină originea de folosit în răspuns
    $responseOrigin = '';
    if (!empty($allowedOrigins)) {
        // Mod producție: verifică dacă originea e în lista permisă
        if (in_array($origin, $allowedOrigins)) {
            $responseOrigin = $origin;
        }
    } else {
        // Dacă nu sunt configurate origini, permite toate (doar pentru development)
        $responseOrigin = $origin ?: '*';
    }

    // Handle OPTIONS preflight requests
    if ($request->getMethod() === 'OPTIONS') {
        $response = new \Slim\Psr7\Response();
        $responseWithHeaders = $response
            ->withHeader('Access-Control-Allow-Headers', 'X-Requested-With, Content-Type, Accept, Origin, Authorization, X-API-Key, Cache-Control, Pragma')
            ->withHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
            ->withHeader('Access-Control-Max-Age', '3600')
            ->withHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
            ->withHeader('Pragma', 'no-cache')
            ->withHeader('Expires', '0')
            ->withStatus(200);

        if ($responseOrigin) {
            $responseWithHeaders = $responseWithHeaders->withHeader('Access-Control-Allow-Origin', $responseOrigin);
        }

        return $responseWithHeaders;
    }

    $response = $handler->handle($request);

    $responseWithHeaders = $response
        ->withHeader('Access-Control-Allow-Headers', 'X-Requested-With, Content-Type, Accept, Origin, Authorization, X-API-Key, Cache-Control, Pragma')
        ->withHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS')
        ->withHeader('Content-Type', 'application/json')
        // NO CACHE - datele trebuie să fie întotdeauna fresh
        ->withHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
        ->withHeader('Pragma', 'no-cache')
        ->withHeader('Expires', '0');

    if ($responseOrigin) {
        $responseWithHeaders = $responseWithHeaders->withHeader('Access-Control-Allow-Origin', $responseOrigin);
    }

    return $responseWithHeaders;
});

// Rate limiting middleware (îmbunătățit pentru multi-tenant)
$app->add(function ($request, $handler) {
    // Check if rate limiting is enabled
    if (($_ENV['RATE_LIMIT_ENABLED'] ?? 'true') === 'false') {
        return $handler->handle($request);
    }

    // Extrage provider_id din request (din URL sau body)
    $providerId = '';
    $path = $request->getUri()->getPath();

    // Încearcă să extragă provider_id din URL pattern /providers/{id}/...
    if (preg_match('/\/providers\/([^\/]+)/', $path, $matches)) {
        $providerId = $matches[1];
    }

    // Creează identificator unic: IP + provider_id (dacă există)
    $identifier = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    if ($providerId) {
        $identifier .= '_' . $providerId;
    }

    $rateLimitFile = APP_ROOT . '/storage/logs/rate_limit_' . md5($identifier);
    $rateLimit = (int)($_ENV['API_RATE_LIMIT'] ?? 100);
    $window = 3600; // 1 hour

    $current = time();
    $requests = [];

    if (file_exists($rateLimitFile)) {
        $requests = json_decode(file_get_contents($rateLimitFile), true) ?? [];
    }

    // Clean old requests
    $requests = array_filter($requests, fn($timestamp) => $current - $timestamp < $window);

    if (count($requests) >= $rateLimit) {
        $response = new \Slim\Psr7\Response();
        $response->getBody()->write(json_encode([
            'error' => 'Rate limit exceeded',
            'limit' => $rateLimit,
            'window' => $window,
            'retry_after' => $window - ($current - min($requests))
        ]));
        return $response->withStatus(429);
    }

    // Add current request
    $requests[] = $current;
    file_put_contents($rateLimitFile, json_encode($requests));

    return $handler->handle($request);
});

// ============================================
// 🚫 ANTI-CACHE MIDDLEWARE - Applied to ALL responses
// ============================================
$app->add(function ($request, $handler) {
    $response = $handler->handle($request);

    return $response
        ->withHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        ->withHeader('Pragma', 'no-cache')
        ->withHeader('Expires', '0');
});

// ============================================
// API Key Authentication Middleware
// ============================================
// Validează X-API-Key header și verifică permisiunile provider-ului
$app->add(function ($request, $handler) use ($container) {
    $path = $request->getUri()->getPath();
    $method = $request->getMethod();

    // Skip auth pentru OPTIONS preflight și endpoint-uri publice
    $publicEndpoints = [
        '/health',
        '/v1/health',
        '/api/v1/health'
    ];

    // Admin endpoints - bypass provider auth (have their own Master Key auth)
    $adminEndpoints = [
        '/v1/admin/',
        '/api/v1/admin/'
    ];

    $isPublic = false;
    foreach ($publicEndpoints as $endpoint) {
        if (strpos($path, $endpoint) !== false) {
            $isPublic = true;
            break;
        }
    }

    $isAdmin = false;
    foreach ($adminEndpoints as $endpoint) {
        if (strpos($path, $endpoint) !== false) {
            $isAdmin = true;
            break;
        }
    }

    if ($method === 'OPTIONS' || $isPublic || $isAdmin) {
        return $handler->handle($request);
    }

    // Verifică dacă autentificarea API key este activată
    $apiKeyAuthEnabled = filter_var($_ENV['API_KEY_AUTH_ENABLED'] ?? 'true', FILTER_VALIDATE_BOOLEAN);

    if (!$apiKeyAuthEnabled) {
        // Auth dezactivată - permite toate cererile
        return $handler->handle($request);
    }

    // Extrage X-API-Key din header
    $apiKey = $request->getHeaderLine('X-API-Key');

    if (empty($apiKey)) {
        $response = new \Slim\Psr7\Response();
        $response->getBody()->write(json_encode([
            'success' => false,
            'error' => 'API key required',
            'message' => 'Missing X-API-Key header'
        ]));
        return $response
            ->withHeader('Content-Type', 'application/json')
            ->withStatus(401);
    }

    // Caută API key în configurare
    // Calea către settings-codes.json (relativ la directorul API)
    $configPaths = [
        APP_ROOT . '/../autentificare/settings-codes.json',  // Pe server: api/../autentificare/
        dirname(APP_ROOT) . '/auth-example/settings-codes.json',  // Local: ../auth-example/
        APP_ROOT . '/config/api-keys.json'  // Alternativ: în directorul API
    ];

    $apiKeys = null;
    foreach ($configPaths as $configPath) {
        if (file_exists($configPath)) {
            $configContent = file_get_contents($configPath);
            $config = json_decode($configContent, true);
            if ($config) {
                // Construiește un map api_key => provider_id
                $apiKeys = [];
                foreach ($config as $code => $data) {
                    if (!empty($data['api_key'])) {
                        $apiKeys[$data['api_key']] = [
                            'provider_id' => $data['idprestator'] ?? null,
                            'admin' => $data['admin'] ?? false,
                            'code' => $code
                        ];
                    }
                }
                break;
            }
        }
    }

    if ($apiKeys === null) {
        // Nu s-a găsit configurarea - în dev mode permite, în prod blochează
        $logger = $container->get('logger');
        $logger->warning('API Key auth: No config file found', ['paths' => $configPaths]);

        if (($_ENV['APP_ENV'] ?? 'production') !== 'production') {
            return $handler->handle($request);
        }

        $response = new \Slim\Psr7\Response();
        $response->getBody()->write(json_encode([
            'success' => false,
            'error' => 'Server configuration error',
            'message' => 'API key validation not configured'
        ]));
        return $response
            ->withHeader('Content-Type', 'application/json')
            ->withStatus(500);
    }

    // Validează API key
    if (!isset($apiKeys[$apiKey])) {
        $response = new \Slim\Psr7\Response();
        $response->getBody()->write(json_encode([
            'success' => false,
            'error' => 'Invalid API key',
            'message' => 'The provided API key is not valid'
        ]));
        return $response
            ->withHeader('Content-Type', 'application/json')
            ->withStatus(401);
    }

    $keyData = $apiKeys[$apiKey];
    $keyProviderId = $keyData['provider_id'];

    // Extrage provider_id din URL
    $urlProviderId = null;
    if (preg_match('/\/provider\/([^\/]+)/', $path, $matches)) {
        $urlProviderId = $matches[1];
    }

    // Verifică că provider_id din URL corespunde cu cel din API key
    // Admin-ii pot accesa orice provider (opțional)
    $allowAdminAccess = filter_var($_ENV['API_ALLOW_ADMIN_CROSS_ACCESS'] ?? 'false', FILTER_VALIDATE_BOOLEAN);

    if ($urlProviderId && $keyProviderId !== $urlProviderId) {
        if (!($keyData['admin'] && $allowAdminAccess)) {
            $logger = $container->get('logger');
            $logger->warning('API Key auth: Provider mismatch', [
                'key_provider' => $keyProviderId,
                'url_provider' => $urlProviderId
            ]);

            $response = new \Slim\Psr7\Response();
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => 'Access denied',
                'message' => 'API key not authorized for this provider'
            ]));
            return $response
                ->withHeader('Content-Type', 'application/json')
                ->withStatus(403);
        }
    }

    // Adaugă informații despre provider în request pentru utilizare ulterioară
    $request = $request->withAttribute('authenticated_provider', $keyProviderId);
    $request = $request->withAttribute('is_admin', $keyData['admin']);

    return $handler->handle($request);
});

// Error handling middleware
$errorMiddleware = $app->addErrorMiddleware(
    $_ENV['APP_DEBUG'] ?? false,
    true,
    true
);

$errorMiddleware->setDefaultErrorHandler(function (
    \Psr\Http\Message\ServerRequestInterface $request,
    \Throwable $exception,
    bool $displayErrorDetails,
    bool $logErrors,
    bool $logErrorDetails
) use ($container) {
    $logger = $container->get('logger');
    $logger->error('API Error: ' . $exception->getMessage(), [
        'file' => $exception->getFile(),
        'line' => $exception->getLine(),
        'trace' => $exception->getTraceAsString()
    ]);

    $response = new \Slim\Psr7\Response();
    $payload = [
        'error' => 'Internal Server Error',
        'status' => 500
    ];

    if ($displayErrorDetails) {
        $payload['message'] = $exception->getMessage();
        $payload['file'] = $exception->getFile();
        $payload['line'] = $exception->getLine();
    }

    $response->getBody()->write(json_encode($payload, JSON_PRETTY_PRINT));
    return $response->withStatus(500);
});

// Load routes
require __DIR__ . '/routes.php';

return $app;
