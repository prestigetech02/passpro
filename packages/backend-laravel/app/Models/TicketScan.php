<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TicketScan extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'purchase_id',
        'scanner_id',
        'scanned_at',
        'status',
        'location_latitude',
        'location_longitude',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'scanned_at' => 'datetime',
            'location_latitude' => 'decimal:8',
            'location_longitude' => 'decimal:8',
            'created_at' => 'datetime',
        ];
    }

    // Relationships

    public function purchase()
    {
        return $this->belongsTo(TicketPurchase::class, 'purchase_id');
    }

    public function scanner()
    {
        return $this->belongsTo(User::class, 'scanner_id');
    }
}
