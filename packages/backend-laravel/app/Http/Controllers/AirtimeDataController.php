<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use App\Services\AirtimeDataService;

class AirtimeDataController extends Controller
{
    protected $airtimeDataService;

    public function __construct(AirtimeDataService $airtimeDataService)
    {
        $this->airtimeDataService = $airtimeDataService;
    }

    /**
     * Purchase airtime (recharge)
     * @route POST /api/v1/airtime-data/airtime
     */
    public function rechargeAirtime(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $validated = $request->validate([
                'phoneNumber' => 'required|string',
                'amount' => 'required|numeric|min:50',
                'network' => 'required|string|in:MTN,AIRTEL,GLO,ETISALAT',
                'paymentMethod' => 'nullable|string|in:wallet,gateway',
            ]);

            $result = $this->airtimeDataService->purchaseAirtime([
                'phoneNumber' => $validated['phoneNumber'],
                'amount' => (float) $validated['amount'],
                'network' => $validated['network'],
                'paymentMethod' => $validated['paymentMethod'] ?? 'gateway',
            ], $user->id);

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'message' => $result['message'] ?? 'Airtime recharge successful',
                    'data' => [
                        'transactionId' => $result['transactionId'],
                    ],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to recharge airtime',
                ], 400);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to recharge airtime',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Purchase internet data
     * @route POST /api/v1/airtime-data/data
     */
    public function purchaseInternetData(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $validated = $request->validate([
                'phoneNumber' => 'required|string',
                'dataPlan' => 'required|string',
                'network' => 'required|string|in:MTN,AIRTEL,GLO,ETISALAT',
                'amount' => 'required|numeric|min:50',
                'paymentMethod' => 'nullable|string|in:wallet,gateway',
            ]);

            $result = $this->airtimeDataService->purchaseData([
                'phoneNumber' => $validated['phoneNumber'],
                'dataPlan' => $validated['dataPlan'],
                'network' => $validated['network'],
                'amount' => (float) $validated['amount'],
                'paymentMethod' => $validated['paymentMethod'] ?? 'gateway',
            ], $user->id);

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'message' => $result['message'] ?? 'Data purchase successful',
                    'data' => [
                        'transactionId' => $result['transactionId'],
                    ],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to purchase data',
                ], 400);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to purchase data',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get available data plans for a network
     * @route GET /api/v1/airtime-data/data-plans/:network
     */
    public function getNetworkDataPlans(Request $request, string $network): JsonResponse
    {
        try {
            $validNetworks = ['MTN', 'AIRTEL', 'GLO', 'ETISALAT'];
            if (!in_array(strtoupper($network), $validNetworks)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Valid network provider is required (MTN, AIRTEL, GLO, ETISALAT)',
                ], 400);
            }

            $phone = $request->query('phone');
            $result = $this->airtimeDataService->getDataPlans(strtoupper($network), $phone);

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'data' => [
                        'network' => strtoupper($network),
                        'plans' => $result['plans'] ?? [],
                    ],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to get data plans',
                ], 400);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get data plans',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get transaction status
     * @route GET /api/v1/airtime-data/transaction/:transactionId
     */
    public function getAirtimeDataTransactionStatus(Request $request, string $transactionId): JsonResponse
    {
        try {
            if (!$transactionId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Transaction ID is required',
                ], 400);
            }

            $result = $this->airtimeDataService->getTransactionStatus($transactionId);

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'data' => [
                        'transactionId' => $transactionId,
                        'status' => $result['status'],
                    ],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to get transaction status',
                ], 400);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get transaction status',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's transaction history
     * @route GET /api/v1/airtime-data/transactions
     */
    public function getMyTransactions(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $type = $request->query('type');
            $limit = (int) $request->query('limit', 50);
            $offset = (int) $request->query('offset', 0);

            // If admin, get all transactions; otherwise get user's transactions
            $userId = $user->role === 'admin' ? null : $user->id;

            $transactions = $this->airtimeDataService->getUserTransactions(
                $userId,
                $type,
                $limit,
                $offset
            );

            return response()->json([
                'success' => true,
                'data' => [
                    'transactions' => $transactions,
                    'total' => count($transactions),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get transactions',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get network providers list
     * @route GET /api/v1/airtime-data/networks
     */
    public function getNetworks(): JsonResponse
    {
        try {
            $networks = $this->airtimeDataService->getNetworks();

            return response()->json([
                'success' => true,
                'data' => [
                    'networks' => $networks,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get networks',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
