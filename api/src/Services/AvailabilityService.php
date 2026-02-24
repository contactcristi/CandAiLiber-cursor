<?php

namespace TimeSlotEngine\Services;

use TimeSlotEngine\Services\SlotService;
use DateTime;
use DateInterval;

/**
 * 🎯 AVAILABILITY SERVICE
 * 
 * Serviciu pentru calcularea disponibilității provider-ilor în timp real
 * NO CACHE - Always calculate fresh availability from database
 */
class AvailabilityService
{
    private SlotService $slotService;

    // Configurări business
    private array $businessHours = [
        'start' => '08:00',
        'end' => '18:00'
    ];

    private int $minSlotDuration = 15; // minute
    private int $maxSlotDuration = 480; // 8 ore

    public function __construct(SlotService $slotService)
    {
        $this->slotService = $slotService;
    }

    /**
     * Verifică dacă un provider este disponibil în momentul actual
     */
    public function isAvailableNow(string $providerId, int $startHour = 0, int $endHour = 24): array
    {
        $currentTime = date('H:i:s');
        $currentDate = date('Y-m-d');

        // Set business hours from parameters
        $businessHours = [
            'start' => sprintf('%02d:00', $startHour),
            'end' => sprintf('%02d:00', $endHour)
        ];

        // Obține sloturile pentru astăzi
        $todaySlots = $this->slotService->getSlotsByDate($providerId, $currentDate);

        // Verifică dacă există un slot activ acum
        $currentSlot = null;
        $nextSlot = null;

        foreach ($todaySlots as $slot) {
            $slotStart = $slot['start_time'];
            $slotEnd = $slot['end_time'];

            // Verifică dacă suntem într-un slot activ
            if ($currentTime >= $slotStart && $currentTime <= $slotEnd) {
                $currentSlot = $slot;
                break;
            }

            // Găsește următorul slot
            if ($slotStart > $currentTime && ($nextSlot === null || $slotStart < $nextSlot['start_time'])) {
                $nextSlot = $slot;
            }
        }

        // Check if current time is within business hours
        $currentHour = (int)date('H');
        $withinBusinessHours = ($currentHour >= $startHour && $currentHour < $endHour);

        // Available if no current slot AND within business hours
        $isAvailable = ($currentSlot === null && $withinBusinessHours);

        // Calculează următorul moment disponibil
        $nextAvailableAt = null;
        if (!$isAvailable && $currentSlot !== null) {
            $nextAvailableAt = $currentSlot['end_time'];
        } elseif ($nextSlot !== null) {
            $nextAvailableAt = $nextSlot['start_time'];
        }

        $result = [
            'provider_id' => $providerId,
            'available' => $isAvailable,
            'current_time' => $currentTime,
            'current_date' => $currentDate,
            'business_hours' => sprintf('%02d:00-%02d:00', $startHour, $endHour),
            'reason' => $isAvailable ?
                'Available now' : ($currentSlot ? 'Currently in a booked slot' : 'Outside business hours'),
            'current_slot' => $currentSlot,
            'next_slot' => $nextSlot,
            'next_available_at' => $nextAvailableAt
        ];

        return $result;
    }

