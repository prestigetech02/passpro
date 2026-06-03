<?php

namespace App\Services;

use App\Models\Points;
use App\Models\PointsTransaction;
use Illuminate\Support\Facades\Log;

/**
 * Points Service
 * 
 * Points and gamification management
 * 
 * @package App\Services
 */
class PointsService
{
    /**
     * Award points to a user
     * 
     * @param array $data ['userId', 'points', 'sourceType', 'sourceId', 'description', 'expiresInMonths']
     * @return array ['success' => bool, 'newBalance' => int, 'transactionId' => string]
     */
    public function awardPoints(array $data): array
    {
        try {
            // Validate points
            if ($data['points'] <= 0) {
                throw new \Exception('Points must be greater than 0');
            }

            // Get current points balance
            $currentPoints = Points::findByUserId($data['userId']);
            if (!$currentPoints) {
                Points::createOrInitialize($data['userId']);
            }

            // Calculate expiration date if provided
            $expiresAt = null;
            if (isset($data['expiresInMonths']) && $data['expiresInMonths'] > 0) {
                $expiresAt = now()->addMonths($data['expiresInMonths']);
            }

            // Create transaction record
            $transaction = PointsTransaction::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'user_id' => $data['userId'],
                'points' => $data['points'],
                'transaction_type' => 'earned',
                'source_type' => $data['sourceType'] ?? null,
                'source_id' => $data['sourceId'] ?? null,
                'description' => $data['description'] ?? "Earned {$data['points']} points",
                'expires_at' => $expiresAt,
            ]);

            // Update user points balance
            $updatedPoints = Points::updatePoints(
                $data['userId'],
                $data['points'],
                true // Update lifetime points
            );

            return [
                'success' => true,
                'newBalance' => $updatedPoints->points,
                'transactionId' => $transaction->id,
            ];
        } catch (\Exception $e) {
            Log::error('Error awarding points: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Spend points (deduct from balance)
     * 
     * @param array $data ['userId', 'points', 'description']
     * @return array ['success' => bool, 'newBalance' => int, 'transactionId' => string]
     */
    public function spendPoints(array $data): array
    {
        try {
            // Validate points
            if ($data['points'] <= 0) {
                throw new \Exception('Points must be greater than 0');
            }

            // Get current points balance
            $currentPoints = Points::findByUserId($data['userId']);
            if (!$currentPoints) {
                throw new \Exception('User has no points balance');
            }

            // Check if user has enough points
            if ($currentPoints->points < $data['points']) {
                throw new \Exception('Insufficient points balance');
            }

            // Create transaction record
            $transaction = PointsTransaction::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'user_id' => $data['userId'],
                'points' => -$data['points'], // Negative for spending
                'transaction_type' => 'spent',
                'source_type' => 'redemption',
                'description' => $data['description'],
            ]);

            // Update user points balance
            $updatedPoints = Points::updatePoints(
                $data['userId'],
                -$data['points'], // Negative delta
                false // Don't update lifetime points
            );

            return [
                'success' => true,
                'newBalance' => $updatedPoints->points,
                'transactionId' => $transaction->id,
            ];
        } catch (\Exception $e) {
            Log::error('Error spending points: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Get user points balance
     * 
     * @param string $userId
     * @return array ['points' => int, 'lifetimePoints' => int, 'expiringSoon' => int]
     */
    public function getPointsBalance(string $userId): array
    {
        $userPoints = Points::findByUserId($userId);
        if (!$userPoints) {
            Points::createOrInitialize($userId);
            return [
                'points' => 0,
                'lifetimePoints' => 0,
                'expiringSoon' => 0,
            ];
        }

        // Calculate expiring points (within 30 days)
        $expiringTransactions = PointsTransaction::where('user_id', $userId)
            ->where('transaction_type', 'earned')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now()->addDays(30))
            ->where('expires_at', '>', now())
            ->get();
        
        $expiringPoints = $expiringTransactions->sum('points');

        return [
            'points' => $userPoints->points,
            'lifetimePoints' => $userPoints->lifetime_points,
            'expiringSoon' => $expiringPoints,
        ];
    }

    /**
     * Get points transaction history
     * 
     * @param string $userId
     * @param int $limit
     * @param int $offset
     * @param string|null $transactionType
     * @return array ['transactions' => array, 'total' => int, 'limit' => int, 'offset' => int]
     */
    public function getPointsHistory(string $userId, int $limit = 50, int $offset = 0, ?string $transactionType = null): array
    {
        $query = PointsTransaction::where('user_id', $userId);

        if ($transactionType) {
            $query->where('transaction_type', $transactionType);
        }

        $total = $query->count();
        $transactions = $query->orderBy('created_at', 'desc')
            ->limit($limit)
            ->offset($offset)
            ->get()
            ->toArray();

        return [
            'transactions' => $transactions,
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
        ];
    }

    /**
     * Get expiring points
     * 
     * @param string $userId
     * @param int $days
     * @return array ['transactions' => array, 'totalExpiring' => int, 'days' => int]
     */
    public function getExpiringPoints(string $userId, int $days = 30): array
    {
        $transactions = PointsTransaction::where('user_id', $userId)
            ->where('transaction_type', 'earned')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now()->addDays($days))
            ->where('expires_at', '>', now())
            ->orderBy('expires_at', 'asc')
            ->get();
        
        $totalExpiring = $transactions->sum('points');

        return [
            'transactions' => $transactions->toArray(),
            'totalExpiring' => $totalExpiring,
            'days' => $days,
        ];
    }
}
