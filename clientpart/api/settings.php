<?php
require_once 'settings-config.php';

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        include 'get-settings.php';
        break;

    case 'POST':
        include 'save-settings.php';
        break;

    case 'PUT':
        // Handle PUT same as POST for settings update
        include 'save-settings.php';
        break;

    default:
        sendError('Method not allowed', 405);
        break;
}
