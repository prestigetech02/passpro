<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class UserDevice extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'user_id',
        'device_id',
        'device_name',
        'device_type',
        'fcm_token',
        'last_login_at',
    ];

    protected function casts(): array
    {
        return [
            'last_login_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find device by user ID and device ID
     */
    public static function findByUserAndDeviceId(string $userId, string $deviceId): ?self
    {
        return static::where('user_id', $userId)
            ->where('device_id', $deviceId)
            ->first();
    }

    /**
     * Get all devices for a user
     */
    public static function findByUserId(string $userId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('user_id', $userId)
            ->orderBy('last_login_at', 'desc')
            ->get();
    }

    /**
     * Get all FCM tokens for a user (excluding a specific device)
     */
    public static function getFcmTokensForUser(string $userId, ?string $excludeDeviceId = null): array
    {
        $query = static::where('user_id', $userId)
            ->whereNotNull('fcm_token');

        if ($excludeDeviceId) {
            $query->where('device_id', '!=', $excludeDeviceId);
        }

        return $query->pluck('fcm_token')
            ->filter()
            ->toArray();
    }

    /**
     * Upsert device (create or update)
     */
    public static function upsert(array $data): self
    {
        $device = static::findByUserAndDeviceId($data['user_id'], $data['device_id']);

        if ($device) {
            // Update existing device
            if (isset($data['device_name'])) {
                $device->device_name = $data['device_name'];
            }
            if (isset($data['device_type'])) {
                $device->device_type = $data['device_type'];
            }
            if (isset($data['fcm_token'])) {
                $device->fcm_token = $data['fcm_token'];
            }
            $device->last_login_at = now();
            $device->save();

            return $device->fresh();
        } else {
            // Create new device
            return static::create([
                'user_id' => $data['user_id'],
                'device_id' => $data['device_id'],
                'device_name' => $data['device_name'] ?? null,
                'device_type' => $data['device_type'] ?? null,
                'fcm_token' => $data['fcm_token'] ?? null,
                'last_login_at' => now(),
            ]);
        }
    }
}
