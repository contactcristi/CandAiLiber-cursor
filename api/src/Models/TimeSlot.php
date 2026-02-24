<?php

/**
 * 🎯 TIME SLOT ENGINE - TIME SLOT MODEL
 * 
 * Reprezintă entitatea pură temporală - client agnostic
 */

namespace TimeSlotEngine\Models;

use JsonSerializable;
use InvalidArgumentException;

class TimeSlot implements JsonSerializable
{
    // Slot types
    public const TYPE_BOOKING = 'BOOKING';
    public const TYPE_BUFFER = 'BUFFER';
    public const TYPE_PAUSE = 'PAUSE';
    public const TYPE_FIXED = 'FIXED';

    // Valid slot types
    public const VALID_TYPES = [
        self::TYPE_BOOKING,
        self::TYPE_BUFFER,
        self::TYPE_PAUSE,
        self::TYPE_FIXED
    ];

    private string $id;
    private string $providerId;
    private string $slotDate;
    private string $startTime;
    private int $durationMinutes;
    private string $slotType;
    private int $priority;
    private float $gravityWeight;
    private bool $canMove;
    private bool $canSplit;
    private bool $canMerge;
    private array $metadata;
    private ?string $createdAt;
    private ?string $updatedAt;

    public function __construct(array $data = [])
    {
        $this->id = $data['id'] ?? $this->generateId();
        $this->providerId = $data['provider_id'] ?? '';
        $this->slotDate = $data['slot_date'] ?? date('Y-m-d');
        $this->startTime = $data['start_time'] ?? '09:00:00';
        $this->durationMinutes = (int)($data['duration_minutes'] ?? 60);
        $this->slotType = $data['slot_type'] ?? self::TYPE_BOOKING;
        $this->priority = (int)($data['priority'] ?? 5);
        $this->gravityWeight = (float)($data['gravitational_mass'] ?? $data['gravity_weight'] ?? 1.0);
        $this->canMove = (bool)($data['can_move'] ?? true);
        $this->canSplit = (bool)($data['can_split'] ?? true);
        $this->canMerge = (bool)($data['can_merge'] ?? true);

        // Handle metadata properly to avoid warnings
        $metadataValue = $data['metadata'] ?? null;
        if (is_string($metadataValue) && !empty($metadataValue)) {
            $this->metadata = json_decode($metadataValue, true) ?? [];
        } elseif (is_array($metadataValue)) {
            $this->metadata = $metadataValue;
        } else {
            $this->metadata = [];
        }

        $this->createdAt = $data['created_at'] ?? null;
        $this->updatedAt = $data['updated_at'] ?? null;

        $this->validate();
    }

    // Getters
    public function getId(): string
    {
        return $this->id;
    }
    public function getProviderId(): string
    {
        return $this->providerId;
    }
    public function getSlotDate(): string
    {
        return $this->slotDate;
    }
    public function getStartTime(): string
    {
        return $this->startTime;
    }
    public function getDurationMinutes(): int
    {
        return $this->durationMinutes;
    }
    public function getSlotType(): string
    {
        return $this->slotType;
    }
    public function getPriority(): int
    {
        return $this->priority;
    }
    public function getGravityWeight(): float
    {
        return $this->gravityWeight;
    }
    public function canMove(): bool
    {
        return $this->canMove;
    }
    public function canSplit(): bool
    {
        return $this->canSplit;
    }
    public function canMerge(): bool
    {
        return $this->canMerge;
    }
    public function getMetadata(): array
    {
        return $this->metadata;
    }
    public function getCreatedAt(): ?string
    {
        return $this->createdAt;
    }
    public function getUpdatedAt(): ?string
    {
        return $this->updatedAt;
    }

    // Setters with validation
    public function setProviderId(string $providerId): self
    {
        $this->providerId = $providerId;
        return $this;
    }

    public function setSlotDate(string $slotDate): self
    {
        if (!$this->isValidDate($slotDate)) {
            throw new InvalidArgumentException('Invalid slot date format');
        }
        $this->slotDate = $slotDate;
        return $this;
    }

    public function setStartTime(string $startTime): self
    {
        if (!$this->isValidTime($startTime)) {
            throw new InvalidArgumentException('Invalid start time format');
        }
        $this->startTime = $startTime;
        return $this;
    }

    public function setDurationMinutes(int $durationMinutes): self
    {
        if ($durationMinutes < 1 || $durationMinutes > 720) { // Max 12 hours
            throw new InvalidArgumentException('Duration must be between 1 and 720 minutes');
        }
        $this->durationMinutes = $durationMinutes;
        return $this;
    }

    public function setSlotType(string $slotType): self
    {
        if (!in_array($slotType, self::VALID_TYPES, true)) {
            throw new InvalidArgumentException('Invalid slot type');
        }
        $this->slotType = $slotType;
        return $this;
    }

    public function setPriority(int $priority): self
    {
        if ($priority < 1 || $priority > 10) {
            throw new InvalidArgumentException('Priority must be between 1 and 10');
        }
        $this->priority = $priority;
        return $this;
    }

