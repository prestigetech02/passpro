<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Bookmark extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $table = 'event_bookmarks';

    protected $fillable = [
        'id',
        'user_id',
        'event_id',
    ];

    protected function casts(): array
    {
        return [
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

    // Query Methods (ported from TypeScript)

    /**
     * Find bookmark by user and event
     */
    public static function findByUserAndEvent(string $userId, string $eventId): ?self
    {
        return static::where('user_id', $userId)
            ->where('event_id', $eventId)
            ->first();
    }

    /**
     * Check if user has bookmarked an event
     */
    public static function isBookmarked(string $userId, string $eventId): bool
    {
        return static::where('user_id', $userId)
            ->where('event_id', $eventId)
            ->exists();
    }

    /**
     * Get all bookmarks for a user
     */
    public static function findByUserId(string $userId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('user_id', $userId)
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * Get all bookmarks for an event
     */
    public static function findByEventId(string $eventId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('event_id', $eventId)
            ->orderBy('created_at', 'desc')
            ->get();
    }

    /**
     * Delete a bookmark by user and event
     */
    public static function deleteBookmark(string $userId, string $eventId): bool
    {
        return static::where('user_id', $userId)
            ->where('event_id', $eventId)
            ->delete() > 0;
    }

    /**
     * Get bookmark count for an event
     */
    public static function getCountByEventId(string $eventId): int
    {
        return static::where('event_id', $eventId)->count();
    }
}
