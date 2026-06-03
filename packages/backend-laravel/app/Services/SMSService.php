<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use App\Models\User;

/**
 * SMS Service
 * 
 * SMS sending via SmartSMS Solutions API
 * 
 * @package App\Services
 */
class SMSService
{
    const SMARTSMS_BASE_URL = 'https://api.smartsmssolutions.com/sms/api.php';

    /**
     * Validate phone number format (Nigerian format)
     */
    public function validatePhoneNumber(string $phoneNumber): array
    {
        try {
            // Remove all non-digit characters
            $cleaned = preg_replace('/\D/', '', $phoneNumber);

            // Check if it's a Nigerian number
            if (str_starts_with($cleaned, '234')) {
                // Already has country code
                if (strlen($cleaned) === 13) {
                    return ['valid' => true, 'formatted' => $cleaned];
                }
            } elseif (str_starts_with($cleaned, '0')) {
                // Local format starting with 0
                if (strlen($cleaned) === 11) {
                    // Convert to international format
                    $cleaned = '234' . substr($cleaned, 1);
                    return ['valid' => true, 'formatted' => $cleaned];
                }
            } elseif (strlen($cleaned) === 10) {
                // Without leading 0
                $cleaned = '234' . $cleaned;
                return ['valid' => true, 'formatted' => $cleaned];
            }

            return ['valid' => false, 'error' => 'Invalid phone number format'];
        } catch (\Exception $e) {
            return ['valid' => false, 'error' => 'Error validating phone number'];
        }
    }

    /**
     * Format phone number to international format
     */
    public function formatPhoneNumber(string $phoneNumber, string $countryCode = '234'): string
    {
        $validation = $this->validatePhoneNumber($phoneNumber);
        if ($validation['valid'] && isset($validation['formatted'])) {
            return $validation['formatted'];
        }
        return $phoneNumber;
    }

