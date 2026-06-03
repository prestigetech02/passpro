<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use App\Models\PlatformFee;

class PlatformFeeController extends Controller
{
    /**
     * Get all platform fees (Public - for frontend to fetch)
     */
    public function getAllPlatformFees(Request $request): JsonResponse
    {
        try {
            $includeInactive = $request->query('include_inactive') === 'true';
            
            $query = PlatformFee::query();
            if (!$includeInactive) {
                $query->where('is_active', true);
            }
            
            $fees = $query->orderBy('country_name', 'asc')->get();

            return response()->json([
                'success' => true,
                'data' => $fees,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch platform fees',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get platform fee by country code (Public)
     */
    public function getPlatformFeeByCountry(string $countryCode): JsonResponse
    {
        try {
            if (!$countryCode) {
                return response()->json([
                    'success' => false,
                    'message' => 'Country code is required',
                ], 400);
            }

            $fee = PlatformFee::where('country_code', strtoupper($countryCode))
                ->where('is_active', true)
                ->first();

            // If not found, return default (Nigeria)
            if (!$fee) {
                $fee = PlatformFee::where('country_code', 'NG')
                    ->where('is_active', true)
                    ->first();
            }

            if (!$fee) {
                return response()->json([
                    'success' => false,
                    'message' => 'Platform fee not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $fee,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch platform fee',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create a new platform fee (Admin only)
     */
    public function createPlatformFee(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validated = $request->validate([
                'country_code' => 'required|string|size:2',
                'country_name' => 'required|string',
                'percentage' => 'required|numeric|min:0|max:100',
                'flat_amount' => 'required|numeric|min:0',
                'currency' => 'nullable|string|size:3',
                'is_active' => 'nullable|boolean',
            ]);

            // Check if platform fee for this country already exists
            $existing = PlatformFee::where('country_code', strtoupper($validated['country_code']))->first();
            if ($existing) {
                return response()->json([
                    'success' => false,
                    'message' => 'Platform fee for this country already exists',
                ], 409);
            }

            $fee = PlatformFee::create([
                'country_code' => strtoupper($validated['country_code']),
                'country_name' => $validated['country_name'],
                'percentage' => $validated['percentage'],
                'flat_amount' => $validated['flat_amount'],
                'currency' => $validated['currency'] ?? 'NGN',
                'is_active' => $validated['is_active'] ?? true,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Platform fee created successfully',
                'data' => $fee,
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create platform fee',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update platform fee (Admin only)
     */
    public function updatePlatformFee(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validated = $request->validate([
                'country_name' => 'nullable|string',
                'percentage' => 'nullable|numeric|min:0|max:100',
                'flat_amount' => 'nullable|numeric|min:0',
                'currency' => 'nullable|string|size:3',
                'is_active' => 'nullable|boolean',
            ]);

            $fee = PlatformFee::find($id);
            if (!$fee) {
                return response()->json([
                    'success' => false,
                    'message' => 'Platform fee not found',
                ], 404);
            }

            $fee->update($validated);

            return response()->json([
                'success' => true,
                'message' => 'Platform fee updated successfully',
                'data' => $fee->fresh(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update platform fee',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete platform fee (Admin only)
     */
    public function deletePlatformFee(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $fee = PlatformFee::find($id);
            if (!$fee) {
                return response()->json([
                    'success' => false,
                    'message' => 'Platform fee not found',
                ], 404);
            }

            // Don't allow deleting Nigeria (default)
            if ($fee->country_code === 'NG') {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot delete default platform fee (Nigeria)',
                ], 400);
            }

            $fee->delete();

            return response()->json([
                'success' => true,
                'message' => 'Platform fee deleted successfully',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete platform fee',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
