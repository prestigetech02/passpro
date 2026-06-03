<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TicketPurchase extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'user_id',
        'event_id',
        'ticket_id',
        'quantity',
        'total_amount',
        'status',
        'qr_code',
        'qr_code_expiry',
        'transaction_id',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'total_amount' => 'decimal:2',
            'qr_code_expiry' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function event()
    {
        return $this->belongsTo(Event::class);
    }

    public function ticket()
    {
        return $this->belongsTo(Ticket::class);
    }

    public function transaction()
    {
        return $this->hasOne(Transaction::class, 'purchase_id');
    }

    public function ticketScans()
    {
        return $this->hasMany(TicketScan::class, 'purchase_id');
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find purchases by user
     */
    public static function findByUserId(string $userId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('user_id', $userId)
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * Find purchases by user and event
     */
    public static function findByUserIdAndEventId(string $userId, string $eventId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('user_id', $userId)
            ->where('event_id', $eventId)
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * Find purchases by event
     */
    public static function findByEventId(string $eventId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('event_id', $eventId)
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * Find purchases by transaction ID
     */
    public static function findByTransactionId(string $transactionId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('transaction_id', $transactionId)->get();
    }

    /**
     * Create multiple ticket purchases
     */
    public static function createMultiple(array $purchases): \Illuminate\Database\Eloquent\Collection
    {
        $created = collect();
        
        foreach ($purchases as $purchase) {
            $created->push(static::create($purchase));
        }

        return $created;
    }
}
