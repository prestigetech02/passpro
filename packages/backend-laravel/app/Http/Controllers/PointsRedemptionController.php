<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use App\Services\PointsRedemptionService;

class PointsRedemptionController extends Controller
{
    protected $pointsRedemptionService;

    public function __construct(PointsRedemptionService $pointsRedemptionService)
    {
        $this->pointsRedemptionService = $pointsRedemptionService;
    }

    /**
     * Calculate discount for points
     * @route   POST /api/v1/points/calculate-discount
     * @access  Private
     */
    public function calculateDiscount(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $validated = $request->validate([
                'totalAmount' => 'required|numeric|min:0',
                'pointsToUse' => 'required|integer|min:50',
            ]);

            $discount = $this->pointsRedemptionService->calculateDiscount(
                $validated['pointsToUse'],
                $validated['totalAmount']
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'pointsRequired' => $discount['pointsRequired'],
                    'discountPercentage' => $discount['discountPercentage'],
                    'discountAmount' => $discount['discountAmount'],
                    'finalAmount' => $validated['totalAmount'] - $discount['discountAmount'],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to calculate discount',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get available discount options
     * @route   GET /api/v1/points/discounts
     * @access  Private
     */
    public function getAvailableDiscounts(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $totalAmount = (float) $request->query('totalAmount', 0);

            if ($totalAmount <= 0) {
                return response()->json([
                    'success' => false,
                    'message' => 'Total amount is required and must be greater than 0',
                ], 400);
            }

            $discounts = $this->pointsRedemptionService->getAvailableDiscounts(
                $user->id,
                $totalAmount
            );

            return response()->json([
                'success' => true,
                'data' => $discounts,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get available discounts',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Check exclusive event access
     * @route   GET /api/v1/points/exclusive-access/:eventId
     * @access  Private
     */
    public function checkExclusiveAccess(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $requiredPoints = (int) $request->query('requiredPoints', 0);

            if ($requiredPoints <= 0) {
                return response()->json([
                    'success' => false,
                    'message' => 'Required points must be greater than 0',
                ], 400);
            }

            $access = $this->pointsRedemptionService->canAccessExclusiveEvent(
                $user->id,
                $requiredPoints
            );

            return response()->json([
                'success' => true,
                'data' => $access,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to check exclusive access',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
