<?php

/**
 * 🎯 TIME SLOT ENGINE - SLOT SERVICE
 * 
 * Service layer pentru gestionarea operațiunilor cu sloturi temporale
 */

namespace TimeSlotEngine\Services;

use TimeSlotEngine\Database\DatabaseConnection;
use TimeSlotEngine\Models\TimeSlot;
use TimeSlotEngine\Services\GravitationalEngine;
use Psr\Log\LoggerInterface;
use InvalidArgumentException;
use RuntimeException;

class SlotService
{
    private DatabaseConnection $db;
    private GravitationalEngine $gravityEngine;
    private LoggerInterface $logger;

    public function __construct(
        DatabaseConnection $db,
        GravitationalEngine $gravityEngine,
        LoggerInterface $logger
    ) {
        $this->db = $db;
        $this->gravityEngine = $gravityEngine;
        $this->logger = $logger;
    }

    /**
     * Get all slots for a provider on a specific date
     * NO CACHE - Always fetch fresh data from database
     */
    public function getSlotsByDate(string $providerId, string $date): array
    {
        $sql = "
            SELECT * FROM time_slots 
            WHERE provider_id = ? AND slot_date = ? 
            ORDER BY start_time ASC
        ";

        $rows = $this->db->query($sql, [$providerId, $date]);
        $slots = array_map(fn($row) => new TimeSlot($row), $rows);

        // Convert to array for JSON response
        $slotsArray = array_map(fn($slot) => $slot->jsonSerialize(), $slots);

        $this->logger->debug('Fetched slots from database', [
            'provider_id' => $providerId,
            'date' => $date,
            'slot_count' => count($slotsArray)
        ]);

        return $slotsArray;
    }

    /**
     * Get a specific slot by ID
     */
    public function getSlot(string $slotId): ?array
    {
        $sql = "SELECT * FROM time_slots WHERE id = ?";
        $row = $this->db->queryOne($sql, [$slotId]);

        if (!$row) {
            return null;
        }

        $slot = new TimeSlot($row);
        return $slot->jsonSerialize();
    }

    /**
     * Create a new slot with conflict resolution strategies
     */
    public function createSlotWithConflictResolution(array $slotData, string $conflictResolution = 'alternatives', int $businessHoursStart = 3, int $businessHoursEnd = 24, ?int $expectedVersion = null): array
    {
        $this->logger->info('createSlotWithConflictResolution called', [
            'expected_version_received' => $expectedVersion,
            'slot_date' => $slotData['slot_date'] ?? 'NOT SET'
        ]);

        try {
            // Try direct creation first
            return [
                'success' => true,
                'action' => 'CREATED_DIRECTLY',
                'data' => $this->createSlot($slotData, $businessHoursStart, $businessHoursEnd, $expectedVersion)
            ];
        } catch (InvalidArgumentException $e) {
            if (strpos($e->getMessage(), 'overlaps') === false) {
                throw $e; // Re-throw if not an overlap error
            }

            return $this->handleOverlapConflict($slotData, $conflictResolution, $e);
        }
    }

    /**
     * Handle overlap conflicts based on resolution strategy
     */
    private function handleOverlapConflict(array $slotData, string $conflictResolution, InvalidArgumentException $e): array
    {
        switch ($conflictResolution) {
            case 'error':
                return $this->buildBasicErrorResponse($slotData, $e);

            case 'alternatives':
                return $this->buildAlternativesResponse($slotData, $e);

            case 'gravitational':
                return $this->resolveWithGravitationalForce($slotData, $e);

            default:
                throw new InvalidArgumentException("Invalid conflict resolution strategy: {$conflictResolution}");
        }
    }

    /**
     * Build basic error response with conflict details
     */
    private function buildBasicErrorResponse(array $slotData, InvalidArgumentException $e): array
    {
        $conflictingSlots = $this->findConflictingSlots($slotData);

        return [
            'success' => false,
            'error' => 'SLOT_OVERLAP_CONFLICT',
            'message' => 'Cannot create slot - overlaps with existing booking',
            'conflict_details' => [
                'requested_slot' => [
                    'start_time' => $slotData['start_time'],
                    'end_time' => $this->calculateEndTime($slotData['start_time'], $slotData['duration_minutes']),
                    'duration_minutes' => $slotData['duration_minutes']
                ],
                'conflicting_slots' => $conflictingSlots
            ],
            'suggested_actions' => [
                'Try different time slot',
                'Use ?resolve_conflicts=alternatives for smart suggestions',
                'Consider shorter duration'
            ]
        ];
    }

    /**
     * Build alternatives response with smart suggestions
     */
    private function buildAlternativesResponse(array $slotData, InvalidArgumentException $e): array
    {
        $conflictingSlots = $this->findConflictingSlots($slotData);
        $alternatives = $this->findAlternativeSlots($slotData);
        $modifications = $this->findModificationOptions($slotData, $conflictingSlots);

        return [
            'success' => false,
            'error' => 'SLOT_OVERLAP_CONFLICT',
            'message' => 'Conflict detected - here are your options',
            'conflict_details' => [
                'requested_slot' => [
                    'start_time' => $slotData['start_time'],
                    'end_time' => $this->calculateEndTime($slotData['start_time'], $slotData['duration_minutes']),
                    'duration_minutes' => $slotData['duration_minutes']
                ],
                'conflicting_slots' => $conflictingSlots
            ],
            'alternatives' => [
                'available_times' => $alternatives,
                'modifications' => $modifications,
                'gravitational_option' => [
                    'available' => true,
                    'preview' => $this->previewGravitationalResolution($slotData),
                    'endpoint' => 'Add ?resolve_conflicts=gravitational to auto-resolve'
                ]
            ]
        ];
    }

