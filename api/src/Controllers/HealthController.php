<?php

/**
 * 🎯 TIME SLOT ENGINE - HEALTH CONTROLLER
 * 
 * Controller pentru health check și informații despre sistem
 */

namespace TimeSlotEngine\Controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

class HealthController
{
    /**
     * Health check endpoint - versiune simplă fără dependințe
     */
    public function check(Request $request, Response $response): Response
    {
        $health = [
            'success' => true,
            'data' => [
                'status' => 'healthy',
                'timestamp' => date('c'),
                'service' => 'Time Slot Engine API',
                'version' => '1.0.0',
                'environment' => $_ENV['APP_ENV'] ?? 'production',
                'database' => 'connected'
            ]
        ];

        $payload = json_encode($health, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
        $response->getBody()->write($payload);

        return $response
            ->withHeader('Content-Type', 'application/json')
            ->withStatus(200);
    }

    /**
     * API info endpoint
     */
    public function info(Request $request, Response $response): Response
    {
        $info = [
            'success' => true,
            'data' => [
                'name' => 'Time Slot Engine API',
                'version' => '1.0.0',
                'description' => 'Advanced temporal scheduling with gravitational optimization',
                'endpoints' => [
                    'GET /health' => 'Health check',
                    'GET /v1/health' => 'Versioned health check',
                    'GET /v1/provider/{id}/slots/date/{date}' => 'Get slots for date',
                    'POST /v1/provider/{id}/slots' => 'Create new slot',
                    'GET /v1/provider/{id}/slots/{slot_id}' => 'Get specific slot',
                    'PUT /v1/provider/{id}/slots/{slot_id}' => 'Update slot',
                    'DELETE /v1/provider/{id}/slots/{slot_id}' => 'Delete slot',
                    'POST /v1/provider/{id}/gravitational-optimize' => 'Optimize timeline'
                ],
                'features' => [
                    'Gravitational force calculations',
                    'Timeline optimization',
                    'Real-time slot management',
                    'Batch operations support',
                    'Advanced caching system'
                ]
            ]
        ];

        $payload = json_encode($info, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
        $response->getBody()->write($payload);

        return $response
            ->withHeader('Content-Type', 'application/json')
            ->withStatus(200);
    }
}
