<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use App\Models\AirtimeDataTransaction;
use App\Services\WalletService;
use App\Services\SMSService;

/**
 * Airtime & Data Service
 * 
 * Airtime recharge and mobile data purchase via Payscribe API
 * 
 * @package App\Services
 */
class AirtimeDataService
{
    const NETWORK_PROVIDERS = [
        'MTN' => 'MTN',
        'AIRTEL' => 'AIRTEL',
        'GLO' => 'GLO',
        'ETISALAT' => 'ETISALAT', // 9mobile
    ];

    protected $walletService;
    protected $smsService;
    protected $payscribeBaseUrl;
    protected $payscribeApiKey;

    public function __construct(WalletService $walletService, SMSService $smsService)
    {
        $this->walletService = $walletService;
        $this->smsService = $smsService;
        $this->payscribeBaseUrl = config('services.payscribe.base_url', env('PAYSCRIBE_BASE_URL', 'https://sandbox.payscribe.ng/api/v1'));
        $this->payscribeApiKey = config('services.payscribe.api_key', env('PAYSCRIBE_API_KEY'));
    }

    /**
     * Convert phone number to local format (080xxxxxxxx)
     * Payscribe accepts local format phone numbers
     */
    protected function convertToLocalFormat(string $phoneNumber): string
    {
        $cleaned = preg_replace('/\D/', '', $phoneNumber);
        
        // Convert from international (234...) to local (0...)
        if (str_starts_with($cleaned, '234')) {
            $cleaned = '0' . substr($cleaned, 3);
        } elseif (!str_starts_with($cleaned, '0') && strlen($cleaned) === 10) {
            // Add leading 0 if missing
            $cleaned = '0' . $cleaned;
        }
        
        return $cleaned;
    }

    /**
     * Map network provider from our format to Payscribe format
     */
    protected function mapNetworkToPayscribe(string $network): string
    {
        $networkMap = [
            'MTN' => 'mtn',
            'AIRTEL' => 'airtel',
            'GLO' => 'glo',
            'ETISALAT' => '9mobile',
        ];
        return $networkMap[$network] ?? strtolower($network);
    }

