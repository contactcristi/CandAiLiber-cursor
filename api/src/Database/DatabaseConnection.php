<?php

/**
 * 🎯 TIME SLOT ENGINE - DATABASE CONNECTION
 * 
 * Gestionează conexiunea la baza de date MySQL optimizată pentru shared hosting
 */

namespace TimeSlotEngine\Database;

use PDO;
use PDOException;
use RuntimeException;

class DatabaseConnection
{
    private ?PDO $pdo = null;
    private array $config;

    public function __construct(array $config)
    {
        $this->config = array_merge([
            'host' => 'localhost',
            'charset' => 'utf8mb4',
            'options' => [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_AUTOCOMMIT => true, // Ensure autocommit is ON
                PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4"
            ]
        ], $config);

        $this->validateConfig();
    }

    /**
     * Get PDO connection instance (lazy loading)
     */
    public function getPdo(): PDO
    {
        if ($this->pdo === null) {
            $this->connect();
        }

        return $this->pdo;
    }

    /**
     * Execute query and return results
     */
    public function query(string $sql, array $params = []): array
    {
        try {
            $stmt = $this->getPdo()->prepare($sql);
            $stmt->execute($params);
            return $stmt->fetchAll();
        } catch (PDOException $e) {
            throw new RuntimeException('Query failed: ' . $e->getMessage());
        }
    }

    /**
     * Execute query and return single result
     */
    public function queryOne(string $sql, array $params = []): ?array
    {
        try {
            $stmt = $this->getPdo()->prepare($sql);
            $stmt->execute($params);
            $result = $stmt->fetch();
            return $result === false ? null : $result;
        } catch (PDOException $e) {
            throw new RuntimeException('Query failed: ' . $e->getMessage());
        }
    }

    /**
     * Execute insert/update/delete and return affected rows
     */
    public function execute(string $sql, array $params = []): int
    {
        try {
            $stmt = $this->getPdo()->prepare($sql);
            $stmt->execute($params);
            return $stmt->rowCount();
        } catch (PDOException $e) {
            throw new RuntimeException('Execute failed: ' . $e->getMessage());
        }
    }

    /**
     * Get last inserted ID
     */
    public function lastInsertId(): string
    {
        return $this->getPdo()->lastInsertId();
    }

    /**
     * Begin transaction
     */
    public function beginTransaction(): bool
    {
        return $this->getPdo()->beginTransaction();
    }

    /**
     * Commit transaction
     */
    public function commit(): bool
    {
        return $this->getPdo()->commit();
    }

    /**
     * Rollback transaction
     */
    public function rollback(): bool
    {
        return $this->getPdo()->rollback();
    }

    /**
     * Check if we're in a transaction
     */
    public function inTransaction(): bool
    {
        return $this->getPdo()->inTransaction();
    }

    /**
     * Create database connection
     */
    private function connect(): void
    {
        $dsn = sprintf(
            'mysql:host=%s;dbname=%s;charset=%s',
            $this->config['host'],
            $this->config['dbname'],
            $this->config['charset']
        );

        try {
            $this->pdo = new PDO(
                $dsn,
                $this->config['username'],
                $this->config['password'],
                $this->config['options']
            );
        } catch (PDOException $e) {
            throw new RuntimeException('Database connection failed: ' . $e->getMessage());
        }
    }

    /**
     * Validate configuration
     */
    private function validateConfig(): void
    {
        $required = ['host', 'dbname', 'username', 'password'];

        foreach ($required as $field) {
            if (empty($this->config[$field])) {
                throw new RuntimeException("Database config missing: {$field}");
            }
        }
    }

    /**
     * Health check - test database connection
     */
    public function healthCheck(): array
    {
        try {
            $pdo = $this->getPdo();
            $stmt = $pdo->query('SELECT 1 as test, NOW() as server_time');
            $result = $stmt->fetch();

            return [
                'status' => 'healthy',
                'server_time' => $result['server_time'],
                'connection' => 'active'
            ];
        } catch (\Exception $e) {
            return [
                'status' => 'unhealthy',
                'error' => $e->getMessage(),
                'connection' => 'failed'
            ];
        }
    }
}
