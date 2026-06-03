<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PointsTransaction;
use App\Models\Points;
use App\Models\User;
use App\Services\PointsService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class AdminPointsController extends Controller
{
    protected $pointsService;

    public function __construct(PointsService $pointsService)
    {
        $this->pointsService = $pointsService;
    }

    /**
     * Get all points transactions with filters (Admin only)
     * 
     * @route GET /api/v1/admin/points/transactions
     */
    public function getAllPointsTransactions(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $transactionType = $request->query('transactionType');
            $sourceType = $request->query('sourceType');
            $userId = $request->query('userId');
            $search = $request->query('search');
            $startDate = $request->query('startDate');
            $endDate = $request->query('endDate');
            $limit = (int) ($request->query('limit') ?? 50);
            $offset = (int) ($request->query('offset') ?? 0);

            $query = PointsTransaction::with(['user']);

            if ($transactionType) {
                $query->where('transaction_type', $transactionType);
            }

            if ($sourceType) {
                $query->where('source_type', $sourceType);
            }

            if ($userId) {
                $query->where('user_id', $userId);
            }

            if ($startDate) {
                $query->whereDate('created_at', '>=', $startDate);
            }

            if ($endDate) {
                $query->whereDate('created_at', '<=', $endDate);
            }

            if ($search) {
                $searchTerm = "%{$search}%";
                $query->where(function($q) use ($searchTerm) {
                    $q->whereHas('user', function($uq) use ($searchTerm) {
                        $uq->where('name', 'like', $searchTerm)
                           ->orWhere('email', 'like', $searchTerm);
                    })
                    ->orWhere('description', 'like', $searchTerm)
                    ->orWhere('source_type', 'like', $searchTerm);
                });
            }

            $total = $query->count();
            $transactions = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get()
                ->map(function($transaction) {
                    $data = $transaction->toArray();
                    if ($transaction->user) {
                        $data['user_current_balance'] = Points::findByUserId($transaction->user_id)?->points ?? 0;
                    }
                    return $data;
                });

            return response()->json([
                'success' => true,
                'data' => $transactions,
                'total' => $total,
                'limit' => $limit,
                'offset' => $offset,
            ]);
        } catch (\Exception $e) {
            Log::error('Get all points transactions error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get points transactions',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get points statistics (Admin only)
     * 
     * @route GET /api/v1/admin/points/stats
     */
    public function getPointsStats(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $startDate = $request->query('startDate');
            $endDate = $request->query('endDate');

            $query = PointsTransaction::query();
            if ($startDate && $endDate) {
                $query->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
            }

            // Total points in system
            $totalPoints = Points::sum('points');

            // Total users with points
            $usersWithPoints = Points::where('points', '>', 0)->count();

            // Points by transaction type
            $pointsByType = PointsTransaction::selectRaw('
                transaction_type,
                COUNT(*) as count,
                SUM(CASE WHEN points > 0 THEN points ELSE 0 END) as total_earned,
                SUM(CASE WHEN points < 0 THEN ABS(points) ELSE 0 END) as total_spent
            ')
            ->when($startDate && $endDate, function($q) use ($startDate, $endDate) {
                $q->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
            })
            ->groupBy('transaction_type')
            ->get();

            // Points by source type
            $pointsBySource = PointsTransaction::where('transaction_type', 'earned')
                ->when($startDate && $endDate, function($q) use ($startDate, $endDate) {
                    $q->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
                })
                ->selectRaw('
                    source_type,
                    COUNT(*) as count,
                    SUM(CASE WHEN points > 0 THEN points ELSE 0 END) as total_earned
                ')
                ->groupBy('source_type')
                ->orderBy('total_earned', 'desc')
                ->limit(10)
                ->get();

            // Recent transactions (last 7 days)
            $recentTransactions = PointsTransaction::where('created_at', '>=', now()->subDays(7))
                ->selectRaw('
                    DATE(created_at) as date,
                    COUNT(*) as count,
                    SUM(CASE WHEN points > 0 THEN points ELSE 0 END) as earned,
                    SUM(CASE WHEN points < 0 THEN ABS(points) ELSE 0 END) as spent
                ')
                ->groupBy(DB::raw('DATE(created_at)'))
                ->orderBy('date', 'desc')
                ->get();

            // Expiring points (next 30 days)
            $expiringPoints = PointsTransaction::whereNotNull('expires_at')
                ->where('expires_at', '>=', now())
                ->where('expires_at', '<=', now()->addDays(30))
                ->where('transaction_type', 'earned')
                ->where('points', '>', 0)
                ->selectRaw('
                    COUNT(*) as transactions_count,
                    SUM(points) as total_points
                ')
                ->first();

            // Top users by points
            $topUsers = Points::with('user')
                ->orderBy('points', 'desc')
                ->limit(10)
                ->get()
                ->map(function($points) {
                    return [
                        'user_id' => $points->user_id,
                        'user_name' => $points->user?->name,
                        'user_email' => $points->user?->email,
                        'balance' => $points->points,
                        'lifetime_points' => $points->lifetime_points ?? 0,
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => [
                    'totalPoints' => (int) $totalPoints,
                    'usersWithPoints' => $usersWithPoints,
                    'pointsByType' => $pointsByType,
                    'pointsBySource' => $pointsBySource,
                    'recentTransactions' => $recentTransactions,
                    'expiringPoints' => $expiringPoints ?? (object) ['transactions_count' => 0, 'total_points' => 0],
                    'topUsers' => $topUsers,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get points stats error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get points statistics',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Manually award points to a user (Admin only)
     * 
     * @route POST /api/v1/admin/points/award
     */
    public function awardPoints(Request $request): JsonResponse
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
                'userId' => 'required|string',
                'points' => 'required|integer|min:1',
                'description' => 'sometimes|string',
                'expiresInMonths' => 'sometimes|integer|min:1',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $userId = $request->input('userId');
            $points = (int) $request->input('points');
            $description = $request->input('description');
            $expiresInMonths = $request->input('expiresInMonths', 24);

            // Verify user exists
            if (!User::find($userId)) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            // Award points using the service
            $result = $this->pointsService->awardPoints([
                'userId' => $userId,
                'points' => $points,
                'sourceType' => 'admin_adjustment',
                'sourceId' => $user->id,
                'description' => $description ?? "Admin awarded {$points} points",
                'expiresInMonths' => $expiresInMonths,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Points awarded successfully',
                'data' => $result,
            ]);
        } catch (\Exception $e) {
            Log::error('Award points error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => $e->getMessage() ?? 'Failed to award points',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Manually deduct points from a user (Admin only)
     * 
     * @route POST /api/v1/admin/points/deduct
     */
    public function deductPoints(Request $request): JsonResponse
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
                'userId' => 'required|string',
                'points' => 'required|integer|min:1',
                'description' => 'sometimes|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $userId = $request->input('userId');
            $points = (int) $request->input('points');
            $description = $request->input('description');

            // Verify user exists and has enough points
            $userPoints = Points::findByUserId($userId);
            $balance = $userPoints?->points ?? 0;
            
            if ($balance < $points) {
                return response()->json([
                    'success' => false,
                    'message' => "User has insufficient points. Current balance: {$balance}",
                ], 400);
            }

            // Deduct points using the service
            $result = $this->pointsService->spendPoints([
                'userId' => $userId,
                'points' => $points,
                'description' => $description ?? "Admin deducted {$points} points",
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Points deducted successfully',
                'data' => $result,
            ]);
        } catch (\Exception $e) {
            Log::error('Deduct points error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => $e->getMessage() ?? 'Failed to deduct points',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user points details (Admin only)
     * 
     * @route GET /api/v1/admin/points/users/{userId}
     */
    public function getUserPointsDetails(Request $request, string $userId): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            // Get user details
            $targetUser = User::find($userId);
            if (!$targetUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            // Get user points balance
            $userPoints = Points::findByUserId($userId);

            // Get recent transactions
            $recentTransactions = PointsTransaction::where('user_id', $userId)
                ->orderBy('created_at', 'desc')
                ->limit(20)
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'user' => [
                        'id' => $targetUser->id,
                        'name' => $targetUser->name,
                        'email' => $targetUser->email,
                        'avatar' => $targetUser->avatar,
                    ],
                    'points' => $userPoints ? [
                        'points' => $userPoints->points,
                        'lifetime_points' => $userPoints->lifetime_points ?? 0,
                    ] : [
                        'points' => 0,
                        'lifetime_points' => 0,
                    ],
                    'recentTransactions' => $recentTransactions,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get user points details error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get user points details',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