    /**
     * Găsește următorul slot disponibil cu durata specificată
     */
    public function getNextAvailableSlot(string $providerId, int $duration = 60, ?string $fromTime = 'now', ?string $date = null, int $startHour = 0, int $endHour = 24): array
    {
        if ($date === null) {
            $date = date('Y-m-d');
        }

        $today = date('Y-m-d');

        if ($fromTime === 'now' || $fromTime === null) {
            // Pentru ziua curentă, folosim ora curentă
            // Pentru zile viitoare, începem de la startHour
            if ($date === $today) {
                $fromTime = date('H:i:s');
            } else {
                $fromTime = sprintf('%02d:00:00', $startHour);
            }
        }

        // Normalize common "from" formats so DateTime::createFromFormat receives expected values.
        // Accept examples: 8, "08", "8:00", "08:00", "08:00:00", etc.
        if ($fromTime !== 'now') {
            $fromTime = trim((string)$fromTime);

            // numeric hour -> convert to HH:00:00
            if (is_numeric($fromTime) && preg_match('/^\d{1,2}$/', $fromTime)) {
                $hour = (int)$fromTime;
                $fromTime = sprintf('%02d:00:00', $hour);
            } elseif (preg_match('/^\d{1,2}:\d{2}$/', $fromTime)) {
                // HH:MM -> add seconds
                $fromTime = $fromTime . ':00';
            } elseif (!preg_match('/^\d{1,2}:\d{2}:\d{2}$/', $fromTime)) {
                // Anything else is unexpected — fallback to safe default
                if ($date === $today) {
                    $fromTime = date('H:i:s');
                } else {
                    $fromTime = sprintf('%02d:00:00', $startHour);
                }
            }
        }

        // Validare parametri
        if ($duration < $this->minSlotDuration || $duration > $this->maxSlotDuration) {
            throw new \InvalidArgumentException("Duration must be between {$this->minSlotDuration} and {$this->maxSlotDuration} minutes");
        }

        // Set business hours from parameters
        $businessStartTime = sprintf('%02d:00:00', $startHour);
        $businessEndTime = sprintf('%02d:00:00', $endHour);

        // Obține sloturile ocupate pentru data specificată
        $occupiedSlots = $this->slotService->getSlotsByDate($providerId, $date);

        // Construiește timeline-ul cu sloturile libere
        $freeSlots = $this->calculateFreeSlots($occupiedSlots, $date, $fromTime, $businessEndTime);

        // Găsește primul slot liber cu durata suficientă
        $nextAvailable = null;
        foreach ($freeSlots as $freeSlot) {
            // Check if slot starts within business hours
            if ($freeSlot['start_time'] >= $businessStartTime && $freeSlot['start_time'] < $businessEndTime) {
                if ($freeSlot['duration_minutes'] >= $duration) {
                    $nextAvailable = [
                        'start_time' => $freeSlot['start_time'],
                        'end_time' => $this->addMinutesToTime($freeSlot['start_time'], $duration),
                        'date' => $date,
                        'duration_available' => $freeSlot['duration_minutes'],
                        'requested_duration' => $duration
                    ];
                    break;
                }
            }
        }

        // If no slot found today, try tomorrow
        if ($nextAvailable === null && $date === date('Y-m-d')) {
            $tomorrowDate = date('Y-m-d', strtotime('+1 day'));
            $tomorrowSlots = $this->slotService->getSlotsByDate($providerId, $tomorrowDate);
            $tomorrowFreeSlots = $this->calculateFreeSlots($tomorrowSlots, $tomorrowDate, $businessStartTime, $businessEndTime);

            foreach ($tomorrowFreeSlots as $freeSlot) {
                if ($freeSlot['duration_minutes'] >= $duration) {
                    $nextAvailable = [
                        'start_time' => $freeSlot['start_time'],
                        'end_time' => $this->addMinutesToTime($freeSlot['start_time'], $duration),
                        'date' => $tomorrowDate,
                        'duration_available' => $freeSlot['duration_minutes'],
                        'requested_duration' => $duration
                    ];
                    break;
                }
            }
        }

        // Calculează timpul rămas până la disponibilitate
        $timeUntilAvailable = null;
        if ($nextAvailable !== null) {
            $timeUntilAvailable = $this->calculateTimeDifference($fromTime, $nextAvailable['start_time']);
        }

        $result = [
            'provider_id' => $providerId,
            'next_available' => $nextAvailable ? $nextAvailable['date'] . ' ' . $nextAvailable['start_time'] : null,
            'duration' => $duration,
            'business_hours' => sprintf('%02d:00-%02d:00', $startHour, $endHour),
            'current_time' => $fromTime,
            'time_until_available' => $timeUntilAvailable,
            'slot_details' => $nextAvailable
        ];

        return $result;
    }

