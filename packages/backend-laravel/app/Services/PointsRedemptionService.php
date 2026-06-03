<?php

namespace App\Services;

use App\Models\Points;
use Illuminate\Support\Facades\Log;

/**
 * Service for points redemption and discounts
 * 
 * @package App\Services
 */
class PointsRedemptionService
{
    // Points to discount conversion rates
    private const DISCOUNT_RATES = [
        ['pointsRequired' => 100, 'discountPercentage' => 5],
        ['pointsRequired' => 200, 'discountPercentage' => 10],
        ['pointsRequired' => 300, 'discountPercentage' => 15],
        ['pointsRequired' => 500, 'discountPercentage' => 25],
    ];

    private const MIN_REDEMPTION = 50;

    /**
     * Calculate discount for given points
     * 
     * @param int $points
     * @param float $totalAmount
     * @return array ['discountPercentage' => float, 'discountAmount' => float, 'pointsRequired' => int]
     */
    public function calculateDiscount(int $points, float $totalAmount): array
    {
        if ($points < self::MIN_REDEMPTION) {
            return [
                'discountPercentage' => 0,
                'discountAmount' => 0,
                'pointsRequired' => 0,
            ];
        }

        // Find the best discount rate for the points
        $bestRate = null;
        foreach (self::DISCOUNT_RATES as $rate) {
            if ($points >= $rate['pointsRequired']) {
                if (!$bestRate || $rate['discountPercentage'] > $bestRate['discountPercentage']) {
                    $bestRate = $rate;
                }
            }
        }

        if (!$bestRate) {
            // Use linear calculation: 100 points = 5%
            $discountPercentage = ($points / 100) * 5;
            $discountAmount = ($totalAmount * $discountPercentage) / 100;
            return [
                'discountPercentage' => min($discountPercentage, 50), // Max 50% discount
                'discountAmount' => min($discountAmount, $totalAmount * 0.5),
                'pointsRequired' => $points,
            ];
        }

        $discountAmount = ($totalAmount * $bestRate['discountPercentage']) / 100;
        return [
            'discountPercentage' => $bestRate['discountPercentage'],
            'discountAmount' => $discountAmount,
            'pointsRequired' => $bestRate['pointsRequired'],
        ];
    }

    /**
     * Apply points discount to a purchase
     * 
     * @param array $data ['userId', 'totalAmount', 'pointsToUse']
     * @return array ['success' => bool, 'discountAmount' => float, 'finalAmount' => float, 'pointsUsed' => int, 'newBalance' => int]
     */
    public function applyPointsDiscount(array $data): array
    {
        try {
            // Validate minimum redemption
            if ($data['pointsToUse'] < self::MIN_REDEMPTION) {
                throw new \Exception("Minimum redemption is " . self::MIN_REDEMPTION . " points");
            }

            // Get user points balance
            $userPoints = Points::findByUserId($data['userId']);
            if (!$userPoints || $userPoints->points < $data['pointsToUse']) {
                throw new \Exception('Insufficient points balance');
            }

            // Calculate discount
            $discount = $this->calculateDiscount($data['pointsToUse'], $data['totalAmount']);

            // Spend points
            $pointsService = app(PointsService::class);
            $spendResult = $pointsService->spendPoints([
                'userId' => $data['userId'],
                'points' => $discount['pointsRequired'],
                'description' => "Redeemed {$discount['pointsRequired']} points for {$discount['discountPercentage']}% discount",
            ]);

            return [
                'success' => true,
                'discountAmount' => $discount['discountAmount'],
                'finalAmount' => $data['totalAmount'] - $discount['discountAmount'],
                'pointsUsed' => $discount['pointsRequired'],
                'newBalance' => $spendResult['newBalance'],
            ];
        } catch (\Exception $e) {
            Log::error('Error applying points discount: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Get available discount options for user
     * 
     * @param string $userId
     * @param float $totalAmount
     * @return array
     */
    public function getAvailableDiscounts(string $userId, float $totalAmount): array
    {
        $userPoints = Points::findByUserId($userId);
        $availablePoints = $userPoints?->points ?? 0;

        return array_map(function ($rate) use ($totalAmount, $availablePoints) {
            $discountAmount = ($totalAmount * $rate['discountPercentage']) / 100;
            return [
                'pointsRequired' => $rate['pointsRequired'],
                'discountPercentage' => $rate['discountPercentage'],
                'discountAmount' => $discountAmount,
                'available' => $availablePoints >= $rate['pointsRequired'],
            ];
        }, self::DISCOUNT_RATES);
    }
}
