<?php

return [
    /*
    |--------------------------------------------------------------------------
    | QR Code Configuration
    |--------------------------------------------------------------------------
    |
    | Configuration for QR code generation and validation
    |
    */

    'expiry_minutes' => env('QR_CODE_EXPIRY_MINUTES', 5),
    'refresh_interval' => env('QR_CODE_REFRESH_INTERVAL', 300000),
];
