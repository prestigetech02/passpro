<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Endroid\QrCode\Builder\Builder;
use Endroid\QrCode\Encoding\Encoding;
use Endroid\QrCode\ErrorCorrectionLevel\ErrorCorrectionLevelHigh;
use Endroid\QrCode\Writer\PngWriter;

/**
 * QR Code Service
 * 
 * QR code generation and validation for tickets
 * 
 * @package App\Services
 */
class QRCodeService
{
    /**
     * Generate dynamic QR code for ticket with auto-refresh capability
     * 
     * @param array $ticketPurchase ['ticketId', 'purchaseId', 'eventId', 'userId']
     * @return array ['qrCodeDataUrl', 'qrCodeData', 'expiry']
     */
    public function generateTicketQRCode(array $ticketPurchase): array
    {
        try {
            // Generate QR code data (similar to shared package)
            $qrData = $this->generateQRCodeData($ticketPurchase);
            $serializedData = $this->serializeQRCodeData($qrData);
            
            // Add signature for offline validation
            $signature = hash_hmac('sha256', $serializedData, config('app.key'));
            
            $signedData = array_merge($qrData, ['signature' => $signature]);
            
            // Generate QR code as data URL
            $qrCodeString = json_encode($signedData);
            
            $result = Builder::create()
                ->writer(new PngWriter())
                ->data($qrCodeString)
                ->encoding(new Encoding('UTF-8'))
                ->errorCorrectionLevel(new ErrorCorrectionLevelHigh())
                ->size(300)
                ->margin(10)
                ->build();
            
            $qrCodeDataUrl = 'data:image/png;base64,' . base64_encode($result->getString());
            
            // Calculate expiry (6 hours refresh interval)
            $refreshInterval = config('app.qr_code_refresh_interval', 6 * 60 * 60 * 1000); // 6 hours in milliseconds
            $expiryTimestamp = $qrData['timestamp'] + $refreshInterval;
            $expiry = \Carbon\Carbon::createFromTimestampMs($expiryTimestamp);
            
            return [
                'qrCodeDataUrl' => $qrCodeDataUrl,
                'qrCodeData' => $qrData,
                'expiry' => $expiry,
            ];
        } catch (\Exception $e) {
            Log::error('Error generating QR code: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Generate QR code data with timestamp and nonce for dynamic refresh
     */
    private function generateQRCodeData(array $ticketPurchase): array
    {
        return [
            'ticketId' => $ticketPurchase['ticketId'],
            'purchaseId' => $ticketPurchase['purchaseId'],
            'eventId' => $ticketPurchase['eventId'],
            'userId' => $ticketPurchase['userId'] ?? null,
            'timestamp' => (int)(microtime(true) * 1000), // milliseconds
            'nonce' => bin2hex(random_bytes(8)),
        ];
    }

    /**
     * Serialize QR code data for encoding
     */
    private function serializeQRCodeData(array $data): string
    {
        return json_encode($data);
    }

    /**
     * Validate QR code offline (without database check)
     * 
     * @param string $qrCodeString
     * @return array ['valid' => bool, 'data' => array|null, 'error' => string|null]
     */
    public function validateQRCodeOffline(string $qrCodeString): array
    {
        try {
            $qrData = json_decode($qrCodeString, true);
            
            if (!$qrData || !isset($qrData['signature'])) {
                return ['valid' => false, 'error' => 'Missing signature'];
            }
            
            // Verify signature
            $signature = $qrData['signature'];
            unset($qrData['signature']);
            $serializedData = $this->serializeQRCodeData($qrData);
            $expectedSignature = hash_hmac('sha256', $serializedData, config('app.key'));
            
            if ($signature !== $expectedSignature) {
                return ['valid' => false, 'error' => 'Invalid signature'];
            }
            
            // Check expiry
            $refreshInterval = config('app.qr_code_refresh_interval', 6 * 60 * 60 * 1000);
            $expiryTime = $qrData['timestamp'] + $refreshInterval;
            $now = (int)(microtime(true) * 1000);
            
            if ($now > $expiryTime) {
                return ['valid' => false, 'error' => 'QR code expired'];
            }
            
            return ['valid' => true, 'data' => $qrData];
        } catch (\Exception $e) {
            return ['valid' => false, 'error' => 'Invalid QR code format'];
        }
    }

    /**
     * Refresh QR code (generate new one with updated timestamp)
     * 
     * @param array $existingQRData
     * @return array ['qrCodeDataUrl', 'qrCodeData', 'expiry']
     */
    public function refreshQRCode(array $existingQRData): array
    {
        return $this->generateTicketQRCode([
            'ticketId' => $existingQRData['ticketId'],
            'purchaseId' => $existingQRData['purchaseId'],
            'eventId' => $existingQRData['eventId'],
            'userId' => $existingQRData['userId'] ?? null,
        ]);
    }
}