    /**
     * Purchase airtime (recharge)
     */
    public function purchaseAirtime(
        array $request,
        ?string $userId = null
    ): array {
        try {
            $phoneNumber = $request['phoneNumber'];
            $amount = (float) $request['amount'];
            $network = $request['network'];
            $paymentMethod = $request['paymentMethod'] ?? 'gateway';

            // Validate phone number
            $validation = $this->smsService->validatePhoneNumber($phoneNumber);
            if (!$validation['valid']) {
                return [
                    'success' => false,
                    'error' => $validation['error'] ?? 'Invalid phone number',
                ];
            }

            $formattedPhone = $validation['formatted'];

            // Validate amount (Payscribe minimum is 10 NGN, but we use 50 NGN as our minimum)
            if ($amount < 10) {
                return [
                    'success' => false,
                    'error' => 'Minimum recharge amount is 10 NGN',
                ];
            }

            // Handle wallet payment if selected
            if ($paymentMethod === 'wallet' && $userId) {
                $walletBalance = $this->walletService->getWalletBalance($userId);
                if ($walletBalance < $amount) {
                    return [
                        'success' => false,
                        'error' => "Insufficient wallet balance. Your balance is ₦" . number_format($walletBalance, 2) . ", but you need ₦" . number_format($amount, 2),
                    ];
                }

                // Deduct from wallet first
                $deductResult = $this->walletService->deductFunds(
                    $userId,
                    $amount,
                    'airtime_purchase',
                    "Airtime purchase: {$network} - {$formattedPhone}",
                    null,
                    ['phoneNumber' => $formattedPhone, 'network' => $network]
                );

                if (!$deductResult['success']) {
                    return [
                        'success' => false,
                        'error' => $deductResult['error'] ?? 'Failed to deduct from wallet',
                    ];
                }
            }

            // Check if Payscribe API key is configured
            if (!$this->payscribeApiKey) {
                return [
                    'success' => false,
                    'error' => 'Payscribe API key is not configured. Please set PAYSCRIBE_API_KEY in your environment variables.',
                ];
            }

            $localFormatPhone = $this->convertToLocalFormat($phoneNumber);
            $ourRefId = \Illuminate\Support\Str::uuid()->toString();
            $payscribeNetwork = $this->mapNetworkToPayscribe($network);

            $requestBody = [
                'network' => $payscribeNetwork,
                'amount' => $amount,
                'recipient' => $localFormatPhone,
                'ported' => false,
                'ref' => $ourRefId,
            ];

            try {
                $response = Http::timeout(30)
                    ->withHeaders([
                        'Authorization' => 'Bearer ' . $this->payscribeApiKey,
                        'Content-Type' => 'application/json',
                    ])
                    ->post($this->payscribeBaseUrl . '/airtime', $requestBody);

                $responseData = $response->json();

                // Parse Payscribe response
                $success = false;
                $transactionId = null;
                $message = '';
                $error = '';

                if ($response->successful() && ($responseData['success'] ?? false) === true) {
                    $success = true;
                    $transactionId = $responseData['data']['transaction_id']
                        ?? $responseData['data']['ref']
                        ?? $responseData['data']['id']
                        ?? $responseData['transaction_id']
                        ?? $responseData['ref']
                        ?? $responseData['reference']
                        ?? $responseData['data']['reference']
                        ?? $ourRefId;
                    $message = $responseData['message'] ?? $responseData['data']['message'] ?? 'Airtime recharge successful';
                } else {
                    $success = false;
                    $error = $responseData['message']
                        ?? $responseData['error']
                        ?? $responseData['data']['message']
                        ?? $responseData['data']['error']
                        ?? 'Failed to recharge airtime';
                }

                // If we still don't have a transactionId but the purchase was successful, use our ref_id
                if ($success && !$transactionId) {
                    $transactionId = $ourRefId;
                }

                // Handle failed purchase - refund wallet if wallet payment was used
                if (!$success && $paymentMethod === 'wallet' && $userId) {
                    try {
                        $this->walletService->addFunds(
                            $userId,
                            $amount,
                            'refund_airtime_purchase',
                            ['reason' => 'Airtime purchase failed', 'originalTransactionId' => $transactionId]
                        );
                    } catch (\Exception $refundError) {
                        Log::error('Error refunding wallet after failed purchase: ' . $refundError->getMessage());
                    }
                }

                // Save transaction to database if user provided
                if ($userId) {
                    try {
                        AirtimeDataTransaction::create([
                            'id' => \Illuminate\Support\Str::uuid()->toString(),
                            'user_id' => $userId,
                            'type' => 'airtime',
                            'phone_number' => $formattedPhone,
                            'amount' => $amount,
                            'network' => $network,
                            'data_plan' => null,
                            'transaction_id' => $transactionId,
                            'status' => $success ? 'success' : 'failed',
                            'provider_response' => $responseData,
                            'error_message' => $success ? null : $error,
                        ]);
                    } catch (\Exception $dbError) {
                        Log::error('Error saving airtime transaction: ' . $dbError->getMessage());
                    }
                }

                return [
                    'success' => $success,
                    'transactionId' => $transactionId,
                    'message' => $success ? $message : null,
                    'error' => $success ? null : $error,
                    'response' => $responseData,
                ];
            } catch (\Exception $e) {
                Log::error('Payscribe Airtime purchase API error: ' . $e->getMessage());
                
                // Refund wallet if wallet payment was used
                if ($paymentMethod === 'wallet' && $userId) {
                    try {
                        $this->walletService->addFunds(
                            $userId,
                            $amount,
                            'refund_airtime_purchase',
                            ['reason' => 'Airtime purchase API error', 'error' => $e->getMessage()]
                        );
                    } catch (\Exception $refundError) {
                        Log::error('Error refunding wallet after API error: ' . $refundError->getMessage());
                    }
                }

                return [
                    'success' => false,
                    'error' => $e->getMessage() ?? 'Failed to purchase airtime',
                ];
            }
        } catch (\Exception $e) {
            Log::error('Error purchasing airtime: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage() ?? 'Failed to purchase airtime',
            ];
        }
    }