    /**
     * Obține toate sloturile disponibile într-o fereastră temporală
     */
    public function getAvailabilityWindow(string $providerId, ?string $fromTime = null, int $hours = 8, int $minDuration = 30, ?string $date = null, int $startHour = 0, int $endHour = 24): array
    {
        if ($date === null) {
            $date = date('Y-m-d');
        }

        $today = date('Y-m-d');

        // If caller did not provide 'from' (null) or explicitly passed 'now', pick defaults
        if ($fromTime === null || $fromTime === 'now') {
            // Pentru ziua curentă, folosim ora curentă
            // Pentru zile viitoare, începem de la startHour
            if ($date === $today) {
                $fromTime = date('H:i:s');
            } else {
                $fromTime = sprintf('%02d:00:00', $startHour);
            }
        }

        // Normalize common "from" formats so DateTime::createFromFormat receives expected values.
        // Accept examples: 8, "08", "8:00", "08:00", "08:00:00", etc.
        $fromTime = trim((string)$fromTime);
        if (is_numeric($fromTime) && preg_match('/^\d{1,2}$/', $fromTime)) {
            $hour = (int)$fromTime;
            $fromTime = sprintf('%02d:00:00', $hour);
        } elseif (preg_match('/^\d{1,2}:\d{2}$/', $fromTime)) {
            // HH:MM -> add seconds
            $fromTime = $fromTime . ':00';
        } elseif (!preg_match('/^\d{1,2}:\d{2}:\d{2}$/', $fromTime)) {
            // Anything else is unexpected — fallback to safe default
            if ($date === $today) {
                $fromTime = date('H:i:s');
            } else {
                $fromTime = sprintf('%02d:00:00', $startHour);
            }
        }

        // Calculează timpul de sfârșit al ferestrei folosind obiecte DateTime
        // pentru a detecta corect overflow-ul peste miezul nopții (ex: hours >= 24)
        $businessEndTime = sprintf('%02d:00:00', $endHour);

        // Build a date-aware DateTime so adding minutes doesn't silently wrap to next day
        $fromDateTime = DateTime::createFromFormat('Y-m-d H:i:s', "{$date} {$fromTime}") ?: DateTime::createFromFormat('Y-m-d H:i', "{$date} {$fromTime}");

        // If createFromFormat failed for some reason, fall back to a safe DateTime to avoid __clone on non-object
        if ($fromDateTime === false || $fromDateTime === null) {
            if ($date === $today) {
                $fromDateTime = DateTime::createFromFormat('Y-m-d H:i:s', "{$date} " . date('H:i:s'));
            } else {
                $fromDateTime = DateTime::createFromFormat('Y-m-d H:i:s', "{$date} " . sprintf('%02d:00:00', $startHour));
            }
            // if still false, use now
            if ($fromDateTime === false || $fromDateTime === null) {
                $fromDateTime = new DateTime();
            }
        }

        $endDateTime = (clone $fromDateTime)->add(new DateInterval("PT" . (int)($hours * 60) . "M"));

        // If adding the window crosses into the next day (wrap), cap to business end time
        if ($endDateTime->format('Y-m-d') !== $fromDateTime->format('Y-m-d')) {
            $endTime = $businessEndTime;
        } else {
            $endTime = $endDateTime->format('H:i:s');
            // Still cap to business end if computed end is beyond it
            if ($endTime > $businessEndTime) {
                $endTime = $businessEndTime;
            }
        }

        // Obține sloturile ocupate
        $occupiedSlots = $this->slotService->getSlotsByDate($providerId, $date);

        // Calculează sloturile libere în fereastra temporală
        $freeSlots = $this->calculateFreeSlots($occupiedSlots, $date, $fromTime, $endTime);

        // Filtrează doar sloturile cu durata minimă
        $availableSlots = array_filter($freeSlots, function ($slot) use ($minDuration) {
            return $slot['duration_minutes'] >= $minDuration;
        });

        // Calculează statistici
        $totalFreeTime = array_sum(array_column($availableSlots, 'duration_minutes'));

        // array_filter preserves keys; make sure we access the first element safely
        $flattened = array_values($availableSlots);
        $nextImmediate = !empty($flattened) && isset($flattened[0]['start_time']) ? $flattened[0]['start_time'] : null;

        $result = [
            'available_slots' => array_values($availableSlots),
            'window' => [
                'from' => $fromTime,
                'to' => $endTime,
                'duration_hours' => $hours,
                'date' => $date
            ],
            'statistics' => [
                'total_slots' => count($availableSlots),
                'total_free_minutes' => $totalFreeTime,
                'total_free_hours' => round($totalFreeTime / 60, 2),
                'next_immediate' => $nextImmediate,
                'average_slot_duration' => !empty($availableSlots) ? round($totalFreeTime / count($availableSlots)) : 0
            ]
        ];

        return $result;
    }

