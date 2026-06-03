<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'user_id',
        'purchase_id',
        'provider',
        'amount',
        'currency',
        'status',
        'reference',
        'transaction_id',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'metadata' => 'array',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function purchase()
    {
        return $this->belongsTo(TicketPurchase::class, 'purchase_id');
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find transaction by reference
     */
    public static function findByReference(string $reference): ?self
    {
        return static::where('reference', $reference)->first();
    }

    /**
     * Find transactions by user
     */
    public static function findByUserId(string $userId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('user_id', $userId)
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * Find transactions by purchase
     */
    public static function findByPurchaseId(string $purchaseId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('purchase_id', $purchaseId)->get();
    }

    /**
     * Find transactions by status
     */
    public static function findByStatus(string $status): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('status', $status)
            ->orderBy('created_at', 'desc')
            ->get();
    }
}
