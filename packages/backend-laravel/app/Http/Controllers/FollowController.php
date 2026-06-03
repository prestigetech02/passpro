<?php

namespace App\Http\Controllers;

use App\Models\Follow;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class FollowController extends Controller
{
    /**
     * Follow a user
     * 
     * @route POST /api/v1/follows
     */
    public function follow(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'following_id' => 'required|string|exists:users,id',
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

            $followingId = $request->input('following_id');

            // Cannot follow yourself
            if ($user->id === $followingId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot follow yourself',
                ], 400);
            }

            // Check if user exists
            $followingUser = User::find($followingId);
            if (!$followingUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            // Check if already following
            $existing = Follow::where('follower_id', $user->id)
                ->where('following_id', $followingId)
                ->first();

            if ($existing) {
                return response()->json([
                    'success' => false,
                    'message' => 'Already following this user',
                ], 409);
            }

            $follow = Follow::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'follower_id' => $user->id,
                'following_id' => $followingId,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'User followed successfully',
                'data' => $follow->load(['follower', 'following']),
            ], 201);
        } catch (\Exception $e) {
            Log::error('Follow user error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to follow user',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Unfollow a user
     * 
     * @route DELETE /api/v1/follows/{followingId}
     */
    public function unfollow(Request $request, string $followingId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $follow = Follow::where('follower_id', $user->id)
                ->where('following_id', $followingId)
                ->first();

            if (!$follow) {
                return response()->json([
                    'success' => false,
                    'message' => 'Not following this user',
                ], 404);
            }

            $follow->delete();

            return response()->json([
                'success' => true,
                'message' => 'User unfollowed successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Unfollow user error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to unfollow user',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's followers
     * 
     * @route GET /api/v1/follows/followers
     */
    public function getFollowers(Request $request): JsonResponse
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

            $followers = Follow::with(['follower'])
                ->where('following_id', $user->id)
                ->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            $total = Follow::where('following_id', $user->id)->count();

            return response()->json([
                'success' => true,
                'data' => $followers,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get followers error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get followers',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get users that user is following
     * 
     * @route GET /api/v1/follows/following
     */
    public function getFollowing(Request $request): JsonResponse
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

            $following = Follow::with(['following'])
                ->where('follower_id', $user->id)
                ->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            $total = Follow::where('follower_id', $user->id)->count();

            return response()->json([
                'success' => true,
                'data' => $following,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get following error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get following',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Check if user is following another user
     * 
     * @route GET /api/v1/follows/check/{followingId}
     */
    public function checkFollow(Request $request, string $followingId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $isFollowing = Follow::where('follower_id', $user->id)
                ->where('following_id', $followingId)
                ->exists();

            return response()->json([
                'success' => true,
                'data' => [
                    'is_following' => $isFollowing,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Check follow error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to check follow status',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
