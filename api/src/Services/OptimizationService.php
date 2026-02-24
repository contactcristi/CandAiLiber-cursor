<?php

namespace TimeSlotEngine\Services;

use TimeSlotEngine\Database\DatabaseConnection;
use TimeSlotEngine\Models\TimeSlot;
use Psr\Log\LoggerInterface;

class OptimizationService
{
    public function __construct(
        private DatabaseConnection $db,
        private SlotService $slotService,
        private LoggerInterface $logger
    ) {}

    public function optimizeUnified(string $providerId, string $date, array $options = []): array
    {
        $mode = $options['mode'] ?? 'auto'; // compact-only | cascade-only | auto
        $persist = (bool)($options['persist'] ?? false);
        $now = $options['now'] ?? new \DateTime();
        $thresholdRound = (int)($options['threshold_round'] ?? 5);
        $operations = $options['operations'] ?? [];

        // Load slots from DB
        $slots = $this->slotService->getSlotsByDate($providerId, $date);

        // Apply operations in-memory
        $slots = $this->applyOperationsInMemory($slots, $operations, $providerId, $date);

        // Compute NOW and TN (rounded up to next multiple of thresholdRound)
        $TN = $this->computeTN($now, $thresholdRound);

        $algorithmsApplied = [];
        $changes = [];

        // Special case: if operations touched PAUSE slots (move/update), do a focused cascade from those anchors first
        if ($mode === 'cascade-only' || $mode === 'auto') {
            $pauseIds = $this->extractPauseOperationIds($slots, $operations);
            if (!empty($pauseIds)) {
                foreach ($pauseIds as $pid) {
                    $focus = $this->applyCascadeFromSlotId($slots, $pid);
                    $slots = $focus['slots'];
                    $changes = array_merge($changes, $focus['changes']);
                }
            }
            $result = $this->applyCascadePush($slots, $TN);
            $slots = $result['slots'];
            $changes = array_merge($changes, $result['changes']);
            if (!empty($result['changes'])) {
                $algorithmsApplied[] = 'CASCADE_PUSH_V1';
            }
        }

        if ($mode === 'compact-only' || $mode === 'auto') {
            $result = $this->applyCompactPack($slots, $TN, $now, $date);
            $slots = $result['slots'];
            $changes = array_merge($changes, $result['changes']);
            if (!empty($result['changes'])) {
                $algorithmsApplied[] = 'COMPACT_PACK_V1';
            }
        }

        // Persist if requested
        $persisted = false;
        if ($persist) {
            $this->applyChangesToDatabase($providerId, $date, $slots, $changes);
            $persisted = true;
        }

        // Build metrics
        $metrics = $this->buildMetrics($slots, $changes, $TN);

        return [
            'algorithm' => 'GRAVITY_V1',
            'algorithms_applied' => array_values(array_unique($algorithmsApplied)),
            'provider_id' => $providerId,
            'date' => $date,
            'metrics' => $metrics,
            'slots' => $this->augmentSlotsWithDiff($slots),
            'persisted' => $persisted,
        ];
    }

    /**
     * Extract IDs of PAUSE slots affected by operations (move/update)
     */
    private function extractPauseOperationIds(array $slots, array $operations): array
    {
        if (empty($operations)) return [];
        $byId = [];
        foreach ($slots as $s) {
            $byId[$s['id']] = $s;
        }
        $ids = [];
        foreach ($operations as $op) {
            $type = $op['type'] ?? '';
            if (!in_array($type, ['move', 'update', 'extend'], true)) continue;
            $id = $op['slot_id'] ?? ($op['id'] ?? null);
            if (!$id || !isset($byId[$id])) continue;
            $slot = $byId[$id];
            if (($slot['slot_type'] ?? '') === TimeSlot::TYPE_PAUSE) {
                $ids[$id] = true; // use as set
            }
        }
        return array_keys($ids);
    }

