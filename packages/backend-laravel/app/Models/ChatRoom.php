<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ChatRoom extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'event_id',
        'name',
        'type',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function event()
    {
        return $this->belongsTo(Event::class);
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function members()
    {
        return $this->hasMany(ChatRoomMember::class);
    }

    public function messages()
    {
        return $this->hasMany(Message::class);
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find chat room by event ID
     */
    public static function findByEventId(string $eventId): ?self
    {
        return static::where('event_id', $eventId)->first();
    }

    /**
     * Find or create chat room for event
     */
    public static function findOrCreateForEvent(string $eventId, string $eventTitle, string $organizerId): self
    {
        $chatRoom = static::findByEventId($eventId);
        
        if (!$chatRoom) {
            $chatRoom = static::create([
                'event_id' => $eventId,
                'name' => "{$eventTitle} Community",
                'type' => 'public',
                'created_by' => $organizerId,
            ]);
        }
        
        return $chatRoom;
    }
}
