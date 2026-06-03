<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Contact extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $table = 'user_contacts';

    protected $fillable = [
        'id',
        'user_id',
        'hashed_phone_number',
        'contact_name',
        'is_matched',
        'matched_user_id',
        'synced_at',
        'last_matched_at',
    ];

    protected function casts(): array
    {
        return [
            'is_matched' => 'boolean',
            'synced_at' => 'datetime',
            'last_matched_at' => 'datetime',
        ];
    }

    // Relationships

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function matchedUser()
    {
        return $this->belongsTo(User::class, 'matched_user_id');
    }

    // Query Methods (ported from TypeScript)

    /**
     * Hash a phone number for privacy
     */
    public static function hashPhoneNumber(string $phoneNumber): string
    {
        // Normalize phone number (remove spaces, dashes, etc.)
        $normalized = preg_replace('/[\s\-\(\)]/', '', $phoneNumber);
        // Hash using SHA-256
        return hash('sha256', $normalized);
    }

    /**
     * Batch create contacts
     */
    public static function batchCreate(string $userId, array $contacts): array
    {
        $created = [];
        foreach ($contacts as $contact) {
            // Check if contact already exists
            $existing = static::where('user_id', $userId)
                ->where('hashed_phone_number', $contact['hashedPhoneNumber'])
                ->first();

            if (!$existing) {
                $created[] = static::create([
                    'id' => \Illuminate\Support\Str::uuid()->toString(),
                    'user_id' => $userId,
                    'hashed_phone_number' => $contact['hashedPhoneNumber'],
                    'contact_name' => $contact['contactName'] ?? null,
                    'synced_at' => now(),
                ]);
            } else {
                $created[] = $existing;
            }
        }
        return $created;
    }

    /**
     * Find contacts by user ID
     */
    public static function findByUserId(string $userId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('user_id', $userId)
            ->orderBy('synced_at', 'desc')
            ->get();
    }

    /**
     * Find matched contacts for a user
     */
    public static function findMatchedContacts(string $userId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('user_id', $userId)
            ->where('is_matched', true)
            ->with('matchedUser:id,name,avatar,phone')
            ->orderBy('last_matched_at', 'desc')
            ->get();
    }

    /**
     * Mark contact as matched with a user
     */
    public static function markAsMatched(string $contactId, string $matchedUserId): bool
    {
        return static::where('id', $contactId)
            ->update([
                'is_matched' => true,
                'matched_user_id' => $matchedUserId,
                'last_matched_at' => now(),
            ]) > 0;
    }

    /**
     * Find user by hashed phone number
     */
    public static function findUserByHashedPhone(string $hashedPhoneNumber): ?User
    {
        // Get all users and check their phone numbers
        $users = User::whereNotNull('phone')->get();
        
        foreach ($users as $user) {
            if (static::hashPhoneNumber($user->phone) === $hashedPhoneNumber) {
                return $user;
            }
        }
        
        return null;
    }

    /**
     * Delete all contacts for a user
     */
    public static function deleteByUserId(string $userId): bool
    {
        return static::where('user_id', $userId)->delete() > 0;
    }
}
