<?php

namespace App\Services;

use App\Models\Wallet;
use App\Models\WalletTransaction;
use App\Models\Setting;
use App\Services\PaymentService;
use App\Services\PointsService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

/**
 * Wallet Service
 * 
 * Wallet and credit management
 * 
 * @package App\Services
 */
class WalletService
{
    protected $paymentService;
    protected $pointsService;

    public function __construct(PaymentService $paymentService, PointsService $pointsService)
    {
        $this->paymentService = $paymentService;
        $this->pointsService = $pointsService;
    }

    /**
     * Get wallet balance
     */
    public function getWalletBalance(string $userId): float
    {
        $wallet = $this->getOrCreateWallet($userId);
        return (float) ($wallet->balance ?? 0);
    }

    /**
     * Get or create wallet for user
     */
    public function getOrCreateWallet(string $userId): Wallet
    {
        return Wallet::firstOrCreate(
            ['user_id' => $userId],
            [
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'balance' => 0,
                'currency' => 'NGN',
                'status' => 'active',
            ]
        );
    }

    /**
     * Get wallet transactions
     */
    public function getWalletTransactions(
        string $userId,
        int $limit = 50,
        int $offset = 0,
        ?string $type = null,
        ?string $transactionType = null
    ): array {
        $query = WalletTransaction::where('user_id', $userId);

        if ($type && in_array($type, ['credit', 'debit'])) {
            $query->where('type', $type);
        }

        if ($transactionType) {
            $query->where('transaction_type', $transactionType);
        }

        $transactions = $query->orderBy('created_at', 'desc')
            ->limit($limit)
            ->offset($offset)
            ->get()
            ->map(function ($tx) {
                $data = $tx->toArray();
                if (isset($data['metadata']) && is_string($data['metadata'])) {
                    $data['metadata'] = json_decode($data['metadata'], true) ?? [];
                }
                return $data;
            })
            ->toArray();

        return $transactions;
    }