    /**
     * Check if user has opted out of SMS
     */
    public function checkOptOut(string $phoneNumber): bool
    {
        try {
            $formatted = $this->formatPhoneNumber($phoneNumber);
            $result = DB::table('sms_opt_outs')
                ->where('phone_number', $formatted)
                ->exists();
            return $result;
        } catch (\Exception $e) {
            Log::error('Error checking opt-out: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Opt out user from SMS
     */
    public function optOutUser(string $userId, string $phoneNumber, ?string $reason = null): bool
    {
        try {
            $formatted = $this->formatPhoneNumber($phoneNumber);
            DB::table('sms_opt_outs')->updateOrInsert(
                ['phone_number' => $formatted],
                [
                    'id' => \Illuminate\Support\Str::uuid()->toString(),
                    'user_id' => $userId,
                    'phone_number' => $formatted,
                    'reason' => $reason,
                    'created_at' => now(),
                ]
            );
            return true;
        } catch (\Exception $e) {
            Log::error('Error opting out user: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Send single SMS using SmartSMS Solutions API
     */
    public function sendSMS(
        string $phoneNumber,
        string $message,
        array $options = []
    ): array {
        try {
            // Validate phone number
            $validation = $this->validatePhoneNumber($phoneNumber);
            if (!$validation['valid']) {
                return ['success' => false, 'error' => $validation['error'] ?? 'Invalid phone number'];
            }

            // Check opt-out
            $isOptedOut = $this->checkOptOut($phoneNumber);
            if ($isOptedOut) {
                return ['success' => false, 'error' => 'User has opted out of SMS'];
            }

            $formattedPhone = $validation['formatted'];
            $token = config('services.smartsms.token');
            $senderId = $options['senderId'] ?? config('services.smartsms.sender_id', 'PassPro');
            $type = $options['type'] ?? '0'; // 0 = plain text, 1 = flash, 2 = unicode
            $routing = $options['routing'] ?? 3; // 3 = standard route

            if (!$token) {
                return ['success' => false, 'error' => 'SmartSMS token not configured'];
            }

            // SmartSMS Solutions API endpoint
            $response = Http::get(self::SMARTSMS_BASE_URL, [
                'token' => $token,
                'to' => $formattedPhone,
                'message' => $message,
                'sender' => $senderId,
                'type' => $type,
                'routing' => $routing,
            ]);

            $responseText = $response->body();

            // Parse SmartSMS response
            // Response format can be: "OK|message_id", "1000|message_id", or JSON
            if (is_string($responseText)) {
                $parts = explode('|', $responseText);
                
                // Success codes: OK, 1000, SUCCESS
                if ($parts[0] === 'OK' || $parts[0] === '1000' || $parts[0] === 'SUCCESS' || str_contains($parts[0], 'OK')) {
                    $messageId = $parts[1] ?? $parts[0];
                    return [
                        'success' => true,
                        'messageId' => $messageId,
                        'response' => $responseText,
                    ];
                } else {
                    return [
                        'success' => false,
                        'error' => $parts[1] ?? $parts[0] ?? 'Failed to send SMS',
                        'response' => $responseText,
                    ];
                }
            }

            // Default error
            return [
                'success' => false,
                'error' => 'Unexpected response format',
                'response' => $responseText,
            ];
        } catch (\Exception $e) {
            Log::error('Error sending SMS: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage() ?? 'Failed to send SMS',
            ];
        }
    }

    /**
     * Send bulk SMS
     */
    public function sendBulkSMS(
        array $recipients,
        string $message,
        ?string $campaignId = null
    ): array {
        $results = [];
        $successCount = 0;
        $failureCount = 0;

        foreach ($recipients as $recipient) {
            // Check opt-out
            $isOptedOut = $this->checkOptOut($recipient['phoneNumber']);
            if ($isOptedOut) {
                $results[] = [
                    'phoneNumber' => $recipient['phoneNumber'],
                    'success' => false,
                    'error' => 'User opted out',
                ];
                $failureCount++;
                continue;
            }

            $msg = $recipient['message'] ?? $message;
            $result = $this->sendSMS($recipient['phoneNumber'], $msg);

            if ($result['success']) {
                $successCount++;
                
                // Save to database if campaign ID provided
                if ($campaignId && isset($result['messageId'])) {
                    try {
                        DB::table('sms_messages')->insert([
                            'id' => \Illuminate\Support\Str::uuid()->toString(),
                            'campaign_id' => $campaignId,
                            'recipient_id' => $recipient['userId'] ?? null,
                            'phone_number' => $recipient['phoneNumber'],
                            'message' => $msg,
                            'status' => 'sent',
                            'provider_message_id' => $result['messageId'],
                            'sent_at' => now(),
                            'created_at' => now(),
                        ]);
                    } catch (\Exception $e) {
                        Log::error('Error saving SMS message: ' . $e->getMessage());
                    }
                }
            } else {
                $failureCount++;
                
                // Save failed message to database
                if ($campaignId) {
                    try {
                        DB::table('sms_messages')->insert([
                            'id' => \Illuminate\Support\Str::uuid()->toString(),
                            'campaign_id' => $campaignId,
                            'recipient_id' => $recipient['userId'] ?? null,
                            'phone_number' => $recipient['phoneNumber'],
                            'message' => $msg,
                            'status' => 'failed',
                            'error_message' => $result['error'] ?? 'Unknown error',
                            'created_at' => now(),
                        ]);
                    } catch (\Exception $e) {
                        Log::error('Error saving failed SMS message: ' . $e->getMessage());
                    }
                }
            }

            $results[] = [
                'phoneNumber' => $recipient['phoneNumber'],
                'success' => $result['success'],
                'messageId' => $result['messageId'] ?? null,
                'error' => $result['error'] ?? null,
            ];

            // Add small delay to avoid rate limiting
            usleep(100000); // 100ms
        }

        return [
            'successCount' => $successCount,
            'failureCount' => $failureCount,
            'results' => $results,
        ];
    }

    /**
     * Get delivery status from SmartSMS Solutions
     */
    public function getDeliveryStatus(string $messageId): array
    {
        try {
            $token = config('services.smartsms.token');
            if (!$token) {
                return ['status' => 'unknown', 'delivered' => false, 'error' => 'SmartSMS token not configured'];
            }

            // Try to get from database first
            $message = DB::table('sms_messages')
                ->where('provider_message_id', $messageId)
                ->orWhere('id', $messageId)
                ->first();

            if ($message) {
                return [
                    'status' => $message->status,
                    'delivered' => $message->status === 'delivered',
                ];
            }

            // Query provider API
            $response = Http::get(self::SMARTSMS_BASE_URL, [
                'token' => $token,
                'message_id' => $messageId,
            ]);

            $responseText = $response->body();
            
            // Response format varies, typically: "DELIVERED" or "PENDING" or "FAILED"
            if (str_contains($responseText, 'DELIVERED') || str_contains($responseText, 'delivered')) {
                return ['status' => 'delivered', 'delivered' => true];
            } elseif (str_contains($responseText, 'PENDING') || str_contains($responseText, 'pending')) {
                return ['status' => 'pending', 'delivered' => false];
            } elseif (str_contains($responseText, 'FAILED') || str_contains($responseText, 'failed')) {
                return ['status' => 'failed', 'delivered' => false];
            }

            return ['status' => 'unknown', 'delivered' => false];
        } catch (\Exception $e) {
            Log::error('Error getting delivery status: ' . $e->getMessage());
            return ['status' => 'error', 'delivered' => false, 'error' => $e->getMessage()];
        }
    }
}
