<?php

namespace App\Http\Controllers;

use App\Models\Settings;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;

class SettingsController extends Controller
{
    /**
     * Get public settings for mobile app
     * 
     * @route GET /api/v1/settings
     */
    public function getPublicSettings(): JsonResponse
    {
        try {
            $allSettings = Settings::all();
            
            $mobileAppSettings = [
                // Banners (multiple banners 1-5)
                'banner_1_enabled', 'banner_1_image_url', 'banner_1_link_url', 'banner_1_start_date', 'banner_1_end_date',
                'banner_2_enabled', 'banner_2_image_url', 'banner_2_link_url', 'banner_2_start_date', 'banner_2_end_date',
                'banner_3_enabled', 'banner_3_image_url', 'banner_3_link_url', 'banner_3_start_date', 'banner_3_end_date',
                'banner_4_enabled', 'banner_4_image_url', 'banner_4_link_url', 'banner_4_start_date', 'banner_4_end_date',
                'banner_5_enabled', 'banner_5_image_url', 'banner_5_link_url', 'banner_5_start_date', 'banner_5_end_date',
                // Legacy banners
                'home_banner_enabled', 'home_banner_image_url', 'home_banner_link_url', 'home_banner_start_date', 'home_banner_end_date', 'home_banner_position',
                'middle_banner_enabled', 'middle_banner_image_url', 'middle_banner_link_url', 'middle_banner_start_date', 'middle_banner_end_date', 'middle_banner_position',
                'event_detail_banner_enabled', 'event_detail_banner_image_url', 'event_detail_banner_link_url',
                // App Version
                'min_app_version', 'force_update_enabled', 'force_update_message', 'force_update_url',
                // Maintenance Mode
                'maintenance_mode_enabled', 'maintenance_message',
                // Feature Flags
                'feature_wallet_enabled', 'feature_points_enabled', 'feature_communities_enabled',
                'feature_messaging_enabled', 'feature_follow_enabled', 'feature_airtime_data_enabled',
            ];

            $publicSettings = [];
            
            foreach ($allSettings as $setting) {
                if (in_array($setting->key, $mobileAppSettings)) {
                    $value = $setting->value;
                    
                    // Convert value based on type
                    if ($setting->type === 'boolean') {
                        $value = $setting->value === 'true' || $setting->value === '1';
                    } elseif ($setting->type === 'number') {
                        $value = (float) $setting->value;
                    } elseif ($setting->type === 'json') {
                        try {
                            $value = json_decode($setting->value, true);
                        } catch (\Exception $e) {
                            $value = $setting->value;
                        }
                    }
                    
                    $publicSettings[$setting->key] = $value;
                }
            }

            // Check if banners should be displayed (based on dates)
            $now = now();
            
            // Check home banner
            if (isset($publicSettings['home_banner_enabled']) && $publicSettings['home_banner_enabled'] && isset($publicSettings['home_banner_image_url'])) {
                $startDate = isset($publicSettings['home_banner_start_date']) ? \Carbon\Carbon::parse($publicSettings['home_banner_start_date']) : null;
                $endDate = isset($publicSettings['home_banner_end_date']) ? \Carbon\Carbon::parse($publicSettings['home_banner_end_date']) : null;
                
                if (($startDate && $now->lt($startDate)) || ($endDate && $now->gt($endDate))) {
                    $publicSettings['home_banner_enabled'] = false;
                }
            }

            // Check middle banner
            if (isset($publicSettings['middle_banner_enabled']) && $publicSettings['middle_banner_enabled'] && isset($publicSettings['middle_banner_image_url'])) {
                $startDate = isset($publicSettings['middle_banner_start_date']) ? \Carbon\Carbon::parse($publicSettings['middle_banner_start_date']) : null;
                $endDate = isset($publicSettings['middle_banner_end_date']) ? \Carbon\Carbon::parse($publicSettings['middle_banner_end_date']) : null;
                
                if (($startDate && $now->lt($startDate)) || ($endDate && $now->gt($endDate))) {
                    $publicSettings['middle_banner_enabled'] = false;
                }
            }

            // Process multiple banners (1-5) and return as array
            $banners = [];
            for ($i = 1; $i <= 5; $i++) {
                $enabled = $publicSettings["banner_{$i}_enabled"] ?? false;
                $imageUrl = $publicSettings["banner_{$i}_image_url"] ?? null;
                $linkUrl = $publicSettings["banner_{$i}_link_url"] ?? null;
                $startDate = isset($publicSettings["banner_{$i}_start_date"]) ? \Carbon\Carbon::parse($publicSettings["banner_{$i}_start_date"]) : null;
                $endDate = isset($publicSettings["banner_{$i}_end_date"]) ? \Carbon\Carbon::parse($publicSettings["banner_{$i}_end_date"]) : null;

                if ($enabled && $imageUrl) {
                    // Check if banner should be displayed based on dates
                    $shouldDisplay = true;
                    if ($startDate && $now->lt($startDate)) {
                        $shouldDisplay = false;
                    }
                    if ($endDate && $now->gt($endDate)) {
                        $shouldDisplay = false;
                    }

                    if ($shouldDisplay) {
                        $banners[] = [
                            'imageUrl' => $imageUrl,
                            'linkUrl' => $linkUrl,
                        ];
                    }
                }
            }

            $publicSettings['banners'] = $banners;

            return response()->json([
                'success' => true,
                'data' => $publicSettings,
            ]);
        } catch (\Exception $e) {
            Log::error('Get public settings error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get settings',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
