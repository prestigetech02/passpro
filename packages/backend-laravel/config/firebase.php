<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Firebase Configuration
    |--------------------------------------------------------------------------
    |
    | Configuration for Firebase Cloud Messaging (FCM)
    |
    */

    'service_account_path' => env('FCM_SERVICE_ACCOUNT_PATH', storage_path('app/firebase-credentials.json')),
];
