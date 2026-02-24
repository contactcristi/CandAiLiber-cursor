<?php

/**
 * 🎯 TIME SLOT ENGINE - GRAVITY CONTROLLER
 * 
 * Controller pentru operațiunile gravitaționale și optimizarea timeline-ului
 */

namespace TimeSlotEngine\Controllers;

use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use TimeSlotEngine\Services\SlotService;
use TimeSlotEngine\Services\GravitationalEngine;

class GravityController
{
    private SlotService $slotService;
    private GravitationalEngine $gravityEngine;

    public function __construct(SlotService $slotService, GravitationalEngine $gravityEngine)
    {
        $this->slotService = $slotService;
        $this->gravityEngine = $gravityEngine;
    }

    /**
     * Optimize timeline using gravitational forces
     * POST /v1/provider/{provider_id}/gravitational-optimize
     */
    public function optimize(Request $request, Response $response, array $args): Response
    {
        try {
            $providerId = $args['provider_id'] ?? '';
            $body = json_decode($request->getBody()->getContents(), true);

            if (empty($providerId)) {
                return $this->errorResponse($response, 'Provider ID is required', 400);
            }

            $date = $body['date'] ?? date('Y-m-d');

            if (!$this->isValidDate($date)) {
                return $this->errorResponse($response, 'Invalid date format. Use YYYY-MM-DD', 400);
            }

            $optimizedSlots = $this->slotService->optimizeTimeline($providerId, $date);

            return $this->successResponse($response, [
                'provider_id' => $providerId,
                'date' => $date,
                'optimized_slots' => $optimizedSlots,
                'count' => count($optimizedSlots),
                'optimization_applied' => true
            ]);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Get gravity metrics for a date
     * GET /v1/provider/{provider_id}/gravity-metrics/{date}
     */
    public function getMetrics(Request $request, Response $response, array $args): Response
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

            if (empty($slots)) {
                return $this->successResponse($response, [
                    'provider_id' => $providerId,
                    'date' => $date,
                    'metrics' => [
                        'total_slots' => 0,
                        'efficiency_score' => 0,
                        'gravity_balance' => 0,
                        'suggestions' => []
                    ]
                ]);
            }

            // Calculate gravitational forces
            $forces = $this->gravityEngine->calculateForces($slots);

            // Get optimization suggestions
            $suggestions = $this->gravityEngine->getSuggestions($slots);

            // Calculate metrics
            $metrics = $this->calculateTimelineMetrics($slots, $forces);
            $metrics['suggestions'] = $suggestions;

            return $this->successResponse($response, [
                'provider_id' => $providerId,
                'date' => $date,
                'metrics' => $metrics,
                'forces' => $forces
            ]);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Calculate gravitational forces for timeline
     * POST /v1/gravity/calculate
     */
    public function calculateForces(Request $request, Response $response): Response
    {
        try {
            $body = json_decode($request->getBody()->getContents(), true);

            if (!isset($body['slots']) || !is_array($body['slots'])) {
                return $this->errorResponse($response, 'slots array is required', 400);
            }

            $slots = $body['slots'];
            $forces = $this->gravityEngine->calculateForces($slots);

            return $this->successResponse($response, [
                'slots' => $slots,
                'forces' => $forces,
                'calculation_timestamp' => date('c')
            ]);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Get optimization suggestions
     * POST /v1/gravity/suggest
     */
    public function getSuggestions(Request $request, Response $response): Response
    {
        try {
            $body = json_decode($request->getBody()->getContents(), true);

            if (!isset($body['slots']) || !is_array($body['slots'])) {
                return $this->errorResponse($response, 'slots array is required', 400);
            }

            $slots = $body['slots'];
            $suggestions = $this->gravityEngine->getSuggestions($slots);

            // Group suggestions by priority
            $groupedSuggestions = [
                'high' => array_filter($suggestions, fn($s) => $s['priority'] === 'high'),
                'medium' => array_filter($suggestions, fn($s) => $s['priority'] === 'medium'),
                'low' => array_filter($suggestions, fn($s) => $s['priority'] === 'low')
            ];

            return $this->successResponse($response, [
                'slots_analyzed' => count($slots),
                'total_suggestions' => count($suggestions),
                'suggestions' => $suggestions,
                'grouped_suggestions' => $groupedSuggestions,
                'analysis_timestamp' => date('c')
            ]);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Validate timeline configuration
     * POST /v1/gravity/validate
     */
    public function validateTimeline(Request $request, Response $response): Response
    {
        try {
            $body = json_decode($request->getBody()->getContents(), true);

            if (!isset($body['slots']) || !is_array($body['slots'])) {
                return $this->errorResponse($response, 'slots array is required', 400);
            }

            $slots = $body['slots'];
            $validation = $this->validateTimelineStructure($slots);

            return $this->successResponse($response, [
                'slots_validated' => count($slots),
                'validation' => $validation,
                'is_valid' => $validation['is_valid'],
                'validation_timestamp' => date('c')
            ]);
        } catch (\Exception $e) {
            return $this->errorResponse($response, $e->getMessage(), 500);
        }
    }

    /**
     * Calculate comprehensive timeline metrics
     */
    private function calculateTimelineMetrics(array $slots, array $forces): array
    {
        if (empty($slots)) {
            return [
                'total_slots' => 0,
                'efficiency_score' => 0,
                'gravity_balance' => 0,
                'stability_index' => 0,
                'fluidity_score' => 0
            ];
        }

        // Basic metrics
        $totalSlots = count($slots);
        $bookingSlots = array_filter($slots, fn($s) => $s['slot_type'] === 'BOOKING');
        $fixedSlots = array_filter($slots, fn($s) => $s['slot_type'] === 'FIXED');
        $bufferSlots = array_filter($slots, fn($s) => $s['slot_type'] === 'BUFFER');

        // Time coverage analysis
        $timeMetrics = $this->calculateTimeCoverage($slots);

        // Gravitational balance (average net force)
        $totalNetForce = 0;
        foreach ($forces as $force) {
            $totalNetForce += abs($force['net_force'] ?? 0);
        }
        $gravityBalance = $totalSlots > 0 ? (1 - min(1, $totalNetForce / $totalSlots)) * 100 : 0;

        // Stability index (percentage of fixed/immovable slots)
        $immovableSlots = count($fixedSlots) + count(array_filter($slots, fn($s) => !($s['can_move'] ?? true)));
        $stabilityIndex = $totalSlots > 0 ? ($immovableSlots / $totalSlots) * 100 : 0;

        // Fluidity score (how easy it is to make changes)
        $movableSlots = count(array_filter($slots, fn($s) => ($s['can_move'] ?? true)));
        $fluidityScore = $totalSlots > 0 ? ($movableSlots / $totalSlots) * 100 : 0;

        // Efficiency score (composite metric)
        $efficiencyScore = ($timeMetrics['utilization'] + $gravityBalance + $fluidityScore) / 3;

        return [
            'total_slots' => $totalSlots,
            'slot_types' => [
                'booking' => count($bookingSlots),
                'fixed' => count($fixedSlots),
                'buffer' => count($bufferSlots),
                'pause' => count(array_filter($slots, fn($s) => $s['slot_type'] === 'PAUSE'))
            ],
            'time_coverage' => $timeMetrics,
            'efficiency_score' => round($efficiencyScore, 2),
            'gravity_balance' => round($gravityBalance, 2),
            'stability_index' => round($stabilityIndex, 2),
            'fluidity_score' => round($fluidityScore, 2),
            'forces_summary' => [
                'total_slots_with_forces' => count($forces),
                'average_net_force' => $totalSlots > 0 ? round($totalNetForce / $totalSlots, 4) : 0,
                'high_force_slots' => count(array_filter($forces, fn($f) => abs($f['net_force'] ?? 0) > 1))
            ]
        ];
    }

    /**
     * Calculate time coverage metrics
     */
    private function calculateTimeCoverage(array $slots): array
    {
        if (empty($slots)) {
            return [
                'total_minutes' => 0,
                'productive_minutes' => 0,
                'buffer_minutes' => 0,
                'gap_minutes' => 0,
                'utilization' => 0
            ];
        }

        // Sort slots by start time
        usort($slots, fn($a, $b) => strcmp($a['start_time'], $b['start_time']));

        $firstSlot = reset($slots);
        $lastSlot = end($slots);

        $dayStart = strtotime($firstSlot['slot_date'] . ' ' . $firstSlot['start_time']);
        $lastSlotEnd = strtotime($lastSlot['slot_date'] . ' ' . $lastSlot['start_time']) + ($lastSlot['duration_minutes'] * 60);

        $totalMinutes = ($lastSlotEnd - $dayStart) / 60;

        $productiveMinutes = 0;
        $bufferMinutes = 0;

        foreach ($slots as $slot) {
            if ($slot['slot_type'] === 'BOOKING') {
                $productiveMinutes += $slot['duration_minutes'];
            } elseif ($slot['slot_type'] === 'BUFFER') {
                $bufferMinutes += $slot['duration_minutes'];
            }
        }

        $gapMinutes = $totalMinutes - $productiveMinutes - $bufferMinutes;
        $utilization = $totalMinutes > 0 ? ($productiveMinutes / $totalMinutes) * 100 : 0;

        return [
            'total_minutes' => round($totalMinutes),
            'productive_minutes' => $productiveMinutes,
            'buffer_minutes' => $bufferMinutes,
            'gap_minutes' => max(0, round($gapMinutes)),
            'utilization' => round($utilization, 2)
        ];
    }

    /**
     * Validate timeline structure
     */
    private function validateTimelineStructure(array $slots): array
    {
        $validation = [
            'is_valid' => true,
            'errors' => [],
            'warnings' => [],
            'info' => []
        ];

        if (empty($slots)) {
            $validation['info'][] = 'Timeline is empty';
            return $validation;
        }

        // Check for overlaps
        for ($i = 0; $i < count($slots); $i++) {
            for ($j = $i + 1; $j < count($slots); $j++) {
                if ($this->slotsOverlap($slots[$i], $slots[$j])) {
                    $validation['is_valid'] = false;
                    $validation['errors'][] = "Slots overlap: {$slots[$i]['id']} and {$slots[$j]['id']}";
                }
            }
        }

        // Check for negative durations
        foreach ($slots as $slot) {
            if (($slot['duration_minutes'] ?? 0) <= 0) {
                $validation['is_valid'] = false;
                $validation['errors'][] = "Invalid duration for slot: {$slot['id']}";
            }
        }

        // Check for missing required fields
        $requiredFields = ['id', 'start_time', 'duration_minutes', 'slot_type'];
        foreach ($slots as $slot) {
            foreach ($requiredFields as $field) {
                if (!isset($slot[$field])) {
                    $validation['is_valid'] = false;
                    $slotId = isset($slot['id']) ? $slot['id'] : 'unknown';
                    $validation['errors'][] = "Missing required field '{$field}' in slot: {$slotId}";
                }
            }
        }

        // Warnings for potential issues
        $longGaps = $this->findLongGaps($slots);
        foreach ($longGaps as $gap) {
            $validation['warnings'][] = "Long gap detected: {$gap['duration']} minutes between slots";
        }

        return $validation;
    }

    /**
     * Check if two slots overlap
     */
    private function slotsOverlap(array $slot1, array $slot2): bool
    {
        if (($slot1['slot_date'] ?? '') !== ($slot2['slot_date'] ?? '')) {
            return false;
        }

        $start1 = strtotime($slot1['slot_date'] . ' ' . $slot1['start_time']);
        $end1 = $start1 + (($slot1['duration_minutes'] ?? 0) * 60);
        $start2 = strtotime($slot2['slot_date'] . ' ' . $slot2['start_time']);
        $end2 = $start2 + (($slot2['duration_minutes'] ?? 0) * 60);

        return ($start1 < $end2) && ($end1 > $start2);
    }

    /**
     * Find long gaps between slots
     */
    private function findLongGaps(array $slots): array
    {
        $gaps = [];
        $sortedSlots = $slots;
        usort($sortedSlots, fn($a, $b) => strcmp($a['start_time'], $b['start_time']));

        for ($i = 0; $i < count($sortedSlots) - 1; $i++) {
            $current = $sortedSlots[$i];
            $next = $sortedSlots[$i + 1];

            $currentEnd = strtotime($current['slot_date'] . ' ' . $current['start_time']) + ($current['duration_minutes'] * 60);
            $nextStart = strtotime($next['slot_date'] . ' ' . $next['start_time']);
            $gapMinutes = ($nextStart - $currentEnd) / 60;

            if ($gapMinutes > 30) { // Gaps longer than 30 minutes
                $gaps[] = [
                    'duration' => $gapMinutes,
                    'between' => [$current['id'], $next['id']]
                ];
            }
        }

        return $gaps;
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
}
