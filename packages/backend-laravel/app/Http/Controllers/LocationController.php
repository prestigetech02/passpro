<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class LocationController extends Controller
{
    /**
     * Update user location
     * 
     * @route POST /api/v1/profile/location
     */
    public function updateLocation(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $validator = Validator::make($request->all(), [
                'latitude' => 'required|numeric|between:-90,90',
                'longitude' => 'required|numeric|between:-180,180',
                'locationSharingEnabled' => 'sometimes|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $latitude = (float) $request->input('latitude');
            $longitude = (float) $request->input('longitude');
            $locationSharingEnabled = $request->input('locationSharingEnabled');

            // Update user location
            $updateData = [
                'location_latitude' => $latitude,
                'location_longitude' => $longitude,
                'location_updated_at' => now(),
            ];

            if ($locationSharingEnabled !== null) {
                $updateData['location_sharing_enabled'] = $locationSharingEnabled;
            }

            $user->update($updateData);
            $user->refresh();

            return response()->json([
                'success' => true,
                'message' => 'Location updated successfully',
                'data' => [
                    'location_latitude' => $user->location_latitude,
                    'location_longitude' => $user->location_longitude,
                    'location_updated_at' => $user->location_updated_at,
                    'location_sharing_enabled' => $user->location_sharing_enabled,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Update location error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update location',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user location (own location only)
     * 
     * @route GET /api/v1/profile/location
     */
    public function getLocation(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $user->refresh();

            return response()->json([
                'success' => true,
                'data' => [
                    'location_latitude' => $user->location_latitude,
                    'location_longitude' => $user->location_longitude,
                    'location_updated_at' => $user->location_updated_at,
                    'location_sharing_enabled' => $user->location_sharing_enabled,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get location error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get location',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Toggle location sharing
     * 
     * @route PUT /api/v1/profile/location/sharing
     */
    public function toggleLocationSharing(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $validator = Validator::make($request->all(), [
                'enabled' => 'required|boolean',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $enabled = $request->input('enabled');

            $user->update([
                'location_sharing_enabled' => $enabled,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Location sharing ' . ($enabled ? 'enabled' : 'disabled'),
                'data' => [
                    'location_sharing_enabled' => $enabled,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Toggle location sharing error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to toggle location sharing',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