    /**
     * Returnează segmentele disponibile (start times) pentru fiecare fereastră găsită
     * - discrete_starts: listă de start times separate cu pasul step_minutes (or minDuration)
     * - first_allowed_start / last_allowed_start: intervalul continuu în care se poate rezerva (last = end - minDuration)
     * - continuous_range: returned for windows that can fit at least 3 segments
     *
     * Options added:
     * - stepMinutes (int|null): step size in minutes for discrete starts (defaults to minDuration)
     * - maxResults (int|null): maximum discrete start entries to return per window
     * - stepAlignment (string): how to align first start to step grid: 'none'|'floor'|'ceil'|'nearest'|'grid'
     */
    public function getAvailabilitySegments(string $providerId, ?string $fromTime = null, int $hours = 8, int $minDuration = 30, ?string $date = null, int $startHour = 0, int $endHour = 24, ?int $stepMinutes = null, ?int $maxResults = null, string $stepAlignment = 'none', ?int $maxTotalResults = null): array
    {
        if ($date === null) {
            $date = date('Y-m-d');
        }

        // Reuse availability window computation (it already filters windows by min_duration)
        $window = $this->getAvailabilityWindow($providerId, $fromTime, $hours, $minDuration, $date, $startHour, $endHour);
        $available = $window['available_slots'] ?? [];

        // Helpers
        $timeToSeconds = function (string $t) {
            if ($t === '24:00' || $t === '24:00:00') return 24 * 3600;
            $parts = explode(':', $t);
            $h = (int)($parts[0] ?? 0);
            $m = (int)($parts[1] ?? 0);
            $s = (int)($parts[2] ?? 0);
            return $h * 3600 + $m * 60 + $s;
        };

        $secondsToTime = function (int $s) {
            if ($s >= 24 * 3600) return '24:00:00';
            return sprintf('%02d:%02d:%02d', floor($s / 3600), floor(($s % 3600) / 60), $s % 60);
        };

        $results = [];
        $allSegments = [];
        $totalCollected = 0; // global total across windows
        $truncated = false;
        $stopProcessing = false; // stop outer loop when global limit reached after finishing current window

        foreach ($available as $w) {
            $start = $w['start_time'];
            $end = $w['end_time'];

            $startSec = $timeToSeconds($start);
            $endSec = $timeToSeconds($end);

            $windowDurationSec = $endSec - $startSec;
            if ($windowDurationSec < ($minDuration * 60)) {
                // shouldn't happen because window was filtered by minDuration, but keep safe
                continue;
            }

            $minDurSec = $minDuration * 60;
            $segmentsCount = (int)floor($windowDurationSec / $minDurSec);

            // Compute first allowed start and last allowed start (so a segment of minDuration fits)
            $firstStartSec = $startSec;
            $lastStartSec = $endSec - $minDurSec;

            // Compute effective step
            $actualStepMinutes = $stepMinutes ?? $minDuration;
            if ($actualStepMinutes <= 0) $actualStepMinutes = $minDuration;
            $stepSec = $actualStepMinutes * 60;

            // Align first start based on step_alignment if requested
            if ($stepAlignment !== 'none') {
                // anchor alignment to midnight (00:00 of day)
                $anchor = 0; // seconds since midnight

                $relative = $firstStartSec - $anchor;
                if ($relative < 0) $relative = 0;

                switch ($stepAlignment) {
                    case 'floor':
                        $aligned = (int)(floor($relative / $stepSec) * $stepSec) + $anchor;
                        break;
                    case 'ceil':
                        $aligned = (int)(ceil($relative / $stepSec) * $stepSec) + $anchor;
                        break;
                    case 'nearest':
                        $aligned = (int)(round($relative / $stepSec) * $stepSec) + $anchor;
                        break;
                    case 'grid':
                        // grid = floor alignment to grid (midnight multiples)
                        $aligned = (int)(floor($relative / $stepSec) * $stepSec) + $anchor;
                        break;
                    default:
                        $aligned = $firstStartSec;
                }

                // ensure aligned start is not before window start
                if ($aligned < $firstStartSec) {
                    // if ceil or nearest made it < window start, move to next step
                    if ($stepAlignment === 'ceil') {
                        $aligned = (int)(ceil($firstStartSec / $stepSec) * $stepSec);
                    } elseif ($stepAlignment === 'nearest') {
                        // keep nearest but ensure >= firstStart
                        if ($aligned < $firstStartSec) {
                            $aligned = (int)(ceil($firstStartSec / $stepSec) * $stepSec);
                        }
                    } else {
                        $aligned = $firstStartSec;
                    }
                }

                $firstStartSec = $aligned;
            }

            // Build discrete starts spaced by stepSec (apply per-window maxResults if provided)
            $discrete = [];
            $count = 0;
            for ($s = $firstStartSec; $s <= $lastStartSec; $s += $stepSec) {
                // Respect global limit if provided
                if ($maxTotalResults !== null && $maxTotalResults > 0 && $totalCollected >= $maxTotalResults) {
                    $truncated = true;
                    $stopProcessing = true;
                    break; // stop adding more starts for this window and finish current window
                }

                $discrete[] = $secondsToTime((int)$s);
                $count++;
                $totalCollected++;

                // Per-window limit
                if ($maxResults !== null && $maxResults > 0 && $count >= $maxResults) break;
            }

            // If the window can fit at least 3 segments (by minDuration), expose a continuous range of booking starts
            $continuous = null;
            if ($segmentsCount >= 3) {
                $continuous = [
                    'from' => $secondsToTime($firstStartSec),
                    'to' => $secondsToTime($lastStartSec)
                ];
            }

            $entry = [
                'window_start' => $start,
                'window_end' => $end,
                'duration_minutes' => (int)round($windowDurationSec / 60),
                'min_duration' => $minDuration,
                'segments_count' => $segmentsCount,
                'first_allowed_start' => $secondsToTime($firstStartSec),
                'last_allowed_start' => $secondsToTime($lastStartSec),
                'discrete_starts' => $discrete,
                'discrete_count' => count($discrete)
            ];

            if ($continuous !== null) $entry['continuous_range'] = $continuous;

            $results[] = $entry;
            // append to global flat list
            foreach ($discrete as $ds) {
                $allSegments[] = ['start_time' => $ds, 'window_start' => $start, 'window_end' => $end];
            }

            if ($stopProcessing) {
                // Global limit reached — stop processing further windows
                break;
            }
        }

        $result = [
            'provider_id' => $providerId,
            'date' => $date,
            'min_duration' => $minDuration,
            'step_minutes' => $stepMinutes ?? $minDuration,
            'step_alignment' => $stepAlignment,
            'windows' => $results,
            'all_segments' => $allSegments,
            'window_summary' => [
                'total_windows' => count($results),
                'total_segments' => count($allSegments)
            ]
        ];

        if ($maxTotalResults !== null) {
            $result['window_summary']['max_total_results'] = (int)$maxTotalResults;
            $result['window_summary']['truncated'] = $truncated === true;
            $result['window_summary']['collected_segments'] = $totalCollected;
        }

        return $result;
    }