    /**
     * Purchase internet data
     */
    public function purchaseData(
        array $request,
        ?string $userId = null
    ): array {
        try {
            $phoneNumber = $request['phoneNumber'];
            $dataPlan = $request['dataPlan'];
            $network = $request['network'];
            $amount = (float) $request['amount'];
            $paymentMethod = $request['paymentMethod'] ?? 'gateway';

            // Validate phone number
            $validation = $this->smsService->validatePhoneNumber($phoneNumber);
            if (!$validation['valid']) {
                return [
                    'success' => false,
                    'error' => $validation['error'] ?? 'Invalid phone number',
                ];
            }

            $formattedPhone = $validation['formatted'];

            // Validate amount
            if (!$amount || $amount < 10) {
                return [
                    'success' => false,
                    'error' => 'Invalid data plan amount. Minimum is 10 NGN',
                ];
            }

            // Handle wallet payment if selected
            if ($paymentMethod === 'wallet' && $userId) {
                $walletBalance = $this->walletService->getWalletBalance($userId);
                if ($walletBalance < $amount) {
                    return [
                        'success' => false,
                        'error' => "Insufficient wallet balance. Your balance is ₦" . number_format($walletBalance, 2) . ", but you need ₦" . number_format($amount, 2),
                    ];
                }

                // Deduct from wallet first
                $deductResult = $this->walletService->deductFunds(
                    $userId,
                    $amount,
                    'data_purchase',
                    "Data purchase: {$network} - {$dataPlan} for {$formattedPhone}",
                    null,
                    ['phoneNumber' => $formattedPhone, 'network' => $network, 'dataPlan' => $dataPlan]
                );

                if (!$deductResult['success']) {
                    return [
                        'success' => false,
                        'error' => $deductResult['error'] ?? 'Failed to deduct from wallet',
                    ];
                }
            }

            // Check if Payscribe API key is configured
            if (!$this->payscribeApiKey) {
                return [
                    'success' => false,
                    'error' => 'Payscribe API key is not configured. Please set PAYSCRIBE_API_KEY in your environment variables.',
                ];
            }

            $localFormatPhone = $this->convertToLocalFormat($phoneNumber);
            $ourRefId = \Illuminate\Support\Str::uuid()->toString();
            $payscribeNetwork = $this->mapNetworkToPayscribe($network);

            // The dataPlan should be a plan_code (e.g., "PSPLAN_177")
            $planCode = $dataPlan;

            $requestBody = [
                'plan' => $planCode,
                'recipient' => $localFormatPhone,
                'network' => $payscribeNetwork,
                'ref' => $ourRefId,
            ];

            try {
                $response = Http::timeout(30)
                    ->withHeaders([
                        'Authorization' => 'Bearer ' . $this->payscribeApiKey,
                        'Content-Type' => 'application/json',
                    ])
                    ->post($this->payscribeBaseUrl . '/data/vend', $requestBody);

                $responseData = $response->json();

                // Parse Payscribe response format
                $success = false;
                $transactionId = null;
                $message = '';
                $error = '';

                if ($response->successful() && ($responseData['status'] ?? false) === true) {
                    $success = true;
                    $details = $responseData['message']['details'] ?? [];
                    $transactionId = $details['trans_id']
                        ?? $details['id']
                        ?? $responseData['trans_id']
                        ?? $responseData['data']['trans_id']
                        ?? $responseData['data']['id']
                        ?? $ourRefId;
                    $message = $responseData['description']
                        ?? $responseData['message']['description']
                        ?? 'Data purchase successful';
                } else {
                    $success = false;
                    $error = $responseData['description']
                        ?? $responseData['message']['description']
                        ?? $responseData['message']
                        ?? $responseData['error']
                        ?? 'Failed to purchase data';
                }

                // If we still don't have a transactionId but the purchase was successful, use our ref_id
                if ($success && !$transactionId) {
                    $transactionId = $ourRefId;
                }

                // Handle failed purchase - refund wallet if wallet payment was used
                if (!$success && $paymentMethod === 'wallet' && $userId) {
                    try {
                        $this->walletService->addFunds(
                            $userId,
                            $amount,
                            'refund_data_purchase',
                            ['reason' => 'Data purchase failed', 'originalTransactionId' => $transactionId]
                        );
                    } catch (\Exception $refundError) {
                        Log::error('Error refunding wallet after failed purchase: ' . $refundError->getMessage());
                    }
                }

                // Save transaction to database if user provided
                if ($userId) {
                    try {
                        AirtimeDataTransaction::create([
                            'id' => \Illuminate\Support\Str::uuid()->toString(),
                            'user_id' => $userId,
                            'type' => 'data',
                            'phone_number' => $formattedPhone,
                            'amount' => $amount,
                            'network' => $network,
                            'data_plan' => $dataPlan,
                            'transaction_id' => $transactionId,
                            'status' => $success ? 'success' : 'failed',
                            'provider_response' => $responseData,
                            'error_message' => $success ? null : $error,
                        ]);
                    } catch (\Exception $dbError) {
                        Log::error('Error saving data transaction: ' . $dbError->getMessage());
                    }
                }

                return [
                    'success' => $success,
                    'transactionId' => $transactionId,
                    'message' => $success ? $message : null,
                    'error' => $success ? null : $error,
                    'response' => $responseData,
                ];
            } catch (\Exception $e) {
                Log::error('Payscribe Data purchase API error: ' . $e->getMessage());
                
                // Refund wallet if wallet payment was used
                if ($paymentMethod === 'wallet' && $userId) {
                    try {
                        $this->walletService->addFunds(
                            $userId,
                            $amount,
                            'refund_data_purchase',
                            ['reason' => 'Data purchase API error', 'error' => $e->getMessage()]
                        );
                    } catch (\Exception $refundError) {
                        Log::error('Error refunding wallet after API error: ' . $refundError->getMessage());
                    }
                }

                return [
                    'success' => false,
                    'error' => $e->getMessage() ?? 'Failed to purchase data',
                ];
            }
        } catch (\Exception $e) {
            Log::error('Error purchasing data: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage() ?? 'Failed to purchase data',
            ];
        }
    }

