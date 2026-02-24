<?php

/**
 * 🎯 TIME SLOT ENGINE - GRAVITATIONAL ENGINE
 * 
 * Implementează algoritmul gravitațional pentru optimizarea sloturilor temporale
 */

namespace TimeSlotEngine\Services;

use TimeSlotEngine\Models\TimeSlot;
use Psr\Log\LoggerInterface;

class GravitationalEngine
{
    private LoggerInterface $logger;
    private array $config;

    public function __construct(LoggerInterface $logger, array $config = [])
    {
        $this->logger = $logger;
        $this->config = array_merge([
            'enabled' => true,
            'force_multiplier' => 1.0,
            'max_iterations' => 50,
            'convergence_threshold' => 0.01,
            'buffer_min_minutes' => 5,
            'buffer_default_minutes' => 10,
            'attraction_decay' => 0.8
        ], $config);
    }

    /**
     * Optimize timeline using gravitational forces
     */
    public function optimizeTimeline(array $slots): array
    {
        if (!$this->config['enabled'] || empty($slots)) {
            return $slots;
        }

        $this->logger->info('Starting gravitational optimization', [
            'slot_count' => count($slots),
            'config' => $this->config
        ]);

        // Convert to TimeSlot objects if needed
        $timeSlots = $this->normalizeSlots($slots);

        // Sort by start time
        usort($timeSlots, fn($a, $b) => strcmp($a->getStartTime(), $b->getStartTime()));

        // Apply gravitational forces iteratively
        $optimizedSlots = $this->applyGravitationalForces($timeSlots);

        $this->logger->info('Gravitational optimization completed', [
            'original_count' => count($slots),
            'optimized_count' => count($optimizedSlots)
        ]);

        return $optimizedSlots;
    }

    /**
     * Calculate gravitational forces for a timeline
     */
    public function calculateForces(array $slots): array
    {
        $timeSlots = $this->normalizeSlots($slots);
        $forces = [];

        foreach ($timeSlots as $i => $slot) {
            $forces[$slot->getId()] = $this->calculateSlotForces($slot, $timeSlots, $i);
        }

        return $forces;
    }

    /**
     * Get optimization suggestions without applying them
     */
    public function getSuggestions(array $slots): array
    {
        $timeSlots = $this->normalizeSlots($slots);
        $suggestions = [];

        // Detect overlaps
        $overlaps = $this->detectOverlaps($timeSlots);
        foreach ($overlaps as $overlap) {
            $suggestions[] = [
                'type' => 'resolve_overlap',
                'priority' => 'high',
                'slots' => [$overlap['slot1']->getId(), $overlap['slot2']->getId()],
                'message' => 'Two slots are overlapping',
                'suggested_action' => 'move_or_resize'
            ];
        }

        // Detect inefficient gaps
        $gaps = $this->detectInefficiencies($timeSlots);
        foreach ($gaps as $gap) {
            $suggestions[] = [
                'type' => 'optimize_gap',
                'priority' => 'medium',
                'gap_minutes' => $gap['duration'],
                'between_slots' => [$gap['before']->getId(), $gap['after']->getId()],
                'message' => "Gap of {$gap['duration']} minutes can be optimized",
                'suggested_action' => 'compact'
            ];
        }

        // Detect mergeable slots
        $mergeables = $this->detectMergeableSlots($timeSlots);
        foreach ($mergeables as $mergeable) {
            $suggestions[] = [
                'type' => 'merge_slots',
                'priority' => 'low',
                'slots' => [$mergeable['slot1']->getId(), $mergeable['slot2']->getId()],
                'message' => 'Adjacent slots can be merged',
                'suggested_action' => 'merge'
            ];
        }

        return $suggestions;
    }

    /**
     * Apply gravitational forces iteratively
     */
    private function applyGravitationalForces(array $slots): array
    {
        $currentSlots = $slots;
        $iteration = 0;
        $maxIterations = $this->config['max_iterations'];
        $threshold = $this->config['convergence_threshold'];

        while ($iteration < $maxIterations) {
            $newPositions = $this->calculateNewPositions($currentSlots);
            $totalMovement = $this->calculateTotalMovement($currentSlots, $newPositions);

            $this->logger->debug("Gravity iteration {$iteration}", [
                'total_movement' => $totalMovement,
                'threshold' => $threshold
            ]);

            // Apply new positions
            $currentSlots = $this->applyNewPositions($currentSlots, $newPositions);

            // Check convergence
            if ($totalMovement < $threshold) {
                $this->logger->info("Gravitational convergence reached", [
                    'iterations' => $iteration + 1,
                    'final_movement' => $totalMovement
                ]);
                break;
            }

            $iteration++;
        }

        // Ensure no overlaps in final result
        return $this->resolveOverlaps($currentSlots);
    }