    /**
     * Initialize wallet deposit
     */
    public function initializeWalletDeposit(
        string $userId,
        float $amount,
        string $email,
        string $provider = 'paystack'
    ): array {
        try {
            if ($amount <= 0) {
                return [
                    'success' => false,
                    'error' => 'Amount must be greater than 0',
                ];
            }

            // Initialize payment
            $paymentInit = $this->paymentService->initializePayment($provider, [
                'amount' => $amount,
                'email' => $email,
                'currency' => 'NGN',
                'metadata' => [
                    'userId' => $userId,
                    'type' => 'wallet_deposit',
                ],
            ]);

            if ($paymentInit['success'] && isset($paymentInit['authorizationUrl'])) {
                return [
                    'success' => true,
                    'authorizationUrl' => $paymentInit['authorizationUrl'],
                    'reference' => $paymentInit['reference'],
                ];
            }

            return [
                'success' => false,
                'error' => $paymentInit['message'] ?? 'Failed to initialize payment',
            ];
        } catch (\Exception $e) {
            Log::error('Error initializing wallet deposit: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Verify wallet deposit
     */
    public function verifyWalletDeposit(string $reference, string $provider = 'paystack'): array
    {
        try {
            // Verify payment
            $verification = $this->paymentService->verifyPayment($provider, $reference);

            if (!$verification['success'] || $verification['status'] !== 'success') {
                return [
                    'success' => false,
                    'error' => 'Payment verification failed',
                ];
            }

            // Get metadata
            $metadata = $verification['metadata'] ?? [];
            $userId = $metadata['userId'] ?? null;

            if (!$userId) {
                return [
                    'success' => false,
                    'error' => 'User ID not found in payment metadata',
                ];
            }

            // Add funds to wallet
            $result = $this->addFunds(
                $userId,
                $verification['amount'],
                $reference,
                [
                    'provider' => $provider,
                    'transactionId' => $verification['transactionId'] ?? null,
                    'email' => $verification['customer']['email'] ?? null,
                ]
            );

            return $result;
        } catch (\Exception $e) {
            Log::error('Error verifying wallet deposit: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Get wallet settings
     */
    public function getWalletSettings(): array
    {
        try {
            $minWithdrawal = Setting::where('key', 'min_withdrawal_amount')->first();
            $withdrawalFee = Setting::where('key', 'withdrawal_fee_percentage')->first();

            return [
                'enabled' => true,
                'minDeposit' => 100,
                'maxDeposit' => 1000000,
                'currency' => 'NGN',
                'minWithdrawalAmount' => $minWithdrawal ? (float) $minWithdrawal->value : 1000,
                'withdrawalFeePercentage' => $withdrawalFee ? (float) $withdrawalFee->value : 2,
            ];
        } catch (\Exception $e) {
            Log::error('Error getting wallet settings: ' . $e->getMessage());
            return [
                'enabled' => true,
                'minDeposit' => 100,
                'maxDeposit' => 1000000,
                'currency' => 'NGN',
                'minWithdrawalAmount' => 1000,
                'withdrawalFeePercentage' => 2,
            ];
        }
    }

    /**
     * Convert PassPoints to wallet balance (1 PassPoint = 1 Naira)
     */
    public function convertPointsToWallet(string $userId, float $amount): array
    {
        try {
            if ($amount <= 0) {
                return [
                    'success' => false,
                    'error' => 'Amount must be greater than 0',
                ];
            }

            // Check if user has enough points (1 PassPoint = 1 Naira)
            $pointsBalance = $this->pointsService->getPointsBalance($userId);
            if ($pointsBalance['points'] < $amount) {
                return [
                    'success' => false,
                    'error' => 'Insufficient PassPoints balance',
                ];
            }

            // Spend points (deduct from balance)
            $pointsResult = $this->pointsService->spendPoints([
                'userId' => $userId,
                'points' => (int) $amount,
                'description' => "Converted {$amount} PassPoints to ₦{$amount} wallet balance",
            ]);

            if (!$pointsResult['success']) {
                return [
                    'success' => false,
                    'error' => 'Failed to deduct PassPoints',
                ];
            }

            // Add funds to wallet
            $paymentReference = 'POINTS-CONV-' . time();
            $walletResult = $this->addFunds(
                $userId,
                $amount,
                $paymentReference,
                [
                    'source' => 'points_conversion',
                    'pointsSpent' => $amount,
                    'pointsTransactionId' => $pointsResult['transactionId'] ?? null,
                    'description' => "Converted {$amount} PassPoints to wallet balance",
                ]
            );

            if (!$walletResult['success']) {
                // TODO: Implement points refund mechanism if wallet addition fails
                return [
                    'success' => false,
                    'error' => $walletResult['error'] ?? 'Failed to add funds to wallet',
                ];
            }

            return [
                'success' => true,
                'transactionId' => $walletResult['transactionId'] ?? null,
                'walletTransactionId' => $walletResult['transactionId'] ?? null,
                'pointsTransactionId' => $pointsResult['transactionId'] ?? null,
            ];
        } catch (\Exception $e) {
            Log::error('Error converting points to wallet: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Add funds to wallet (credit transaction)
     */
    public function addFunds(
        string $userId,
        float $amount,
        string $paymentReference,
        array $metadata = []
    ): array {
        try {
            if ($amount <= 0) {
                return [
                    'success' => false,
                    'error' => 'Amount must be greater than 0',
                ];
            }

            $wallet = $this->getOrCreateWallet($userId);
            $balanceBefore = (float) $wallet->balance;
            $balanceAfter = $balanceBefore + $amount;

            // Determine transaction type from metadata or default to 'deposit'
            $transactionType = $metadata['type'] ?? 'deposit';
            $description = $metadata['description'] ?? "Wallet deposit: ₦" . number_format($amount, 2);
            $referenceId = $metadata['purchaseId'] ?? $metadata['referenceId'] ?? null;

            DB::beginTransaction();

            try {
                // Update wallet balance
                $wallet->update(['balance' => $balanceAfter]);

                // Create transaction record
                $transaction = WalletTransaction::create([
                    'id' => \Illuminate\Support\Str::uuid()->toString(),
                    'wallet_id' => $wallet->id,
                    'user_id' => $userId,
                    'type' => 'credit',
                    'amount' => $amount,
                    'balance_before' => $balanceBefore,
                    'balance_after' => $balanceAfter,
                    'transaction_type' => $transactionType,
                    'reference_id' => $referenceId,
                    'description' => $description,
                    'status' => 'completed',
                    'payment_reference' => $paymentReference,
                    'metadata' => json_encode($metadata),
                ]);

                DB::commit();

                return [
                    'success' => true,
                    'transactionId' => $transaction->id,
                ];
            } catch (\Exception $e) {
                DB::rollBack();
                throw $e;
            }
        } catch (\Exception $e) {
            Log::error('Error adding funds: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Deduct funds from wallet (debit transaction)
     */
    public function deductFunds(
        string $userId,
        float $amount,
        string $transactionType,
        string $description,
        ?string $referenceId = null,
        array $metadata = []
    ): array {
        try {
            if ($amount <= 0) {
                return [
                    'success' => false,
                    'error' => 'Amount must be greater than 0',
                ];
            }

            $wallet = $this->getOrCreateWallet($userId);
            $balanceBefore = (float) $wallet->balance;

            if ($balanceBefore < $amount) {
                return [
                    'success' => false,
                    'error' => 'Insufficient wallet balance',
                ];
            }

            $balanceAfter = $balanceBefore - $amount;

            DB::beginTransaction();

            try {
                // Update wallet balance
                $wallet->update(['balance' => $balanceAfter]);

                // Create transaction record
                $transaction = WalletTransaction::create([
                    'id' => \Illuminate\Support\Str::uuid()->toString(),
                    'wallet_id' => $wallet->id,
                    'user_id' => $userId,
                    'type' => 'debit',
                    'amount' => $amount,
                    'balance_before' => $balanceBefore,
                    'balance_after' => $balanceAfter,
                    'transaction_type' => $transactionType,
                    'reference_id' => $referenceId,
                    'description' => $description,
                    'status' => 'completed',
                    'metadata' => json_encode($metadata),
                ]);

                DB::commit();

                return [
                    'success' => true,
                    'transactionId' => $transaction->id,
                ];
            } catch (\Exception $e) {
                DB::rollBack();
                throw $e;
            }
        } catch (\Exception $e) {
            Log::error('Error deducting funds: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage(),
            ];
        }
    }

    /**
     * Get wallet balance (legacy method)
     */
    public function getBalance(int $userId): float
    {
        return $this->getWalletBalance((string) $userId);
    }

    /**
     * Add credits to wallet (legacy method)
     */
    public function addCredits(int $userId, float $amount, string $description = ''): bool
    {
        $result = $this->addFunds(
            (string) $userId,
            $amount,
            'CREDIT-' . time(),
            ['description' => $description]
        );
        return $result['success'] ?? false;
    }

    /**
     * Deduct credits from wallet (legacy method)
     */
    public function deductCredits(int $userId, float $amount, string $description = ''): bool
    {
        $result = $this->deductFunds(
            (string) $userId,
            $amount,
            'debit',
            $description
        );
        return $result['success'] ?? false;
    }

    /**
     * Get wallet transactions (legacy method)
     */
    public function getTransactions(int $userId, array $filters = []): array
    {
        $limit = $filters['limit'] ?? 50;
        $offset = $filters['offset'] ?? 0;
        $type = $filters['type'] ?? null;
        $transactionType = $filters['transactionType'] ?? null;

        return $this->getWalletTransactions((string) $userId, $limit, $offset, $type, $transactionType);
    }
}
