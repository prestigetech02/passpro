<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Message extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'chat_room_id',
        'user_id',
        'content',
        'type',
        'file_url',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function chatRoom()
    {
        return $this->belongsTo(ChatRoom::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find messages by chat room ID with pagination
     */
    public static function findByChatRoomId(string $chatRoomId, int $limit = 50, int $offset = 0): \Illuminate\Database\Eloquent\Collection
    {
        $limit = max(1, (int) $limit);
        $offset = max(0, (int) $offset);

        return static::where('chat_room_id', $chatRoomId)
            ->orderBy('created_at', 'desc')
            ->limit($limit)
            ->offset($offset)
            ->get()
            ->reverse(); // Reverse to get chronological order
    }

    /**
     * Find latest messages by chat room ID
     */
    public static function findLatestByChatRoomId(string $chatRoomId, int $limit = 20): \Illuminate\Database\Eloquent\Collection
    {
        return static::findByChatRoomId($chatRoomId, $limit, 0);
    }

    /**
     * Count messages by chat room ID
     */
    public static function countByChatRoomId(string $chatRoomId): int
    {
        return static::where('chat_room_id', $chatRoomId)->count();
    }
}
