<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Event;
use App\Models\Follow;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class OrganizerController extends Controller
{
    /**
     * Get top organizers (by event count and ticket sales)
     * 
     * @route GET /api/v1/organizers/top
     */
    public function getTopOrganizers(Request $request): JsonResponse
    {
        try {
            $limit = (int) ($request->query('limit') ?? 10);

            $organizers = User::select([
                    'users.id',
                    'users.name',
                    'users.avatar',
                    'users.email',
                    DB::raw('COUNT(DISTINCT events.id) as event_count'),
                    DB::raw('COUNT(DISTINCT ticket_purchases.id) as total_ticket_purchases'),
                    DB::raw('SUM(CASE WHEN ticket_purchases.status = "paid" THEN ticket_purchases.quantity ELSE 0 END) as total_tickets_sold'),
                    DB::raw('SUM(CASE WHEN ticket_purchases.status = "paid" THEN ticket_purchases.total_amount ELSE 0 END) as total_revenue')
                ])
                ->leftJoin('events', function ($join) {
                    $join->on('users.id', '=', 'events.organizer_id')
                        ->where('events.status', '=', 'published');
                })
                ->leftJoin('ticket_purchases', 'events.id', '=', 'ticket_purchases.event_id')
                ->where('users.role', 'organizer')
                ->groupBy('users.id', 'users.name', 'users.avatar', 'users.email')
                ->havingRaw('event_count > 0')
                ->orderBy('total_tickets_sold', 'desc')
                ->orderBy('total_revenue', 'desc')
                ->orderBy('event_count', 'desc')
                ->limit($limit)
                ->get()
                ->map(function ($organizer) {
                    return [
                        'id' => $organizer->id,
                        'name' => $organizer->name,
                        'avatar' => $organizer->avatar,
                        'email' => $organizer->email,
                        'stats' => [
                            'eventCount' => (int) ($organizer->event_count ?? 0),
                            'totalTicketPurchases' => (int) ($organizer->total_ticket_purchases ?? 0),
                            'totalTicketsSold' => (int) ($organizer->total_tickets_sold ?? 0),
                            'totalRevenue' => (float) ($organizer->total_revenue ?? 0),
                        ],
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => $organizers,
                'count' => $organizers->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get top organizers error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get top organizers',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get organizer by ID with details and events
     * 
     * @route GET /api/v1/organizers/{id}
     */
    public function getOrganizerById(Request $request, string $id): JsonResponse
    {
        try {
            // Get organizer details with follower count
            $organizer = User::select([
                    'users.id',
                    'users.name',
                    'users.avatar',
                    'users.email',
                    'users.created_at',
                    DB::raw('COUNT(DISTINCT events.id) as event_count'),
                    DB::raw('COUNT(DISTINCT follows.id) as follower_count')
                ])
                ->leftJoin('events', function ($join) {
                    $join->on('users.id', '=', 'events.organizer_id')
                        ->where('events.status', '=', 'published');
                })
                ->leftJoin('follows', 'users.id', '=', 'follows.following_id')
                ->where('users.id', $id)
                ->where('users.role', 'organizer')
                ->groupBy('users.id', 'users.name', 'users.avatar', 'users.email', 'users.created_at')
                ->first();

            if (!$organizer) {
                return response()->json([
                    'success' => false,
                    'message' => 'Organizer not found',
                ], 404);
            }

            // Check if current user is following (if authenticated)
            $isFollowing = false;
            $user = $request->user();
            if ($user) {
                $isFollowing = Follow::where('follower_id', $user->id)
                    ->where('following_id', $id)
                    ->exists();
            }

            // Get organizer's published events
            $events = Event::select([
                    'events.*',
                    'users.name as organizer_name',
                    'users.avatar as organizer_avatar',
                    DB::raw('COUNT(DISTINCT ticket_purchases.id) as attendee_count')
                ])
                ->leftJoin('users', 'events.organizer_id', '=', 'users.id')
                ->leftJoin('ticket_purchases', function ($join) {
                    $join->on('events.id', '=', 'ticket_purchases.event_id')
                        ->where('ticket_purchases.status', '=', 'paid');
                })
                ->where('events.organizer_id', $id)
                ->where('events.status', 'published')
                ->groupBy('events.id', 'users.name', 'users.avatar')
                ->orderBy('events.start_date', 'asc')
                ->get()
                ->map(function ($event) {
                    return [
                        ...$event->toArray(),
                        'attendee_count' => (int) ($event->attendee_count ?? 0),
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => [
                    'id' => $organizer->id,
                    'name' => $organizer->name,
                    'avatar' => $organizer->avatar,
                    'email' => $organizer->email,
                    'createdAt' => $organizer->created_at,
                    'stats' => [
                        'eventCount' => (int) ($organizer->event_count ?? 0),
                        'followerCount' => (int) ($organizer->follower_count ?? 0),
                    ],
                    'isFollowing' => $isFollowing,
                    'events' => $events,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get organizer by ID error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get organizer',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
