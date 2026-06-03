<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class UserController extends Controller
{
    /**
     * Get all users (Admin only)
     * 
     * @route GET /api/v1/users
     */
    public function getUsers(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $role = $request->query('role');
            $search = $request->query('search');
            $limit = (int) ($request->query('limit') ?? 10);
            $offset = (int) ($request->query('offset') ?? 0);

            $query = User::select([
                'id', 'email', 'name', 'role', 'avatar', 'email_verified', 
                'phone', 'country', 'state', 'is_active', 'created_at', 'updated_at'
            ]);

            // Filter by role
            if ($role && in_array($role, ['attendee', 'organizer', 'admin'])) {
                $query->where('role', $role);
            }

            // Search by name or email
            if ($search) {
                $query->where(function ($q) use ($search) {
                    $q->where('name', 'like', "%{$search}%")
                      ->orWhere('email', 'like', "%{$search}%");
                });
            }

            // Get total count
            $total = $query->count();

            // Get paginated results
            $users = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $users,
                'count' => $users->count(),
                'total' => $total,
            ]);
        } catch (\Exception $e) {
            Log::error('Get users error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get users',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user by ID (Admin only)
     * 
     * @route GET /api/v1/users/{id}
     */
    public function getUser(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $targetUser = User::find($id);

            if (!$targetUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            // Remove password from response
            $targetUser->makeHidden(['password']);

            return response()->json([
                'success' => true,
                'data' => $targetUser,
            ]);
        } catch (\Exception $e) {
            Log::error('Get user error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get user',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Disable user (Admin only)
     * 
     * @route PUT /api/v1/users/{id}/disable
     */
    public function disableUser(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            // Prevent disabling yourself
            if ($id === $user->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'You cannot disable your own account',
                ], 400);
            }

            $targetUser = User::find($id);
            if (!$targetUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            // Prevent disabling other admins
            if ($targetUser->role === 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot disable admin accounts',
                ], 403);
            }

            $targetUser->update(['is_active' => false]);

            return response()->json([
                'success' => true,
                'message' => 'User disabled successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Disable user error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to disable user',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Enable user (Admin only)
     * 
     * @route PUT /api/v1/users/{id}/enable
     */
    public function enableUser(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $targetUser = User::find($id);
            if (!$targetUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            $targetUser->update(['is_active' => true]);

            return response()->json([
                'success' => true,
                'message' => 'User enabled successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Enable user error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to enable user',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete user (Admin only)
     * 
     * @route DELETE /api/v1/users/{id}
     */
    public function deleteUser(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            // Prevent deleting yourself
            if ($id === $user->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'You cannot delete your own account',
                ], 400);
            }

            $targetUser = User::find($id);
            if (!$targetUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            // Prevent deleting other admins
            if ($targetUser->role === 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot delete admin accounts',
                ], 403);
            }

            $targetUser->delete();

            return response()->json([
                'success' => true,
                'message' => 'User deleted successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Delete user error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete user',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
