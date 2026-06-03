<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PointsTransaction extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'user_id',
        'points',
        'transaction_type',
        'source_type',
        'source_id',
        'description',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'points' => 'integer',
            'expires_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    // Relationships

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    // Query Methods (ported from TypeScript)

    /**
     * Get user's points transactions
     */
    public static function findByUserId(
        string $userId,
        int $limit = 50,
        int $offset = 0,
        ?string $transactionType = null
    ): \Illuminate\Database\Eloquent\Collection {
        $query = static::where('user_id', $userId);

        if ($transactionType) {
            $query->where('transaction_type', $transactionType);
        }

        return $query->orderBy('created_at', 'desc')
            ->limit($limit)
            ->offset($offset)
            ->get();
    }

    /**
     * Get expiring points for a user
     */
    public static function findExpiringPoints(string $userId, int $days = 30): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('user_id', $userId)
            ->where('transaction_type', 'earned')
            ->whereNotNull('expires_at')
            ->whereBetween('expires_at', [now(), now()->addDays($days)])
            ->orderBy('expires_at', 'asc')
            ->get();
    }

    /**
     * Find transaction by source type and source ID
     */
    public static function findBySourceIdAndType(string $sourceId, string $sourceType): ?self
    {
        return static::where('source_type', $sourceType)
            ->where('source_id', $sourceId)
            ->first();
    }
}
