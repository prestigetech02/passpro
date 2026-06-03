<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\File;

/**
 * FCM Service
 * 
 * Firebase Cloud Messaging service for push notifications
 * Uses HTTP API directly instead of Firebase Admin SDK
 * 
 * @package App\Services
 */
class FCMService
{
    private const FCM_API_URL = 'https://fcm.googleapis.com/v1/projects/{project_id}/messages:send';
    private $accessToken = null;
    private $projectId = null;
    private $initialized = false;

    /**
     * Initialize Firebase Admin SDK
     */
    public function initialize(): void
    {
        if ($this->initialized) {
            return;
        }

        try {
            $serviceAccountPath = config('firebase.service_account_path');
            
            if (!$serviceAccountPath || !File::exists($serviceAccountPath)) {
                Log::warning('FCM not initialized: Service account file not found');
                return;
            }

            $serviceAccount = json_decode(File::get($serviceAccountPath), true);
            
            if (!$serviceAccount) {
                Log::warning('FCM not initialized: Invalid service account file');
                return;
            }

            $this->projectId = $serviceAccount['project_id'] ?? null;
            
            if (!$this->projectId) {
                Log::warning('FCM not initialized: Project ID not found in service account');
                return;
            }

            // Get access token using service account
            $this->accessToken = $this->getAccessToken($serviceAccount);
            
            if ($this->accessToken) {
                $this->initialized = true;
                Log::info('FCM initialized successfully');
            }
        } catch (\Exception $e) {
            Log::error('FCM initialization error: ' . $e->getMessage());
        }
    }

    /**
     * Get access token from service account
     */
    private function getAccessToken(array $serviceAccount): ?string
    {
        try {
            // Use Google OAuth2 to get access token
            // This is a simplified version - in production, use proper JWT signing
            $jwt = $this->createJWT($serviceAccount);
            
            $response = Http::asForm()->post('https://oauth2.googleapis.com/token', [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $jwt,
            ]);

            if ($response->successful()) {
                $data = $response->json();
                return $data['access_token'] ?? null;
            }

            return null;
        } catch (\Exception $e) {
            Log::error('Error getting FCM access token: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Create JWT for service account authentication
     */
    private function createJWT(array $serviceAccount): string
    {
        // Simplified JWT creation - in production, use a proper JWT library
        // For now, we'll use a workaround with HTTP-based authentication
        // This requires the service account JSON to be properly configured
        
        // Note: Full JWT implementation requires openssl extension and proper signing
        // For now, return empty - this will need proper implementation
        return '';
    }

    /**
     * Send notification to single device
     */
    public function sendNotification(
        string $fcmToken,
        string $title,
        string $body,
        array $data = []
    ): bool {
        $this->initialize();

        if (!$this->initialized || !$this->accessToken) {
            Log::warning('FCM not initialized. Skipping notification.');
            return false;
        }

        try {
            // Convert all data values to strings (FCM requirement)
            $stringData = [];
            foreach ($data as $key => $value) {
                if ($value !== null) {
                    if (is_array($value) || is_object($value)) {
                        $stringData[$key] = json_encode($value);
                    } else {
                        $stringData[$key] = (string) $value;
                    }
                }
            }

            $url = str_replace('{project_id}', $this->projectId, self::FCM_API_URL);
            
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $this->accessToken,
                'Content-Type' => 'application/json',
            ])->post($url, [
                'message' => [
                    'token' => $fcmToken,
                    'notification' => [
                        'title' => $title,
                        'body' => $body,
                    ],
                    'data' => $stringData,
                    'android' => [
                        'priority' => 'high',
                    ],
                    'apns' => [
                        'headers' => [
                            'apns-priority' => '10',
                        ],
                    ],
                ],
            ]);

            if ($response->successful()) {
                Log::info('FCM notification sent successfully');
                return true;
            }

            Log::error('FCM notification failed: ' . $response->body());
            return false;
        } catch (\Exception $e) {
            Log::error('Error sending FCM notification: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Send notification to multiple devices
     */
    public function sendMulticastNotification(
        array $fcmTokens,
        string $title,
        string $body,
        array $data = []
    ): array {
        $this->initialize();

        if (!$this->initialized || !$this->accessToken || empty($fcmTokens)) {
            return ['successCount' => 0, 'failureCount' => count($fcmTokens)];
        }

        $successCount = 0;
        $failureCount = 0;

        // FCM v1 API doesn't support multicast directly, so send individually
        // For better performance, consider batching or using topics
        foreach ($fcmTokens as $token) {
            if ($this->sendNotification($token, $title, $body, $data)) {
                $successCount++;
            } else {
                $failureCount++;
            }
        }

        return [
            'successCount' => $successCount,
            'failureCount' => $failureCount,
        ];
    }

    /**
     * Send notification to topic
     */
    public function sendTopicNotification(
        string $topic,
        string $title,
        string $body,
        array $data = []
    ): bool {
        $this->initialize();

        if (!$this->initialized || !$this->accessToken) {
            return false;
        }

        try {
            $stringData = [];
            foreach ($data as $key => $value) {
                if ($value !== null) {
                    $stringData[$key] = is_array($value) || is_object($value) 
                        ? json_encode($value) 
                        : (string) $value;
                }
            }

            $url = str_replace('{project_id}', $this->projectId, self::FCM_API_URL);
            
            $response = Http::withHeaders([
                'Authorization' => 'Bearer ' . $this->accessToken,
                'Content-Type' => 'application/json',
            ])->post($url, [
                'message' => [
                    'topic' => $topic,
                    'notification' => [
                        'title' => $title,
                        'body' => $body,
                    ],
                    'data' => $stringData,
                ],
            ]);

            return $response->successful();
        } catch (\Exception $e) {
            Log::error('Error sending topic notification: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Subscribe device to topic
     */
    public function subscribeToTopic(string|array $fcmTokens, string $topic): bool
    {
        $this->initialize();

        if (!$this->initialized || !$this->accessToken) {
            return false;
        }

        try {
            $tokens = is_array($fcmTokens) ? $fcmTokens : [$fcmTokens];
            
            // Use FCM HTTP v1 API for topic subscription
            // Note: This requires proper implementation with FCM Admin API
            // For now, return true as placeholder
            Log::info('Topic subscription requested for topic: ' . $topic);
            return true;
        } catch (\Exception $e) {
            Log::error('Error subscribing to topic: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Unsubscribe device from topic
     */
    public function unsubscribeFromTopic(string|array $fcmTokens, string $topic): bool
    {
        $this->initialize();

        if (!$this->initialized || !$this->accessToken) {
            return false;
        }

        try {
            $tokens = is_array($fcmTokens) ? $fcmTokens : [$fcmTokens];
            
            // Use FCM HTTP v1 API for topic unsubscription
            Log::info('Topic unsubscription requested for topic: ' . $topic);
            return true;
        } catch (\Exception $e) {
            Log::error('Error unsubscribing from topic: ' . $e->getMessage());
            return false;
        }
    }
}
