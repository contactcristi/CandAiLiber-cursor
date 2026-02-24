<?php

/**
 * 🕐 TIMESTAMP CONTROLLER
 * 
 * Controller pentru verificarea schimbărilor (polling inteligent)
 */

namespace TimeSlotEngine\Controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use TimeSlotEngine\Services\TimestampService;

class TimestampController
{
    private ?TimestampService $timestampService;

    public function __construct(?TimestampService $timestampService = null)
    {
        $this->timestampService = $timestampService;
    }

    /**
     * Verifică dacă s-au produs schimbări pentru un provider
     * GET /v1/provider/{provider_id}/timestamp
     * Query params:
     *   - since: Unix timestamp de la care să verifice
     * 
     * Răspuns pentru consistență cu alte endpoint-uri:
     * { "success": true, "data": { "changed": true/false, "timestamp": 1733225400 }}
     */
    public function checkChanges(Request $request, Response $response, array $args): Response
    {
        $providerId = $args['provider_id'] ?? '';

        if (empty($providerId)) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'Provider ID is required'
            ], 400);
        }

        // Dacă TimestampService nu e disponibil, returnăm că nu sunt schimbări
        if ($this->timestampService === null) {
            return $this->jsonResponse($response, [
                'success' => true,
                'data' => [
                    'changed' => false,
                    'timestamp' => time(),
                    'note' => 'TimestampService not available'
                ]
            ]);
        }

        $queryParams = $request->getQueryParams();
        $since = isset($queryParams['since']) ? (int)$queryParams['since'] : 0;

        $result = $this->timestampService->hasChanged($providerId, $since);

        return $this->jsonResponse($response, [
            'success' => true,
            'data' => [
                'changed' => $result['changed'],
                'timestamp' => $result['lastModified']
            ]
        ]);
    }

    /**
     * Obține timestamp-ul ultimei modificări
     * GET /v1/provider/{provider_id}/last-modified
     */
    public function getLastModified(Request $request, Response $response, array $args): Response
    {
        $providerId = $args['provider_id'] ?? '';

        if (empty($providerId)) {
            return $this->jsonResponse($response, [
                'error' => 'Provider ID is required'
            ], 400);
        }

        $lastModified = $this->timestampService->getLastModified($providerId);

        return $this->jsonResponse($response, [
            'lastModified' => $lastModified
        ]);
    }

    /**
     * Actualizează timestamp-ul pentru a notifica alte taburi despre schimbări
     * POST /v1/provider/{provider_id}/timestamp/touch
     * 
     * Folosit pentru a semnala schimbări de setări (gravity on/off, etc.)
     * care nu implică modificări de sloturi dar trebuie propagate la alte taburi
     */
    public function touch(Request $request, Response $response, array $args): Response
    {
        $providerId = $args['provider_id'] ?? '';

        if (empty($providerId)) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'Provider ID is required'
            ], 400);
        }

        if ($this->timestampService === null) {
            return $this->jsonResponse($response, [
                'success' => false,
                'error' => 'TimestampService not available'
            ], 500);
        }

        $newTimestamp = $this->timestampService->touch($providerId);

        return $this->jsonResponse($response, [
            'success' => true,
            'data' => [
                'timestamp' => $newTimestamp,
                'message' => 'Timestamp updated successfully'
            ]
        ]);
    }

    private function jsonResponse(Response $response, array $data, int $status = 200): Response
    {
        $response->getBody()->write(json_encode($data));
        return $response
            ->withHeader('Content-Type', 'application/json')
            ->withStatus($status);
    }
}
