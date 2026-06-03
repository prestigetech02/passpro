<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, HasUuids;

    /**
     * The primary key type.
     */
    protected $keyType = 'string';

    /**
     * Indicates if the IDs are auto-incrementing.
     */
    public $incrementing = false;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'id',
        'email',
        'password_hash',
        'name',
        'role',
        'avatar',
        'fcm_token',
        'email_verified',
        'two_factor_enabled',
        'two_factor_secret',
        'phone',
        'street',
        'town',
        'country',
        'state',
        'interests',
        'login_alerts_enabled',
        'location_latitude',
        'location_longitude',
        'location_updated_at',
        'location_sharing_enabled',
        'contacts_sync_enabled',
        'is_active',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password_hash',
        'two_factor_secret',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified' => 'boolean',
            'two_factor_enabled' => 'boolean',
            'login_alerts_enabled' => 'boolean',
            'location_sharing_enabled' => 'boolean',
            'contacts_sync_enabled' => 'boolean',
            'is_active' => 'boolean',
            'interests' => 'array',
            'location_latitude' => 'decimal:8',
            'location_longitude' => 'decimal:8',
            'location_updated_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    /**
     * Get the password attribute (for Laravel auth compatibility).
     */
    public function getPasswordAttribute(): string
    {
        return $this->password_hash;
    }

    /**
     * Set the password attribute (for Laravel auth compatibility).
     */
    public function setPasswordAttribute($value): void
    {
        $this->password_hash = $value;
    }

    // Relationships

    /**
     * Get the events created by this user (as organizer).
     */
    public function events()
    {
        return $this->hasMany(Event::class, 'organizer_id');
    }

    /**
     * Get the ticket purchases for this user.
     */
    public function ticketPurchases()
    {
        return $this->hasMany(TicketPurchase::class);
    }

    /**
     * Get the transactions for this user.
     */
    public function transactions()
    {
        return $this->hasMany(Transaction::class);
    }

    /**
     * Get the wallet for this user.
     */
    public function wallet()
    {
        return $this->hasOne(Wallet::class);
    }

    /**
     * Get the user devices.
     */
    public function devices()
    {
        return $this->hasMany(UserDevice::class);
    }

    /**
     * Get the user's points.
     */
    public function points()
    {
        return $this->hasOne(Points::class);
    }

    /**
     * Get the notifications for this user.
     */
    public function notifications()
    {
        return $this->hasMany(Notification::class);
    }

    /**
     * Get the bookmarks for this user.
     */
    public function bookmarks()
    {
        return $this->hasMany(Bookmark::class);
    }

    /**
     * Get the follows where this user is the follower.
     */
    public function following()
    {
        return $this->hasMany(Follow::class, 'follower_id');
    }

    /**
     * Get the follows where this user is being followed.
     */
    public function followers()
    {
        return $this->hasMany(Follow::class, 'following_id');
    }

    /**
     * Get the contacts for this user.
     */
    public function contacts()
    {
        return $this->hasMany(Contact::class);
    }

    /**
     * Get the support tickets for this user.
     */
    public function supportTickets()
    {
        return $this->hasMany(SupportTicket::class);
    }

    /**
     * Get the user badges.
     */
    public function badges()
    {
        return $this->hasMany(UserBadge::class);
    }

    /**
     * Get the withdrawal requests for this user.
     */
    public function withdrawalRequests()
    {
        return $this->hasMany(WithdrawalRequest::class);
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find user by email
     */
    public static function findByEmail(string $email): ?self
    {
        return static::where('email', $email)->first();
    }

    /**
     * Check if email exists
     */
    public static function emailExists(string $email): bool
    {
        return static::where('email', $email)->exists();
    }

    public function verifyPassword(string $password): bool
    {
        $hash = $this->password_hash;
        
        if (empty($hash)) {
            return false;
        }
        
        if (Hash::check($password, $hash)) {
            return true;
        }
        
        if (password_verify($password, $hash)) {
            return true;
        }
        
        return false;
    }

    /**
     * Update password
     */
    public function updatePassword(string $newPassword): void
    {
        $this->password_hash = Hash::make($newPassword);
        $this->save();
    }

    /**
     * Update user with automatic location_updated_at handling
     */
    public function updateUser(array $data): self
    {
        // Update location_updated_at when location is updated
        if (isset($data['location_latitude']) || isset($data['location_longitude'])) {
            $data['location_updated_at'] = now();
        }

        $this->update($data);
        return $this->fresh();
    }
}