    /**
     * Get available data plans for a network using Payscribe API
     */
    public function getDataPlans(
        string $network,
        ?string $phoneNumber = null
    ): array {
        try {
            // Check if Payscribe API key is configured
            if (!$this->payscribeApiKey) {
                return [
                    'success' => false,
                    'error' => 'Payscribe API key is not configured. Please set PAYSCRIBE_API_KEY in your environment variables.',
                ];
            }

            // Map network to Payscribe format
            $payscribeNetwork = $this->mapNetworkToPayscribe($network);

            // Payscribe Data Plans API
            $response = Http::timeout(30)
                ->withHeaders([
                    'Authorization' => 'Bearer ' . $this->payscribeApiKey,
                ])
                ->get($this->payscribeBaseUrl . '/data/lookup', [
                    'network' => $payscribeNetwork,
                ]);

            $responseData = $response->json();

            // Parse Payscribe response format
            if (($responseData['status'] ?? false) === true && isset($responseData['message']['details'])) {
                $details = is_array($responseData['message']['details'])
                    ? $responseData['message']['details'][0]
                    : $responseData['message']['details'];

                if (isset($details['plans']) && is_array($details['plans'])) {
                    $plans = array_map(function ($plan) {
                        $amount = (float) ($plan['amount'] ?? 0);
                        
                        // Extract validity/duration from name if present
                        $validity = 'N/A';
                        if (preg_match('/(\d+\s*(day|days|hour|hours|month|months|year|years))/i', $plan['name'] ?? '', $matches)) {
                            $validity = $matches[1];
                        }

                        return [
                            'code' => $plan['plan_code'] ?? $plan['alias'] ?? 'PLAN_' . $amount,
                            'planCode' => $plan['plan_code'] ?? null,
                            'name' => $plan['name'] ?? 'Data Plan',
                            'amount' => $amount,
                            'validity' => $validity,
                            'alias' => $plan['alias'] ?? null,
                        ];
                    }, $details['plans']);

                    return [
                        'success' => true,
                        'plans' => $plans,
                    ];
                }
            }

            // Handle error responses
            if (isset($responseData['description']) || isset($responseData['message'])) {
                return [
                    'success' => false,
                    'error' => $responseData['description'] ?? $responseData['message'] ?? 'API returned an error',
                ];
            }

            return [
                'success' => false,
                'error' => 'Unable to parse data plans',
            ];
        } catch (\Exception $e) {
            Log::error('Error getting data plans: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage() ?? 'Failed to get data plans',
            ];
        }
    }

    /**
     * Get transaction status
     */
    public function getTransactionStatus(string $transactionId): array
    {
        try {
            // Check database first
            $transaction = AirtimeDataTransaction::where('transaction_id', $transactionId)->first();

            if ($transaction) {
                return [
                    'success' => true,
                    'status' => $transaction->status,
                ];
            }

            return [
                'success' => false,
                'error' => 'Transaction not found',
            ];
        } catch (\Exception $e) {
            Log::error('Error getting transaction status: ' . $e->getMessage());
            return [
                'success' => false,
                'error' => $e->getMessage() ?? 'Failed to get transaction status',
            ];
        }
    }

    /**
     * Get user's transaction history (or all transactions if userId is undefined - admin only)
     */
    public function getUserTransactions(
        ?string $userId = null,
        ?string $type = null,
        int $limit = 50,
        int $offset = 0
    ): array {
        try {
            $query = AirtimeDataTransaction::query();

            if ($userId) {
                $query->where('user_id', $userId);
            }

            if ($type) {
                $query->where('type', $type);
            }

            $transactions = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return $transactions->toArray();
        } catch (\Exception $e) {
            Log::error('Error getting transactions: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Get network providers list
     */
    public function getNetworks(): array
    {
        return array_map(function ($network) {
            return [
                'code' => $network,
                'name' => $network === 'ETISALAT' ? '9mobile' : $network,
            ];
        }, array_values(self::NETWORK_PROVIDERS));
    }
}
