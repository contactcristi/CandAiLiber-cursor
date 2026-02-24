<?php

/**
 * 🕐 TIMESTAMP SERVICE
 * 
 * Gestionează timestamp-urile pentru detectarea schimbărilor (polling inteligent)
 * Folosește fișiere pentru performanță maximă (fără query DB)
 */

namespace TimeSlotEngine\Services;

class TimestampService
{
    private string $timestampDir;

    public function __construct(?string $timestampDir = null)
    {
        $this->timestampDir = $timestampDir ?? dirname(__DIR__, 2) . '/storage/timestamps';

        // Creează directorul dacă nu există
        if (!is_dir($this->timestampDir)) {
            mkdir($this->timestampDir, 0755, true);
        }
    }

    /**
     * Obține timestamp-ul ultimei modificări pentru un provider
     * @param string $providerId
     * @return int Unix timestamp (0 dacă nu există)
     */
    public function getLastModified(string $providerId): int
    {
        $file = $this->getTimestampFile($providerId);

        if (!file_exists($file)) {
            return 0;
        }

        $content = @file_get_contents($file);
        return $content ? (int)$content : 0;
    }

    /**
     * Actualizează timestamp-ul pentru un provider (la orice modificare de slot)
     * @param string $providerId
     * @return int Noul timestamp
     */
    public function touch(string $providerId): int
    {
        $timestamp = time();
        $file = $this->getTimestampFile($providerId);

        file_put_contents($file, $timestamp);

        return $timestamp;
    }

    /**
     * Verifică dacă s-a schimbat ceva de la un anumit timestamp
     * @param string $providerId
     * @param int $sinceTimestamp
     * @return array ['changed' => bool, 'lastModified' => int]
     */
    public function hasChanged(string $providerId, int $sinceTimestamp): array
    {
        $lastModified = $this->getLastModified($providerId);

        return [
            'changed' => $lastModified > $sinceTimestamp,
            'lastModified' => $lastModified
        ];
    }

    /**
     * Obține calea fișierului timestamp pentru un provider
     */
    private function getTimestampFile(string $providerId): string
    {
        // Sanitizează provider ID pentru siguranță
        $safeId = preg_replace('/[^a-zA-Z0-9_-]/', '', $providerId);
        return $this->timestampDir . '/' . $safeId . '.timestamp';
    }

    /**
     * Șterge timestamp-ul pentru un provider (cleanup)
     */
    public function delete(string $providerId): bool
    {
        $file = $this->getTimestampFile($providerId);

        if (file_exists($file)) {
            return unlink($file);
        }

        return true;
    }
}
