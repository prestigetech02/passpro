<?php

namespace App\Http\Controllers;

use App\Models\Points;
use App\Models\PointsTransaction;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class PointsController extends Controller
{
    /**
     * Get user points balance
     * 
     * @route GET /api/v1/points
     */
    public function getPointsBalance(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Get or create points record
            $points = Points::firstOrCreate(
                ['user_id' => $user->id],
                ['points' => 0]
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'points' => (int) $points->points,
                    'totalEarned' => (int) ($points->total_earned ?? 0),
                    'totalSpent' => (int) ($points->total_spent ?? 0),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get points balance error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get points balance',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get points transaction history
     * 
     * @route GET /api/v1/points/history
     */
    public function getPointsHistory(Request $request): JsonResponse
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
            $transactionType = $request->query('type');

            $query = PointsTransaction::where('user_id', $user->id);

            if ($transactionType) {
                $query->where('type', $transactionType);
            }

            $total = $query->count();
            $transactions = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'transactions' => $transactions,
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get points history error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get points history',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get expiring points
     * 
     * @route GET /api/v1/points/expiring
     */
    public function getExpiringPoints(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $days = (int) ($request->query('days') ?? 30);
            $expiryDate = now()->addDays($days);

            $expiring = PointsTransaction::where('user_id', $user->id)
                ->where('type', 'credit')
                ->whereNotNull('expires_at')
                ->where('expires_at', '<=', $expiryDate)
                ->where('expires_at', '>', now())
                ->orderBy('expires_at', 'asc')
                ->get();

            $totalExpiring = $expiring->sum('points');

            return response()->json([
                'success' => true,
                'data' => [
                    'transactions' => $expiring,
                    'totalExpiring' => $totalExpiring,
                    'days' => $days,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get expiring points error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get expiring points',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Spend points
     * 
     * @route POST /api/v1/points/spend
     */
    public function spendPoints(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'points' => 'required|integer|min:1',
                'description' => 'required|string',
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

            $points = (int) $request->input('points');
            $description = $request->input('description');

            // Get user's points
            $userPoints = Points::firstOrCreate(
                ['user_id' => $user->id],
                ['points' => 0]
            );

            if ($userPoints->points < $points) {
                return response()->json([
                    'success' => false,
                    'message' => 'Insufficient points',
                ], 400);
            }

            // Deduct points
            $userPoints->points -= $points;
            $userPoints->total_spent = ($userPoints->total_spent ?? 0) + $points;
            $userPoints->save();

            // Create transaction record
            $transaction = PointsTransaction::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'user_id' => $user->id,
                'type' => 'debit',
                'points' => $points,
                'description' => $description,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Points spent successfully',
                'data' => [
                    'transaction' => $transaction,
                    'newBalance' => $userPoints->points,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Spend points error: ' . $e->getMessage());
            $statusCode = str_contains($e->getMessage(), 'Insufficient') ? 400 : 500;
            return response()->json([
                'success' => false,
                'message' => $e->getMessage() ?: 'Failed to spend points',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], $statusCode);
        }
    }

    /**
     * Award points for booking success (viewing success screen)
     * 
     * @route POST /api/v1/points/award-booking-success
     */
    public function awardBookingSuccessPoints(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'transaction_reference' => 'required|string',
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

            $transactionReference = $request->input('transaction_reference');

            // Check if points were already awarded for this transaction
            $existingTransaction = PointsTransaction::where('source_id', $transactionReference)
                ->where('source_type', 'booking_success_view')
                ->first();

            if ($existingTransaction) {
                // Points already awarded
                $points = Points::firstOrCreate(
                    ['user_id' => $user->id],
                    ['points' => 0]
                );

                return response()->json([
                    'success' => true,
                    'message' => 'Points already awarded',
                    'data' => [
                        'pointsAwarded' => 50,
                        'newBalance' => (int) $points->points,
                        'alreadyAwarded' => true,
                    ],
                ]);
            }

            // Award 50 points
            $points = Points::firstOrCreate(
                ['user_id' => $user->id],
                ['points' => 0]
            );

            $points->points += 50;
            $points->total_earned = ($points->total_earned ?? 0) + 50;
            $points->save();

            // Create transaction record
            $transaction = PointsTransaction::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'user_id' => $user->id,
                'type' => 'credit',
                'points' => 50,
                'source_type' => 'booking_success_view',
                'source_id' => $transactionReference,
                'description' => 'Earned 50 PassPoints for successful ticket booking',
                'expires_at' => now()->addMonths(24), // Points expire after 24 months
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Points awarded successfully',
                'data' => [
                    'pointsAwarded' => 50,
                    'newBalance' => (int) $points->points,
                    'transactionId' => $transaction->id,
                    'alreadyAwarded' => false,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Award booking success points error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => $e->getMessage() ?: 'Failed to award points',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