    /**
     * Calculate new positions based on gravitational forces
     */
    private function calculateNewPositions(array $slots): array
    {
        $newPositions = [];

        foreach ($slots as $i => $slot) {
            if (!$slot->canMove() || $slot->getSlotType() === TimeSlot::TYPE_FIXED) {
                $newPositions[$slot->getId()] = $slot->getStartTime();
                continue;
            }

            $forces = $this->calculateSlotForces($slot, $slots, $i);
            $newTime = $this->applyForcesToPosition($slot, $forces);
            $newPositions[$slot->getId()] = $newTime;
        }

        return $newPositions;
    }

    /**
     * Calculate gravitational forces for a specific slot
     */
    private function calculateSlotForces(TimeSlot $slot, array $allSlots, int $currentIndex): array
    {
        $forces = [
            'attraction' => 0,
            'repulsion' => 0,
            'net_force' => 0,
            'direction' => 'none'
        ];

        $slotStart = strtotime($slot->getSlotDate() . ' ' . $slot->getStartTime());

        foreach ($allSlots as $i => $otherSlot) {
            if ($i === $currentIndex) {
                continue;
            }

            $otherStart = strtotime($otherSlot->getSlotDate() . ' ' . $otherSlot->getStartTime());
            $distance = abs($slotStart - $otherStart) / 60.0; // Distance in minutes (explicit float)

            if ($distance === 0.0) {
                continue; // Avoid division by zero
            }

            // Calculate force based on slot types and priorities
            $force = $this->calculateForceBetweenSlots($slot, $otherSlot, $distance);

            if ($force > 0) {
                $forces['attraction'] += $force;
            } else {
                $forces['repulsion'] += abs($force);
            }
        }

        $forces['net_force'] = $forces['attraction'] - $forces['repulsion'];
        $forces['direction'] = $forces['net_force'] > 0 ? 'towards_center' : 'away_from_center';

        return $forces;
    }

    /**
     * Calculate force between two slots
     */
    private function calculateForceBetweenSlots(TimeSlot $slot1, TimeSlot $slot2, float $distance): float
    {
        $forceMultiplier = $this->config['force_multiplier'];
        $decayRate = $this->config['attraction_decay'];

        // Base force calculation (inverse square law)
        $baseForce = ($slot1->getGravityWeight() * $slot2->getGravityWeight()) / ($distance * $distance);

        // Modify force based on slot types
        $typeModifier = $this->getTypeInteractionModifier($slot1->getSlotType(), $slot2->getSlotType());

        // Modify force based on priorities  
        $priorityModifier = $this->getPriorityModifier($slot1->getPriority(), $slot2->getPriority());

        // Apply decay over distance
        $decayedForce = $baseForce * pow($decayRate, $distance / 60.0); // Decay per hour (explicit float)

        return $decayedForce * $typeModifier * $priorityModifier * $forceMultiplier;
    }

    /**
     * Get interaction modifier based on slot types
     */
    private function getTypeInteractionModifier(string $type1, string $type2): float
    {
        $interactions = [
            TimeSlot::TYPE_BOOKING => [
                TimeSlot::TYPE_BOOKING => 1.0,   // Booking slots attract each other
                TimeSlot::TYPE_BUFFER => 0.5,    // Weak attraction to buffers
                TimeSlot::TYPE_PAUSE => -0.3,    // Slight repulsion from pauses
                TimeSlot::TYPE_FIXED => 0.0      // No interaction with fixed
            ],
            TimeSlot::TYPE_BUFFER => [
                TimeSlot::TYPE_BOOKING => 0.5,   // Weak attraction to bookings
                TimeSlot::TYPE_BUFFER => -0.2,   // Buffer slots repel each other
                TimeSlot::TYPE_PAUSE => -0.1,    // Slight repulsion from pauses
                TimeSlot::TYPE_FIXED => 0.0      // No interaction with fixed
            ],
            TimeSlot::TYPE_PAUSE => [
                TimeSlot::TYPE_BOOKING => -0.3,  // Slight repulsion from bookings
                TimeSlot::TYPE_BUFFER => -0.1,   // Slight repulsion from buffers
                TimeSlot::TYPE_PAUSE => -0.5,    // Pause slots repel each other
                TimeSlot::TYPE_FIXED => 0.0      // No interaction with fixed
            ],
            TimeSlot::TYPE_FIXED => [
                TimeSlot::TYPE_BOOKING => 0.0,   // Fixed slots don't interact
                TimeSlot::TYPE_BUFFER => 0.0,    // Fixed slots don't interact
                TimeSlot::TYPE_PAUSE => 0.0,     // Fixed slots don't interact
                TimeSlot::TYPE_FIXED => 0.0      // Fixed slots don't interact
            ]
        ];

        return $interactions[$type1][$type2] ?? 0.0;
    }

    /**
     * Get priority-based force modifier
     */
    private function getPriorityModifier(int $priority1, int $priority2): float
    {
        // Higher priority slots have stronger gravitational influence
        $avgPriority = ($priority1 + $priority2) / 2.0; // Explicit float division
        return 0.5 + ($avgPriority / 10.0) * 0.5; // Range: 0.55 - 1.0 (explicit float)
    }

