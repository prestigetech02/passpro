<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Points extends Model
{
    use HasFactory;

    protected $table = 'user_points';
    protected $primaryKey = 'user_id';
    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'user_id',
        'points',
        'level',
        'lifetime_points',
        'points_expiring_soon',
        'last_updated',
    ];

    protected function casts(): array
    {
        return [
            'points' => 'integer',
            'level' => 'integer',
            'lifetime_points' => 'integer',
            'points_expiring_soon' => 'integer',
            'last_updated' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function transactions()
    {
        return $this->hasMany(PointsTransaction::class, 'user_id', 'user_id');
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find points by user ID
     */
    public static function findByUserId(string $userId): ?self
    {
        return static::find($userId);
    }

    /**
     * Create or initialize user points
     */
    public static function createOrInitialize(string $userId): self
    {
        return static::firstOrCreate(
            ['user_id' => $userId],
            [
                'points' => 0,
                'level' => 1,
                'lifetime_points' => 0,
                'points_expiring_soon' => 0,
            ]
        );
    }

    /**
     * Update user points balance
     */
    public static function updatePoints(string $userId, int $pointsDelta, bool $updateLifetime = false): self
    {
        $points = static::createOrInitialize($userId);

        if ($updateLifetime && $pointsDelta > 0) {
            $points->increment('points', $pointsDelta);
            $points->increment('lifetime_points', $pointsDelta);
        } else {
            $points->increment('points', $pointsDelta);
        }

        $points->last_updated = now();
        $points->save();

        return $points->fresh();
    }

    /**
     * Set user points to a specific value
     */
    public static function setPoints(string $userId, int $points): self
    {
        $pointsModel = static::createOrInitialize($userId);
        $pointsModel->points = $points;
        $pointsModel->last_updated = now();
        $pointsModel->save();

        return $pointsModel->fresh();
    }

    /**
     * Update expiring points count
     */
    public static function updateExpiringPoints(string $userId, int $expiringCount): void
    {
        $points = static::createOrInitialize($userId);
        $points->points_expiring_soon = $expiringCount;
        $points->save();
    }

    /**
     * Calculate lifetime points from transactions
     */
    public static function calculateLifetimePoints(string $userId): int
    {
        return PointsTransaction::where('user_id', $userId)
            ->where('transaction_type', 'earned')
            ->sum('points') ?? 0;
    }

    /**
     * Get points leaderboard
     */
    public static function getLeaderboard(int $limit = 10): \Illuminate\Database\Eloquent\Collection
    {
        return static::orderBy('points', 'desc')
            ->orderBy('lifetime_points', 'desc')
            ->limit($limit)
            ->get();
    }
}
