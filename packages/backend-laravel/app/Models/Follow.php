<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Follow extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'follower_id',
        'following_id',
        'type',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    // Relationships

    public function follower()
    {
        return $this->belongsTo(User::class, 'follower_id');
    }

    public function following()
    {
        return $this->belongsTo(User::class, 'following_id');
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find follow by follower and following
     */
    public static function findByFollowerAndFollowing(string $followerId, string $followingId): ?self
    {
        return static::where('follower_id', $followerId)
            ->where('following_id', $followingId)
            ->first();
    }

    /**
     * Check if user is following another user
     */
    public static function isFollowing(string $followerId, string $followingId): bool
    {
        return static::where('follower_id', $followerId)
            ->where('following_id', $followingId)
            ->exists();
    }

    /**
     * Delete follow relationship
     */
    public static function deleteFollow(string $followerId, string $followingId): bool
    {
        return static::where('follower_id', $followerId)
            ->where('following_id', $followingId)
            ->delete() > 0;
    }

    /**
     * Count followers for a user
     */
    public static function countFollowers(string $followingId): int
    {
        return static::where('following_id', $followingId)->count();
    }

    /**
     * Count users that a user is following
     */
    public static function countFollowing(string $followerId): int
    {
        return static::where('follower_id', $followerId)->count();
    }
}
