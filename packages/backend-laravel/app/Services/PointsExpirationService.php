<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Models\Points;
use App\Models\PointsTransaction;
use App\Services\NotificationService;

/**
 * Points Expiration Service
 * 
 * Handle points expiration
 * 
 * @package App\Services
 */
class PointsExpirationService
{
    protected $notificationService;

    public function __construct(NotificationService $notificationService)
    {
        $this->notificationService = $notificationService;
    }

    /**
     * Expire points based on inactivity (6 months)
     * Points expire if user hasn't earned any new points in 6 months
     */
    public function expireInactivePoints(): array
    {
        try {
            // Find users with points that haven't earned new points in 6 months
            $users = DB::table('points_transactions as pt')
                ->join('user_points as up', 'pt.user_id', '=', 'up.user_id')
                ->where('pt.transaction_type', 'earned')
                ->where('pt.created_at', '<', now()->subMonths(6))
                ->whereNotIn('pt.user_id', function ($query) {
                    $query->select('user_id')
                        ->from('points_transactions')
                        ->where('transaction_type', 'earned')
                        ->where('created_at', '>=', now()->subMonths(6));
                })
                ->where('up.points', '>', 0)
                ->distinct()
                ->pluck('pt.user_id')
                ->toArray();

            $totalExpired = 0;
            $usersAffected = 0;

            foreach ($users as $userId) {
                // Get all earned points transactions older than 6 months
                $oldTransactions = DB::table('points_transactions')
                    ->where('user_id', $userId)
                    ->where('transaction_type', 'earned')
                    ->where('created_at', '<', now()->subMonths(6))
                    ->whereNotIn('id', function ($query) {
                        $query->select('source_id')
                            ->from('points_transactions')
                            ->where('transaction_type', 'expired')
                            ->whereNotNull('source_id');
                    })
                    ->get();

                $expiredPoints = 0;

                foreach ($oldTransactions as $transaction) {
                    // Check if this transaction hasn't already been expired
                    $existingExpired = DB::table('points_transactions')
                        ->where('transaction_type', 'expired')
                        ->where('source_id', $transaction->id)
                        ->exists();

                    if (!$existingExpired) {
                        // Create expiration transaction
                        PointsTransaction::create([
                            'id' => \Illuminate\Support\Str::uuid()->toString(),
                            'user_id' => $userId,
                            'points' => -$transaction->points,
                            'transaction_type' => 'expired',
                            'source_type' => 'inactivity',
                            'source_id' => $transaction->id,
                            'description' => 'Points expired due to inactivity (6 months)',
                            'created_at' => now(),
                        ]);

                        $expiredPoints += $transaction->points;
                    }
                }

                if ($expiredPoints > 0) {
                    // Update user points balance
                    $points = Points::where('user_id', $userId)->first();
                    if ($points) {
                        $points->updatePoints(-$expiredPoints, false);
                    }
                    $totalExpired += $expiredPoints;
                    $usersAffected++;
                }
            }

            return [
                'expiredCount' => $totalExpired,
                'usersAffected' => $usersAffected,
            ];
        } catch (\Exception $e) {
            Log::error('Error expiring inactive points: ' . $e->getMessage());
            return ['expiredCount' => 0, 'usersAffected' => 0];
        }
    }

    /**
     * Expire purchase points after 24 months
     */
    public function expirePurchasePoints(): array
    {
        try {
            // Find purchase points transactions older than 24 months
            $transactions = DB::table('points_transactions')
                ->where('transaction_type', 'earned')
                ->where('source_type', 'ticket_purchase')
                ->where('created_at', '<', now()->subMonths(24))
                ->whereNotIn('id', function ($query) {
                    $query->select('source_id')
                        ->from('points_transactions')
                        ->where('transaction_type', 'expired')
                        ->whereNotNull('source_id');
                })
                ->get();

            $totalExpired = 0;
            $affectedUsers = [];

            foreach ($transactions as $transaction) {
                // Create expiration transaction
                PointsTransaction::create([
                    'id' => \Illuminate\Support\Str::uuid()->toString(),
                    'user_id' => $transaction->user_id,
                    'points' => -$transaction->points,
                    'transaction_type' => 'expired',
                    'source_type' => 'purchase_expiration',
                    'source_id' => $transaction->id,
                    'description' => 'Purchase points expired after 24 months',
                    'created_at' => now(),
                ]);

                // Update user points balance
                $points = Points::where('user_id', $transaction->user_id)->first();
                if ($points) {
                    $points->updatePoints(-$transaction->points, false);
                }
                $totalExpired += $transaction->points;
                $affectedUsers[] = $transaction->user_id;
            }

            return [
                'expiredCount' => $totalExpired,
                'usersAffected' => count(array_unique($affectedUsers)),
            ];
        } catch (\Exception $e) {
            Log::error('Error expiring purchase points: ' . $e->getMessage());
            return ['expiredCount' => 0, 'usersAffected' => 0];
        }
    }

    /**
     * Send notifications for points expiring in 30 days
     */
    public function notifyExpiringPoints(): array
    {
        try {
            // Find users with points expiring in the next 30 days
            $users = DB::table('points_transactions as pt')
                ->join('user_points as up', 'pt.user_id', '=', 'up.user_id')
                ->where('pt.transaction_type', 'earned')
                ->whereNotNull('pt.expires_at')
                ->whereBetween('pt.expires_at', [now(), now()->addDays(30)])
                ->whereNotIn('pt.id', function ($query) {
                    $query->select('source_id')
                        ->from('points_transactions')
                        ->where('transaction_type', 'expired')
                        ->whereNotNull('source_id');
                })
                ->select('pt.user_id', DB::raw('SUM(pt.points) as expiring_points'))
                ->groupBy('pt.user_id')
                ->get();

            $notificationsSent = 0;

            foreach ($users as $user) {
                // Check if we've already sent a notification for this user in the last 7 days
                $recentNotification = DB::table('notifications')
                    ->where('user_id', $user->user_id)
                    ->where('type', 'POINTS_EXPIRING')
                    ->where('created_at', '>=', now()->subDays(7))
                    ->exists();

                if (!$recentNotification) {
                    $this->notificationService->sendUserNotification(
                        $user->user_id,
                        'POINTS_EXPIRING',
                        '⚠️ Points Expiring Soon!',
                        "You have {$user->expiring_points} PassPoints expiring in the next 30 days. Use them before they expire!",
                        [
                            'expiringPoints' => (int) $user->expiring_points,
                            'daysUntilExpiration' => 30,
                        ]
                    );
                    $notificationsSent++;
                }
            }

            return ['notificationsSent' => $notificationsSent];
        } catch (\Exception $e) {
            Log::error('Error sending expiring points notifications: ' . $e->getMessage());
            return ['notificationsSent' => 0];
        }
    }

    /**
     * Run all expiration checks (to be called by cron job)
     */
    public function runExpirationChecks(): array
    {
        $inactiveResult = $this->expireInactivePoints();
        $purchaseResult = $this->expirePurchasePoints();
        $notificationResult = $this->notifyExpiringPoints();

        return [
            'inactiveExpired' => $inactiveResult['expiredCount'],
            'purchaseExpired' => $purchaseResult['expiredCount'],
            'notificationsSent' => $notificationResult['notificationsSent'],
        ];
    }
}
