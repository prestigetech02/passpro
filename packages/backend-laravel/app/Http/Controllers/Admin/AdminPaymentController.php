<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\TicketPurchase;
use App\Models\WalletTransaction;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AdminPaymentController extends Controller
{
    /**
     * Get payment statistics and analytics
     * 
     * @route GET /api/v1/admin/payments/stats
     */
    public function getPaymentStats(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $startDate = $request->query('startDate');
            $endDate = $request->query('endDate');
            
            // Default to last 30 days if no date range provided
            $start = $startDate ? new \DateTime($startDate) : new \DateTime('-30 days');
            $end = $endDate ? new \DateTime($endDate) : new \DateTime();
            
            $startDateStr = $start->format('Y-m-d');
            $endDateStr = $end->format('Y-m-d');

            // Total revenue = Ticket sales + Other revenue streams
            $totalTicketSalesRevenue = TicketPurchase::where('status', 'paid')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->sum('total_amount');

            $otherRevenue = WalletTransaction::where('type', 'credit')
                ->where('status', 'completed')
                ->where('transaction_type', '!=', 'ticket_sale')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->sum('amount');

            $totalRevenueAmount = (float) $totalTicketSalesRevenue + (float) $otherRevenue;

            // Revenue by transaction type
            $revenueByType = WalletTransaction::where('type', 'credit')
                ->where('status', 'completed')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->selectRaw('
                    transaction_type,
                    COALESCE(SUM(amount), 0) as total,
                    COUNT(*) as count
                ')
                ->groupBy('transaction_type')
                ->get();

            // Total expenses (all debit transactions)
            $totalExpenses = WalletTransaction::where('type', 'debit')
                ->where('status', 'completed')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->sum('amount');

            // Ticket sales revenue
            $ticketSalesRevenue = TicketPurchase::where('status', 'paid')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->selectRaw('
                    COALESCE(SUM(total_amount), 0) as total,
                    COUNT(*) as count
                ')
                ->first();

            // Amount paid to organizers
            $organizerPayments = WalletTransaction::where('transaction_type', 'ticket_sale')
                ->where('type', 'credit')
                ->where('status', 'completed')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->sum('amount');

            // Commission revenue = Total ticket sales - Amount paid to organizers
            $totalTicketSales = (float) ($ticketSalesRevenue->total ?? 0);
            $totalOrganizerPayments = (float) $organizerPayments;
            $commissionTotal = max(0, $totalTicketSales - $totalOrganizerPayments);
            $commissionCount = (int) ($ticketSalesRevenue->count ?? 0);

            // Promotion revenue
            $promotionRevenue = WalletTransaction::where('transaction_type', 'featured_event')
                ->where('type', 'credit')
                ->where('status', 'completed')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->selectRaw('
                    COALESCE(SUM(amount), 0) as total,
                    COUNT(*) as count
                ')
                ->first();

            // Subscription revenue
            $subscriptionRevenue = WalletTransaction::where('transaction_type', 'subscription')
                ->where('type', 'credit')
                ->where('status', 'completed')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->selectRaw('
                    COALESCE(SUM(amount), 0) as total,
                    COUNT(*) as count
                ')
                ->first();

            // SMS campaign revenue
            $smsRevenue = WalletTransaction::where('transaction_type', 'sms_campaign')
                ->where('type', 'credit')
                ->where('status', 'completed')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->selectRaw('
                    COALESCE(SUM(amount), 0) as total,
                    COUNT(*) as count
                ')
                ->first();

            // Airtime/Data revenue
            $airtimeDataRevenue = WalletTransaction::whereIn('transaction_type', ['airtime_purchase', 'data_purchase'])
                ->where('type', 'credit')
                ->where('status', 'completed')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->selectRaw('
                    COALESCE(SUM(amount), 0) as total,
                    COUNT(*) as count
                ')
                ->first();

            // Daily revenue trend
            $dailyRevenue = WalletTransaction::where('type', 'credit')
                ->where('status', 'completed')
                ->whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->selectRaw('
                    DATE(created_at) as date,
                    COALESCE(SUM(amount), 0) as revenue
                ')
                ->groupBy(DB::raw('DATE(created_at)'))
                ->orderBy('date', 'asc')
                ->get();

            // Transaction count by status
            $transactionsByStatus = WalletTransaction::whereBetween(DB::raw('DATE(created_at)'), [$startDateStr, $endDateStr])
                ->selectRaw('
                    status,
                    COUNT(*) as count,
                    COALESCE(SUM(amount), 0) as total
                ')
                ->groupBy('status')
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'dateRange' => [
                        'start' => $startDateStr,
                        'end' => $endDateStr,
                    ],
                    'summary' => [
                        'totalRevenue' => $totalRevenueAmount,
                        'totalExpenses' => (float) $totalExpenses,
                        'netRevenue' => $totalRevenueAmount - (float) $totalExpenses,
                    ],
                    'revenueStreams' => [
                        'commission' => [
                            'total' => $commissionTotal,
                            'count' => $commissionCount,
                        ],
                        'ticketSales' => [
                            'total' => $totalTicketSales,
                            'count' => $commissionCount,
                        ],
                        'promotions' => [
                            'total' => (float) ($promotionRevenue->total ?? 0),
                            'count' => (int) ($promotionRevenue->count ?? 0),
                        ],
                        'subscriptions' => [
                            'total' => (float) ($subscriptionRevenue->total ?? 0),
                            'count' => (int) ($subscriptionRevenue->count ?? 0),
                        ],
                        'smsCampaigns' => [
                            'total' => (float) ($smsRevenue->total ?? 0),
                            'count' => (int) ($smsRevenue->count ?? 0),
                        ],
                        'airtimeData' => [
                            'total' => (float) ($airtimeDataRevenue->total ?? 0),
                            'count' => (int) ($airtimeDataRevenue->count ?? 0),
                        ],
                    ],
                    'revenueByType' => $revenueByType->map(fn($item) => [
                        'type' => $item->transaction_type,
                        'total' => (float) $item->total,
                        'count' => (int) $item->count,
                    ]),
                    'dailyRevenueTrend' => $dailyRevenue->map(fn($item) => [
                        'date' => $item->date,
                        'revenue' => (float) $item->revenue,
                    ]),
                    'transactionsByStatus' => $transactionsByStatus->map(fn($item) => [
                        'status' => $item->status,
                        'count' => (int) $item->count,
                        'total' => (float) $item->total,
                    ]),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get payment stats error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get payment stats',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all revenue transactions with filters
     * 
     * @route GET /api/v1/admin/payments/transactions
     */
    public function getRevenueTransactions(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $transactionType = $request->query('transaction_type');
            $status = $request->query('status');
            $startDate = $request->query('startDate');
            $endDate = $request->query('endDate');
            $limit = (int) ($request->query('limit') ?? 100);
            $offset = (int) ($request->query('offset') ?? 0);

            $query = WalletTransaction::with('user')
                ->where('type', 'credit');

            if ($transactionType) {
                $query->where('transaction_type', $transactionType);
            }

            if ($status) {
                $query->where('status', $status);
            }

            if ($startDate) {
                $query->whereDate('created_at', '>=', $startDate);
            }

            if ($endDate) {
                $query->whereDate('created_at', '<=', $endDate);
            }

            $total = $query->count();
            $transactions = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $transactions,
                'pagination' => [
                    'total' => $total,
                    'limit' => $limit,
                    'offset' => $offset,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get revenue transactions error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get transactions',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
