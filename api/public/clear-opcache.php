<?php

/**
 * Clear OPcache - Delete after use!
 */

if (function_exists('opcache_reset')) {
    $result = opcache_reset();
    echo json_encode([
        'success' => true,
        'message' => 'OPcache cleared',
        'result' => $result
    ]);
} else {
    echo json_encode([
        'success' => false,
        'message' => 'OPcache not available'
    ]);
}
