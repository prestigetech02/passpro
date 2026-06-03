<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Ticket extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'event_id',
        'type_name',
        'price',
        'quantity',
        'available',
        'is_group_ticket',
        'group_size',
        'description',
        'sale_start_date',
        'sale_end_date',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'quantity' => 'integer',
            'available' => 'integer',
            'is_group_ticket' => 'boolean',
            'group_size' => 'integer',
            'sale_start_date' => 'datetime',
            'sale_end_date' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function event()
    {
        return $this->belongsTo(Event::class);
    }

    public function ticketPurchases()
    {
        return $this->hasMany(TicketPurchase::class);
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find tickets by event
     */
    public static function findByEvent(string $eventId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('event_id', $eventId)
            ->orderBy('created_at', 'asc')
            ->get();
    }

    /**
     * Decrease available tickets (when purchased)
     */
    public function decreaseAvailable(int $quantity): bool
    {
        if ($quantity <= 0) {
            return false;
        }

        // Only decrease if not unlimited (available is not NULL)
        if ($this->available === null) {
            return true; // Unlimited tickets
        }

        if ($this->available < $quantity) {
            return false; // Not enough tickets
        }

        $this->available -= $quantity;
        return $this->save();
    }

    /**
     * Check if ticket is available for purchase
     */
    public function isAvailable(int $requestedQuantity): bool
    {
        if ($requestedQuantity <= 0) {
            return false;
        }

        $now = now();

        // Check sale dates
        if ($now < $this->sale_start_date || $now > $this->sale_end_date) {
            return false;
        }

        // If unlimited (available is NULL), always available
        if ($this->available === null) {
            return true;
        }

        // Check if enough tickets available
        return $this->available >= $requestedQuantity;
    }

    /**
     * Get ticket availability info
     */
    public function getAvailability(): array
    {
        $now = now();
        $isOnSale = $now >= $this->sale_start_date && $now <= $this->sale_end_date;

        return [
            'available' => $this->available,
            'isUnlimited' => $this->available === null,
            'isOnSale' => $isOnSale,
        ];
    }
}