    public function setGravityWeight(float $gravityWeight): self
    {
        if ($gravityWeight < 0 || $gravityWeight > 10) {
            throw new InvalidArgumentException('Gravity weight must be between 0 and 10');
        }
        $this->gravityWeight = $gravityWeight;
        return $this;
    }

    public function setCanMove(bool $canMove): self
    {
        $this->canMove = $canMove;
        return $this;
    }

    public function setCanSplit(bool $canSplit): self
    {
        $this->canSplit = $canSplit;
        return $this;
    }

    public function setCanMerge(bool $canMerge): self
    {
        $this->canMerge = $canMerge;
        return $this;
    }

    public function setMetadata(array $metadata): self
    {
        $this->metadata = $metadata;
        return $this;
    }

    /**
     * Get end time calculated from start time + duration
     */
    public function getEndTime(): string
    {
        $startTimestamp = strtotime($this->slotDate . ' ' . $this->startTime);
        $endTimestamp = $startTimestamp + ($this->durationMinutes * 60);
        return date('H:i:s', $endTimestamp);
    }

    /**
     * Get full start datetime
     */
    public function getStartDateTime(): string
    {
        return $this->slotDate . ' ' . $this->startTime;
    }

    /**
     * Get full end datetime
     */
    public function getEndDateTime(): string
    {
        return $this->slotDate . ' ' . $this->getEndTime();
    }

    /**
     * Check if this slot overlaps with another
     */
    public function overlapsWith(TimeSlot $other): bool
    {
        if ($this->slotDate !== $other->getSlotDate()) {
            return false;
        }

        $thisStart = strtotime($this->getStartDateTime());
        $thisEnd = strtotime($this->getEndDateTime());
        $otherStart = strtotime($other->getStartDateTime());
        $otherEnd = strtotime($other->getEndDateTime());

        return ($thisStart < $otherEnd) && ($thisEnd > $otherStart);
    }

    /**
     * Check if this slot is adjacent to another (for merging)
     */
    public function isAdjacentTo(TimeSlot $other): bool
    {
        if ($this->slotDate !== $other->getSlotDate()) {
            return false;
        }

        $thisEnd = strtotime($this->getEndDateTime());
        $otherStart = strtotime($other->getStartDateTime());
        $otherEnd = strtotime($other->getEndDateTime());
        $thisStart = strtotime($this->getStartDateTime());

        // Check if one slot ends exactly when the other starts
        return ($thisEnd === $otherStart) || ($otherEnd === $thisStart);
    }

    /**
     * Can this slot be merged with another?
     */
    public function canMergeWith(TimeSlot $other): bool
    {
        return $this->canMerge &&
            $other->canMerge() &&
            $this->isAdjacentTo($other) &&
            $this->slotType === $other->getSlotType() &&
            $this->providerId === $other->getProviderId();
    }

    /**
     * Convert to database array
     */
    public function toDatabase(): array
    {
        return [
            'id' => $this->id,
            'provider_id' => $this->providerId,
            'slot_date' => $this->slotDate,
            'start_time' => $this->startTime,
            'duration_minutes' => $this->durationMinutes,
            'slot_type' => $this->slotType,
            'priority' => $this->priority,
            'gravitational_mass' => $this->gravityWeight, // Fixed column name
            'can_move' => $this->canMove,
            'can_split' => $this->canSplit,
            'can_merge' => $this->canMerge,
            'metadata' => json_encode($this->metadata)
        ];
    }

    /**
     * JSON serialization
     */
    public function jsonSerialize(): array
    {
        return [
            'id' => $this->id,
            'provider_id' => $this->providerId,
            'slot_date' => $this->slotDate,
            'start_time' => $this->startTime,
            'end_time' => $this->getEndTime(),
            'duration_minutes' => $this->durationMinutes,
            'slot_type' => $this->slotType,
            'priority' => $this->priority,
            'gravitational_mass' => $this->gravityWeight, // Fixed column name
            'can_move' => $this->canMove,
            'can_split' => $this->canSplit,
            'can_merge' => $this->canMerge,
            'metadata' => $this->metadata,
            'created_at' => $this->createdAt,
            'updated_at' => $this->updatedAt
        ];
    }

    /**
     * Validate slot data
     */
    private function validate(): void
    {
        if (empty($this->providerId)) {
            throw new InvalidArgumentException('Provider ID is required');
        }

        if (!$this->isValidDate($this->slotDate)) {
            throw new InvalidArgumentException('Invalid slot date');
        }

        if (!$this->isValidTime($this->startTime)) {
            throw new InvalidArgumentException('Invalid start time');
        }

        if (!in_array($this->slotType, self::VALID_TYPES, true)) {
            throw new InvalidArgumentException('Invalid slot type');
        }

        if ($this->priority < 1 || $this->priority > 10) {
            throw new InvalidArgumentException('Priority must be between 1 and 10');
        }

        if ($this->durationMinutes < 1 || $this->durationMinutes > 720) {
            throw new InvalidArgumentException('Duration must be between 1 and 720 minutes');
        }
    }

    /**
     * Generate unique ID
     */
    private function generateId(): string
    {
        return uniqid('slot_', true);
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
        // Accept both HH:MM and HH:MM:SS formats
        return (bool)preg_match('/^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$/', $time);
    }
}
