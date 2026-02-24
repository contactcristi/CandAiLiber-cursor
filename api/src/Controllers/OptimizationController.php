<?php

namespace TimeSlotEngine\Controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use TimeSlotEngine\Services\OptimizationService;
use TimeSlotEngine\Services\TimestampService;

class OptimizationController
{
    private ?TimestampService $timestampService;

    public function __construct(
        private OptimizationService $optimizationService,
        ?TimestampService $timestampService = null
    ) {
        $this->timestampService = $timestampService;
    }

    // GET /v1/provider/{provider_id}/optimized-slots/{date}
    public function preview(Request $request, Response $response, array $args): Response
    {
        $providerId = $args['provider_id'] ?? '';
        $date = $args['date'] ?? '';
        $query = $request->getQueryParams();
        $mode = $query['mode'] ?? 'compact-only';
        $persist = false; // GET is preview-only
        $threshold = isset($query['threshold_round']) ? (int)$query['threshold_round'] : 5;

        if (!$this->isValidDate($date)) {
            return $this->errorResponse($response, 'Invalid date format. Use YYYY-MM-DD', 400);
        }

        $result = $this->optimizationService->optimizeUnified($providerId, $date, [
            'mode' => $mode,
            'persist' => $persist,
            'threshold_round' => $threshold,
            'operations' => []
        ]);

        return $this->successResponse($response, $result);
    }

    // POST /v1/provider/{provider_id}/optimized-slots/{date}
    public function optimize(Request $request, Response $response, array $args): Response
    {
        $providerId = $args['provider_id'] ?? '';
        $date = $args['date'] ?? '';
        if (!$this->isValidDate($date)) {
            return $this->errorResponse($response, 'Invalid date format. Use YYYY-MM-DD', 400);
        }

        $query = $request->getQueryParams();
        $mode = $query['mode'] ?? 'auto';
        $persist = filter_var($query['persist'] ?? '0', FILTER_VALIDATE_BOOLEAN);
        $threshold = isset($query['threshold_round']) ? (int)$query['threshold_round'] : 5;

        $bodyRaw = $request->getBody()->getContents();
        $body = $bodyRaw ? json_decode($bodyRaw, true) : [];
        $operations = $body['operations'] ?? [];

        $result = $this->optimizationService->optimizeUnified($providerId, $date, [
            'mode' => $mode,
            'persist' => $persist,
            'threshold_round' => $threshold,
            'operations' => $operations
        ]);

        // Update timestamp for polling detection when changes are persisted
        if ($persist && $this->timestampService !== null) {
            $this->timestampService->touch($providerId);
        }

        return $this->successResponse($response, $result);
    }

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

    private function isValidDate(string $date): bool
    {
        $d = \DateTime::createFromFormat('Y-m-d', $date);
        return $d && $d->format('Y-m-d') === $date;
    }
}