    /**
     * Apply cascade push starting from a specific slot (anchor). Only pushes subsequent slots forward (later).
     */
    private function applyCascadeFromSlotId(array $slots, string $slotId): array
    {
        $changes = [];
        usort($slots, fn($a, $b) => strcmp($a['start_time'], $b['start_time']));
        $count = count($slots);
        $idx = -1;
        for ($i = 0; $i < $count; $i++) {
            if (($slots[$i]['id'] ?? '') === $slotId) {
                $idx = $i;
                break;
            }
        }
        if ($idx < 0) return ['slots' => $slots, 'changes' => []];

        $cur = $slots[$idx];
        $anchorEnd = strtotime($cur['slot_date'] . ' ' . $cur['start_time']) + $cur['duration_minutes'] * 60;
        $dayEndTs = strtotime($cur['slot_date'] . ' 23:59:59');
        // Compute first barrier start >= initial anchorEnd
        $barrierStartTs = PHP_INT_MAX;
        for ($k = $idx + 1; $k < $count; $k++) {
            $cand = $slots[$k];
            $t = strtotime($cand['slot_date'] . ' ' . $cand['start_time']);
            $type = $cand['slot_type'] ?? '';
            $isBarrier = ($type === TimeSlot::TYPE_PAUSE) || ($type === TimeSlot::TYPE_FIXED) || (($cand['can_move'] ?? true) === false);
            if ($isBarrier && $t >= $anchorEnd) {
                $barrierStartTs = min($barrierStartTs, $t);
            }
        }

        for ($j = $idx + 1; $j < $count; $j++) {
            $next = $slots[$j];
            // barriers: PAUSE/FIXED/can_move=false
            $nextType = $next['slot_type'] ?? '';
            $isTypeBarrier = ($nextType === TimeSlot::TYPE_PAUSE) || ($nextType === TimeSlot::TYPE_FIXED);
            $isCantMove = (($next['can_move'] ?? true) === false);
            if ($isTypeBarrier || $isCantMove) {
                // Stop pushing at the first barrier encountered
                break;
            }

            $nextStart = strtotime($next['slot_date'] . ' ' . $next['start_time']);
            if ($nextStart < $anchorEnd) {
                $oldStart = $next['start_time'];
                $newStartTs = $anchorEnd;
                $newEndTs = $newStartTs + $next['duration_minutes'] * 60;
                // Cap at barrier and day end
                $capTs = min($dayEndTs, $barrierStartTs);
                if ($newEndTs > $capTs) {
                    // try to place the slot ending at the cap
                    $newEndTs = $capTs;
                    $newStartTs = $newEndTs - $next['duration_minutes'] * 60;
                    if ($newStartTs < $anchorEnd) {
                        // not enough room to place this slot without overlapping -> stop cascade before barrier
                        break;
                    }
                }

                // Ensure unique time by checking against existing slots in this cascade
                $newStart = date('H:i:00', $newStartTs);
                $conflictFound = false;
                for ($k = $idx; $k < $j; $k++) {
                    if (($slots[$k]['start_time'] ?? '') === $newStart) {
                        $conflictFound = true;
                        break;
                    }
                }

                // If conflict found, adjust to next 5-minute boundary
                if ($conflictFound) {
                    $minutes = (int)date('i', $newStartTs);
                    $roundedMinutes = (int)(ceil($minutes / 5) * 5);
                    if ($roundedMinutes >= 60) {
                        $newStartTs += (60 - $minutes) * 60; // Move to next hour
                    } else {
                        $newStartTs += ($roundedMinutes - $minutes) * 60;
                    }
                    $newStart = date('H:i:00', $newStartTs);
                    $newEndTs = $newStartTs + $next['duration_minutes'] * 60;
                }

                $slots[$j]['start_time'] = $newStart;
                $slots[$j]['__moved'] = true;
                $slots[$j]['__cascade'] = true;
                $changes[] = [
                    'slot_id' => $next['id'],
                    'old_start_time' => $oldStart,
                    'new_start_time' => $newStart,
                    'type' => 'cascade'
                ];
                $anchorEnd = $newEndTs;
                if ($anchorEnd >= $capTs) {
                    // reached the cap; stop
                    break;
                }
            } else {
                $anchorEnd = max($anchorEnd, $nextStart + $next['duration_minutes'] * 60);
            }
        }

        return ['slots' => $slots, 'changes' => $changes];
    }

