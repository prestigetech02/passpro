<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Services\QRCodeService;

/**
 * Fraud Prevention Service
 * 
 * Fraud detection and prevention for ticket validation
 * 
 * @package App\Services
 */
class FraudPreventionService
{
    protected $qrCodeService;

    public function __construct(QRCodeService $qrCodeService)
    {
        $this->qrCodeService = $qrCodeService;
    }

    /**
     * Check for duplicate ticket usage
     */
    public function checkDuplicateUsage(string $purchaseId, \DateTime $scannedAt): bool
    {
        try {
            $oneMinuteAgo = (clone $scannedAt)->modify('-1 minute');
            
            $exists = DB::table('ticket_scans')
                ->where('purchase_id', $purchaseId)
                ->where('status', 'valid')
                ->where('scanned_at', '>', $oneMinuteAgo)
                ->exists();

            return $exists;
        } catch (\Exception $e) {
            Log::error('Error checking duplicate usage: ' . $e->getMessage());
            return false;
        }
    }

    /**
     * Validate ticket with fraud checks
     */
    public function validateTicketWithFraudChecks(
        string $qrCodeString,
        string $scannerId
    ): array {
        try {
            // Step 1: Offline QR code validation
            $offlineValidation = $this->qrCodeService->validateQRCodeOffline($qrCodeString);
            
            if (!$offlineValidation['valid'] || !isset($offlineValidation['data'])) {
                return [
                    'valid' => false,
                    'fraudDetected' => true,
                    'reason' => $offlineValidation['error'] ?? 'Invalid QR code',
                ];
            }

            $qrData = $offlineValidation['data'];

            // Step 2: Check for duplicate usage
            $isDuplicate = $this->checkDuplicateUsage($qrData['purchaseId'], new \DateTime());
            
            if ($isDuplicate) {
                return [
                    'valid' => false,
                    'fraudDetected' => true,
                    'reason' => 'Ticket already scanned',
                ];
            }

            // Step 3: Database validation (online check)
            $ticket = DB::table('ticket_purchases as tp')
                ->join('events as e', 'tp.event_id', '=', 'e.id')
                ->where('tp.id', $qrData['purchaseId'])
                ->where('tp.user_id', $qrData['userId'])
                ->where('tp.status', 'paid')
                ->select('tp.*', 'e.id as event_id', 'e.title as event_title')
                ->first();

            if (!$ticket) {
                return [
                    'valid' => false,
                    'fraudDetected' => true,
                    'reason' => 'Ticket not found or invalid',
                ];
            }

            // Step 4: Record scan
            DB::table('ticket_scans')->insert([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'purchase_id' => $qrData['purchaseId'],
                'scanner_id' => $scannerId,
                'scanned_at' => now(),
                'status' => 'valid',
                'created_at' => now(),
            ]);

            return [
                'valid' => true,
                'fraudDetected' => false,
                'ticketData' => (array) $ticket,
            ];
        } catch (\Exception $e) {
            Log::error('Error validating ticket with fraud checks: ' . $e->getMessage());
            return [
                'valid' => false,
                'fraudDetected' => true,
                'reason' => 'Validation error: ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Detect scalping patterns
     */
    public function checkScalpingPatterns(string $userId): array
    {
        try {
            // Check for multiple purchases in short time
            $recentPurchases = DB::table('ticket_purchases')
                ->where('user_id', $userId)
                ->where('created_at', '>', now()->subHour())
                ->count();

            if ($recentPurchases > 10) {
                return [
                    'suspicious' => true,
                    'reason' => 'Too many purchases in short time',
                ];
            }

            return ['suspicious' => false];
        } catch (\Exception $e) {
            Log::error('Error checking scalping patterns: ' . $e->getMessage());
            return ['suspicious' => false];
        }
    }
}