    /**
     * Calculează countdown-ul până la următorul moment liber
     */
    public function getCountdownToNextFree(string $providerId, int $duration = 60, int $startHour = 0, int $endHour = 24): array
    {
        $currentTime = date('H:i:s');
        $currentDate = date('Y-m-d');

        $nextAvailableResult = $this->getNextAvailableSlot($providerId, $duration, $currentTime, $currentDate, $startHour, $endHour);

        if ($nextAvailableResult['next_available'] === null || !isset($nextAvailableResult['slot_details']) || $nextAvailableResult['slot_details'] === null) {
            return [
                'provider_id' => $providerId,
                'message' => 'No available slots found for today',
                'business_hours' => sprintf('%02d:00-%02d:00', $startHour, $endHour),
                'current_time' => $currentTime,
                'next_available' => null
            ];
        }

        $targetTime = $nextAvailableResult['slot_details']['start_time'];
        $timeDiff = $this->calculateTimeDifference($currentTime, $targetTime);

        return [
            'provider_id' => $providerId,
            'current_time' => $currentTime,
            'business_hours' => sprintf('%02d:00-%02d:00', $startHour, $endHour),
            'countdown' => [
                'hours' => $timeDiff['hours'],
                'minutes' => $timeDiff['minutes'],
                'seconds' => $timeDiff['seconds'],
                'total_minutes' => $timeDiff['total_minutes'],
                'status' => 'next_slot',
                'message' => 'Countdown to next available slot'
            ],
            'next_available' => $nextAvailableResult['next_available'],
            'slot_details' => $nextAvailableResult['slot_details']
        ];
    }

