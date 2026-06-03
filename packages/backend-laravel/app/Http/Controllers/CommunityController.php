<?php

namespace App\Http\Controllers;

use App\Models\ChatRoom;
use App\Models\ChatRoomMember;
use App\Models\Event;
use App\Models\TicketPurchase;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class CommunityController extends Controller
{
    /**
     * Join event community
     * 
     * @route POST /api/v1/communities/event/{eventId}/join
     */
    public function joinCommunity(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Get event details
            $event = Event::find($eventId);
            if (!$event) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event not found',
                ], 404);
            }

            // Check if user has a paid ticket for this event
            $hasPaidTicket = TicketPurchase::where('user_id', $user->id)
                ->where('event_id', $eventId)
                ->where('status', 'paid')
                ->exists();

            if (!$hasPaidTicket) {
                return response()->json([
                    'success' => false,
                    'message' => 'You need to purchase a ticket to join the community',
                ], 403);
            }

            // Find or create chat room for this event
            $chatRoom = ChatRoom::findOrCreateForEvent(
                $eventId,
                $event->title,
                $event->organizer_id
            );

            // Check if user is already a member
            $isMember = ChatRoomMember::where('chat_room_id', $chatRoom->id)
                ->where('user_id', $user->id)
                ->exists();

            if ($isMember) {
                return response()->json([
                    'success' => true,
                    'message' => 'Already a member of this community',
                    'data' => [
                        'chatRoomId' => $chatRoom->id,
                        'isMember' => true,
                    ],
                ]);
            }

            // Add user to chat room
            ChatRoomMember::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'chat_room_id' => $chatRoom->id,
                'user_id' => $user->id,
                'joined_at' => now(),
            ]);

            // Get updated member count
            $memberCount = ChatRoomMember::where('chat_room_id', $chatRoom->id)->count();

            return response()->json([
                'success' => true,
                'message' => 'Successfully joined community',
                'data' => [
                    'chatRoomId' => $chatRoom->id,
                    'isMember' => true,
                    'memberCount' => $memberCount,
                ],
            ], 201);
        } catch (\Exception $e) {
            Log::error('Join community error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to join community',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Check if user is a member of event community
     * 
     * @route GET /api/v1/communities/event/{eventId}/membership
     */
    public function checkMembership(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Find chat room for this event
            $chatRoom = ChatRoom::findByEventId($eventId);
            if (!$chatRoom) {
                return response()->json([
                    'success' => true,
                    'data' => [
                        'isMember' => false,
                        'memberCount' => 0,
                        'hasTicket' => false,
                    ],
                ]);
            }

            // Check if user is a member
            $isMember = ChatRoomMember::where('chat_room_id', $chatRoom->id)
                ->where('user_id', $user->id)
                ->exists();

            // Get member count
            $memberCount = ChatRoomMember::where('chat_room_id', $chatRoom->id)->count();

            // Check if user has a paid ticket
            $hasPaidTicket = TicketPurchase::where('user_id', $user->id)
                ->where('event_id', $eventId)
                ->where('status', 'paid')
                ->exists();

            return response()->json([
                'success' => true,
                'data' => [
                    'isMember' => $isMember,
                    'memberCount' => $memberCount,
                    'hasTicket' => $hasPaidTicket,
                    'chatRoomId' => $chatRoom->id,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Check membership error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to check membership',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get community member count
     * 
     * @route GET /api/v1/communities/event/{eventId}/member-count
     */
    public function getMemberCount(Request $request, string $eventId): JsonResponse
    {
        try {
            // Find chat room for this event
            $chatRoom = ChatRoom::findByEventId($eventId);
            if (!$chatRoom) {
                return response()->json([
                    'success' => true,
                    'data' => ['memberCount' => 0],
                ]);
            }

            // Get member count
            $memberCount = ChatRoomMember::where('chat_room_id', $chatRoom->id)->count();

            return response()->json([
                'success' => true,
                'data' => ['memberCount' => $memberCount],
            ]);
        } catch (\Exception $e) {
            Log::error('Get member count error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get member count',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Leave community
     * 
     * @route POST /api/v1/communities/event/{eventId}/leave
     */
    public function leaveCommunity(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Find chat room for this event
            $chatRoom = ChatRoom::findByEventId($eventId);
            if (!$chatRoom) {
                return response()->json([
                    'success' => false,
                    'message' => 'Community not found',
                ], 404);
            }

            // Remove user from chat room
            $deleted = ChatRoomMember::where('chat_room_id', $chatRoom->id)
                ->where('user_id', $user->id)
                ->delete();

            if (!$deleted) {
                return response()->json([
                    'success' => false,
                    'message' => 'Not a member of this community',
                ], 404);
            }

            // Get updated member count
            $memberCount = ChatRoomMember::where('chat_room_id', $chatRoom->id)->count();

            return response()->json([
                'success' => true,
                'message' => 'Successfully left community',
                'data' => [
                    'isMember' => false,
                    'memberCount' => $memberCount,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Leave community error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to leave community',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's communities (events they have tickets for OR events they created as organizer)
     * 
     * @route GET /api/v1/communities/my-communities
     */
    public function getUserCommunities(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Get events where user has paid tickets
            $paidPurchases = TicketPurchase::where('user_id', $user->id)
                ->where('status', 'paid')
                ->get();
            $eventIdsFromTickets = $paidPurchases->pluck('event_id')->unique()->toArray();

            // If user is an organizer, also get events they created
            $eventIdsFromOrganizer = [];
            if (in_array($user->role, ['organizer', 'admin'])) {
                $organizerEvents = Event::where('organizer_id', $user->id)->get();
                $eventIdsFromOrganizer = $organizerEvents->pluck('id')->toArray();
            }

            // Combine both sets of event IDs
            $allEventIds = array_unique(array_merge($eventIdsFromTickets, $eventIdsFromOrganizer));

            if (empty($allEventIds)) {
                return response()->json([
                    'success' => true,
                    'data' => [],
                    'total' => 0,
                ]);
            }

            // Ensure all users with paid tickets are members of their communities
            foreach ($allEventIds as $eventId) {
                $chatRoom = ChatRoom::findByEventId($eventId);
                if ($chatRoom) {
                    $isMember = ChatRoomMember::where('chat_room_id', $chatRoom->id)
                        ->where('user_id', $user->id)
                        ->exists();
                    if (!$isMember) {
                        ChatRoomMember::create([
                            'id' => \Illuminate\Support\Str::uuid()->toString(),
                            'chat_room_id' => $chatRoom->id,
                            'user_id' => $user->id,
                            'joined_at' => now(),
                        ]);
                    }
                }
            }

            // Get chat rooms and event details
            $communities = ChatRoom::select([
                    'chat_rooms.id as chat_room_id',
                    'chat_rooms.event_id',
                    'chat_rooms.name as community_name',
                    'chat_rooms.type',
                    'chat_rooms.created_at as community_created_at',
                    'events.id as event_id',
                    'events.title as event_title',
                    'events.cover_image_url as event_image',
                    'events.start_date as event_start_date',
                    'events.status as event_status',
                    'events.organizer_id',
                    DB::raw('COUNT(DISTINCT chat_room_members.user_id) as member_count'),
                    DB::raw('(SELECT content FROM messages WHERE messages.chat_room_id = chat_rooms.id ORDER BY messages.created_at DESC LIMIT 1) as last_message'),
                    DB::raw('(SELECT created_at FROM messages WHERE messages.chat_room_id = chat_rooms.id ORDER BY messages.created_at DESC LIMIT 1) as last_message_time'),
                    DB::raw('CASE WHEN events.organizer_id = ? THEN true ELSE false END as is_organizer'),
                ])
                ->join('events', 'chat_rooms.event_id', '=', 'events.id')
                ->join('chat_room_members as crm_user', function ($join) use ($user) {
                    $join->on('chat_rooms.id', '=', 'crm_user.chat_room_id')
                        ->where('crm_user.user_id', '=', $user->id);
                })
                ->leftJoin('chat_room_members', 'chat_rooms.id', '=', 'chat_room_members.chat_room_id')
                ->whereIn('chat_rooms.event_id', $allEventIds)
                ->setBindings([$user->id, ...$allEventIds])
                ->groupBy('chat_rooms.id', 'chat_rooms.event_id', 'chat_rooms.name', 'chat_rooms.type', 
                    'chat_rooms.created_at', 'events.id', 'events.title', 'events.cover_image_url', 
                    'events.start_date', 'events.status', 'events.organizer_id')
                ->orderBy('last_message_time', 'desc')
                ->orderBy('chat_rooms.created_at', 'desc')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $communities,
                'total' => $communities->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get user communities error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get user communities',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get chat room members with their locations
     * 
     * @route GET /api/v1/communities/chat-room/{chatRoomId}/members
     */
    public function getChatRoomMembers(Request $request, string $chatRoomId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Check if user is a member of the chat room
            $isMember = ChatRoomMember::where('chat_room_id', $chatRoomId)
                ->where('user_id', $user->id)
                ->exists();

            if (!$isMember) {
                return response()->json([
                    'success' => false,
                    'message' => 'You must be a member to view members',
                ], 403);
            }

            // Get all members of the chat room
            $members = ChatRoomMember::where('chat_room_id', $chatRoomId)
                ->with('user:id,name,email,avatar,town,state,country,location_sharing_enabled,location_latitude,location_longitude')
                ->get()
                ->map(function ($member) {
                    if (!$member->user) {
                        return null;
                    }

                    $user = $member->user;
                    
                    // Build location string from available fields
                    $locationParts = [];
                    if ($user->town) $locationParts[] = $user->town;
                    if ($user->state) $locationParts[] = $user->state;
                    if ($user->country) $locationParts[] = $user->country;
                    $location = implode(', ', $locationParts);
                    
                    // If no location from address fields, use coordinates if available and sharing is enabled
                    if (empty($location) && $user->location_sharing_enabled && 
                        $user->location_latitude && $user->location_longitude) {
                        $location = number_format($user->location_latitude, 4) . ', ' . number_format($user->location_longitude, 4);
                    }

                    return [
                        'id' => $member->id,
                        'userId' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'avatar' => $user->avatar ?? '',
                        'location' => $location ?: 'Location not available',
                        'joinedAt' => $member->joined_at,
                        'locationSharingEnabled' => $user->location_sharing_enabled ?? false,
                    ];
                })
                ->filter();

            return response()->json([
                'success' => true,
                'data' => [
                    'members' => $members->values(),
                    'count' => $members->count(),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get chat room members error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get members',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all communities (Admin only)
     * 
     * @route GET /api/v1/communities
     */
    public function getAllCommunities(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $search = $request->query('search');
            $eventId = $request->query('event_id');
            $limit = (int) ($request->query('limit') ?? 10);
            $offset = (int) ($request->query('offset') ?? 0);

            $query = ChatRoom::select([
                    'chat_rooms.id',
                    'chat_rooms.event_id',
                    'chat_rooms.name',
                    'chat_rooms.type',
                    'chat_rooms.created_by',
                    'chat_rooms.created_at',
                    'chat_rooms.updated_at',
                    'events.title as event_title',
                    'events.status as event_status',
                    'events.start_date as event_start_date',
                    'events.cover_image_url as event_cover_image',
                    'users.name as organizer_name',
                    'users.email as organizer_email',
                    'users.avatar as organizer_avatar',
                    DB::raw('COUNT(DISTINCT chat_room_members.user_id) as member_count')
                ])
                ->leftJoin('events', 'chat_rooms.event_id', '=', 'events.id')
                ->leftJoin('users', 'chat_rooms.created_by', '=', 'users.id')
                ->leftJoin('chat_room_members', 'chat_rooms.id', '=', 'chat_room_members.chat_room_id');

            if ($search) {
                $query->where(function ($q) use ($search) {
                    $q->where('chat_rooms.name', 'like', "%{$search}%")
                      ->orWhere('events.title', 'like', "%{$search}%");
                });
            }

            if ($eventId) {
                $query->where('chat_rooms.event_id', $eventId);
            }

            $total = $query->count();

            $communities = $query->groupBy('chat_rooms.id', 'chat_rooms.event_id', 'chat_rooms.name', 
                    'chat_rooms.type', 'chat_rooms.created_by', 'chat_rooms.created_at', 'chat_rooms.updated_at',
                    'events.title', 'events.status', 'events.start_date', 'events.cover_image_url',
                    'users.name', 'users.email', 'users.avatar')
                ->orderBy('chat_rooms.created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $communities,
                'total' => $total,
                'count' => $communities->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get all communities error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get communities',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
