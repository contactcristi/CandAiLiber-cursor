<?php

namespace TimeSlotEngine\Controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use TimeSlotEngine\Services\AvailabilityService;
use TimeSlotEngine\Services\SlotService;

/**
 * 🎯 AVAILABILITY CONTROLLER
 * 
 * Gestionează interogările pentru disponibilitatea provider-ilor în timp real
 * Services are injected from DI container (no manual instantiation)
 */
class AvailabilityController
{
    private AvailabilityService $availabilityService;
    private SlotService $slotService;

    public function __construct(
        AvailabilityService $availabilityService,
        SlotService $slotService
    ) {
        $this->availabilityService = $availabilityService;
        $this->slotService = $slotService;
    }

    /**
     * Verifică dacă un provider este disponibil ACUM
     * GET /v1/provider/{provider_id}/availability/now
     */
    public function checkCurrentAvailability(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'];
            $params = $request->getQueryParams();

            // Get business hours from parameters or use defaults
            $startHour = (int)($params['start_hour'] ?? 0);
            $endHour = (int)($params['end_hour'] ?? 24);

            $availability = $this->availabilityService->isAvailableNow($providerId, $startHour, $endHour);

            $response->getBody()->write(json_encode([
                'success' => true,
                'data' => $availability,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(200);
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => $e->getMessage(),
                'status' => 500,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }

    /**
     * Găsește următorul moment disponibil pentru un provider
     * GET /v1/provider/{provider_id}/availability/next?duration=60&from=now
     */
    public function getNextAvailableSlot(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'];
            $queryParams = $request->getQueryParams();

            $duration = (int)($queryParams['duration'] ?? 60);
            // Keep track whether caller provided 'from' explicitly: null == not provided
            $fromTime = array_key_exists('from', $queryParams) ? $queryParams['from'] : null;
            $date = $queryParams['date'] ?? date('Y-m-d');

            // Get business hours from parameters or use defaults
            $startHour = (int)($queryParams['start_hour'] ?? 0);
            $endHour = (int)($queryParams['end_hour'] ?? 24);

            $nextAvailable = $this->availabilityService->getNextAvailableSlot(
                $providerId,
                $duration,
                $fromTime,
                $date,
                $startHour,
                $endHour
            );

            $response->getBody()->write(json_encode([
                'success' => true,
                'data' => $nextAvailable,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(200);
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => $e->getMessage(),
                'status' => 500,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }

    /**
     * Găsește toate sloturile disponibile într-o fereastră temporală
     * GET /v1/provider/{provider_id}/availability/window?from=now&hours=8&min_duration=30
     */
    public function getAvailabilityWindow(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'];
            $queryParams = $request->getQueryParams();

            $fromTime = array_key_exists('from', $queryParams) ? $queryParams['from'] : null;
            $hours = (int)($queryParams['hours'] ?? 8);
            $minDuration = (int)($queryParams['min_duration'] ?? 30);
            $date = $queryParams['date'] ?? date('Y-m-d');
            $duration = (int)($queryParams['duration'] ?? 60);

            // Get business hours from parameters or use defaults
            $startHour = (int)($queryParams['start_hour'] ?? 0);
            $endHour = (int)($queryParams['end_hour'] ?? 24);

            $availabilityWindow = $this->availabilityService->getAvailabilityWindow(
                $providerId,
                $fromTime,
                $hours,
                $minDuration,
                $date,
                $startHour,
                $endHour
            );

            $response->getBody()->write(json_encode([
                'success' => true,
                'data' => $availabilityWindow,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(200);
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => $e->getMessage(),
                'status' => 500,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }

    /**
     * Calculează timpul rămas până la următorul slot liber
     * GET /v1/provider/{provider_id}/availability/countdown?duration=60
     */
    public function getCountdownToNextFree(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'];
            $queryParams = $request->getQueryParams();

            $duration = (int)($queryParams['duration'] ?? 60);

            // Get business hours from parameters or use defaults
            $startHour = (int)($queryParams['start_hour'] ?? 0);
            $endHour = (int)($queryParams['end_hour'] ?? 24);

            $countdown = $this->availabilityService->getCountdownToNextFree($providerId, $duration, $startHour, $endHour);

            $response->getBody()->write(json_encode([
                'success' => true,
                'data' => $countdown,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(200);
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => $e->getMessage(),
                'status' => 500,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }

    /**
     * Sugerează cel mai bun moment pentru a programa un slot
     * GET /v1/provider/{provider_id}/availability/suggest?duration=60&priority=high
     */
    public function suggestOptimalTime(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'];
            $queryParams = $request->getQueryParams();

            $duration = (int)($queryParams['duration'] ?? 60);
            $priority = $queryParams['priority'] ?? 'medium';
            $date = $queryParams['date'] ?? date('Y-m-d');

            // Get business hours from parameters or use defaults
            $startHour = (int)($queryParams['start_hour'] ?? 0);
            $endHour = (int)($queryParams['end_hour'] ?? 24);

            $suggestion = $this->availabilityService->suggestOptimalTime(
                $providerId,
                $duration,
                $priority,
                $date,
                $startHour,
                $endHour
            );

            $response->getBody()->write(json_encode([
                'success' => true,
                'data' => $suggestion,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(200);
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => $e->getMessage(),
                'status' => 500,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }

    /**
     * Return segmented starts and continuous ranges for available windows
     * GET /v1/provider/{provider_id}/availability/segments?date=2025-12-04&from=now&hours=24&min_duration=60
     */
    public function getAvailabilitySegments(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'];
            $queryParams = $request->getQueryParams();

            $fromTime = $queryParams['from'] ?? 'now';
            $hours = (int)($queryParams['hours'] ?? 8);
            $minDuration = (int)($queryParams['min_duration'] ?? 30);
            $date = $queryParams['date'] ?? date('Y-m-d');

            // business hours
            $startHour = (int)($queryParams['start_hour'] ?? 0);
            $endHour = (int)($queryParams['end_hour'] ?? 24);

            // New options for segmentation
            $stepMinutes = isset($queryParams['step_minutes']) ? (int)$queryParams['step_minutes'] : null;
            $maxResults = isset($queryParams['max_results']) ? (int)$queryParams['max_results'] : null;
            $stepAlignment = $queryParams['step_alignment'] ?? 'none';
            $maxTotalResults = isset($queryParams['max_total_results']) ? (int)$queryParams['max_total_results'] : null;

            $segments = $this->availabilityService->getAvailabilitySegments(
                $providerId,
                $fromTime,
                $hours,
                $minDuration,
                $date,
                $startHour,
                $endHour,
                $stepMinutes,
                $maxResults,
                $stepAlignment,
                $maxTotalResults
            );

            $response->getBody()->write(json_encode([
                'success' => true,
                'data' => $segments,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(200);
        } catch (\Exception $e) {
            $response->getBody()->write(json_encode([
                'success' => false,
                'error' => $e->getMessage(),
                'status' => 500,
                'timestamp' => date('c')
            ]));

            return $response->withHeader('Content-Type', 'application/json')->withStatus(500);
        }
    }
}