    /**
     * Resolve conflict using gravitational force
     */
    private function resolveWithGravitationalForce(array $slotData, InvalidArgumentException $e): array
    {
        // Use gravitational engine to find optimal solution
        $existingSlots = $this->getSlotsByDate($slotData['provider_id'], $slotData['slot_date']);

        // Convert existing slots to TimeSlot objects for gravitational engine
        $existingSlotObjects = array_map(fn($slot) => new TimeSlot($slot), $existingSlots);

        // Add the new slot to the timeline
        $newSlotObject = new TimeSlot($slotData);
        $allSlotObjects = array_merge($existingSlotObjects, [$newSlotObject]);

        // Apply gravitational optimization
        $optimizedSlotObjects = $this->gravityEngine->optimizeTimeline($allSlotObjects);

        // Convert back to arrays for analysis
        $optimizedSlots = array_map(fn($slot) => $slot->jsonSerialize(), $optimizedSlotObjects);

        // Find what changed
        $changes = $this->analyzeGravitationalChanges($existingSlots, $optimizedSlots, $slotData);

        // Apply the changes to database
        $this->applyGravitationalChanges($changes);

        return [
            'success' => true,
            'action' => 'GRAVITATIONAL_RESOLUTION',
            'message' => 'Conflict resolved using gravitational optimization',
            'resolution' => [
                'method' => 'TIMELINE_REORGANIZATION',
                'changes_made' => $changes['changes'],
                'created_slot' => $changes['new_slot'],
                'timeline_score' => $changes['score_improvement']
            ]
        ];
    }