    /**
     * Sugerează timpul optimal pentru programarea unui slot
     */
    public function suggestOptimalTime(string $providerId, int $duration = 60, string $priority = 'medium', ?string $date = null, int $startHour = 0, int $endHour = 24): array
    {
        if ($date === null) {
            $date = date('Y-m-d');
        }

        // Pentru ziua curentă, începem de la NOW
        // Pentru zile viitoare, începem de la startHour
        $today = date('Y-m-d');
        if ($date === $today) {
            $fromTime = 'now';
        } else {
            $fromTime = sprintf('%02d:00:00', $startHour);
        }

        // Calculează câte ore rămân până la endHour
        $hoursWindow = ($date === $today) ? 24 : ($endHour - $startHour);

        $window = $this->getAvailabilityWindow($providerId, $fromTime, $hoursWindow, $duration, $date, $startHour, $endHour);
        $availableSlots = $window['available_slots'];

        if (empty($availableSlots)) {
            return [
                'provider_id' => $providerId,
                'duration' => $duration,
                'preferences' => $priority,
                'business_hours' => sprintf('%02d:00-%02d:00', $startHour, $endHour),
                'suggestions' => [],
                'total_suggestions' => 0
            ];
        }

        // Algoritm de sugestie bazat pe prioritate
        $scoredSlots = [];

        foreach ($availableSlots as $slot) {
            $score = $this->calculateSlotScore($slot, $priority, $duration);
            $scoredSlots[] = [
                'datetime' => $date . ' ' . $slot['start_time'],
                'type' => 'optimal',
                'score' => $score / 100.0, // Normalize to 0-1 range
                'reason' => 'Available slot based on ' . $priority . ' priority'
            ];
        }

        // Sort by score descending
        usort($scoredSlots, function ($a, $b) {
            return $b['score'] <=> $a['score'];
        });

        // Take top 3 suggestions
        $topSuggestions = array_slice($scoredSlots, 0, 3);

        return [
            'provider_id' => $providerId,
            'duration' => $duration,
            'preferences' => $priority,
            'business_hours' => sprintf('%02d:00-%02d:00', $startHour, $endHour),
            'suggestions' => $topSuggestions,
            'total_suggestions' => count($topSuggestions)
        ];
    }

    /**
     * Calculează sloturile libere dintr-un timeline
     */
    private function calculateFreeSlots(array $occupiedSlots, string $date, ?string $fromTime = null, ?string $toTime = null): array
    {
        if ($fromTime === null) {
            $fromTime = $this->businessHours['start'];
        }
        if ($toTime === null) {
            $toTime = $this->businessHours['end'];
        }

        // Sortează sloturile ocupate după ora de început
        usort($occupiedSlots, function ($a, $b) {
            return strcmp($a['start_time'], $b['start_time']);
        });

        $freeSlots = [];
        $currentTime = $fromTime;

        foreach ($occupiedSlots as $slot) {
            $slotStart = $slot['start_time'];
            $slotEnd = $slot['end_time'];

            // Saltă sloturile care se termină înainte de timpul de început
            if ($slotEnd <= $fromTime) {
                continue;
            }

            // Oprire la sloturile care încep după timpul de sfârșit
            if ($slotStart >= $toTime) {
                break;
            }

            // Ajustează slotul dacă se suprapune cu fereastra noastră
            $effectiveStart = max($slotStart, $fromTime);
            $effectiveEnd = min($slotEnd, $toTime);

            // Adaugă slot liber înainte de slotul ocupat
            if ($currentTime < $effectiveStart) {
                $duration = $this->calculateMinutesDifference($currentTime, $effectiveStart);
                if ($duration >= $this->minSlotDuration) {
                    $freeSlots[] = [
                        'start_time' => $currentTime,
                        'end_time' => $effectiveStart,
                        'duration_minutes' => $duration,
                        'type' => 'free'
                    ];
                }
            }

            $currentTime = max($currentTime, $effectiveEnd);
        }

        // Adaugă slotul liber final (dacă există)
        if ($currentTime < $toTime) {
            $duration = $this->calculateMinutesDifference($currentTime, $toTime);
            if ($duration >= $this->minSlotDuration) {
                $freeSlots[] = [
                    'start_time' => $currentTime,
                    'end_time' => $toTime,
                    'duration_minutes' => $duration,
                    'type' => 'free'
                ];
            }
        }

        return $freeSlots;
    }

