<?php

namespace App\Services;

use App\Models\Notification;
use App\Models\UserDevice;
use App\Models\TicketPurchase;
use App\Services\FCMService;
use Illuminate\Support\Facades\Log;

/**
 * Notification Service
 * 
 * High-level notification service that integrates with FCM and database
 * 
 * @package App\Services
 */
class NotificationService
{
    protected $fcmService;

    public function __construct(FCMService $fcmService)
    {
        $this->fcmService = $fcmService;
    }

    /**
     * Send notification to user
     */
    public function sendUserNotification(
        string $userId,
        string $type,
        string $title,
        string $message,
        array $data = []
    ): bool {
        try {
            // Get user's FCM tokens from user_devices table
            $fcmTokens = UserDevice::getFcmTokensForUser($userId);

            // Send push notification if tokens exist
            $sent = false;
            if (!empty($fcmTokens)) {
                // Send to first token (or all tokens for multicast)
                if (count($fcmTokens) === 1) {
                    $sent = $this->fcmService->sendNotification(
                        $fcmTokens[0],
                        $title,
                        $message,
                        array_merge(['type' => $type], $data)
                    );
                } else {
                    $result = $this->fcmService->sendMulticastNotification(
                        $fcmTokens,
                        $title,
                        $message,
                        array_merge(['type' => $type], $data)
                    );
                    $sent = $result['successCount'] > 0;
                }
            }

            // Save notification to database (even if no FCM token)
            Notification::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'user_id' => $userId,
                'type' => $type,
                'title' => $title,
                'message' => $message,
                'data' => $data,
                'read' => false,
            ]);

            return $sent;
        } catch (\Exception $e) {
            Log::error('Error sending user notification: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Send notification to multiple users
     */
    public function sendBulkNotification(
        array $userIds,
        string $type,
        string $title,
        string $message,
        array $data = []
    ): array {
        try {
            if (empty($userIds)) {
                return ['successCount' => 0, 'failureCount' => 0];
            }

            // Get all FCM tokens for users
            $allTokens = [];
            $userTokenMap = [];

            foreach ($userIds as $userId) {
                $tokens = UserDevice::getFcmTokensForUser($userId);
                if (!empty($tokens)) {
                    $allTokens = array_merge($allTokens, $tokens);
                    $userTokenMap[$userId] = $tokens;
                }
            }

            // Send multicast notification
            $result = ['successCount' => 0, 'failureCount' => 0];
            if (!empty($allTokens)) {
                $result = $this->fcmService->sendMulticastNotification(
                    $allTokens,
                    $title,
                    $message,
                    array_merge(['type' => $type], $data)
                );
            }

            // Save notifications to database for all users
            foreach ($userIds as $userId) {
                Notification::create([
                    'id' => \Illuminate\Support\Str::uuid()->toString(),
                    'user_id' => $userId,
                    'type' => $type,
                    'title' => $title,
                    'message' => $message,
                    'data' => $data,
                    'read' => false,
                ]);
            }

            return $result;
        } catch (\Exception $e) {
            Log::error('Error sending bulk notification: ' . $e->getMessage());
            return ['successCount' => 0, 'failureCount' => count($userIds)];
        }
    }

    /**
     * Send notification to event attendees
     */
    public function sendEventNotification(
        string $eventId,
        string $type,
        string $title,
        string $message,
        array $data = []
    ): array {
        try {
            // Get all users who purchased tickets for this event
            $purchases = TicketPurchase::where('event_id', $eventId)
                ->where('status', 'paid')
                ->distinct()
                ->pluck('user_id')
                ->toArray();

            if (empty($purchases)) {
                return ['successCount' => 0, 'failureCount' => 0];
            }

            return $this->sendBulkNotification(
                $purchases,
                $type,
                $title,
                $message,
                array_merge(['eventId' => $eventId], $data)
            );
        } catch (\Exception $e) {
            Log::error('Error sending event notification: ' . $e->getMessage());
            return ['successCount' => 0, 'failureCount' => 0];
        }
    }

    /**
     * Send notification to chat room subscribers
     */
    public function sendChatNotification(
        string $chatRoomId,
        string $senderName,
        string $message
    ): bool {
        try {
            $topic = 'chat_' . $chatRoomId;
            
            return $this->fcmService->sendTopicNotification(
                $topic,
                'New message from ' . $senderName,
                $message,
                [
                    'type' => 'new_message',
                    'chatRoomId' => $chatRoomId,
                ]
            );
        } catch (\Exception $e) {
            Log::error('Error sending chat notification: ' . $e->getMessage());
            return false;
        }
    }
}
