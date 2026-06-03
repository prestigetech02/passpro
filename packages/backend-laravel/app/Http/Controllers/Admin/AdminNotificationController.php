<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminBroadcast;
use App\Models\Notification;
use App\Models\User;
use App\Models\TicketPurchase;
use App\Services\NotificationService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AdminNotificationController extends Controller
{
    protected $notificationService;

    public function __construct(NotificationService $notificationService)
    {
        $this->notificationService = $notificationService;
    }

    /**
     * Send broadcast notification to all users
     * 
     * @route POST /api/v1/admin/notifications/broadcast/all-users
     */
    public function broadcastToAllUsers(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'title' => 'required|string',
                'message' => 'required|string',
                'notification_type' => 'sometimes|string',
                'data' => 'sometimes|array',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $title = $request->input('title');
            $message = $request->input('message');
            $notificationType = $request->input('notification_type', 'admin_broadcast');
            $data = $request->input('data', []);

            // Create broadcast record
            $broadcast = AdminBroadcast::create([
                'id' => Str::uuid()->toString(),
                'admin_id' => $user->id,
                'title' => $title,
                'message' => $message,
                'broadcast_type' => 'all_users',
                'notification_type' => $notificationType,
                'data' => $data,
                'status' => 'sending',
            ]);

            // Get all users with FCM tokens
            $userIds = User::whereNotNull('fcm_token')
                ->where('fcm_token', '!=', '')
                ->pluck('id')
                ->toArray();

            // Send notifications
            $result = $this->notificationService->sendBulkNotification(
                $userIds,
                $notificationType,
                $title,
                $message,
                array_merge(['broadcastId' => $broadcast->id], $data)
            );

            // Update broadcast record
            $broadcast->update([
                'status' => 'completed',
                'total_recipients' => count($userIds),
                'success_count' => $result['successCount'],
                'failure_count' => $result['failureCount'],
                'sent_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Broadcast sent successfully',
                'data' => [
                    'broadcastId' => $broadcast->id,
                    'totalRecipients' => count($userIds),
                    'successCount' => $result['successCount'],
                    'failureCount' => $result['failureCount'],
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Broadcast to all users error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to send broadcast',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Send broadcast notification to organizers only
     * 
     * @route POST /api/v1/admin/notifications/broadcast/organizers
     */
    public function broadcastToOrganizers(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'title' => 'required|string',
                'message' => 'required|string',
                'notification_type' => 'sometimes|string',
                'data' => 'sometimes|array',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $title = $request->input('title');
            $message = $request->input('message');
            $notificationType = $request->input('notification_type', 'admin_broadcast');
            $data = $request->input('data', []);

            // Create broadcast record
            $broadcast = AdminBroadcast::create([
                'id' => Str::uuid()->toString(),
                'admin_id' => $user->id,
                'title' => $title,
                'message' => $message,
                'broadcast_type' => 'organizers',
                'notification_type' => $notificationType,
                'data' => $data,
                'status' => 'sending',
            ]);

            // Get all organizers with FCM tokens
            $userIds = User::where('role', 'organizer')
                ->whereNotNull('fcm_token')
                ->where('fcm_token', '!=', '')
                ->pluck('id')
                ->toArray();

            // Send notifications
            $result = $this->notificationService->sendBulkNotification(
                $userIds,
                $notificationType,
                $title,
                $message,
                array_merge(['broadcastId' => $broadcast->id], $data)
            );

            // Update broadcast record
            $broadcast->update([
                'status' => 'completed',
                'total_recipients' => count($userIds),
                'success_count' => $result['successCount'],
                'failure_count' => $result['failureCount'],
                'sent_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Broadcast sent to organizers successfully',
                'data' => [
                    'broadcastId' => $broadcast->id,
                    'totalRecipients' => count($userIds),
                    'successCount' => $result['successCount'],
                    'failureCount' => $result['failureCount'],
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Broadcast to organizers error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to send broadcast',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Send broadcast notification to event attendees
     * 
     * @route POST /api/v1/admin/notifications/broadcast/event-attendees
     */
    public function broadcastToEventAttendees(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'title' => 'required|string',
                'message' => 'required|string',
                'event_id' => 'sometimes|string',
                'event_ids' => 'sometimes|array',
                'event_ids.*' => 'string',
                'notification_type' => 'sometimes|string',
                'data' => 'sometimes|array',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $title = $request->input('title');
            $message = $request->input('message');
            $eventIds = $request->input('event_ids', []);
            if (!$eventIds && $request->has('event_id')) {
                $eventIds = [$request->input('event_id')];
            }
            $notificationType = $request->input('notification_type', 'admin_broadcast');
            $data = $request->input('data', []);

            if (empty($eventIds)) {
                return response()->json([
                    'success' => false,
                    'message' => 'At least one event_id is required',
                ], 400);
            }

            // Verify all events exist
            $foundEventIds = \App\Models\Event::whereIn('id', $eventIds)->pluck('id')->toArray();
            $missingEvents = array_diff($eventIds, $foundEventIds);
            
            if (!empty($missingEvents)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Events not found: ' . implode(', ', $missingEvents),
                ], 404);
            }

            // Create broadcast record
            $broadcast = AdminBroadcast::create([
                'id' => Str::uuid()->toString(),
                'admin_id' => $user->id,
                'title' => $title,
                'message' => $message,
                'broadcast_type' => 'event_attendees',
                'target_event_id' => $eventIds[0], // Store first for backward compatibility
                'target_user_ids' => $eventIds, // Store all event IDs
                'notification_type' => $notificationType,
                'data' => array_merge($data, ['event_ids' => $eventIds]),
                'status' => 'sending',
            ]);

            // Get all unique users who purchased tickets for any of the events
            $userIds = TicketPurchase::whereIn('event_id', $eventIds)
                ->where('status', 'paid')
                ->whereHas('user', function($q) {
                    $q->whereNotNull('fcm_token')
                      ->where('fcm_token', '!=', '');
                })
                ->distinct()
                ->pluck('user_id')
                ->toArray();

            // Send notifications
            $result = $this->notificationService->sendBulkNotification(
                $userIds,
                $notificationType,
                $title,
                $message,
                array_merge(['broadcastId' => $broadcast->id, 'eventIds' => $eventIds], $data)
            );

            // Update broadcast record
            $broadcast->update([
                'status' => 'completed',
                'total_recipients' => count($userIds),
                'success_count' => $result['successCount'],
                'failure_count' => $result['failureCount'],
                'sent_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Broadcast sent to event attendees successfully',
                'data' => [
                    'broadcastId' => $broadcast->id,
                    'totalRecipients' => count($userIds),
                    'eventCount' => count($eventIds),
                    'successCount' => $result['successCount'],
                    'failureCount' => $result['failureCount'],
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Broadcast to event attendees error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to send broadcast',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Send broadcast notification to all event attendees (all events)
     * 
     * @route POST /api/v1/admin/notifications/broadcast/all-event-attendees
     */
    public function broadcastToAllEventAttendees(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'title' => 'required|string',
                'message' => 'required|string',
                'notification_type' => 'sometimes|string',
                'data' => 'sometimes|array',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $title = $request->input('title');
            $message = $request->input('message');
            $notificationType = $request->input('notification_type', 'admin_broadcast');
            $data = $request->input('data', []);

            // Create broadcast record
            $broadcast = AdminBroadcast::create([
                'id' => Str::uuid()->toString(),
                'admin_id' => $user->id,
                'title' => $title,
                'message' => $message,
                'broadcast_type' => 'all_event_attendees',
                'notification_type' => $notificationType,
                'data' => $data,
                'status' => 'sending',
            ]);

            // Get all unique users who have purchased tickets
            $userIds = TicketPurchase::where('status', 'paid')
                ->whereHas('user', function($q) {
                    $q->whereNotNull('fcm_token')
                      ->where('fcm_token', '!=', '');
                })
                ->distinct()
                ->pluck('user_id')
                ->toArray();

            // Send notifications
            $result = $this->notificationService->sendBulkNotification(
                $userIds,
                $notificationType,
                $title,
                $message,
                array_merge(['broadcastId' => $broadcast->id], $data)
            );

            // Update broadcast record
            $broadcast->update([
                'status' => 'completed',
                'total_recipients' => count($userIds),
                'success_count' => $result['successCount'],
                'failure_count' => $result['failureCount'],
                'sent_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Broadcast sent to all event attendees successfully',
                'data' => [
                    'broadcastId' => $broadcast->id,
                    'totalRecipients' => count($userIds),
                    'successCount' => $result['successCount'],
                    'failureCount' => $result['failureCount'],
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Broadcast to all event attendees error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to send broadcast',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Send broadcast notification to custom user list
     * 
     * @route POST /api/v1/admin/notifications/broadcast/custom
     */
    public function broadcastToCustomUsers(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'title' => 'required|string',
                'message' => 'required|string',
                'user_ids' => 'required|array|min:1',
                'user_ids.*' => 'string',
                'notification_type' => 'sometimes|string',
                'data' => 'sometimes|array',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $title = $request->input('title');
            $message = $request->input('message');
            $userIds = $request->input('user_ids');
            $notificationType = $request->input('notification_type', 'admin_broadcast');
            $data = $request->input('data', []);

            // Create broadcast record
            $broadcast = AdminBroadcast::create([
                'id' => Str::uuid()->toString(),
                'admin_id' => $user->id,
                'title' => $title,
                'message' => $message,
                'broadcast_type' => 'custom',
                'target_user_ids' => $userIds,
                'notification_type' => $notificationType,
                'data' => $data,
                'status' => 'sending',
            ]);

            // Send notifications
            $result = $this->notificationService->sendBulkNotification(
                $userIds,
                $notificationType,
                $title,
                $message,
                array_merge(['broadcastId' => $broadcast->id], $data)
            );

            // Update broadcast record
            $broadcast->update([
                'status' => 'completed',
                'total_recipients' => count($userIds),
                'success_count' => $result['successCount'],
                'failure_count' => $result['failureCount'],
                'sent_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Broadcast sent to custom users successfully',
                'data' => [
                    'broadcastId' => $broadcast->id,
                    'totalRecipients' => count($userIds),
                    'successCount' => $result['successCount'],
                    'failureCount' => $result['failureCount'],
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Broadcast to custom users error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to send broadcast',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all admin broadcasts (history)
     * 
     * @route GET /api/v1/admin/notifications/broadcasts
     */
    public function getAllBroadcasts(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $status = $request->query('status');
            $broadcastType = $request->query('broadcast_type');
            $limit = (int) ($request->query('limit') ?? 50);
            $offset = (int) ($request->query('offset') ?? 0);

            $query = AdminBroadcast::with(['admin', 'event']);

            if ($status) {
                $query->where('status', $status);
            }

            if ($broadcastType) {
                $query->where('broadcast_type', $broadcastType);
            }

            $total = $query->count();
            $broadcasts = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $broadcasts,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get all broadcasts error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get broadcasts',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all notifications (admin view)
     * 
     * @route GET /api/v1/admin/notifications/all
     */
    public function getAllNotifications(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $userId = $request->query('user_id');
            $type = $request->query('type');
            $read = $request->query('read');
            $limit = (int) ($request->query('limit') ?? 100);
            $offset = (int) ($request->query('offset') ?? 0);

            $query = Notification::with('user');

            if ($userId) {
                $query->where('user_id', $userId);
            }

            if ($type) {
                $query->where('type', $type);
            }

            if ($read !== null) {
                $query->where('read', $read === 'true');
            }

            $total = $query->count();
            $notifications = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $notifications,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get all notifications error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get notifications',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get notification statistics
     * 
     * @route GET /api/v1/admin/notifications/stats
     */
    public function getNotificationStats(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $totalNotifications = Notification::count();
            $unreadNotifications = Notification::where('read', false)->count();
            $totalBroadcasts = AdminBroadcast::count();
            $completedBroadcasts = AdminBroadcast::where('status', 'completed')->count();
            $totalBroadcastRecipients = AdminBroadcast::where('status', 'completed')
                ->sum('total_recipients');

            return response()->json([
                'success' => true,
                'data' => [
                    'totalNotifications' => $totalNotifications,
                    'unreadNotifications' => $unreadNotifications,
                    'totalBroadcasts' => $totalBroadcasts,
                    'completedBroadcasts' => $completedBroadcasts,
                    'totalBroadcastRecipients' => $totalBroadcastRecipients ?? 0,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get notification stats error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get stats',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
