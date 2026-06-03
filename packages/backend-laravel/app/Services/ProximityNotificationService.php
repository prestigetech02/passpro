<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Models\User;
use App\Models\Contact;
use App\Services\ProximityService;
use App\Services\NotificationService;

/**
 * Proximity Notification Service
 * 
 * Send notifications based on proximity
 * 
 * @package App\Services
 */
class ProximityNotificationService
{
    const DEFAULT_PROXIMITY_RADIUS = 10; // 10km

    protected $proximityService;
    protected $notificationService;

    public function __construct(ProximityService $proximityService, NotificationService $notificationService)
    {
        $this->proximityService = $proximityService;
        $this->notificationService = $notificationService;
    }

    /**
     * Find users within radius of a given location
     */
    protected function findNearbyUsers(
        array $center,
        float $radiusInKm = self::DEFAULT_PROXIMITY_RADIUS,
        ?string $excludeUserId = null
    ): array {
        try {
            $query = DB::table('users')
                ->where('location_sharing_enabled', true)
                ->whereNotNull('location_latitude')
                ->whereNotNull('location_longitude');

            if ($excludeUserId) {
                $query->where('id', '!=', $excludeUserId);
            }

            $users = $query->select('id', 'name', 'avatar', 'location_latitude', 'location_longitude')
                ->get();

            $nearbyUsers = [];

            foreach ($users as $user) {
                $userCoord = [
                    'latitude' => (float) $user->location_latitude,
                    'longitude' => (float) $user->location_longitude,
                ];

                if ($this->proximityService->isWithinRadius($center, $userCoord, $radiusInKm)) {
                    $distance = $this->proximityService->calculateDistance($center, $userCoord);
                    $nearbyUsers[] = [
                        'id' => $user->id,
                        'name' => $user->name,
                        'avatar' => $user->avatar,
                        'distance' => $distance['distance'],
                    ];
                }
            }

            return $nearbyUsers;
        } catch (\Exception $e) {
            Log::error('Error finding nearby users: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Check if a proximity notification was already sent (deduplication)
     */
    protected function wasNotificationSent(string $userId, string $type, string $referenceId): bool
    {
        try {
            return DB::table('proximity_notifications')
                ->where('user_id', $userId)
                ->where('notification_type', $type)
                ->where('reference_id', $referenceId)
                ->exists();
        } catch (\Exception $e) {
            // If table doesn't exist yet, return false
            return false;
        }
    }

    /**
     * Mark proximity notification as sent
     */
    protected function markNotificationSent(string $userId, string $type, string $referenceId): void
    {
        try {
            DB::table('proximity_notifications')->updateOrInsert(
                [
                    'user_id' => $userId,
                    'notification_type' => $type,
                    'reference_id' => $referenceId,
                ],
                [
                    'id' => \Illuminate\Support\Str::uuid()->toString(),
                    'created_at' => now(),
                ]
            );
        } catch (\Exception $e) {
            Log::error('Error marking notification sent: ' . $e->getMessage());
        }
    }

    /**
     * Notify nearby users about a new event
     */
    public function notifyNearbyUsersAboutEvent(
        string $eventId,
        string $eventName,
        array $eventLocation,
        string $organizerName,
        float $radiusInKm = self::DEFAULT_PROXIMITY_RADIUS
    ): array {
        try {
            $nearbyUsers = $this->findNearbyUsers($eventLocation, $radiusInKm);

            if (empty($nearbyUsers)) {
                return ['notifiedCount' => 0];
            }

            $notifiedCount = 0;

            foreach ($nearbyUsers as $user) {
                // Check if notification was already sent
                if ($this->wasNotificationSent($user['id'], 'EVENT_LISTED_NEARBY', $eventId)) {
                    continue;
                }

                $distanceKm = number_format($user['distance'] / 1000, 1);
                
                $this->notificationService->sendUserNotification(
                    $user['id'],
                    'EVENT_LISTED_NEARBY',
                    'New Event Near You! 🎉',
                    "{$eventName} by {$organizerName} is happening {$distanceKm}km away",
                    [
                        'eventId' => $eventId,
                        'eventName' => $eventName,
                        'organizerName' => $organizerName,
                        'distance' => $user['distance'],
                        'type' => 'EVENT_LISTED_NEARBY',
                    ]
                );

                $this->markNotificationSent($user['id'], 'EVENT_LISTED_NEARBY', $eventId);
                $notifiedCount++;
            }

            return ['notifiedCount' => $notifiedCount];
        } catch (\Exception $e) {
            Log::error('Error notifying nearby users about event: ' . $e->getMessage());
            return ['notifiedCount' => 0];
        }
    }

    /**
     * Notify nearby users who are attending the same event
     */
    public function notifyNearbyUsersAttendingSameEvent(
        string $eventId,
        string $eventName,
        string $purchaserId,
        array $purchaserLocation,
        float $radiusInKm = self::DEFAULT_PROXIMITY_RADIUS
    ): array {
        try {
            $nearbyUsers = $this->findNearbyUsers($purchaserLocation, $radiusInKm, $purchaserId);

            if (empty($nearbyUsers)) {
                return ['notifiedCount' => 0];
            }

            // Check which nearby users have tickets for this event
            $nearbyUserIds = array_column($nearbyUsers, 'id');
            $attendingUserIds = DB::table('ticket_purchases')
                ->whereIn('user_id', $nearbyUserIds)
                ->where('event_id', $eventId)
                ->where('status', 'paid')
                ->distinct()
                ->pluck('user_id')
                ->toArray();

            // Filter nearby users to only those attending
            $attendingNearbyUsers = array_filter($nearbyUsers, function ($user) use ($attendingUserIds) {
                return in_array($user['id'], $attendingUserIds);
            });

            if (empty($attendingNearbyUsers)) {
                return ['notifiedCount' => 0];
            }

            $purchaser = User::find($purchaserId);
            if (!$purchaser) {
                return ['notifiedCount' => 0];
            }

            $notifiedCount = 0;

            foreach ($attendingNearbyUsers as $user) {
                $referenceId = "{$eventId}_{$purchaserId}";
                
                if ($this->wasNotificationSent($user['id'], 'USER_ATTENDING_SAME_EVENT', $referenceId)) {
                    continue;
                }

                $distanceKm = number_format($user['distance'] / 1000, 1);
                
                $this->notificationService->sendUserNotification(
                    $user['id'],
                    'USER_ATTENDING_SAME_EVENT',
                    'Someone is attending nearby! 👋',
                    "{$purchaser->name} is attending {$eventName} and is {$distanceKm}km away",
                    [
                        'eventId' => $eventId,
                        'eventName' => $eventName,
                        'purchaserId' => $purchaserId,
                        'purchaserName' => $purchaser->name,
                        'distance' => $user['distance'],
                        'type' => 'USER_ATTENDING_SAME_EVENT',
                    ]
                );

                $this->markNotificationSent($user['id'], 'USER_ATTENDING_SAME_EVENT', $referenceId);
                $notifiedCount++;
            }

            return ['notifiedCount' => $notifiedCount];
        } catch (\Exception $e) {
            Log::error('Error notifying nearby users attending same event: ' . $e->getMessage());
            return ['notifiedCount' => 0];
        }
    }

    /**
     * Notify contacts who are nearby about ticket purchase
     */
    public function notifyNearbyContactsAboutTicketPurchase(
        string $eventId,
        string $eventName,
        string $purchaserId,
        array $purchaserLocation,
        float $radiusInKm = self::DEFAULT_PROXIMITY_RADIUS
    ): array {
        try {
            // Get purchaser's matched contacts
            $matchedContacts = Contact::where('user_id', $purchaserId)
                ->whereNotNull('matched_user_id')
                ->get();

            if ($matchedContacts->isEmpty()) {
                return ['notifiedCount' => 0];
            }

            $contactUserIds = $matchedContacts->pluck('matched_user_id')->toArray();

            // Get contacts with location sharing enabled
            $contacts = User::whereIn('id', $contactUserIds)
                ->where('location_sharing_enabled', true)
                ->whereNotNull('location_latitude')
                ->whereNotNull('location_longitude')
                ->select('id', 'name', 'avatar', 'location_latitude', 'location_longitude')
                ->get();

            $nearbyContacts = [];

            foreach ($contacts as $contact) {
                $contactCoord = [
                    'latitude' => (float) $contact->location_latitude,
                    'longitude' => (float) $contact->location_longitude,
                ];

                if ($this->proximityService->isWithinRadius($purchaserLocation, $contactCoord, $radiusInKm)) {
                    $distance = $this->proximityService->calculateDistance($purchaserLocation, $contactCoord);
                    $matchedContact = $matchedContacts->firstWhere('matched_user_id', $contact->id);
                    
                    $nearbyContacts[] = [
                        'id' => $contact->id,
                        'name' => $contact->name,
                        'contactName' => $matchedContact->contact_name ?? null,
                        'distance' => $distance['distance'],
                    ];
                }
            }

            if (empty($nearbyContacts)) {
                return ['notifiedCount' => 0];
            }

            $purchaser = User::find($purchaserId);
            if (!$purchaser) {
                return ['notifiedCount' => 0];
            }

            $notifiedCount = 0;

            foreach ($nearbyContacts as $contact) {
                $referenceId = "{$eventId}_{$purchaserId}";
                
                if ($this->wasNotificationSent($contact['id'], 'CONTACT_BOUGHT_TICKET', $referenceId)) {
                    continue;
                }

                $distanceKm = number_format($contact['distance'] / 1000, 1);
                $contactName = $contact['contactName'] ?? $contact['name'];
                
                $this->notificationService->sendUserNotification(
                    $contact['id'],
                    'CONTACT_BOUGHT_TICKET',
                    'Your contact got a ticket! 🎫',
                    "{$contactName} just got a ticket for {$eventName} and is {$distanceKm}km away",
                    [
                        'eventId' => $eventId,
                        'eventName' => $eventName,
                        'purchaserId' => $purchaserId,
                        'purchaserName' => $purchaser->name,
                        'contactName' => $contactName,
                        'distance' => $contact['distance'],
                        'type' => 'CONTACT_BOUGHT_TICKET',
                    ]
                );

                $this->markNotificationSent($contact['id'], 'CONTACT_BOUGHT_TICKET', $referenceId);
                $notifiedCount++;
            }

            return ['notifiedCount' => $notifiedCount];
        } catch (\Exception $e) {
            Log::error('Error notifying nearby contacts about ticket purchase: ' . $e->getMessage());
            return ['notifiedCount' => 0];
        }
    }
}
