<?php

/**
 * 🎯 TIME SLOT ENGINE - SLOT CONTROLLER
 * 
 * Controller pentru operațiunile CRUD cu sloturile temporale
 */

namespace TimeSlotEngine\Controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use TimeSlotEngine\Services\SlotService;
use TimeSlotEngine\Services\TimestampService;
use InvalidArgumentException;
use RuntimeException;

class SlotController
{
    private SlotService $slotService;
    private ?TimestampService $timestampService;

    public function __construct(SlotService $slotService, ?TimestampService $timestampService = null)
    {
        $this->slotService = $slotService;
        $this->timestampService = $timestampService;
    }

    /**
     * Actualizează timestamp-ul pentru un provider (polling inteligent)
     * Funcționează doar dacă TimestampService e disponibil
     */
    private function touchTimestamp(string $providerId): void
    {
        if ($this->timestampService !== null) {
            $this->timestampService->touch($providerId);
        }
    }

    /**
     * Get slots for a provider on a specific date
     * GET /v1/provider/{provider_id}/slots/{date}
     */
    public function getSlotsByDate(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'] ?? '';
            $date = $args['date'] ?? '';

            if (empty($providerId) || empty($date)) {
                return $this->errorResponse($response, 'Provider ID and date are required', 400);
            }

            if (!$this->isValidDate($date)) {
                return $this->errorResponse($response, 'Invalid date format. Use YYYY-MM-DD', 400);
            }

            $slots = $this->slotService->getSlotsByDate($providerId, $date);
            $version = $this->slotService->getTimelineVersion($providerId, $date);

            return $this->successResponse($response, [
                'provider_id' => $providerId,
                'date' => $date,
                'timeline_version' => $version,
                'slots' => $slots,
                'count' => count($slots)
            ]);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Get a specific slot
     * GET /v1/provider/{provider_id}/slots/{slot_id}
     */
    public function getSlot(Request $request, Response $response, array $args): Response
    {
        try {
            $slotId = $args['slot_id'] ?? '';

            if (empty($slotId)) {
                return $this->errorResponse($response, 'Slot ID is required', 400);
            }

            $slot = $this->slotService->getSlot($slotId);

            if (!$slot) {
                return $this->errorResponse($response, 'Slot not found', 404);
            }

            return $this->successResponse($response, $slot);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Create a new slot with conflict resolution
     * POST /v1/provider/{provider_id}/slots
     * Query parameters:
     * - resolve_conflicts: error|alternatives|gravitational (default: alternatives)
     */
    public function createSlot(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'] ?? '';
            $body = json_decode($request->getBody()->getContents(), true);
            $queryParams = $request->getQueryParams();

            if (empty($providerId)) {
                return $this->errorResponse($response, 'Provider ID is required', 400);
            }

            if (!$body || !is_array($body)) {
                return $this->errorResponse($response, 'Invalid JSON body', 400);
            }

            // Add provider_id to slot data
            $body['provider_id'] = $providerId;

            // Map 'date' to 'slot_date' if needed
            if (isset($body['date']) && !isset($body['slot_date'])) {
                $body['slot_date'] = $body['date'];
                unset($body['date']);
            }

            // Validate required fields
            $required = ['slot_date', 'start_time', 'duration_minutes'];
            foreach ($required as $field) {
                if (!isset($body[$field])) {
                    return $this->errorResponse($response, "Field '{$field}' is required", 400);
                }
            }

            // Get conflict resolution strategy from query parameters
            $conflictResolution = $queryParams['resolve_conflicts'] ?? 'alternatives';

            // Get business hours from query parameters
            $businessHoursStart = (int)($queryParams['start_hour'] ?? 0);
            $businessHoursEnd = (int)($queryParams['end_hour'] ?? 24);

            // Get expected version for optimistic locking
            $expectedVersion = isset($body['expected_version']) ? (int)$body['expected_version'] : null;

            // Remove expected_version from body (it's not part of slot data)
            unset($body['expected_version']);

            // Validate conflict resolution strategy
            $validStrategies = ['error', 'alternatives', 'gravitational'];
            if (!in_array($conflictResolution, $validStrategies)) {
                return $this->errorResponse($response, 'Invalid resolve_conflicts parameter. Use: ' . implode(', ', $validStrategies), 400);
            }

            $result = $this->slotService->createSlotWithConflictResolution($body, $conflictResolution, $businessHoursStart, $businessHoursEnd, $expectedVersion);

            // Determine status code based on result
            if ($result['success']) {
                $statusCode = 201; // Created successfully
                // Actualizează timestamp pentru polling inteligent
                $this->touchTimestamp($providerId);
            } else {
                $statusCode = 409; // Conflict - but with alternatives provided
            }

            return $this->jsonResponse($response, $result, $statusCode);
        } catch (InvalidArgumentException $e) {
            return $this->errorResponse($response, $e->getMessage(), 400);
        } catch (\RuntimeException $e) {
            // Catch Optimistic Locking conflicts (409)
            if ($e->getCode() === 409) {
                return $this->errorResponse($response, $e->getMessage(), 409);
            }
            return $this->errorResponse($response, $e->getMessage(), 500);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * JSON response helper
     */
    private function jsonResponse(Response $response, array $data, int $statusCode = 200): Response
    {
        $response->getBody()->write(json_encode($data, JSON_PRETTY_PRINT));
        return $response->withHeader('Content-Type', 'application/json')->withStatus($statusCode);
    }

    /**
     * Update an existing slot
     * PUT /v1/provider/{provider_id}/slots/{slot_id}
     */
    public function updateSlot(Request $request, Response $response, array $args): Response
    {
        try {
            $slotId = $args['slot_id'] ?? '';
            $body = json_decode($request->getBody()->getContents(), true);
            $queryParams = $request->getQueryParams();

            if (empty($slotId)) {
                return $this->errorResponse($response, 'Slot ID is required', 400);
            }

            if (!$body || !is_array($body)) {
                return $this->errorResponse($response, 'Invalid JSON body', 400);
            }

            // Get business hours from query parameters
            $businessHoursStart = (int)($queryParams['start_hour'] ?? 0);
            $businessHoursEnd = (int)($queryParams['end_hour'] ?? 24);

            // Get expected version for optimistic locking
            $expectedVersion = isset($body['expected_version']) ? (int)$body['expected_version'] : null;

            // Remove expected_version from body (it's not part of slot data)
            unset($body['expected_version']);

            $slot = $this->slotService->updateSlot($slotId, $body, $businessHoursStart, $businessHoursEnd, $expectedVersion);

            // Actualizează timestamp pentru polling inteligent
            $providerId = $args['provider_id'] ?? $slot['provider_id'] ?? '';
            if ($providerId) {
                $this->touchTimestamp($providerId);
            }

            return $this->successResponse($response, $slot);
        } catch (InvalidArgumentException $e) {
            return $this->errorResponse($response, $e->getMessage(), 400);
        } catch (\RuntimeException $e) {
            // Catch Optimistic Locking conflicts (409)
            if ($e->getCode() === 409) {
                return $this->errorResponse($response, $e->getMessage(), 409);
            }
            return $this->errorResponse($response, $e->getMessage(), 500);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Delete a slot
     * DELETE /v1/provider/{provider_id}/slots/{slot_id}?expected_version=N
     */
    public function deleteSlot(Request $request, Response $response, array $args): Response
    {
        try {
            $slotId = $args['slot_id'] ?? '';
            $queryParams = $request->getQueryParams();

            if (empty($slotId)) {
                return $this->errorResponse($response, 'Slot ID is required', 400);
            }

            // Get expected version for optimistic locking
            $expectedVersion = isset($queryParams['expected_version']) ? (int)$queryParams['expected_version'] : null;

            $deleted = $this->slotService->deleteSlot($slotId, $expectedVersion);

            if (!$deleted) {
                return $this->errorResponse($response, 'Slot not found', 404);
            }

            // Actualizează timestamp pentru polling inteligent
            $providerId = $args['provider_id'] ?? '';
            if ($providerId) {
                $this->touchTimestamp($providerId);
            }

            return $this->successResponse($response, [
                'deleted' => true,
                'slot_id' => $slotId
            ]);
        } catch (\RuntimeException $e) {
            // Catch Optimistic Locking conflicts (409)
            if ($e->getCode() === 409) {
                return $this->errorResponse($response, $e->getMessage(), 409);
            }
            return $this->errorResponse($response, $e->getMessage(), 500);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Move a slot to a new time
     * POST /v1/provider/{provider_id}/slots/{slot_id}/move
     */
    public function moveSlot(Request $request, Response $response, array $args): Response
    {
        try {
            $slotId = $args['slot_id'] ?? '';
            $body = json_decode($request->getBody()->getContents(), true);
            $queryParams = $request->getQueryParams();

            if (empty($slotId)) {
                return $this->errorResponse($response, 'Slot ID is required', 400);
            }

            if (!isset($body['new_time'])) {
                return $this->errorResponse($response, 'new_time is required', 400);
            }

            if (!$this->isValidTime($body['new_time'])) {
                return $this->errorResponse($response, 'Invalid time format. Use HH:MM:SS', 400);
            }

            // Get business hours from query parameters
            $businessHoursStart = (int)($queryParams['start_hour'] ?? 0);
            $businessHoursEnd = (int)($queryParams['end_hour'] ?? 24);

            // Get expected version for optimistic locking
            $expectedVersion = isset($body['expected_version']) ? (int)$body['expected_version'] : null;

            // Remove expected_version from body (it's not part of slot data)
            unset($body['expected_version']);

            $slot = $this->slotService->moveSlot($slotId, $body['new_time'], $businessHoursStart, $businessHoursEnd, $expectedVersion);

            // Actualizează timestamp pentru polling inteligent
            $providerId = $args['provider_id'] ?? $slot['provider_id'] ?? '';
            if ($providerId) {
                $this->touchTimestamp($providerId);
            }

            return $this->successResponse($response, $slot);
        } catch (InvalidArgumentException $e) {
            return $this->errorResponse($response, $e->getMessage(), 400);
        } catch (\RuntimeException $e) {
            // Catch Optimistic Locking conflicts (409)
            if ($e->getCode() === 409) {
                return $this->errorResponse($response, $e->getMessage(), 409);
            }
            return $this->errorResponse($response, $e->getMessage(), 500);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Split a slot into two parts
     * POST /v1/provider/{provider_id}/slots/{slot_id}/split
     */
    public function splitSlot(Request $request, Response $response, array $args): Response
    {
        try {
            $slotId = $args['slot_id'] ?? '';
            $body = json_decode($request->getBody()->getContents(), true);

            if (empty($slotId)) {
                return $this->errorResponse($response, 'Slot ID is required', 400);
            }

            if (!isset($body['split_at_minute'])) {
                return $this->errorResponse($response, 'split_at_minute is required', 400);
            }

            $splitAtMinute = (int)$body['split_at_minute'];
            if ($splitAtMinute <= 0) {
                return $this->errorResponse($response, 'split_at_minute must be positive', 400);
            }

            $result = $this->slotService->splitSlot($slotId, $splitAtMinute);

            // Actualizează timestamp pentru polling inteligent
            $providerId = $args['provider_id'] ?? '';
            if ($providerId) {
                $this->touchTimestamp($providerId);
            }

            return $this->successResponse($response, $result);
        } catch (InvalidArgumentException $e) {
            return $this->errorResponse($response, $e->getMessage(), 400);
        } catch (RuntimeException $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Merge two adjacent slots
     * POST /v1/provider/{provider_id}/slots/merge
     */
    public function mergeSlots(Request $request, Response $response, array $args): Response
    {
        try {
            $body = json_decode($request->getBody()->getContents(), true);

            if (!isset($body['slot_id_1']) || !isset($body['slot_id_2'])) {
                return $this->errorResponse($response, 'slot_id_1 and slot_id_2 are required', 400);
            }

            $slotId1 = $body['slot_id_1'];
            $slotId2 = $body['slot_id_2'];

            $result = $this->slotService->mergeSlots($slotId1, $slotId2);

            // Touch timestamp for polling - extract provider_id from result
            if (isset($result['provider_id'])) {
                $this->touchTimestamp($result['provider_id']);
            }

            return $this->successResponse($response, $result);
        } catch (InvalidArgumentException $e) {
            return $this->errorResponse($response, $e->getMessage(), 400);
        } catch (RuntimeException $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Execute batch operations
     * POST /v1/provider/{provider_id}/batch-operations
     */
    public function batchOperations(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'] ?? '';
            $body = json_decode($request->getBody()->getContents(), true);

            if (empty($providerId)) {
                return $this->errorResponse($response, 'Provider ID is required', 400);
            }

            if (!isset($body['operations']) || !is_array($body['operations'])) {
                return $this->errorResponse($response, 'operations array is required', 400);
            }

            if (empty($body['operations'])) {
                return $this->errorResponse($response, 'At least one operation is required', 400);
            }

            if (count($body['operations']) > 50) {
                return $this->errorResponse($response, 'Maximum 50 operations per batch', 400);
            }

            $results = $this->slotService->batchOperations($providerId, $body['operations']);

            // Touch timestamp for polling after batch operations
            $this->touchTimestamp($providerId);

            return $this->successResponse($response, [
                'provider_id' => $providerId,
                'operations' => $results,
                'total_operations' => count($results),
                'successful_operations' => count(array_filter($results, fn($r) => $r['success'] ?? false))
            ]);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Create success response
     */
    private function successResponse(Response $response, array $data, int $status = 200): Response
    {
        $payload = [
            'success' => true,
            'data' => $data,
            'timestamp' => date('c')
        ];

        $response->getBody()->write(json_encode($payload, JSON_PRETTY_PRINT));
        return $response->withStatus($status);
    }

    /**
     * Create error response
     */
    private function errorResponse(Response $response, string $message, int $status = 400): Response
    {
        $payload = [
            'success' => false,
            'error' => $message,
            'status' => $status,
            'timestamp' => date('c')
        ];

        $response->getBody()->write(json_encode($payload, JSON_PRETTY_PRINT));
        return $response->withStatus($status);
    }

    /**
     * Validate date format
     */
    private function isValidDate(string $date): bool
    {
        $d = \DateTime::createFromFormat('Y-m-d', $date);
        return $d && $d->format('Y-m-d') === $date;
    }

    /**
     * Validate time format
     */
    private function isValidTime(string $time): bool
    {
        return (bool)preg_match('/^([01]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/', $time);
    }

    /**
     * Get timeline version for a specific date (Optimistic Locking)
     * GET /v1/provider/{provider_id}/timeline-version?date=YYYY-MM-DD
     */
    public function getTimelineVersion(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'] ?? '';
            $params = $request->getQueryParams();
            $date = $params['date'] ?? '';

            if (empty($date)) {
                $response->getBody()->write(json_encode([
                    'success' => false,
                    'error' => 'MISSING_DATE',
                    'message' => 'Date parameter is required'
                ]));
                return $response->withHeader('Content-Type', 'application/json')->withStatus(400);
            }

            $version = $this->slotService->getTimelineVersion($providerId, $date);

            $response->getBody()->write(json_encode([
                'success' => true,
                'provider_id' => $providerId,
                'date' => $date,
                'version' => $version
            ]));

            return $response->withHeader('Content-Type', 'application/json');
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => 'INTERNAL_ERROR',
                'message' => $e->getMessage()
            ]));
            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }

    /**
     * Cleanup old timeline versions
     * POST /v1/provider/{provider_id}/timeline-versions/cleanup
     */
    public function cleanupTimelineVersions(Request $request, Response $response, array $args): Response
    {
        try {
            $body = json_decode($request->getBody()->getContents(), true);
            $daysToKeep = isset($body['days_to_keep']) ? (int)$body['days_to_keep'] : 0;

            $deletedCount = $this->slotService->cleanupOldTimelineVersions($daysToKeep);

            $response->getBody()->write(json_encode([
                'success' => true,
                'message' => 'Timeline versions cleanup completed',
                'deleted_count' => $deletedCount,
                'cutoff_date' => date('Y-m-d', strtotime("-{$daysToKeep} days"))
            ]));

            return $response->withHeader('Content-Type', 'application/json');
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => 'CLEANUP_FAILED',
                'message' => $e->getMessage()
            ]));
            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }

    /**
     * Get timeline versions statistics
     * GET /v1/provider/{provider_id}/timeline-versions/stats
     */
    public function getTimelineVersionsStats(Request $request, Response $response, array $args): Response
    {
        try {
            $stats = $this->slotService->getTimelineVersionsStats();

            $response->getBody()->write(json_encode([
                'success' => true,
                'data' => $stats
            ]));

            return $response->withHeader('Content-Type', 'application/json');
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => 'STATS_FAILED',
                'message' => $e->getMessage()
            ]));
            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }

    /**
     * Reset database to fresh state (DELETE ALL DATA)
     * POST /v1/provider/{provider_id}/reset-database
     * 
     * WARNING: This is a destructive operation that deletes all data
     * Requires confirmation in request body: {"confirm": "RESET_ALL_DATA"}
     */
    /**
     * 🔥 GLOBAL DATABASE RESET - Administrative operation
     * 
     * Resets entire database to fresh state, removing ALL data from ALL providers
     * This is a global administrative operation requiring Master API Key
     * 
     * ⚠️ WARNING: This will DELETE ALL DATA in the system!
     * 
     * Request body must contain: {"confirm": "RESET_ALL_DATA"}
     * Authentication: X-API-Key header with MASTER_API_KEY (not provider key)
     * 
     * @param Request $request HTTP request with confirmation
     * @param Response $response HTTP response
     * @param array $args Route arguments (none)
     * @return Response JSON with deleted counts and verification status
     */
    public function resetDatabase(Request $request, Response $response, array $args): Response
    {
        try {
            $body = json_decode($request->getBody()->getContents(), true);

            // Safety check: require explicit confirmation
            if (!isset($body['confirm']) || $body['confirm'] !== 'RESET_ALL_DATA') {
                $response->getBody()->write(json_encode([
                    'success' => false,
                    'error' => 'CONFIRMATION_REQUIRED',
                    'message' => 'You must provide {"confirm": "RESET_ALL_DATA"} to execute this destructive operation'
                ]));
                return $response->withHeader('Content-Type', 'application/json')->withStatus(400);
            }

            $result = $this->slotService->resetDatabaseToFresh();

            $response->getBody()->write(json_encode([
                'success' => true,
                'message' => $result['message'],
                'deleted' => $result['deleted'],
                'verified_empty' => $result['verified_empty'],
                'scope' => 'GLOBAL - All providers affected',
                'timestamp' => date('c')
            ]));

            return $response
                ->withHeader('Content-Type', 'application/json')
                ->withHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
                ->withHeader('Pragma', 'no-cache')
                ->withHeader('Expires', '0');
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => 'RESET_FAILED',
                'message' => $e->getMessage(),
                'scope' => 'GLOBAL - Operation incomplete'
            ]));
            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }
}