    /**
     * Apply forces to calculate new position
     */
    private function applyForcesToPosition(TimeSlot $slot, array $forces): string
    {
        $currentTime = strtotime($slot->getSlotDate() . ' ' . $slot->getStartTime());
        $netForce = $forces['net_force'];

        // Convert force to time movement (minutes)
        $movementMinutes = $netForce * 10; // Scaling factor

        // Apply movement
        $newTime = $currentTime + (int)($movementMinutes * 60); // Explicit int conversion

        // Ensure time stays within reasonable bounds (6 AM - 10 PM)
        $minTime = strtotime($slot->getSlotDate() . ' 06:00:00');
        $maxTime = strtotime($slot->getSlotDate() . ' 22:00:00');

        $newTime = max($minTime, min($maxTime, $newTime));

        return date('H:i:s', $newTime);
    }

    /**
     * Calculate total movement between iterations
     */
    private function calculateTotalMovement(array $oldSlots, array $newPositions): float
    {
        $totalMovement = 0;

        foreach ($oldSlots as $slot) {
            $oldTime = strtotime($slot->getSlotDate() . ' ' . $slot->getStartTime());
            $newTime = strtotime($slot->getSlotDate() . ' ' . $newPositions[$slot->getId()]);
            $movement = abs($newTime - $oldTime) / 60.0; // Movement in minutes (explicit float)
            $totalMovement += $movement;
        }

        return $totalMovement;
    }

    /**
     * Apply new positions to slots
     */
    private function applyNewPositions(array $slots, array $newPositions): array
    {
        foreach ($slots as $slot) {
            if (isset($newPositions[$slot->getId()])) {
                $slot->setStartTime($newPositions[$slot->getId()]);
            }
        }

        return $slots;
    }

    /**
     * Detect overlapping slots
     */
    private function detectOverlaps(array $slots): array
    {
        $overlaps = [];

        for ($i = 0; $i < count($slots); $i++) {
            for ($j = $i + 1; $j < count($slots); $j++) {
                if ($slots[$i]->overlapsWith($slots[$j])) {
                    $overlaps[] = [
                        'slot1' => $slots[$i],
                        'slot2' => $slots[$j]
                    ];
                }
            }
        }

        return $overlaps;
    }

    /**
     * Detect inefficient gaps between slots
     */
    private function detectInefficiencies(array $slots): array
    {
        $gaps = [];
        $sortedSlots = $slots;
        usort($sortedSlots, fn($a, $b) => strcmp($a->getStartTime(), $b->getStartTime()));

        for ($i = 0; $i < count($sortedSlots) - 1; $i++) {
            $current = $sortedSlots[$i];
            $next = $sortedSlots[$i + 1];

            $currentEnd = strtotime($current->getEndDateTime());
            $nextStart = strtotime($next->getStartDateTime());
            $gapMinutes = ($nextStart - $currentEnd) / 60.0; // Explicit float division

            // Consider gaps larger than default buffer but smaller than 30 minutes as inefficient
            if ($gapMinutes > $this->config['buffer_default_minutes'] && $gapMinutes < 30) {
                $gaps[] = [
                    'duration' => $gapMinutes,
                    'before' => $current,
                    'after' => $next
                ];
            }
        }

        return $gaps;
    }

    /**
     * Detect slots that can be merged
     */
    private function detectMergeableSlots(array $slots): array
    {
        $mergeables = [];

        for ($i = 0; $i < count($slots); $i++) {
            for ($j = $i + 1; $j < count($slots); $j++) {
                if ($slots[$i]->canMergeWith($slots[$j])) {
                    $mergeables[] = [
                        'slot1' => $slots[$i],
                        'slot2' => $slots[$j]
                    ];
                }
            }
        }

        return $mergeables;
    }

    /**
     * Resolve overlaps in final result
     */
    private function resolveOverlaps(array $slots): array
    {
        $resolved = $slots;
        $overlaps = $this->detectOverlaps($resolved);

        foreach ($overlaps as $overlap) {
            $slot1 = $overlap['slot1'];
            $slot2 = $overlap['slot2'];

            // Move the lower priority slot
            if ($slot1->getPriority() > $slot2->getPriority() && $slot2->canMove()) {
                $newStartTime = $slot1->getEndTime();
                $slot2->setStartTime($newStartTime);
            } elseif ($slot1->canMove()) {
                $newStartTime = $slot2->getEndTime();
                $slot1->setStartTime($newStartTime);
            }
        }

        return $resolved;
    }

    /**
     * Normalize slots to TimeSlot objects
     */
    private function normalizeSlots(array $slots): array
    {
        return array_map(function ($slot) {
            return $slot instanceof TimeSlot ? $slot : new TimeSlot($slot);
        }, $slots);
    }
}
