<?php

namespace App\Http\Controllers;

use App\Models\Message;
use App\Models\ChatRoom;
use App\Models\ChatRoomMember;
use App\Models\Event;
use App\Models\TicketPurchase;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class MessageController extends Controller
{
    /**
     * Get messages for a chat room
     * 
     * @route GET /api/v1/messages/chat-room/{chatRoomId}
     */
    public function getMessages(Request $request, string $chatRoomId): JsonResponse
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

            // Check if user is a member of the chat room
            $isMember = ChatRoomMember::where('chat_room_id', $chatRoomId)
                ->where('user_id', $user->id)
                ->exists();

            if (!$isMember) {
                return response()->json([
                    'success' => false,
                    'message' => 'You must be a member of this community to view messages',
                ], 403);
            }

            // Get messages with user details
            $messages = Message::where('chat_room_id', $chatRoomId)
                ->with('user:id,name,avatar')
                ->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get()
                ->map(function ($message) {
                    return [
                        ...$message->toArray(),
                        'user' => $message->user ? [
                            'id' => $message->user->id,
                            'name' => $message->user->name,
                            'avatar' => $message->user->avatar,
                        ] : null,
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => $messages,
                'count' => $messages->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get messages error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get messages',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create a new message
     * 
     * @route POST /api/v1/messages/chat-room/{chatRoomId}
     */
    public function createMessage(Request $request, string $chatRoomId): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'content' => 'required|string|min:1',
                'type' => 'sometimes|string|in:text,image,file',
                'file_url' => 'sometimes|string|url',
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

            // Check if user is a member of the chat room
            $isMember = ChatRoomMember::where('chat_room_id', $chatRoomId)
                ->where('user_id', $user->id)
                ->exists();

            if (!$isMember) {
                return response()->json([
                    'success' => false,
                    'message' => 'You must be a member of this community to send messages',
                ], 403);
            }

            // Create message
            $message = Message::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'chat_room_id' => $chatRoomId,
                'user_id' => $user->id,
                'content' => trim($request->input('content')),
                'type' => $request->input('type', 'text'),
                'file_url' => $request->input('file_url'),
            ]);

            $message->load('user:id,name,avatar');

            return response()->json([
                'success' => true,
                'message' => 'Message sent successfully',
                'data' => [
                    ...$message->toArray(),
                    'user' => $message->user ? [
                        'id' => $message->user->id,
                        'name' => $message->user->name,
                        'avatar' => $message->user->avatar,
                    ] : null,
                ],
            ], 201);
        } catch (\Exception $e) {
            Log::error('Create message error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to send message',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get chat room ID by event ID
     * 
     * @route GET /api/v1/messages/event/{eventId}/chat-room
     */
    public function getChatRoomByEventId(Request $request, string $eventId): JsonResponse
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

            // Find or create chat room for this event
            $chatRoom = ChatRoom::findOrCreateForEvent(
                $eventId,
                $event->title,
                $event->organizer_id
            );

            // Check if user is a member, and add them if they have a paid ticket
            $isMember = ChatRoomMember::where('chat_room_id', $chatRoom->id)
                ->where('user_id', $user->id)
                ->exists();

            if (!$isMember) {
                // Check if user has a paid ticket for this event
                $hasPaidTicket = TicketPurchase::where('user_id', $user->id)
                    ->where('event_id', $eventId)
                    ->where('status', 'paid')
                    ->exists();

                if ($hasPaidTicket) {
                    // Automatically add user to chat room
                    ChatRoomMember::create([
                        'id' => \Illuminate\Support\Str::uuid()->toString(),
                        'chat_room_id' => $chatRoom->id,
                        'user_id' => $user->id,
                        'joined_at' => now(),
                    ]);
                    $isMember = true;
                }
            }

            return response()->json([
                'success' => true,
                'data' => [
                    'chatRoomId' => $chatRoom->id,
                    'eventId' => $chatRoom->event_id,
                    'name' => $chatRoom->name,
                    'isMember' => $isMember,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get chat room error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get chat room',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
