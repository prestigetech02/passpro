<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use App\Models\WithdrawalRequest;
use App\Services\WalletService;

class WithdrawalController extends Controller
{
    protected $walletService;

    public function __construct(WalletService $walletService)
    {
        $this->walletService = $walletService;
    }

    /**
     * Create withdrawal request
     * @route POST /api/v1/wallet/withdrawals
     */
    public function createWithdrawalRequest(Request $request): JsonResponse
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
                'net_amount' => 'required|numeric|min:0',
                'bank_name' => 'required|string',
                'account_number' => 'required|string',
                'account_name' => 'required|string',
                'bank_code' => 'nullable|string',
            ]);

            $netAmount = (float) $validated['net_amount'];

            // Get wallet settings
            $settings = $this->walletService->getWalletSettings();
            $minWithdrawalAmount = $settings['minWithdrawalAmount'] ?? 1000.00;
            $withdrawalFeePercentage = $settings['withdrawalFeePercentage'] ?? 2.0;

            // Check minimum withdrawal amount (on net amount)
            if ($netAmount < $minWithdrawalAmount) {
                return response()->json([
                    'success' => false,
                    'message' => "Minimum withdrawal amount (net) is ₦" . number_format($minWithdrawalAmount, 2),
                ], 400);
            }

            // Calculate gross amount from net amount
            // Formula: net = gross - (gross * fee%) => gross = net / (1 - fee%)
            $grossAmount = round($netAmount / (1 - $withdrawalFeePercentage / 100), 2);
            $fee = round($grossAmount - $netAmount, 2);
            $totalRequired = $grossAmount; // Total to deduct from wallet

            // Get wallet and balance
            $walletBalance = $this->walletService->getWalletBalance($user->id);

            // Check if balance is sufficient (gross amount including fee)
            if ($walletBalance < $totalRequired) {
                return response()->json([
                    'success' => false,
                    'message' => "Insufficient balance. Available: ₦" . number_format($walletBalance, 2) . ", Required: ₦" . number_format($totalRequired, 2) . " (including " . $withdrawalFeePercentage . "% fee)",
                ], 400);
            }

            // Create withdrawal request
            $withdrawal = WithdrawalRequest::create([
                'user_id' => $user->id,
                'wallet_id' => $this->walletService->getOrCreateWallet($user->id)->id,
                'amount' => $grossAmount, // Gross amount (total deducted)
                'fee' => $fee,
                'net_amount' => $netAmount, // Net amount (what user receives)
                'bank_name' => $validated['bank_name'],
                'account_number' => $validated['account_number'],
                'account_name' => $validated['account_name'],
                'bank_code' => $validated['bank_code'] ?? null,
                'status' => 'pending',
            ]);

            // Deduct funds from wallet (they'll be refunded if withdrawal is cancelled/failed)
            $deductResult = $this->walletService->deductFunds(
                $user->id,
                $totalRequired,
                'withdrawal',
                "Withdrawal request to {$validated['bank_name']} - {$validated['account_number']}",
                $withdrawal->id,
                [
                    'withdrawalId' => $withdrawal->id,
                    'description' => "Withdrawal request to {$validated['bank_name']} - {$validated['account_number']}",
                    'type' => 'withdrawal',
                    'timestamp' => now()->toIso8601String(),
                ]
            );

            if (!$deductResult['success']) {
                // If deduction fails, delete the withdrawal request
                $withdrawal->delete();
                return response()->json([
                    'success' => false,
                    'message' => $deductResult['error'] ?? 'Failed to process withdrawal request',
                ], 400);
            }

            return response()->json([
                'success' => true,
                'data' => $withdrawal,
                'message' => 'Withdrawal request created successfully. It will be processed within 24-48 hours.',
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create withdrawal request',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's withdrawal requests
     * @route GET /api/v1/wallet/withdrawals
     */
    public function getUserWithdrawals(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $status = $request->query('status');
            $limit = (int) $request->query('limit', 50);
            $offset = (int) $request->query('offset', 0);

            $query = WithdrawalRequest::where('user_id', $user->id);

            if ($status) {
                $query->where('status', $status);
            }

            $withdrawals = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            $total = WithdrawalRequest::where('user_id', $user->id)
                ->when($status, function ($q) use ($status) {
                    return $q->where('status', $status);
                })
                ->count();

            return response()->json([
                'success' => true,
                'data' => $withdrawals,
                'count' => $total,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get withdrawal requests',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get withdrawal request by ID
     * @route GET /api/v1/wallet/withdrawals/:id
     */
    public function getWithdrawalById(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $withdrawal = WithdrawalRequest::where('id', $id)
                ->where('user_id', $user->id)
                ->first();

            if (!$withdrawal) {
                return response()->json([
                    'success' => false,
                    'message' => 'Withdrawal request not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $withdrawal,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get withdrawal request',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Cancel withdrawal request (only if pending)
     * @route POST /api/v1/wallet/withdrawals/:id/cancel
     */
    public function cancelWithdrawal(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $withdrawal = WithdrawalRequest::where('id', $id)
                ->where('user_id', $user->id)
                ->first();

            if (!$withdrawal) {
                return response()->json([
                    'success' => false,
                    'message' => 'Withdrawal request not found',
                ], 404);
            }

            // Only allow cancellation if status is pending
            if ($withdrawal->status !== 'pending') {
                return response()->json([
                    'success' => false,
                    'message' => "Cannot cancel withdrawal request with status: {$withdrawal->status}",
                ], 400);
            }

            // Update status to cancelled
            $withdrawal->update(['status' => 'cancelled']);

            // Refund the deducted amount
            $totalRefund = (float) $withdrawal->amount + (float) $withdrawal->fee;
            $this->walletService->addFunds(
                $user->id,
                $totalRefund,
                'WITHDRAWAL-CANCEL-' . $id,
                [
                    'withdrawalId' => $id,
                    'description' => 'Refund for cancelled withdrawal request',
                    'type' => 'refund',
                    'timestamp' => now()->toIso8601String(),
                ]
            );

            return response()->json([
                'success' => true,
                'message' => 'Withdrawal request cancelled successfully. Funds have been refunded to your wallet.',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to cancel withdrawal request',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all withdrawal requests (Admin only)
     * @route GET /api/v1/wallet/admin/withdrawals
     */
    public function getAllWithdrawals(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $status = $request->query('status');
            $limit = (int) $request->query('limit', 50);
            $offset = (int) $request->query('offset', 0);
            $search = $request->query('search');

            $query = WithdrawalRequest::with('user')
                ->select('withdrawal_requests.*', 'users.name as user_name', 'users.email as user_email', 'users.role as user_role')
                ->leftJoin('users', 'withdrawal_requests.user_id', '=', 'users.id');

            if ($status) {
                $query->where('withdrawal_requests.status', $status);
            }

            if ($search) {
                $query->where(function ($q) use ($search) {
                    $q->where('users.name', 'like', "%{$search}%")
                        ->orWhere('users.email', 'like', "%{$search}%")
                        ->orWhere('withdrawal_requests.account_number', 'like', "%{$search}%")
                        ->orWhere('withdrawal_requests.account_name', 'like', "%{$search}%");
                });
            }

            $withdrawals = $query->orderBy('withdrawal_requests.created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            $total = WithdrawalRequest::query()
                ->when($status, function ($q) use ($status) {
                    return $q->where('status', $status);
                })
                ->when($search, function ($q) use ($search) {
                    return $q->whereHas('user', function ($query) use ($search) {
                        $query->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    })->orWhere('account_number', 'like', "%{$search}%")
                        ->orWhere('account_name', 'like', "%{$search}%");
                })
                ->count();

            return response()->json([
                'success' => true,
                'data' => $withdrawals,
                'count' => $withdrawals->count(),
                'total' => $total,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get withdrawal requests',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update withdrawal request status (Admin only)
     * @route PUT /api/v1/wallet/admin/withdrawals/:id/status
     */
    public function updateWithdrawalStatus(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validated = $request->validate([
                'status' => 'required|string|in:pending,processing,completed,failed,cancelled',
                'admin_notes' => 'nullable|string',
                'payment_reference' => 'nullable|string',
            ]);

            $withdrawal = WithdrawalRequest::find($id);
            if (!$withdrawal) {
                return response()->json([
                    'success' => false,
                    'message' => 'Withdrawal request not found',
                ], 404);
            }

            $oldStatus = $withdrawal->status;
            $newStatus = $validated['status'];

            // If status is being changed to failed or cancelled, refund the amount
            if (in_array($newStatus, ['failed', 'cancelled']) && $oldStatus === 'pending') {
                $totalRefund = (float) $withdrawal->amount + (float) $withdrawal->fee;
                $this->walletService->addFunds(
                    $withdrawal->user_id,
                    $totalRefund,
                    'WITHDRAWAL-REFUND-' . $id,
                    [
                        'withdrawalId' => $id,
                        'description' => "Refund for {$newStatus} withdrawal request",
                        'type' => 'refund',
                        'timestamp' => now()->toIso8601String(),
                    ]
                );
            }

            // Update withdrawal request
            $updateData = [
                'status' => $newStatus,
            ];

            if (isset($validated['admin_notes'])) {
                $updateData['admin_notes'] = $validated['admin_notes'];
            }

            if (isset($validated['payment_reference'])) {
                $updateData['payment_reference'] = $validated['payment_reference'];
            }

            if ($newStatus === 'completed') {
                $updateData['processed_at'] = now();
            }

            $withdrawal->update($updateData);

            return response()->json([
                'success' => true,
                'data' => $withdrawal->fresh()->load('user'),
                'message' => "Withdrawal request {$newStatus} successfully",
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update withdrawal request',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
