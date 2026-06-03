<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\CloudinaryService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class AdminSettingsController extends Controller
{
    /**
     * Get all settings
     * 
     * @route GET /api/v1/admin/settings
     */
    public function getAllSettings(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $category = $request->query('category');
            $settings = Setting::findAll($category);

            return response()->json([
                'success' => true,
                'data' => $settings,
            ]);
        } catch (\Exception $e) {
            Log::error('Get all settings error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get settings',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get setting by key
     * 
     * @route GET /api/v1/admin/settings/{key}
     */
    public function getSettingByKey(Request $request, string $key): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $setting = Setting::findByKey($key);

            if (!$setting) {
                return response()->json([
                    'success' => false,
                    'message' => 'Setting not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $setting,
            ]);
        } catch (\Exception $e) {
            Log::error('Get setting by key error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get setting',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update setting by key (creates if doesn't exist)
     * 
     * @route PUT /api/v1/admin/settings/{key}
     */
    public function updateSetting(Request $request, string $key): JsonResponse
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
                'value' => 'required',
                'description' => 'sometimes|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $value = $request->input('value');
            $description = $request->input('description');

            // Check if setting exists
            $existing = Setting::findByKey($key);
            
            $updated = null;
            if (!$existing) {
                // Determine type from value
                $type = 'string';
                if (is_bool($value)) {
                    $type = 'boolean';
                } elseif (is_numeric($value)) {
                    $type = 'number';
                } elseif (is_array($value) || is_object($value)) {
                    $type = 'json';
                }

                // Determine category from key prefix
                $category = null;
                if (str_starts_with($key, 'home_banner') || str_starts_with($key, 'event_detail_banner') || 
                    str_starts_with($key, 'banner_') || str_starts_with($key, 'middle_banner')) {
                    $category = 'advertisements';
                } elseif (str_starts_with($key, 'maintenance_') || str_starts_with($key, 'min_app_version') || 
                          str_starts_with($key, 'force_update') || str_starts_with($key, 'commission_rate')) {
                    $category = 'platform';
                } elseif (str_starts_with($key, 'signup_bonus')) {
                    $category = 'points';
                } elseif (str_starts_with($key, 'feature_')) {
                    $category = 'features';
                } elseif (str_starts_with($key, 'min_withdrawal') || str_starts_with($key, 'withdrawal_fee') || 
                          $key === 'currency') {
                    $category = 'wallet';
                }

                $updated = Setting::setValue($key, $value, [
                    'description' => $description,
                    'type' => $type,
                    'category' => $category,
                ]);
            } else {
                // Update existing setting
                $updated = Setting::updateByKey($key, [
                    'value' => is_string($value) ? $value : json_encode($value),
                    'description' => $description,
                ]);
            }

            if (!$updated) {
                return response()->json([
                    'success' => false,
                    'message' => 'Failed to update setting',
                ], 500);
            }

            return response()->json([
                'success' => true,
                'message' => 'Setting updated successfully',
                'data' => $updated,
            ]);
        } catch (\Exception $e) {
            Log::error('Update setting error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update setting',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create or update setting (upsert)
     * 
     * @route POST /api/v1/admin/settings
     */
    public function upsertSetting(Request $request): JsonResponse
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
                'key' => 'required|string',
                'value' => 'required',
                'description' => 'sometimes|string',
                'type' => 'sometimes|string|in:string,number,boolean,json',
                'category' => 'sometimes|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $key = $request->input('key');
            $value = $request->input('value');
            $description = $request->input('description');
            $type = $request->input('type', 'string');
            $category = $request->input('category');

            $setting = Setting::setValue($key, $value, [
                'description' => $description,
                'type' => $type,
                'category' => $category,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Setting saved successfully',
                'data' => $setting,
            ]);
        } catch (\Exception $e) {
            Log::error('Upsert setting error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to save setting',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Upload image for banner/advertisement
     * 
     * @route POST /api/v1/admin/settings/upload-image
     */
    public function uploadImage(Request $request): JsonResponse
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
                'image' => 'required|image|max:5120', // 5MB max
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            if (!$request->hasFile('image')) {
                return response()->json([
                    'success' => false,
                    'message' => 'No image file provided',
                ], 400);
            }

            // Upload to Cloudinary in banners folder
            $cloudinaryService = app(CloudinaryService::class);
            $uploadResult = $cloudinaryService->uploadFile(
                $request->file('image'),
                'passpro/banners',
                5
            );

            return response()->json([
                'success' => true,
                'message' => 'Image uploaded successfully',
                'data' => [
                    'url' => $uploadResult['secure_url'],
                    'public_id' => $uploadResult['public_id'],
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Image upload error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to upload image',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