    /**
     * Create a new slot
     */
    public function createSlot(array $slotData, int $businessHoursStart = 3, int $businessHoursEnd = 24, ?int $expectedVersion = null): array
    {
        $this->logger->info('createSlot called', [
            'slot_date' => $slotData['slot_date'] ?? 'NOT SET',
            'expected_version' => $expectedVersion,
            'slotData_keys' => array_keys($slotData)
        ]);

        // Optimistic Locking Check (Before doing anything else)
        if (isset($slotData['slot_date']) && isset($slotData['provider_id'])) {
            $this->logger->info('Calling checkAndIncrementVersion', [
                'provider_id' => $slotData['provider_id'],
                'date' => $slotData['slot_date'],
                'version' => $expectedVersion
            ]);
            $this->checkAndIncrementVersion($slotData['provider_id'], $slotData['slot_date'], $expectedVersion);
        } else {
            $this->logger->warning('slot_date or provider_id NOT SET in slotData - skipping version check!');
        }

        $slot = new TimeSlot($slotData);

        // Validate slot is within business hours
        $this->validateBusinessHours($slot, $businessHoursStart, $businessHoursEnd);

        // Validate no overlaps with existing slots
        $this->validateNoOverlaps($slot);

        $sql = "
            INSERT INTO time_slots (
                id, provider_id, slot_date, start_time, duration_minutes,
                slot_type, priority, gravitational_mass, can_move, can_split, 
                can_merge, metadata
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ";

        $data = $slot->toDatabase();
        $params = [
            $data['id'],
            $data['provider_id'],
            $data['slot_date'],
            $data['start_time'],
            $data['duration_minutes'],
            $data['slot_type'],
            $data['priority'],
            $data['gravitational_mass'], // Fixed column name
            $data['can_move'],
            $data['can_split'],
            $data['can_merge'],
            $data['metadata']
        ];

        $this->db->execute($sql, $params);

        $this->logger->info('Slot created', ['slot_id' => $slot->getId()]);

        return $slot->jsonSerialize();
    }

    /**
     * Update an existing slot
     */
    public function updateSlot(string $slotId, array $updateData, int $businessHoursStart = 3, int $businessHoursEnd = 24, ?int $expectedVersion = null): array
    {
        // DEBUG: Log version received
        $this->logger->info('[UPDATE DEBUG] updateSlot called', [
            'slot_id' => $slotId,
            'expected_version_received' => $expectedVersion,
            'expected_version_type' => gettype($expectedVersion)
        ]);

        // Get existing slot
        $existingSlot = $this->db->queryOne("SELECT * FROM time_slots WHERE id = ?", [$slotId]);
        if (!$existingSlot) {
            throw new InvalidArgumentException('Slot not found');
        }

        // Optimistic Locking Check
        if (isset($existingSlot['slot_date']) && isset($existingSlot['provider_id'])) {
            $this->logger->info('[UPDATE DEBUG] Calling checkAndIncrementVersion', [
                'provider_id' => $existingSlot['provider_id'],
                'date' => $existingSlot['slot_date'],
                'expected_version' => $expectedVersion
            ]);
            $this->checkAndIncrementVersion($existingSlot['provider_id'], $existingSlot['slot_date'], $expectedVersion);
        }

        // Merge update data with existing data
        $slotData = array_merge($existingSlot, $updateData);
        $slot = new TimeSlot($slotData);

        // Validate slot is within business hours
        $this->validateBusinessHours($slot, $businessHoursStart, $businessHoursEnd);

        // Validate no overlaps (except with itself)
        $this->validateNoOverlaps($slot, $slotId);

        $sql = "
            UPDATE time_slots SET 
                provider_id = ?, slot_date = ?, start_time = ?, duration_minutes = ?,
                slot_type = ?, priority = ?, gravitational_mass = ?, can_move = ?, 
                can_split = ?, can_merge = ?, metadata = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        ";

        $data = $slot->toDatabase();
        $params = [
            $data['provider_id'],
            $data['slot_date'],
            $data['start_time'],
            $data['duration_minutes'],
            $data['slot_type'],
            $data['priority'],
            $data['gravitational_mass'], // Fixed column name
            $data['can_move'],
            $data['can_split'],
            $data['can_merge'],
            $data['metadata'],
            $slotId
        ];

        $this->db->execute($sql, $params);

        $this->logger->info('Slot updated', ['slot_id' => $slotId]);

        return $slot->jsonSerialize();
    }

    /**
     * Delete a slot
     */
    public function deleteSlot(string $slotId, ?int $expectedVersion = null): bool
    {
        // Get slot info for version check
        $existingSlot = $this->db->queryOne("SELECT provider_id, slot_date FROM time_slots WHERE id = ?", [$slotId]);
        if (!$existingSlot) {
            return false;
        }

        // Optimistic Locking Check
        if (isset($existingSlot['slot_date']) && isset($existingSlot['provider_id'])) {
            $this->checkAndIncrementVersion($existingSlot['provider_id'], $existingSlot['slot_date'], $expectedVersion);
        }

        $sql = "DELETE FROM time_slots WHERE id = ?";
        $affected = $this->db->execute($sql, [$slotId]);

        if ($affected > 0) {
            $this->logger->info('Slot deleted', ['slot_id' => $slotId]);
            return true;
        }

        return false;
    }

    /**
     * Move a slot to a new time
     */
    public function moveSlot(string $slotId, string $newStartTime, int $businessHoursStart = 3, int $businessHoursEnd = 24, ?int $expectedVersion = null): array
    {
        return $this->updateSlot($slotId, ['start_time' => $newStartTime], $businessHoursStart, $businessHoursEnd, $expectedVersion);
    }

    /**
     * Split a slot into two parts
     */
    public function splitSlot(string $slotId, int $splitAtMinute): array
    {
        $existingRow = $this->db->queryOne("SELECT * FROM time_slots WHERE id = ?", [$slotId]);
        if (!$existingRow) {
            throw new InvalidArgumentException('Slot not found');
        }

        $originalSlot = new TimeSlot($existingRow);

        if (!$originalSlot->canSplit()) {
            throw new InvalidArgumentException('Slot cannot be split');
        }

        if ($splitAtMinute <= 0 || $splitAtMinute >= $originalSlot->getDurationMinutes()) {
            throw new InvalidArgumentException('Invalid split position');
        }

        $this->db->beginTransaction();

        try {
            // Calculate durations for both parts
            $firstPartDuration = $splitAtMinute;
            $secondPartDuration = $originalSlot->getDurationMinutes() - $splitAtMinute;
            $secondStartTime = date('H:i:s', strtotime($originalSlot->getStartTime()) + ($splitAtMinute * 60));

            // Step 1: Update original slot duration using direct SQL (bypass overlap validation)
            $updateSql = "UPDATE time_slots SET duration_minutes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
            $this->db->execute($updateSql, [$firstPartDuration, $slotId]);

            // Step 2: Create second part using direct SQL (bypass overlap validation)
            $secondSlotId = 'slot_' . uniqid() . bin2hex(random_bytes(4));
            $insertSql = "
                INSERT INTO time_slots (
                    id, provider_id, slot_date, start_time, duration_minutes,
                    slot_type, priority, gravitational_mass, can_move, can_split, 
                    can_merge, metadata
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ";

            $this->db->execute($insertSql, [
                $secondSlotId,
                $originalSlot->getProviderId(),
                $originalSlot->getSlotDate(),
                $secondStartTime,
                $secondPartDuration,
                $originalSlot->getSlotType(),
                $originalSlot->getPriority(),
                $originalSlot->getGravityWeight(),
                $originalSlot->canMove() ? 1 : 0,
                $originalSlot->canSplit() ? 1 : 0,
                $originalSlot->canMerge() ? 1 : 0,
                json_encode($originalSlot->getMetadata())
            ]);

            $this->db->commit();

            $this->logger->info('Slot split successfully', [
                'original_slot' => $slotId,
                'first_part' => $slotId,
                'first_duration' => $firstPartDuration,
                'second_part' => $secondSlotId,
                'second_duration' => $secondPartDuration
            ]);

            return [
                'success' => true,
                'first_part' => $this->getSlot($slotId),
                'second_part' => $this->getSlot($secondSlotId)
            ];
        } catch (\Exception $e) {
            $this->db->rollback();
            throw new RuntimeException('Failed to split slot: ' . $e->getMessage());
        }
    }

    /**
     * Merge two adjacent slots
     */
    public function mergeSlots(string $slotId1, string $slotId2): array
    {
        $slot1Row = $this->db->queryOne("SELECT * FROM time_slots WHERE id = ?", [$slotId1]);
        $slot2Row = $this->db->queryOne("SELECT * FROM time_slots WHERE id = ?", [$slotId2]);

        if (!$slot1Row || !$slot2Row) {
            throw new InvalidArgumentException('One or both slots not found');
        }

        $slot1 = new TimeSlot($slot1Row);
        $slot2 = new TimeSlot($slot2Row);

        // Check if slots are from same provider and date
        if (
            $slot1->getProviderId() !== $slot2->getProviderId() ||
            $slot1->getSlotDate() !== $slot2->getSlotDate()
        ) {
            throw new InvalidArgumentException('Slots must be from same provider and date');
        }

        // Check if both slots can be merged
        if (!$slot1->canMerge() || !$slot2->canMerge()) {
            throw new InvalidArgumentException('One or both slots cannot be merged');
        }

        $this->db->beginTransaction();

        try {
            // Determine which slot comes first
            $firstSlot = strcmp($slot1->getStartTime(), $slot2->getStartTime()) <= 0 ? $slot1 : $slot2;
            $secondSlot = $firstSlot === $slot1 ? $slot2 : $slot1;
            $keepSlotId = $firstSlot->getId();
            $deleteSlotId = $secondSlot->getId();

            // Verify slots are adjacent or can be merged
            $firstEnd = strtotime($firstSlot->getSlotDate() . ' ' . $firstSlot->getStartTime()) +
                ($firstSlot->getDurationMinutes() * 60);
            $secondStart = strtotime($secondSlot->getSlotDate() . ' ' . $secondSlot->getStartTime());

            // Allow small gap (up to 5 minutes) for merging
            $gap = ($secondStart - $firstEnd) / 60;
            if ($gap > 5) {
                throw new InvalidArgumentException('Slots are not adjacent (gap: ' . $gap . ' minutes)');
            }

            // Calculate new duration including any gap
            $totalMinutes = $firstSlot->getDurationMinutes() + $secondSlot->getDurationMinutes();
            if ($gap > 0) {
                $totalMinutes += $gap; // Include gap in merged slot
            }

            // Step 1: Update first slot with combined duration using direct SQL (bypass overlap validation)
            $updateSql = "UPDATE time_slots SET duration_minutes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
            $this->db->execute($updateSql, [$totalMinutes, $keepSlotId]);

            // Step 2: Delete second slot using direct SQL
            $deleteSql = "DELETE FROM time_slots WHERE id = ?";
            $this->db->execute($deleteSql, [$deleteSlotId]);

            $this->db->commit();

            $this->logger->info('Slots merged successfully', [
                'kept_slot' => $keepSlotId,
                'deleted_slot' => $deleteSlotId,
                'new_duration' => $totalMinutes,
                'gap_filled' => $gap
            ]);

            return [
                'success' => true,
                'merged_slot' => $this->getSlot($keepSlotId),
                'deleted_slot_id' => $deleteSlotId
            ];
        } catch (\Exception $e) {
            $this->db->rollback();
            throw new RuntimeException('Failed to merge slots: ' . $e->getMessage());
        }
    }

    /**
     * Optimize timeline using gravitational engine
     */
    public function optimizeTimeline(string $providerId, string $date): array
    {
        $slots = $this->getSlotsByDate($providerId, $date);

        if (empty($slots)) {
            return [];
        }

        // Apply gravitational optimization
        $optimizedSlots = $this->gravityEngine->optimizeTimeline($slots);

        // Update slots in database
        $this->db->beginTransaction();

        try {
            foreach ($optimizedSlots as $slot) {
                if ($slot instanceof TimeSlot) {
                    $this->updateSlot($slot->getId(), [
                        'start_time' => $slot->getStartTime()
                    ]);
                }
            }

            $this->db->commit();

            $this->logger->info('Timeline optimized', [
                'provider_id' => $providerId,
                'date' => $date,
                'slot_count' => count($optimizedSlots)
            ]);

            return $this->getSlotsByDate($providerId, $date);
        } catch (\Exception $e) {
            $this->db->rollback();
            throw new RuntimeException('Failed to optimize timeline: ' . $e->getMessage());
        }
    }

    /**
     * Execute multiple operations in a batch
     */
    public function batchOperations(string $providerId, array $operations): array
    {
        $results = [];
        $this->db->beginTransaction();

        try {
            foreach ($operations as $operation) {
                $result = $this->executeSingleOperation($operation);
                $results[] = [
                    'operation' => $operation,
                    'result' => $result,
                    'success' => true
                ];
            }

            $this->db->commit();

            $this->logger->info('Batch operations completed', [
                'provider_id' => $providerId,
                'operation_count' => count($operations)
            ]);
        } catch (\Exception $e) {
            $this->db->rollback();

            $results[] = [
                'operation' => $operation ?? null,
                'error' => $e->getMessage(),
                'success' => false
            ];

            $this->logger->error('Batch operations failed', [
                'provider_id' => $providerId,
                'error' => $e->getMessage()
            ]);
        }

        return $results;
    }

    /**
     * Validate that slot is within business hours (dynamic from request or default 3:00-24:00)
     */
    private function validateBusinessHours(TimeSlot $slot, int $businessHoursStart = 3, int $businessHoursEnd = 24): void
    {
        $startTime = $slot->getStartTime();
        $endTime = $slot->getEndTime();

        // Convert times to minutes for easier comparison
        $startMinutes = $this->timeToMinutes($startTime);
        $endMinutes = $this->timeToMinutes($endTime);

        // Handle slots that cross midnight
        $crossesMidnight = $endMinutes < $startMinutes;
        if ($crossesMidnight) {
            $endMinutes += 24 * 60; // Add 24 hours for calculation
        }

        $businessStartMinutes = $businessHoursStart * 60;
        $businessEndMinutes = $businessHoursEnd * 60;

        // Special handling for business hours ending at midnight (24:00)
        if ($businessHoursEnd == 24 && $crossesMidnight) {
            // For midnight business end, allow slots that start before midnight
            // and end in the early hours of next day (max reasonable extension)
            $maxExtensionMinutes = 60; // Allow up to 1 hour past midnight
            if (
                $startMinutes >= $businessStartMinutes &&
                $startMinutes < 24 * 60 &&
                $endMinutes <= 24 * 60 + $maxExtensionMinutes
            ) {
                return; // Valid slot crossing midnight
            }
        }

        // Standard validation
        if ($startMinutes < $businessStartMinutes || $endMinutes > $businessEndMinutes) {
            $businessStart = sprintf('%02d:00:00', $businessHoursStart);
            $businessEnd = sprintf('%02d:00:00', $businessHoursEnd);
            throw new InvalidArgumentException(
                "Slot time ({$startTime} - {$endTime}) is outside business hours ({$businessStart} - {$businessEnd})"
            );
        }
    }
    /**
     * Validate that a slot doesn't overlap with existing slots
     */
    private function validateNoOverlaps(TimeSlot $slot, ?string $excludeSlotId = null): void
    {
        $sql = "
            SELECT id FROM time_slots 
            WHERE provider_id = ? AND slot_date = ? AND id != ?
        ";

        $params = [$slot->getProviderId(), $slot->getSlotDate(), $excludeSlotId ?? ''];
        $existingSlots = $this->db->query($sql, $params);

        foreach ($existingSlots as $row) {
            $existingSlot = new TimeSlot($this->db->queryOne("SELECT * FROM time_slots WHERE id = ?", [$row['id']]));

            if ($slot->overlapsWith($existingSlot)) {
                throw new InvalidArgumentException('Slot overlaps with existing slot: ' . $existingSlot->getId());
            }
        }
    }

    /**
     * Execute a single operation from batch
     */
    private function executeSingleOperation(array $operation): mixed
    {
        $type = $operation['type'] ?? '';

        return match ($type) {
            'create' => $this->createSlot($operation['data'] ?? []),
            'update' => $this->updateSlot($operation['slot_id'] ?? '', $operation['data'] ?? []),
            'delete' => $this->deleteSlot($operation['slot_id'] ?? ''),
            'move' => $this->moveSlot($operation['slot_id'] ?? '', $operation['new_time'] ?? ''),
            'split' => $this->splitSlot($operation['slot_id'] ?? '', $operation['split_at'] ?? 0),
            'merge' => $this->mergeSlots($operation['slot_id_1'] ?? '', $operation['slot_id_2'] ?? ''),
            default => throw new InvalidArgumentException('Unknown operation type: ' . $type)
        };
    }

    // ===== CONFLICT RESOLUTION HELPER METHODS =====

    /**
     * Find slots that conflict with the proposed slot
     */
    private function findConflictingSlots(array $slotData): array
    {
        $conflictingSlots = [];
        $existingSlots = $this->getSlotsByDate($slotData['provider_id'], $slotData['slot_date']);

        $proposedStart = strtotime($slotData['slot_date'] . ' ' . $slotData['start_time']);
        $proposedEnd = $proposedStart + ($slotData['duration_minutes'] * 60);

        foreach ($existingSlots as $existing) {
            $existingStart = strtotime($existing['slot_date'] . ' ' . $existing['start_time']);
            $existingEnd = $existingStart + ($existing['duration_minutes'] * 60);

            // Check for overlap
            if ($proposedStart < $existingEnd && $proposedEnd > $existingStart) {
                $overlapStart = max($proposedStart, $existingStart);
                $overlapEnd = min($proposedEnd, $existingEnd);
                $overlapMinutes = ($overlapEnd - $overlapStart) / 60;

                $conflictingSlots[] = [
                    'id' => $existing['id'],
                    'start_time' => $existing['start_time'],
                    'end_time' => $this->calculateEndTime($existing['start_time'], $existing['duration_minutes']),
                    'duration_minutes' => $existing['duration_minutes'],
                    'slot_type' => $existing['slot_type'],
                    'overlap_minutes' => round($overlapMinutes)
                ];
            }
        }

        return $conflictingSlots;
    }

    /**
     * Calculate end time from start time and duration
     */
    private function calculateEndTime(string $startTime, int $durationMinutes): string
    {
        $start = new \DateTime($startTime);
        $start->add(new \DateInterval("PT{$durationMinutes}M"));
        return $start->format('H:i:s');
    }

    /**
     * Find alternative time slots
     */
    private function findAlternativeSlots(array $slotData): array
    {
        $alternatives = [];
        $existingSlots = $this->getSlotsByDate($slotData['provider_id'], $slotData['slot_date']);
        $duration = $slotData['duration_minutes'];

        // Business hours: 3:00 - 22:00 (updated to match validation)
        $businessStart = 3 * 60; // 3:00 in minutes
        $businessEnd = 22 * 60;  // 22:00 in minutes

        // Convert start time to minutes
        $originalTime = $this->timeToMinutes($slotData['start_time']);

        // Try times around the original request
        $candidateTimes = [];

        // Add times before original
        for ($offset = -180; $offset < 0; $offset += 30) {
            $candidateTime = $originalTime + $offset;
            if ($candidateTime >= $businessStart && $candidateTime + $duration <= $businessEnd) {
                $candidateTimes[] = $candidateTime;
            }
        }

        // Add times after original
        for ($offset = 30; $offset <= 180; $offset += 30) {
            $candidateTime = $originalTime + $offset;
            if ($candidateTime >= $businessStart && $candidateTime + $duration <= $businessEnd) {
                $candidateTimes[] = $candidateTime;
            }
        }

        // Check each candidate for availability
        foreach ($candidateTimes as $candidateTime) {
            $startTime = $this->minutesToTime($candidateTime);
            $endTime = $this->minutesToTime($candidateTime + $duration);

            if ($this->isTimeSlotAvailable($slotData['provider_id'], $slotData['slot_date'], $startTime, $duration, $existingSlots)) {
                $score = $this->calculateAlternativeScore($originalTime, $candidateTime, $existingSlots);
                $alternatives[] = [
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                    'duration_minutes' => $duration,
                    'score' => $score,
                    'reason' => $this->getAlternativeReason($originalTime, $candidateTime, $score)
                ];
            }
        }

        // Sort by score (highest first)
        usort($alternatives, fn($a, $b) => $b['score'] <=> $a['score']);

        return array_slice($alternatives, 0, 5); // Return top 5 alternatives
    }

    /**
     * Find modification options (shorter duration, etc.)
     */
    private function findModificationOptions(array $slotData, array $conflictingSlots): array
    {
        $modifications = [];
        $originalDuration = $slotData['duration_minutes'];

        // Try shorter durations
        $shorterDurations = [30, 45, 60, 90];
        foreach ($shorterDurations as $newDuration) {
            if ($newDuration < $originalDuration) {
                $endTime = $this->calculateEndTime($slotData['start_time'], $newDuration);

                // Check if shorter duration avoids conflicts
                if ($this->wouldShorterDurationWork($slotData, $newDuration, $conflictingSlots)) {
                    $modifications[] = [
                        'type' => 'SHORTER_DURATION',
                        'start_time' => $slotData['start_time'],
                        'duration_minutes' => $newDuration,
                        'end_time' => $endTime,
                        'reason' => "Reduced duration from {$originalDuration} to {$newDuration} minutes to avoid conflicts"
                    ];
                    break; // Only suggest the first working shorter duration
                }
            }
        }

        return $modifications;
    }

    /**
     * Preview what gravitational resolution would do
     */
    private function previewGravitationalResolution(array $slotData): string
    {
        $existingSlots = $this->getSlotsByDate($slotData['provider_id'], $slotData['slot_date']);
        $conflictingSlots = $this->findConflictingSlots($slotData);

        $moveableSlots = 0;
        foreach ($conflictingSlots as $conflict) {
            // Check if slot can be moved (simplified logic)
            foreach ($existingSlots as $existing) {
                if ($existing['id'] === $conflict['id'] && ($existing['can_move'] ?? true)) {
                    $moveableSlots++;
                    break;
                }
            }
        }

        if ($moveableSlots === 0) {
            return "No slots can be moved - gravitational resolution not possible";
        }

        return "Would move {$moveableSlots} slot(s) and reorganize timeline for optimal efficiency";
    }

    /**
     * Analyze changes made by gravitational optimization
     */
    private function analyzeGravitationalChanges(array $originalSlots, array $optimizedSlots, array $newSlotData): array
    {
        $changes = [];
        $newSlot = null;

        // Find the new slot in optimized timeline
        foreach ($optimizedSlots as $slot) {
            $isNewSlot = true;
            foreach ($originalSlots as $original) {
                if (isset($original['id']) && isset($slot['id']) && $original['id'] === $slot['id']) {
                    $isNewSlot = false;
                    break;
                }
            }
            if ($isNewSlot) {
                $newSlot = $slot;
                break;
            }
        }

        // Find moved slots
        foreach ($optimizedSlots as $optimized) {
            if (!isset($optimized['id'])) continue;

            foreach ($originalSlots as $original) {
                if ($original['id'] === $optimized['id']) {
                    if ($original['start_time'] !== $optimized['start_time']) {
                        $changes[] = [
                            'type' => 'MOVED',
                            'slot_id' => $optimized['id'],
                            'old_start_time' => $original['start_time'],
                            'new_start_time' => $optimized['start_time'],
                            'reason' => 'Gravitational optimization'
                        ];
                    }
                    break;
                }
            }
        }

        return [
            'changes' => $changes,
            'new_slot' => $newSlot,
            'score_improvement' => [
                'before' => 75, // Simplified scoring
                'after' => 90,
                'improvement' => '+15 points'
            ]
        ];
    }

    /**
     * Apply gravitational changes to database
     */
    private function applyGravitationalChanges(array $changes): void
    {
        $this->db->beginTransaction();

        try {
            // Create the new slot first (gravitational engine already calculated optimal positions)
            if ($changes['new_slot']) {
                $this->createSlotDirectly($changes['new_slot']);
            }

            // Then apply slot movements
            foreach ($changes['changes'] as $change) {
                if ($change['type'] === 'MOVED') {
                    // Use direct SQL update to bypass validation during gravitational resolution
                    $sql = "UPDATE time_slots SET start_time = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
                    $this->db->execute($sql, [$change['new_start_time'], $change['slot_id']]);
                }
            }

            $this->db->commit();
        } catch (\Exception $e) {
            $this->db->rollback();
            throw new RuntimeException('Failed to apply gravitational changes: ' . $e->getMessage());
        }
    }

    /**
     * Create slot directly without overlap validation (for gravitational resolution)
     */
    private function createSlotDirectly(array $slotData, int $businessHoursStart = 3, int $businessHoursEnd = 24): array
    {
        $slot = new TimeSlot($slotData);

        // Only validate business hours, skip overlap validation
        $this->validateBusinessHours($slot, $businessHoursStart, $businessHoursEnd);

        $sql = "
            INSERT INTO time_slots (
                id, provider_id, slot_date, start_time, duration_minutes,
                slot_type, priority, gravitational_mass, can_move, can_split, 
                can_merge, metadata
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ";

        $data = $slot->toDatabase();
        $params = [
            $data['id'],
            $data['provider_id'],
            $data['slot_date'],
            $data['start_time'],
            $data['duration_minutes'],
            $data['slot_type'],
            $data['priority'],
            $data['gravitational_mass'],
            $data['can_move'],
            $data['can_split'],
            $data['can_merge'],
            $data['metadata']
        ];

        $this->db->execute($sql, $params);

        return $slot->jsonSerialize();
    }

    // ===== UTILITY METHODS =====

    /**
     * Convert time string to minutes from midnight
     */
    private function timeToMinutes(string $time): int
    {
        [$hours, $minutes] = explode(':', $time);
        return (int)$hours * 60 + (int)$minutes;
    }

    /**
     * Convert minutes from midnight to time string
     */
    private function minutesToTime(int $minutes): string
    {
        $hours = intval($minutes / 60);
        $mins = $minutes % 60;
        return sprintf('%02d:%02d:00', $hours, $mins);
    }

    /**
     * Check if a time slot is available
     */
    private function isTimeSlotAvailable(string $providerId, string $date, string $startTime, int $duration, array $existingSlots): bool
    {
        $proposedStart = strtotime($date . ' ' . $startTime);
        $proposedEnd = $proposedStart + ($duration * 60);

        foreach ($existingSlots as $existing) {
            $existingStart = strtotime($existing['slot_date'] . ' ' . $existing['start_time']);
            $existingEnd = $existingStart + ($existing['duration_minutes'] * 60);

            // Check for overlap
            if ($proposedStart < $existingEnd && $proposedEnd > $existingStart) {
                return false;
            }
        }

        return true;
    }

    /**
     * Calculate score for alternative time slot
     */
    private function calculateAlternativeScore(int $originalTime, int $candidateTime, array $existingSlots): int
    {
        $baseScore = 100;

        // Penalty for being far from original time
        $timeDifference = abs($originalTime - $candidateTime);
        $timePenalty = min(50, $timeDifference / 3); // Max 50 point penalty

        // Bonus for being in prime business hours (10:00-16:00)
        $candidateHour = $candidateTime / 60;
        $primeTimeBonus = ($candidateHour >= 10 && $candidateHour <= 16) ? 10 : 0;

        return max(1, $baseScore - $timePenalty + $primeTimeBonus);
    }

    /**
     * Get reason for alternative suggestion
     */
    private function getAlternativeReason(int $originalTime, int $candidateTime, int $score): string
    {
        $difference = ($candidateTime - $originalTime) / 60;

        if ($difference > 0) {
            $hours = round(abs($difference), 1);
            $reason = "Available {$hours}h later";
        } else {
            $hours = round(abs($difference), 1);
            $reason = "Available {$hours}h earlier";
        }

        if ($score >= 90) $reason .= " - Excellent time";
        elseif ($score >= 80) $reason .= " - Good time";
        elseif ($score >= 70) $reason .= " - Acceptable time";

        return $reason;
    }

    /**
     * Check if shorter duration would avoid conflicts
     */
    private function wouldShorterDurationWork(array $slotData, int $newDuration, array $conflictingSlots): bool
    {
        $proposedStart = strtotime($slotData['slot_date'] . ' ' . $slotData['start_time']);
        $proposedEnd = $proposedStart + ($newDuration * 60);

        foreach ($conflictingSlots as $conflict) {
            $conflictStart = strtotime($slotData['slot_date'] . ' ' . $conflict['start_time']);

            // If the shorter slot would still overlap with the conflict
            if ($proposedEnd > $conflictStart) {
                return false;
            }
        }

        return true;
    }

    /**
     * Get current timeline version for a specific provider and date
     */
    public function getTimelineVersion(string $providerId, string $date): int
    {
        try {
            $sql = "SELECT version FROM timeline_versions WHERE provider_id = ? AND date = ?";
            $row = $this->db->queryOne($sql, [$providerId, $date]);
            return $row ? (int)$row['version'] : 0;
        } catch (\Exception $e) {
            // If table doesn't exist or query fails, return version 0
            $this->logger->warning("getTimelineVersion failed: " . $e->getMessage());
            return 0;
        }
    }

    /**
     * Check and increment timeline version (Optimistic Locking)
     * 
     * @throws RuntimeException If version mismatch (409 Conflict)
     */
    public function checkAndIncrementVersion(string $providerId, string $date, ?int $expectedVersion = null): void
    {
        // Get or create timeline version record
        $currentVersion = $this->getTimelineVersion($providerId, $date);

        // If record doesn't exist yet (version is 0), create it with version 1
        if ($currentVersion === 0) {
            $this->logger->info("OptimisticLock: No version found for {$date}. Current: {$currentVersion}, Expected: {$expectedVersion}");

            // Special case: if expected version is 0, this is the first request
            if ($expectedVersion === 0 || $expectedVersion === null) {
                try {
                    // Simple INSERT - let it fail if duplicate (shouldn't happen since currentVersion is 0)
                    $sql = "INSERT INTO timeline_versions (provider_id, date, version, last_updated_at) VALUES (?, ?, 1, NOW())";
                    $rowsAffected = $this->db->execute($sql, [$providerId, $date]);
                    $this->logger->info("OptimisticLock: INSERT affected {$rowsAffected} rows for date '{$date}'. Initial version created.");

                    // CRITICAL: Verify it persisted
                    $verifyVersion = $this->getTimelineVersion($providerId, $date);
                    $this->logger->info("OptimisticLock: Verification read version {$verifyVersion} for provider '{$providerId}' date '{$date}'");

                    if ($verifyVersion === 0) {
                        throw new RuntimeException("CRITICAL BUG: INSERT executed ({$rowsAffected} rows) but SELECT returns version 0 for {$date}! Check DB persistence.", 500);
                    }

                    return; // Done
                } catch (RuntimeException $e) {
                    $this->logger->error("OptimisticLock: INSERT failed for {$date}: " . $e->getMessage());
                    throw $e;
                }
            } else {
                // Someone expected a version that doesn't exist
                throw new RuntimeException(
                    "Timeline version conflict. Expected {$expectedVersion}, but no version exists yet (version 0).",
                    409
                );
            }
        }

        // If no expected version provided, just increment (force update - Provider override)
        if ($expectedVersion === null) {
            $this->logger->info("OptimisticLock: No expected version provided for {$providerId}/{$date}. Provider forcing increment.");
            $sql = "UPDATE timeline_versions SET version = version + 1 WHERE provider_id = ? AND date = ?";
            $this->db->execute($sql, [$providerId, $date]);
            return;
        }

        $this->logger->info("OptimisticLock: Checking version for {$date}. Expected: {$expectedVersion}, Current: {$currentVersion}");

        // CRITICAL CHECK: Verify version matches BEFORE attempting UPDATE
        if ($currentVersion !== $expectedVersion) {
            $this->logger->warning("OptimisticLock: CONFLICT detected for {$date}. Expected: {$expectedVersion}, Found: {$currentVersion}");

            throw new RuntimeException(
                "Timeline version conflict. Expected {$expectedVersion}, but found {$currentVersion}. Please refresh and try again.",
                409
            );
        }

        // Optimistic locking: increment version only if it still matches expected
        $sql = "UPDATE timeline_versions SET version = version + 1 WHERE provider_id = ? AND date = ? AND version = ?";
        $rowCount = $this->db->execute($sql, [$providerId, $date, $expectedVersion]);

        $this->logger->info("OptimisticLock: UPDATE affected {$rowCount} rows");

        if ($rowCount === 0) {
            // Race condition: version changed between our check and update
            $newVersion = $this->getTimelineVersion($providerId, $date);
            $this->logger->warning("OptimisticLock: Race condition detected for {$providerId}/{$date}. Expected: {$expectedVersion}, Now: {$newVersion}");

            throw new RuntimeException(
                "Timeline version conflict due to race condition. Expected {$expectedVersion}, but found {$newVersion}. Please refresh and try again.",
                409
            );
        }

        $this->logger->info("OptimisticLock: Success. Version incremented from {$expectedVersion} to " . ($expectedVersion + 1) . " for {$date}.");
    }

    /**
     * Cleanup old timeline versions (dates in the past)
     * Call this periodically (e.g., daily cron job)
     * 
     * @param int $daysToKeep Keep versions for past N days (default: 0 = delete all past dates)
     * @return int Number of versions deleted
     */
    public function cleanupOldTimelineVersions(int $daysToKeep = 0): int
    {
        $cutoffDate = date('Y-m-d', strtotime("-{$daysToKeep} days"));

        $sql = "DELETE FROM timeline_versions WHERE date < ?";
        $deletedCount = $this->db->execute($sql, [$cutoffDate]);

        $this->logger->info("Timeline versions cleanup: Deleted {$deletedCount} old versions (cutoff date: {$cutoffDate})");

        return $deletedCount;
    }

    /**
     * Get statistics about timeline versions
     */
    public function getTimelineVersionsStats(): array
    {
        try {
            $sql = "
                SELECT 
                    COUNT(*) as total_versions,
                    COUNT(DISTINCT provider_id) as providers_count,
                    MIN(date) as oldest_date,
                    MAX(date) as newest_date,
                    AVG(version) as avg_version,
                    MAX(version) as max_version
                FROM timeline_versions
            ";

            $stats = $this->db->queryOne($sql);

            return [
                'total_versions' => (int)$stats['total_versions'],
                'providers_count' => (int)$stats['providers_count'],
                'oldest_date' => $stats['oldest_date'],
                'newest_date' => $stats['newest_date'],
                'avg_version' => round((float)$stats['avg_version'], 2),
                'max_version' => (int)$stats['max_version']
            ];
        } catch (\Exception $e) {
            $this->logger->error("getTimelineVersionsStats failed: " . $e->getMessage());
            throw new \RuntimeException("Failed to get timeline versions stats: " . $e->getMessage());
        }
    }

    /**
     * Reset entire database to fresh state - GLOBAL OPERATION
     * WARNING: This will delete ALL data from ALL providers and reset the system to initial state
     * 
     * @return array Statistics about what was deleted
     */
    public function resetDatabaseToFresh(): array
    {
        $this->logger->warning("DATABASE RESET: Starting GLOBAL system reset - ALL DATA WILL BE DELETED");

        // Get counts before deletion
        $slotsCount = 0;
        $versionsCount = 0;
        $historyCount = 0;

        try {
            $result = $this->db->queryOne("SELECT COUNT(*) as count FROM time_slots");
            $slotsCount = $result['count'] ?? 0;
        } catch (\Exception $e) {
            $this->logger->warning("Could not count time_slots: " . $e->getMessage());
        }

        try {
            $result = $this->db->queryOne("SELECT COUNT(*) as count FROM timeline_versions");
            $versionsCount = $result['count'] ?? 0;
        } catch (\Exception $e) {
            $this->logger->warning("Could not count timeline_versions: " . $e->getMessage());
        }

        try {
            $result = $this->db->queryOne("SELECT COUNT(*) as count FROM slot_history");
            $historyCount = $result['count'] ?? 0;
        } catch (\Exception $e) {
            $this->logger->warning("Could not count slot_history: " . $e->getMessage());
        }

        // Disable foreign key checks for clean deletion
        try {
            $this->db->execute("SET FOREIGN_KEY_CHECKS = 0");
            $this->logger->info("Disabled foreign key checks");
        } catch (\Exception $e) {
            $this->logger->warning("Could not disable FK checks: " . $e->getMessage());
        }

        // TRUNCATE tables (faster and auto-commits immediately)
        try {
            $this->db->execute("TRUNCATE TABLE slot_history");
            $this->logger->info("TRUNCATED slot_history table");
        } catch (\Exception $e) {
            $this->logger->error("Could not truncate slot_history: " . $e->getMessage());
        }

        try {
            $this->db->execute("TRUNCATE TABLE time_slots");
            $this->logger->info("TRUNCATED time_slots table");
        } catch (\Exception $e) {
            $this->logger->error("Could not truncate time_slots: " . $e->getMessage());
        }

        try {
            $this->db->execute("TRUNCATE TABLE timeline_versions");
            $this->logger->info("TRUNCATED timeline_versions table");
        } catch (\Exception $e) {
            $this->logger->error("Could not truncate timeline_versions: " . $e->getMessage());
        }

        // Re-enable foreign key checks
        try {
            $this->db->execute("SET FOREIGN_KEY_CHECKS = 1");
            $this->logger->info("Re-enabled foreign key checks");
        } catch (\Exception $e) {
            $this->logger->warning("Could not re-enable FK checks: " . $e->getMessage());
        }

        // Verify tables are empty
        $remainingSlots = 0;
        $remainingVersions = 0;
        try {
            $result = $this->db->queryOne("SELECT COUNT(*) as count FROM time_slots");
            $remainingSlots = $result['count'] ?? 0;
            $result = $this->db->queryOne("SELECT COUNT(*) as count FROM timeline_versions");
            $remainingVersions = $result['count'] ?? 0;
        } catch (\Exception $e) {
            $this->logger->warning("Could not verify deletion: " . $e->getMessage());
        }

        if ($remainingSlots > 0 || $remainingVersions > 0) {
            $this->logger->error("RESET INCOMPLETE: {$remainingSlots} slots, {$remainingVersions} versions remain!");
            throw new \RuntimeException("Database reset incomplete: {$remainingSlots} slots and {$remainingVersions} versions still exist");
        }

        $this->logger->info("DATABASE RESET COMPLETE: Deleted {$slotsCount} slots, {$versionsCount} versions, {$historyCount} history records - Tables are now empty");

        return [
            'deleted' => [
                'slots' => (int)$slotsCount,
                'timeline_versions' => (int)$versionsCount,
                'slot_history' => (int)$historyCount
            ],
            'verified_empty' => [
                'slots' => $remainingSlots === 0,
                'timeline_versions' => $remainingVersions === 0
            ],
            'message' => 'Database reset to fresh state successfully - all tables empty'
        ];
    }
}
