<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class SupportTicketReply extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $table = 'support_ticket_replies';

    protected $fillable = [
        'id',
        'ticket_id',
        'user_id',
        'message',
        'is_admin_reply',
    ];

    protected function casts(): array
    {
        return [
            'is_admin_reply' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function ticket()
    {
        return $this->belongsTo(SupportTicket::class, 'ticket_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find replies by ticket ID
     */
    public static function findByTicketId(string $ticketId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('ticket_id', $ticketId)
            ->orderBy('created_at', 'asc')
            ->get();
    }
}