    private function computeTN(\DateTime $now, int $round): string
    {
        $minutes = (int)$now->format('i');
        $mod = $minutes % $round;
        $add = $mod === 0 ? 0 : ($round - $mod);
        $tn = clone $now;
        if ($add > 0) {
            $tn->modify("+{$add} minutes");
        }
        return $tn->format('H:i:00');
    }

    private function timeToMinutes(string $time): int
    {
        [$h, $m] = array_map('intval', explode(':', substr($time, 0, 5)));
        return $h * 60 + $m;
    }

    private function minutesToTime(int $minutes): string
    {
        $h = intdiv($minutes, 60);
        $m = $minutes % 60;
        return sprintf('%02d:%02d:00', $h, $m);
    }

    private function applyOperationsInMemory(array $slots, array $operations, string $providerId, string $date): array
    {
        // Index by id for convenience
        $byId = [];
        foreach ($slots as $s) {
            $byId[$s['id']] = $s;
        }

        foreach ($operations as $op) {
            $type = $op['type'] ?? '';
            switch ($type) {
                case 'extend':
                    $id = $op['slot_id'] ?? ($op['id'] ?? '');
                    $newDur = (int)($op['new_duration_minutes'] ?? 0);
                    if ($id && isset($byId[$id]) && $newDur > 0) {
                        $byId[$id]['duration_minutes'] = $newDur;
                    }
                    break;
                case 'move':
                    $id = $op['slot_id'] ?? ($op['id'] ?? '');
                    $newTime = $op['new_start_time'] ?? '';
                    if ($id && isset($byId[$id]) && preg_match('/^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $newTime)) {
                        $byId[$id]['start_time'] = strlen($newTime) === 5 ? $newTime . ':00' : $newTime;
                    }
                    break;
                case 'update':
                    $id = $op['slot_id'] ?? ($op['id'] ?? '');
                    $data = $op['data'] ?? [];
                    if ($id && isset($byId[$id])) {
                        $byId[$id] = array_merge($byId[$id], $data);
                    }
                    break;
                case 'delete':
                    $id = $op['slot_id'] ?? ($op['id'] ?? '');
                    if ($id && isset($byId[$id])) {
                        unset($byId[$id]);
                    }
                    break;
                case 'create':
                    $data = $op['data'] ?? [];
                    if (!empty($data)) {
                        $data['provider_id'] = $data['provider_id'] ?? $providerId;
                        $data['slot_date'] = $data['slot_date'] ?? $date;
                        $slot = new TimeSlot($data);
                        $byId[$slot->getId()] = $slot->jsonSerialize();
                    }
                    break;
                case 'split':
                    $id = $op['slot_id'] ?? ($op['id'] ?? '');
                    $splitAt = (int)($op['split_at_minute'] ?? 0);
                    if ($id && isset($byId[$id]) && $splitAt > 0 && $splitAt < ($byId[$id]['duration_minutes'] ?? 0)) {
                        $orig = $byId[$id];
                        $first = $orig;
                        $first['duration_minutes'] = $splitAt;
                        $secondStart = date('H:i:00', strtotime($orig['start_time']) + $splitAt * 60);
                        $second = $orig;
                        $second['id'] = uniqid('slot_', true);
                        $second['start_time'] = $secondStart;
                        $second['duration_minutes'] = ($orig['duration_minutes'] - $splitAt);
                        $byId[$id] = $first;
                        $byId[$second['id']] = $second;
                    }
                    break;
                case 'merge':
                    $id1 = $op['slot_id_1'] ?? ($op['id1'] ?? '');
                    $id2 = $op['slot_id_2'] ?? ($op['id2'] ?? '');
                    if ($id1 && $id2 && isset($byId[$id1], $byId[$id2])) {
                        $a = $byId[$id1];
                        $b = $byId[$id2];
                        // Merge if adjacent and same type/provider/date
                        if (($a['slot_type'] ?? '') === ($b['slot_type'] ?? '') && ($a['provider_id'] ?? '') === ($b['provider_id'] ?? '') && ($a['slot_date'] ?? '') === ($b['slot_date'] ?? '')) {
                            $aEnd = strtotime($a['slot_date'] . ' ' . $a['start_time']) + $a['duration_minutes'] * 60;
                            $bStart = strtotime($b['slot_date'] . ' ' . $b['start_time']);
                            $bEnd = strtotime($b['slot_date'] . ' ' . $b['start_time']) + $b['duration_minutes'] * 60;
                            if ($aEnd === $bStart || $bEnd === strtotime($a['slot_date'] . ' ' . $a['start_time'])) {
                                // Keep earliest start, sum durations
                                $keep = ($a['start_time'] <= $b['start_time']) ? $id1 : $id2;
                                $del = ($keep === $id1) ? $id2 : $id1;
                                $byId[$keep]['duration_minutes'] = ($a['start_time'] <= $b['start_time'])
                                    ? $a['duration_minutes'] + $b['duration_minutes']
                                    : $b['duration_minutes'] + $a['duration_minutes'];
                                if ($keep !== $id1) {
                                    $byId[$keep]['start_time'] = $b['start_time'];
                                }
                                unset($byId[$del]);
                            }
                        }
                    }
                    break;
            }
        }

        // Return as array sorted by start_time
        $result = array_values($byId);
        usort($result, fn($a, $b) => strcmp($a['start_time'], $b['start_time']));
        // compute end_time for convenience
        foreach ($result as &$r) {
            $r['end_time'] = date('H:i:00', strtotime($r['start_time']) + $r['duration_minutes'] * 60);
            $r['original_start_time'] = $r['original_start_time'] ?? $r['start_time'];
        }
        return $result;
    }

    private function applyCascadePush(array $slots, string $TN): array
    {
        $changes = [];
        usort($slots, fn($a, $b) => strcmp($a['start_time'], $b['start_time']));

        $count = count($slots);
        for ($i = 0; $i < $count - 1; $i++) {
            $cur = $slots[$i];
            $curEnd = strtotime($cur['slot_date'] . ' ' . $cur['start_time']) + $cur['duration_minutes'] * 60;
            $anchorEnd = $curEnd;
            $dayEndTs = strtotime($cur['slot_date'] . ' 23:59:59');

            for ($j = $i + 1; $j < $count; $j++) {
                $next = $slots[$j];
                // Barieră fixă: can_move=false sau tip PAUSE/FIXED
                $nextType = $next['slot_type'] ?? '';
                $isTypeBarrier = ($nextType === TimeSlot::TYPE_PAUSE) || ($nextType === TimeSlot::TYPE_FIXED);
                $isCantMove = (($next['can_move'] ?? true) === false);
                if ($isTypeBarrier || $isCantMove) {
                    // Stop cascade at first barrier; do not jump over
                    break;
                }

                $nextStart = strtotime($next['slot_date'] . ' ' . $next['start_time']);
                if ($nextStart < $anchorEnd) {
                    $oldStart = $next['start_time'];
                    $newStart = date('H:i:00', $anchorEnd);
                    $newEndTs = $anchorEnd + $next['duration_minutes'] * 60;
                    if ($newEndTs > $dayEndTs) {
                        break; // stop at end of day
                    }
                    $slots[$j]['start_time'] = $newStart;
                    $slots[$j]['__moved'] = true;
                    $slots[$j]['__cascade'] = true;
                    $changes[] = [
                        'slot_id' => $next['id'],
                        'old_start_time' => $oldStart,
                        'new_start_time' => $newStart,
                        'type' => 'cascade'
                    ];
                    $anchorEnd = $newEndTs;
                } else {
                    $anchorEnd = max($anchorEnd, $nextStart + $next['duration_minutes'] * 60);
                }
            }
        }

        return ['slots' => $slots, 'changes' => $changes];
    }

    private function applyCompactPack(array $slots, string $TN, \DateTime $now, string $date = null): array
    {
        $changes = [];

        // Determine if we're processing a future date (no NOW constraint needed)
        $today = $now->format('Y-m-d');
        $isFutureDate = ($date !== null && $date > $today);
        $isPastDate = ($date !== null && $date < $today);

        // For past dates, don't compact at all
        if ($isPastDate) {
            return ['slots' => $slots, 'changes' => []];
        }

        // Build barriers: can_move=false OR type is PAUSE/FIXED (BUFFER is elastic, BOOKING movable)
        $barriers = array_values(array_filter($slots, function ($s) {
            $type = $s['slot_type'] ?? '';
            $isTypeBarrier = ($type === TimeSlot::TYPE_PAUSE) || ($type === TimeSlot::TYPE_FIXED);
            $cantMove = (($s['can_move'] ?? true) === false);
            return $isTypeBarrier || $cantMove;
        }));
        usort($barriers, fn($a, $b) => strcmp($a['start_time'], $b['start_time']));

        // For future dates, start from beginning of day (00:00)
        // For today, start from TN (rounded NOW)
        if ($isFutureDate) {
            $activeEndMin = 0; // Start from beginning of day
        } else {
            // If TN falls inside an active slot, treat that slot as a temporary barrier and
            // start packing after it ends (avoid placing anything into "now").
            $tnMin = $this->timeToMinutes($TN);
            $activeEndMin = $tnMin;
            foreach ($slots as $x) {
                $startMin = $this->timeToMinutes($x['start_time']);
                $endMin = $startMin + (int)$x['duration_minutes'];
                // strictly inside: start < TN < end
                if ($startMin < $tnMin && $tnMin < $endMin) {
                    $activeEndMin = max($activeEndMin, $endMin);
                }
            }
        }

        // Build segments from adjusted start upwards to DAY_END
        $segments = [];
        $cursor = $this->minutesToTime($activeEndMin);
        foreach ($barriers as $b) {
            $bStart = $b['start_time'];
            if (strcmp($cursor, $bStart) < 0) {
                $segments[] = [
                    'cursor' => $cursor,
                    'end' => $bStart
                ];
            }
            $end = date('H:i:00', strtotime($b['start_time']) + $b['duration_minutes'] * 60);
            if (strcmp($end, $cursor) > 0) {
                $cursor = $end;
            }
        }
        if (strcmp($cursor, '23:59:59') < 0) {
            $segments[] = [
                'cursor' => $cursor,
                'end' => '23:59:59'
            ];
        }

        // Movable: booking, can_move=true, start_time >= NOW (only for today)
        $nowStr = $now->format('H:i:00');
        // Pack independently in each segment: only slots that originally reside in that segment may be moved inside it
        foreach ($segments as $si => $seg) {
            $segCursorMin = $this->timeToMinutes($seg['cursor']);
            $segEndMin = $this->timeToMinutes($seg['end']);
            // Collect indices of movables whose current start_time lies inside this segment window
            $idxInSeg = [];
            foreach ($slots as $idx => $s) {
                $isBooking = ($s['slot_type'] ?? '') === TimeSlot::TYPE_BOOKING;
                if (!$isBooking || !($s['can_move'] ?? true)) continue;
                // For today only: don't move slots that are before NOW
                // For future dates: all slots can be moved
                if (!$isFutureDate && strcmp($s['start_time'], $nowStr) < 0) continue;
                $stMin = $this->timeToMinutes($s['start_time']);
                if ($stMin >= $segCursorMin && $stMin < $segEndMin) {
                    $idxInSeg[] = $idx;
                }
            }
            // Sort those slots by current start time to maintain order
            usort($idxInSeg, function ($a, $b) use ($slots) {
                return strcmp($slots[$a]['start_time'], $slots[$b]['start_time']);
            });
            // Pack within segment
            foreach ($idxInSeg as $idx) {
                $s = $slots[$idx];
                $dur = (int)$s['duration_minutes'];
                if ($segCursorMin + $dur <= $segEndMin) {
                    $newStart = $this->minutesToTime($segCursorMin);
                    if (strcmp($newStart, $s['start_time']) !== 0) {
                        $changes[] = [
                            'slot_id' => $s['id'],
                            'old_start_time' => $s['start_time'],
                            'new_start_time' => $newStart,
                            'type' => 'compact'
                        ];
                        $slots[$idx]['start_time'] = $newStart;
                        $slots[$idx]['__moved'] = true;
                    }
                    $segCursorMin += $dur;
                } else {
                    // No space left in this segment for this slot; leave it as is
                }
            }
        }

        foreach ($slots as &$sref) {
            $sref['end_time'] = date('H:i:00', strtotime($sref['start_time']) + $sref['duration_minutes'] * 60);
        }

        return ['slots' => $slots, 'changes' => $changes];
    }

    private function applyChangesToDatabase(string $providerId, string $date, array $finalSlots, array $changes): void
    {
        $this->db->beginTransaction();
        try {
            $current = $this->slotService->getSlotsByDate($providerId, $date);
            $currentById = [];
            foreach ($current as $c) {
                $currentById[$c['id']] = $c;
            }

            $finalById = [];
            foreach ($finalSlots as $s) {
                $finalById[$s['id']] = $s;
            }

            // 1) Deletions: rows present in current but not in final
            $toDelete = array_diff(array_keys($currentById), array_keys($finalById));
            if (!empty($toDelete)) {
                // Delete upfront to free unique keys for upcoming inserts/updates
                $inPlaceholders = implode(',', array_fill(0, count($toDelete), '?'));
                $sqlDel = "DELETE FROM time_slots WHERE provider_id=? AND slot_date=? AND id IN ($inPlaceholders)";
                $paramsDel = array_merge([$providerId, $date], array_values($toDelete));
                $this->db->execute($sqlDel, $paramsDel);
            }

            // 2) Compute inserts and updates
            $toInsert = [];
            $toUpdate = [];
            foreach ($finalSlots as $s) {
                if (!isset($currentById[$s['id']])) {
                    $toInsert[] = $s;
                } else {
                    $orig = $currentById[$s['id']];
                    $changedTime = ($orig['start_time'] ?? null) !== ($s['start_time'] ?? null);
                    $changedDur = (int)($orig['duration_minutes'] ?? 0) !== (int)($s['duration_minutes'] ?? 0);
                    if ($changedTime || $changedDur) {
                        $toUpdate[] = $s;
                    }
                }
            }

            // 2a) For updates that change start_time, perform a temporary shift to avoid unique key conflicts
            $updatesChangingTime = array_values(array_filter($toUpdate, function ($s) use ($currentById) {
                return ($currentById[$s['id']]['start_time'] ?? null) !== ($s['start_time'] ?? null);
            }));

            if (!empty($updatesChangingTime)) {
                foreach ($updatesChangingTime as $s) {
                    $orig = $currentById[$s['id']];
                    // Move to a temporary second to free exact HH:MM:00 unique key
                    $tempTs = strtotime($orig['slot_date'] . ' ' . $orig['start_time']) + 1; // +1 second
                    $tempTime = date('H:i:s', $tempTs);
                    // Ensure temp time doesn't equal any existing exact time in current set; because current uses :00, +1 sec is safe
                    $sql = "UPDATE time_slots SET start_time=?, updated_at=CURRENT_TIMESTAMP WHERE id=?";
                    $this->db->execute($sql, [$tempTime, $s['id']]);
                }
            }

            // 2b) Apply final updates (set target start_time and duration)
            foreach ($toUpdate as $s) {
                $sql = "UPDATE time_slots SET start_time=?, duration_minutes=?, updated_at=CURRENT_TIMESTAMP WHERE id=?";
                $this->db->execute($sql, [
                    $s['start_time'],
                    (int)$s['duration_minutes'],
                    $s['id']
                ]);
            }

            // 3) Inserts
            foreach ($toInsert as $s) {
                $slot = new TimeSlot($s);
                $data = $slot->toDatabase();
                $sql = "INSERT INTO time_slots (id, provider_id, slot_date, start_time, duration_minutes, slot_type, priority, gravitational_mass, can_move, can_split, can_merge, metadata) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)";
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
            }

            $this->db->commit();
        } catch (\Throwable $e) {
            $this->db->rollback();
            $this->logger->error('Optimization persist failed', ['error' => $e->getMessage()]);
            throw $e;
        }
    }

    private function buildMetrics(array $slots, array $changes, string $TN): array
    {
        $moved = array_filter($changes, fn($c) => in_array($c['type'], ['compact', 'cascade']));
        $totalNeg = 0;
        $totalPos = 0;
        $maxNeg = 0;
        $maxPos = 0;
        $barrierJumps = 0;
        $segmentsCount = 0;

        foreach ($moved as $c) {
            $old = $c['old_start_time'];
            $new = $c['new_start_time'];
            $delta = $this->timeToMinutes($new) - $this->timeToMinutes($old);
            if ($delta < 0) {
                $totalNeg += abs($delta);
                $maxNeg = max($maxNeg, abs($delta));
            }
            if ($delta > 0) {
                $totalPos += $delta;
                $maxPos = max($maxPos, $delta);
            }
        }

        foreach ($slots as $s) {
            if (!empty($s['__barrier_jump'])) {
                $barrierJumps++;
            }
        }

        if (empty($slots)) {
            return [
                'slots_total' => 0,
                'slots_moved_count' => 0,
                'total_shift_negative_minutes' => 0,
                'total_shift_forward_minutes' => 0,
                'max_shift_negative_minutes' => 0,
                'max_shift_forward_minutes' => 0,
                'barrier_jumps' => 0,
                'segments_count' => 0,
                'packing_window_minutes' => 0,
                'total_duration_minutes' => 0,
                'utilization_percent' => 0
            ];
        }

        usort($slots, fn($a, $b) => strcmp($a['start_time'], $b['start_time']));
        $first = $slots[0];
        $last = $slots[count($slots) - 1];
        $firstStart = $this->timeToMinutes($first['start_time']);
        $lastEnd = $this->timeToMinutes($last['start_time']) + (int)$last['duration_minutes'];
        $totalDuration = 0;
        foreach ($slots as $s) {
            $totalDuration += (int)$s['duration_minutes'];
        }
        $window = max(0, $lastEnd - $firstStart);
        $util = $window > 0 ? round(($totalDuration / $window) * 100, 2) : 0;

        return [
            'slots_total' => count($slots),
            'slots_moved_count' => count($moved),
            'total_shift_negative_minutes' => $totalNeg,
            'total_shift_forward_minutes' => $totalPos,
            'max_shift_negative_minutes' => $maxNeg,
            'max_shift_forward_minutes' => $maxPos,
            'barrier_jumps' => $barrierJumps,
            'segments_count' => $segmentsCount,
            'packing_window_minutes' => $window,
            'total_duration_minutes' => $totalDuration,
            'utilization_percent' => $util,
        ];
    }

    private function augmentSlotsWithDiff(array $slots): array
    {
        $out = [];
        foreach ($slots as $s) {
            $orig = $s['original_start_time'] ?? $s['start_time'];
            $new = $s['start_time'];
            $delta = $this->timeToMinutes($new) - $this->timeToMinutes($orig);
            $out[] = array_merge($s, [
                'optimized_start_time' => $new,
                'shift_minutes' => $delta,
                'cascade_shift' => (bool)($s['__cascade'] ?? false),
                'barrier_jump' => (bool)($s['__barrier_jump'] ?? false),
                'moved' => (bool)($s['__moved'] ?? false)
            ]);
        }
        return $out;
    }
}
