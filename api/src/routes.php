<?php

/**
 * 🎯 TIME SLOT ENGINE - ROUTES DEFINITION
 * 
 * Definește toate endpoint-urile API pentru gestionarea sloturilor temporale
 */

use TimeSlotEngine\Controllers\SlotController;
use TimeSlotEngine\Controllers\GravityController;
use TimeSlotEngine\Controllers\HealthController;
use TimeSlotEngine\Controllers\AvailabilityController;
use TimeSlotEngine\Controllers\OptimizationController;
use TimeSlotEngine\Controllers\TimestampController;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Http\Server\RequestHandlerInterface as RequestHandler;

/**
 * 🔐 MASTER API KEY MIDDLEWARE - Admin operations authentication
 */
$masterKeyMiddleware = function (Request $request, RequestHandler $handler) use ($container): Response {
    $masterKey = $_ENV['MASTER_API_KEY'] ?? null;
    $providedKey = $request->getHeaderLine('X-API-Key');

    if (empty($masterKey)) {
        $response = new \Slim\Psr7\Response();
        $response->getBody()->write(json_encode([
            'success' => false,
            'error' => 'MASTER_API_KEY not configured in server environment',
            'message' => 'Administrative operations are disabled'
        ]));
        return $response->withStatus(503)->withHeader('Content-Type', 'application/json');
    }

    if ($providedKey !== $masterKey) {
        $response = new \Slim\Psr7\Response();
        $response->getBody()->write(json_encode([
            'success' => false,
            'error' => 'Invalid or missing Master API Key',
            'message' => 'This operation requires Master API Key authentication'
        ]));
        return $response->withStatus(401)->withHeader('Content-Type', 'application/json');
    }

    return $handler->handle($request);
};

// Health check endpoints (both root and versioned)
$app->get('/health', [HealthController::class, 'check']);
$app->get('/', [HealthController::class, 'info']);

// API versioning group
$app->group('/v1', function ($group) use ($masterKeyMiddleware) {

    // Health check inside v1 group
    $group->get('/health', [HealthController::class, 'check']);

    // 🔥 ADMINISTRATIVE OPERATIONS - Requires Master API Key
    $group->group('/admin', function ($adminGroup) {

        // Global database reset - deletes ALL data from ALL providers
        $adminGroup->post('/reset-database', [SlotController::class, 'resetDatabase']);
    })->add($masterKeyMiddleware); // Master Key required

    // 🧪 TEST: Simple availability test endpoint
    $group->get('/test-availability', function ($request, $response) {
        $response->getBody()->write(json_encode([
            'success' => true,
            'message' => 'AvailabilityController class is loaded',
            'class_exists' => class_exists('TimeSlotEngine\\Controllers\\AvailabilityController'),
            'slot_controller_exists' => class_exists('TimeSlotEngine\\Controllers\\SlotController'),
            'health_controller_exists' => class_exists('TimeSlotEngine\\Controllers\\HealthController'),
            'timestamp' => date('c')
        ]));
        return $response->withHeader('Content-Type', 'application/json');
    });

    // Provider slots management
    $group->group('/provider/{provider_id}', function ($providerGroup) {

        // 🕐 POLLING INTELIGENT - verificare schimbări (request mic, rapid)
        $providerGroup->get('/timestamp', [TimestampController::class, 'checkChanges']);
        $providerGroup->get('/changes', [TimestampController::class, 'checkChanges']); // alias
        $providerGroup->get('/last-modified', [TimestampController::class, 'getLastModified']);
        $providerGroup->post('/timestamp/touch', [TimestampController::class, 'touch']); // notify settings change

        // Get slots for a specific date (using date/ prefix)
        $providerGroup->get('/slots/date/{date}', [SlotController::class, 'getSlotsByDate']);

        // Get timeline version for Optimistic Locking
        $providerGroup->get('/timeline-version', [SlotController::class, 'getTimelineVersion']);

        // Timeline versions cleanup and statistics
        $providerGroup->post('/timeline-versions/cleanup', [SlotController::class, 'cleanupTimelineVersions']);
        $providerGroup->get('/timeline-versions/stats', [SlotController::class, 'getTimelineVersionsStats']);

        // Create new slot
        $providerGroup->post('/slots', [SlotController::class, 'createSlot']);

        // Get specific slot by ID
        $providerGroup->get('/slots/{slot_id}', [SlotController::class, 'getSlot']);

        // Update slot
        $providerGroup->put('/slots/{slot_id}', [SlotController::class, 'updateSlot']);

        // Delete slot
        $providerGroup->delete('/slots/{slot_id}', [SlotController::class, 'deleteSlot']);

        // Move slot to new time
        $providerGroup->post('/slots/{slot_id}/move', [SlotController::class, 'moveSlot']);

        // Split slot into two parts
        $providerGroup->post('/slots/{slot_id}/split', [SlotController::class, 'splitSlot']);

        // Merge multiple slots
        $providerGroup->post('/slots/merge', [SlotController::class, 'mergeSlots']);

        // Apply gravitational forces to auto-organize slots
        $providerGroup->post('/gravitational-optimize', [GravityController::class, 'optimize']);

        // Get optimized slots without persisting them (preview)
        $providerGroup->get('/optimized-slots/{date}', [OptimizationController::class, 'preview']);

        // Apply optimization operations (persist changes)
        $providerGroup->post('/optimized-slots/{date}', [OptimizationController::class, 'optimize']);

        // Batch operations (pentru UI optimizations)
        $providerGroup->post('/batch-operations', [SlotController::class, 'batchOperations']);

        // 🎯 AVAILABILITY ENDPOINTS - Real-time availability checking with slot integration
        $providerGroup->group('/availability', function ($availabilityGroup) {

            // Check if provider is available right now - Uses real slot data
            $availabilityGroup->get('/now', [AvailabilityController::class, 'checkCurrentAvailability']);

            // Find next available slot with specified duration - Uses real slot data  
            $availabilityGroup->get('/next', [AvailabilityController::class, 'getNextAvailableSlot']);

            // Get all available slots in a time window - Uses real slot data
            $availabilityGroup->get('/window', [AvailabilityController::class, 'getAvailabilityWindow']);

            // Countdown to next free slot - Uses real slot data  
            $availabilityGroup->get('/countdown', [AvailabilityController::class, 'getCountdownToNextFree']);

            // Suggest optimal time for booking - Uses real slot data
            $availabilityGroup->get('/suggest', [AvailabilityController::class, 'suggestOptimalTime']);

            // Get discretized segments and continuous ranges for available windows
            $availabilityGroup->get('/segments', [AvailabilityController::class, 'getAvailabilitySegments']);
        });
    });
});
