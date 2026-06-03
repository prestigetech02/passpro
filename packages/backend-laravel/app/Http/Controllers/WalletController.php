<?php

namespace App\Http\Controllers;

use App\Services\WalletService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class WalletController extends Controller
{
    protected $walletService;

    public function __construct(WalletService $walletService)
    {
        $this->walletService = $walletService;
    }

    /**
     * Get wallet balance
     * 
     * @route GET /api/v1/wallet/balance
     */
    public function getBalance(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $balance = $this->walletService->getWalletBalance($user->id);
            $wallet = $this->walletService->getOrCreateWallet($user->id);

            return response()->json([
                'success' => true,
                'data' => [
                    'balance' => $balance,
                    'currency' => $wallet->currency ?? 'NGN',
                    'walletId' => $wallet->id,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get wallet balance error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get wallet balance',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get wallet transactions
     * 
     * @route GET /api/v1/wallet/transactions
     */
    public function getTransactions(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $limit = (int) ($request->query('limit') ?? 50);
            $offset = (int) ($request->query('offset') ?? 0);
            $type = $request->query('type'); // 'credit' | 'debit'
            $transactionType = $request->query('transactionType');

            $transactions = $this->walletService->getWalletTransactions(
                $user->id,
                $limit,
                $offset,
                $type,
                $transactionType
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'transactions' => $transactions,
                    'total' => count($transactions),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get wallet transactions error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get wallet transactions',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Initialize wallet deposit
     * 
     * @route POST /api/v1/wallet/deposit
     */
    public function deposit(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'amount' => 'required|numeric|min:0.01',
                'provider' => 'sometimes|string|in:paystack,flutterwave',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $amount = (float) $request->input('amount');
            $provider = $request->input('provider', 'paystack');
            $userEmail = $user->email ?? '';

            $result = $this->walletService->initializeWalletDeposit(
                $user->id,
                $amount,
                $userEmail,
                $provider
            );

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'message' => 'Payment initialized successfully',
                    'data' => [
                        'authorizationUrl' => $result['authorizationUrl'] ?? null,
                        'reference' => $result['reference'] ?? null,
                    ],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to initialize deposit',
                ], 400);
            }
        } catch (\Exception $e) {
            Log::error('Wallet deposit error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to initialize deposit',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Verify wallet deposit
     * 
     * @route POST /api/v1/wallet/verify-deposit
     */
    public function verifyDeposit(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'reference' => 'required|string',
                'provider' => 'sometimes|string|in:paystack,flutterwave',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $reference = $request->input('reference');
            $provider = $request->input('provider', 'paystack');

            $result = $this->walletService->verifyWalletDeposit($reference, $provider);

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'message' => 'Deposit verified and funds added to wallet',
                    'data' => [
                        'transactionId' => $result['transactionId'] ?? null,
                    ],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to verify deposit',
                ], 400);
            }
        } catch (\Exception $e) {
            Log::error('Verify wallet deposit error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to verify deposit',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get wallet settings
     * 
     * @route GET /api/v1/wallet/settings
     */
    public function getSettings(): JsonResponse
    {
        try {
            $settings = $this->walletService->getWalletSettings();

            return response()->json([
                'success' => true,
                'data' => $settings,
            ]);
        } catch (\Exception $e) {
            Log::error('Get wallet settings error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get wallet settings',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Convert PassPoints to wallet balance
     * 
     * @route POST /api/v1/wallet/convert-points
     */
    public function convertPoints(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'amount' => 'required|numeric|min:0.01',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $amount = (float) $request->input('amount');

            $result = $this->walletService->convertPointsToWallet($user->id, $amount);

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'message' => 'PassPoints converted to wallet balance successfully',
                    'data' => [
                        'transactionId' => $result['transactionId'] ?? null,
                        'walletTransactionId' => $result['walletTransactionId'] ?? null,
                        'pointsTransactionId' => $result['pointsTransactionId'] ?? null,
                    ],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to convert PassPoints',
                ], 400);
            }
        } catch (\Exception $e) {
            Log::error('Convert points to wallet error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to convert PassPoints',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
