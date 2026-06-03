<?php

namespace App\Http\Controllers;

use App\Models\Bookmark;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class BookmarkController extends Controller
{
    /**
     * Get user's bookmarks
     * 
     * @route GET /api/v1/bookmarks
     */
    public function getBookmarks(Request $request): JsonResponse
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

            $bookmarks = Bookmark::with(['event'])
                ->where('user_id', $user->id)
                ->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            $total = Bookmark::where('user_id', $user->id)->count();

            return response()->json([
                'success' => true,
                'data' => $bookmarks,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get bookmarks error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get bookmarks',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Add bookmark
     * 
     * @route POST /api/v1/bookmarks
     */
    public function addBookmark(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'event_id' => 'required|string|exists:events,id',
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

            $eventId = $request->input('event_id');

            // Check if event exists
            $event = Event::find($eventId);
            if (!$event) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event not found',
                ], 404);
            }

            // Check if bookmark already exists
            $existing = Bookmark::where('user_id', $user->id)
                ->where('event_id', $eventId)
                ->first();

            if ($existing) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event already bookmarked',
                ], 409);
            }

            $bookmark = Bookmark::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'user_id' => $user->id,
                'event_id' => $eventId,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Event bookmarked successfully',
                'data' => $bookmark->load('event'),
            ], 201);
        } catch (\Exception $e) {
            Log::error('Add bookmark error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to add bookmark',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Remove bookmark
     * 
     * @route DELETE /api/v1/bookmarks/{eventId}
     */
    public function removeBookmark(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $bookmark = Bookmark::where('user_id', $user->id)
                ->where('event_id', $eventId)
                ->first();

            if (!$bookmark) {
                return response()->json([
                    'success' => false,
                    'message' => 'Bookmark not found',
                ], 404);
            }

            $bookmark->delete();

            return response()->json([
                'success' => true,
                'message' => 'Bookmark removed successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Remove bookmark error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to remove bookmark',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Check if event is bookmarked
     * 
     * @route GET /api/v1/bookmarks/check/{eventId}
     */
    public function checkBookmark(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $isBookmarked = Bookmark::where('user_id', $user->id)
                ->where('event_id', $eventId)
                ->exists();

            return response()->json([
                'success' => true,
                'data' => [
                    'is_bookmarked' => $isBookmarked,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Check bookmark error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to check bookmark',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
