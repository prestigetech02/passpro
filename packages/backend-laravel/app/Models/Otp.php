<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Otp extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;
    public $timestamps = false;

    protected $fillable = [
        'id',
        'email',
        'code',
        'purpose',
        'expires_at',
        'verified',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'verified' => 'boolean',
        ];
    }

    // Query Methods

    /**
     * Find OTP by email and purpose
     */
    public static function findByEmailAndPurpose(string $email, string $purpose): ?self
    {
        return static::where('email', $email)
            ->where('purpose', $purpose)
            ->where('verified', false)
            ->where('expires_at', '>', now())
            ->orderBy('id', 'desc')
            ->first();
    }

    public static function verify(string $email, string $code, string $purpose, bool $allowAlreadyVerified = false): string
    {
        $otp = static::where('email', $email)
            ->where('purpose', $purpose)
            ->where('code', $code)
            ->orderBy('id', 'desc')
            ->first();

        if (!$otp) {
            return 'not_found';
        }

        if ($otp->verified) {
            if ($allowAlreadyVerified) {
                if ($otp->expires_at < now()) {
                    return 'expired';
                }
                return 'valid';
            }
            return 'already_used';
        }

        if ($otp->expires_at < now()) {
            return 'expired';
        }

        DB::table('otps')
            ->where('id', $otp->id)
            ->update(['verified' => true]);

        return 'valid';
    }

    public static function invalidateAll(string $email, string $purpose): void
    {
        DB::table('otps')
            ->where('email', $email)
            ->where('purpose', $purpose)
            ->where('verified', false)
            ->update(['verified' => true]);
    }

    /**
     * Find active OTP by email and purpose
     */
    public static function findActiveOtp(string $email, string $purpose): ?self
    {
        return static::where('email', $email)
            ->where('purpose', $purpose)
            ->where('verified', false)
            ->where('expires_at', '>', now())
            ->orderBy('id', 'desc')
            ->first();
    }

    public static function getLastOtp(string $email, string $purpose): ?self
    {
        return static::where('email', $email)
            ->where('purpose', $purpose)
            ->orderBy('id', 'desc')
            ->first();
    }

    public static function getCooldownRemaining(string $email, string $purpose, int $cooldownSeconds = 60): int
    {
        $lastOtp = static::getLastOtp($email, $purpose);

        if (!$lastOtp) {
            return 0;
        }

        return 0;
    }

    public static function deleteExpired(): void
    {
        static::where('expires_at', '<', now())
            ->orWhere('verified', true)
            ->delete();
    }
}