    /**
     * Calculează scorul pentru un slot bazat pe prioritate
     */
    private function calculateSlotScore(array $slot, string $priority, int $duration): int
    {
        $score = 0;
        $startTime = $slot['start_time'];
        $hour = (int)substr($startTime, 0, 2);

        // Scoruri bazate pe prioritate și ora zilei
        switch ($priority) {
            case 'high':
                // Preferă dimineața (9-11) pentru prioritate înaltă
                if ($hour >= 9 && $hour <= 11) $score += 100;
                elseif ($hour >= 14 && $hour <= 16) $score += 80;
                else $score += 50;
                break;

            case 'low':
                // Preferă sfârșitul zilei pentru prioritate scăzută
                if ($hour >= 16 && $hour <= 18) $score += 100;
                elseif ($hour >= 14 && $hour <= 16) $score += 80;
                else $score += 60;
                break;

            default: // medium
                // Distribuție echilibrată pentru prioritate medie
                if ($hour >= 10 && $hour <= 16) $score += 90;
                else $score += 70;
        }

        // Bonus pentru sloturile cu durată exactă (fără pierdere de timp)
        if ($slot['duration_minutes'] == $duration) {
            $score += 20;
        } elseif ($slot['duration_minutes'] < $duration * 1.5) {
            $score += 10;
        }

        // Bonus pentru sloturile imediat disponibile
        $now = date('H:i:s');
        if ($startTime <= $this->addMinutesToTime($now, 30)) {
            $score += 15;
        }

        return $score;
    }

    /**
     * Returnează motivele pentru scorul acordat
     */
    private function getScoreReasons(array $slot, string $priority, int $duration): array
    {
        $reasons = [];
        $hour = (int)substr($slot['start_time'], 0, 2);

        if ($priority === 'high' && $hour >= 9 && $hour <= 11) {
            $reasons[] = 'Optimal morning slot for high priority';
        } elseif ($priority === 'low' && $hour >= 16) {
            $reasons[] = 'Good evening slot for low priority';
        } elseif ($priority === 'medium' && $hour >= 10 && $hour <= 16) {
            $reasons[] = 'Good midday slot for medium priority';
        }

        if ($slot['duration_minutes'] == $duration) {
            $reasons[] = 'Perfect duration match';
        }

        $now = date('H:i:s');
        if ($slot['start_time'] <= $this->addMinutesToTime($now, 30)) {
            $reasons[] = 'Available immediately';
        }

        return $reasons;
    }

    /**
     * Utilitare pentru calcule temporale
     */
    private function addMinutesToTime(string $time, int $minutes): string
    {
        $datetime = DateTime::createFromFormat('H:i:s', $time);
        if (!$datetime) {
            $datetime = DateTime::createFromFormat('H:i', $time);
        }
        $datetime->add(new DateInterval("PT" . (int)$minutes . "M"));
        return $datetime->format('H:i:s');
    }

    private function calculateMinutesDifference(string $timeStart, string $timeEnd): int
    {
        $start = DateTime::createFromFormat('H:i:s', $timeStart) ?: DateTime::createFromFormat('H:i', $timeStart);
        $end = DateTime::createFromFormat('H:i:s', $timeEnd) ?: DateTime::createFromFormat('H:i', $timeEnd);

        $diffSeconds = $end->getTimestamp() - $start->getTimestamp();
        return (int)round($diffSeconds / 60);
    }

    private function calculateTimeDifference(string $timeStart, string $timeEnd): array
    {
        $start = DateTime::createFromFormat('H:i:s', $timeStart) ?: DateTime::createFromFormat('H:i', $timeStart);
        $end = DateTime::createFromFormat('H:i:s', $timeEnd) ?: DateTime::createFromFormat('H:i', $timeEnd);

        $diffSeconds = $end->getTimestamp() - $start->getTimestamp();
        $totalMinutes = (int)round($diffSeconds / 60);
        $seconds = $diffSeconds % 60;

        return [
            'total_minutes' => $totalMinutes,
            'hours' => floor($totalMinutes / 60),
            'minutes' => $totalMinutes % 60,
            'seconds' => (int)$seconds,
            'formatted' => sprintf('%02d:%02d', floor($totalMinutes / 60), $totalMinutes % 60)
        ];
    }

    private function formatCountdown(array $timeDiff): string
    {
        if ($timeDiff['total_minutes'] <= 0) {
            return 'Available now';
        } elseif ($timeDiff['hours'] > 0) {
            return "{$timeDiff['hours']}h {$timeDiff['minutes']}m";
        } else {
            return "{$timeDiff['minutes']}m";
        }
    }
}
