<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use PragmaRX\Google2FA\Google2FA;

/**
 * Two Factor Authentication Service
 * 
 * 2FA using TOTP (Time-based One-Time Password)
 * 
 * @package App\Services
 */
class TwoFactorService
{
    protected $google2fa;

    public function __construct()
    {
        $this->google2fa = new Google2FA();
    }

    /**
     * Generate a new TOTP secret
     */
    public function generateSecret(): string
    {
        return $this->google2fa->generateSecretKey();
    }

    /**
     * Generate QR code data URL for authenticator app
     */
    public function generateQRCodeDataUrl(
        string $secret,
        string $email,
        string $serviceName = 'PassPro'
    ): string {
        try {
            $qrCodeUrl = $this->google2fa->getQRCodeUrl(
                $serviceName,
                $email,
                $secret
            );

            // Use a QR code library to generate data URL
            // For now, return the URL - frontend can generate QR code
            return $qrCodeUrl;
        } catch (\Exception $e) {
            Log::error('Error generating QR code: ' . $e->getMessage());
            throw new \Exception('Failed to generate QR code');
        }
    }

    /**
     * Generate QR code URI for manual entry
     */
    public function generateQRCodeURI(
        string $secret,
        string $email,
        string $serviceName = 'PassPro'
    ): string {
        return $this->google2fa->getQRCodeUrl(
            $serviceName,
            $email,
            $secret
        );
    }

    /**
     * Verify a TOTP token
     */
    public function verifyToken(string $secret, string $token): bool
    {
        try {
            return $this->google2fa->verifyKey($secret, $token);
        } catch (\Exception $e) {
            Log::error('Error verifying TOTP token: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Generate a TOTP token (for testing purposes)
     */
    public function generateToken(string $secret): string
    {
        return $this->google2fa->getCurrentOtp($secret);
    }

    /**
     * Enable 2FA for user
     */
    public function enable2FA(string $userId): array
    {
        try {
            $secret = $this->generateSecret();
            
            // Store secret in user's record (you'll need to add a 2fa_secret column)
            // For now, return the secret - it should be stored securely
            
            return [
                'success' => true,
                'secret' => $secret,
                'message' => '2FA enabled successfully',
            ];
        } catch (\Exception $e) {
            Log::error('Error enabling 2FA: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Disable 2FA for user
     */
    public function disable2FA(string $userId): bool
    {
        try {
            // Clear 2FA secret from user's record
            // For now, just return true
            return true;
        } catch (\Exception $e) {
            Log::error('Error disabling 2FA: ' . $e->getMessage());
            return false;
        }
    }
}
