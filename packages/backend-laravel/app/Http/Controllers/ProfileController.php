<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Transaction;
use App\Models\TicketPurchase;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class ProfileController extends Controller
{
    /**
     * Get current user profile
     * 
     * @route GET /api/v1/profile
     */
    public function getProfile(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $user = User::find($user->id);
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            $user->makeHidden(['password_hash']);

            return response()->json([
                'success' => true,
                'data' => $user,
            ]);
        } catch (\Exception $e) {
            Log::error('Get profile error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get profile',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update user profile
     * 
     * @route PUT /api/v1/profile
     */
    public function updateProfile(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'name' => 'nullable|string|max:255',
                'fcm_token' => 'nullable|string',
                'phone' => 'nullable|string|max:20',
                'street' => 'nullable|string|max:255',
                'town' => 'nullable|string|max:100',
                'country' => 'nullable|string|max:100',
                'state' => 'nullable|string|max:100',
                'interests' => 'nullable|array',
                'login_alerts_enabled' => 'nullable|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $updateData = [];
            if ($request->has('name')) $updateData['name'] = $request->input('name');
            if ($request->has('fcm_token')) $updateData['fcm_token'] = $request->input('fcm_token');
            if ($request->has('phone')) $updateData['phone'] = $request->input('phone');
            if ($request->has('street')) $updateData['street'] = $request->input('street');
            if ($request->has('town')) $updateData['town'] = $request->input('town');
            if ($request->has('country')) $updateData['country'] = $request->input('country');
            if ($request->has('state')) $updateData['state'] = $request->input('state');
            if ($request->has('interests')) $updateData['interests'] = $request->input('interests');
            if ($request->has('login_alerts_enabled')) $updateData['login_alerts_enabled'] = $request->boolean('login_alerts_enabled');

            if (empty($updateData)) {
                return response()->json([
                    'success' => false,
                    'message' => 'No fields to update',
                ], 400);
            }

            $user = User::find($user->id);
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            $user->update($updateData);
            $user->makeHidden(['password_hash']);

            return response()->json([
                'success' => true,
                'message' => 'Profile updated successfully',
                'data' => $user->fresh(),
            ]);
        } catch (\Exception $e) {
            Log::error('Update profile error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update profile',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update user avatar
     * 
     * @route PUT /api/v1/profile/avatar
     */
    public function updateAvatar(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            if (!$request->hasFile('avatar')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Avatar image is required',
                ], 400);
            }

            // Upload avatar to Cloudinary
            $avatarUrl = null;
            if ($request->hasFile('avatar')) {
                try {
                    $cloudinaryService = app(\App\Services\CloudinaryService::class);
                    $uploadResult = $cloudinaryService->uploadFile(
                        $request->file('avatar'),
                        'avatars',
                        5,
                        true,
                        '1:1' // Square aspect ratio for avatars
                    );
                    $avatarUrl = $uploadResult['secure_url'];
                } catch (\Exception $e) {
                    Log::error('Error uploading avatar: ' . $e->getMessage());
                    return response()->json([
                        'success' => false,
                        'message' => 'Failed to upload avatar: ' . $e->getMessage(),
                    ], 500);
                }
            }

            $user = User::find($user->id);
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            if ($avatarUrl) {
                $user->update(['avatar' => $avatarUrl]);
            }

            $user->makeHidden(['password_hash']);

            return response()->json([
                'success' => true,
                'message' => 'Avatar updated successfully',
                'data' => $user->fresh(),
            ]);
        } catch (\Exception $e) {
            Log::error('Update avatar error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update avatar',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Change password
     * 
     * @route PUT /api/v1/profile/change-password
     */
    public function changePassword(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'currentPassword' => 'required|string',
                'newPassword' => 'required|string|min:6',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $user = User::find($user->id);
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            // Verify current password
            if (!$user->verifyPassword($request->input('currentPassword'))) {
                return response()->json([
                    'success' => false,
                    'message' => 'Current password is incorrect',
                ], 400);
            }

            // Update password
            $user->updatePassword($request->input('newPassword'));

            return response()->json([
                'success' => true,
                'message' => 'Password changed successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Change password error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to change password',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's transaction history
     * 
     * @route GET /api/v1/profile/transactions
     */
    public function getTransactions(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $limit = (int) ($request->query('limit') ?? 10);
            $offset = (int) ($request->query('offset') ?? 0);
            $status = $request->query('status');

            $query = Transaction::where('user_id', $user->id);

            if ($status) {
                $query->where('status', $status);
            }

            $total = $query->count();
            $transactions = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $transactions,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get transactions error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get transactions',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's purchased tickets
     * 
     * @route GET /api/v1/profile/tickets
     */
    public function getTickets(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $limit = (int) ($request->query('limit') ?? 50);
            $offset = (int) ($request->query('offset') ?? 0);
            $status = $request->query('status');

            $query = TicketPurchase::with(['event', 'ticket'])
                ->where('user_id', $user->id);

            if ($status) {
                $query->where('status', $status);
            }

            $total = $query->count();
            $tickets = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            // Format response
            $formattedTickets = $tickets->map(function ($ticket) {
                return [
                    'id' => $ticket->id,
                    'user_id' => $ticket->user_id,
                    'event_id' => $ticket->event_id,
                    'ticket_id' => $ticket->ticket_id,
                    'quantity' => $ticket->quantity,
                    'total_amount' => $ticket->total_amount,
                    'status' => $ticket->status,
                    'qr_code' => $ticket->qr_code,
                    'qr_code_expiry' => $ticket->qr_code_expiry,
                    'transaction_id' => $ticket->transaction_id,
                    'created_at' => $ticket->created_at,
                    'updated_at' => $ticket->updated_at,
                    'event' => $ticket->event ? [
                        'id' => $ticket->event->id,
                        'title' => $ticket->event->title,
                        'cover_image_url' => $ticket->event->cover_image_url,
                        'start_date' => $ticket->event->start_date,
                        'end_date' => $ticket->event->end_date,
                        'venue' => $ticket->event->venue,
                    ] : null,
                    'ticket' => $ticket->ticket ? [
                        'id' => $ticket->ticket->id,
                        'type_name' => $ticket->ticket->type_name,
                        'price' => $ticket->ticket->price,
                    ] : null,
                ];
            });

            return response()->json([
                'success' => true,
                'data' => $formattedTickets,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get tickets error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get tickets',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's event history (attended events)
     * 
     * @route GET /api/v1/profile/events
     */
    public function getEventHistory(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $limit = (int) ($request->query('limit') ?? 50);
            $offset = (int) ($request->query('offset') ?? 0);

            // Get purchase statistics as subquery
            $purchaseStatsSubquery = DB::table('ticket_purchases')
                ->select('event_id')
                ->selectRaw('COUNT(DISTINCT id) as tickets_purchased')
                ->selectRaw('SUM(total_amount) as total_spent')
                ->where('user_id', $user->id)
                ->where('status', 'paid')
                ->groupBy('event_id');
            
            // Get events where user has purchased tickets and event has ended
            $events = Event::select([
                    'events.*',
                    'categories.name as category_name',
                    'stats.tickets_purchased',
                    'stats.total_spent'
                ])
                ->joinSub($purchaseStatsSubquery, 'stats', function ($join) {
                    $join->on('events.id', '=', 'stats.event_id');
                })
                ->join('categories', 'events.category_id', '=', 'categories.id')
                ->where('events.end_date', '<', now())
                ->orderBy('events.end_date', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            $total = Event::join('ticket_purchases', 'events.id', '=', 'ticket_purchases.event_id')
                ->where('ticket_purchases.user_id', $user->id)
                ->where('ticket_purchases.status', 'paid')
                ->where('events.end_date', '<', now())
                ->distinct('events.id')
                ->count('events.id');

            return response()->json([
                'success' => true,
                'data' => $events,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get event history error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get event history',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
