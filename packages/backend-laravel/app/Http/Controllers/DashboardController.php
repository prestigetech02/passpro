<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Event;
use App\Models\TicketPurchase;
use App\Models\Transaction;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    /**
     * Get dashboard statistics (Admin only)
     * 
     * @route GET /api/v1/dashboard/stats
     */
    public function getDashboardStats(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            // Get total users count
            $usersStats = User::selectRaw('
                COUNT(*) as total_users,
                COUNT(CASE WHEN role = "attendee" THEN 1 END) as total_attendees,
                COUNT(CASE WHEN role = "organizer" THEN 1 END) as total_organizers,
                COUNT(CASE WHEN role = "admin" THEN 1 END) as total_admins,
                COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_users_today,
                COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_users_week
            ')->first();

            // Get total events count
            $eventsStats = Event::selectRaw('
                COUNT(*) as total_events,
                COUNT(CASE WHEN status = "published" THEN 1 END) as published_events,
                COUNT(CASE WHEN status = "draft" THEN 1 END) as draft_events,
                COUNT(CASE WHEN status = "cancelled" THEN 1 END) as cancelled_events,
                COUNT(CASE WHEN status = "completed" THEN 1 END) as completed_events,
                COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_events_today,
                COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_events_week
            ')->first();

            // Get total tickets sold and revenue
            $ticketsStats = TicketPurchase::selectRaw('
                COUNT(*) as total_tickets_sold,
                SUM(quantity) as total_ticket_quantity,
                SUM(CASE WHEN status = "paid" THEN total_amount ELSE 0 END) as total_revenue,
                SUM(CASE WHEN status = "paid" AND DATE(created_at) = CURDATE() THEN total_amount ELSE 0 END) as revenue_today,
                SUM(CASE WHEN status = "paid" AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN total_amount ELSE 0 END) as revenue_week,
                SUM(CASE WHEN status = "paid" AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN total_amount ELSE 0 END) as revenue_month,
                COUNT(CASE WHEN status = "paid" AND DATE(created_at) = CURDATE() THEN 1 END) as tickets_sold_today,
                COUNT(CASE WHEN status = "paid" AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as tickets_sold_week
            ')->first();

            // Get total transactions
            $transactionsStats = Transaction::selectRaw('
                COUNT(*) as total_transactions,
                SUM(CASE WHEN status = "success" THEN amount ELSE 0 END) as total_transaction_amount,
                COUNT(CASE WHEN status = "success" AND DATE(created_at) = CURDATE() THEN 1 END) as successful_transactions_today,
                SUM(CASE WHEN status = "success" AND DATE(created_at) = CURDATE() THEN amount ELSE 0 END) as transaction_amount_today
            ')->first();

            // Get total categories
            $categoriesStats = Category::selectRaw('COUNT(*) as total_categories')->first();

            // Get recent activity (last 10 ticket purchases)
            $recentPurchases = TicketPurchase::with(['user', 'event', 'ticket'])
                ->orderBy('created_at', 'desc')
                ->limit(10)
                ->get()
                ->map(function ($purchase) {
                    return [
                        'id' => $purchase->id,
                        'quantity' => $purchase->quantity,
                        'total_amount' => $purchase->total_amount,
                        'status' => $purchase->status,
                        'created_at' => $purchase->created_at,
                        'user_name' => $purchase->user->name ?? null,
                        'user_email' => $purchase->user->email ?? null,
                        'event_title' => $purchase->event->title ?? null,
                        'ticket_type' => $purchase->ticket->type_name ?? null,
                    ];
                });

            // Get top events by ticket sales
            $topEvents = Event::select([
                    'events.id',
                    'events.title',
                    'events.cover_image_url',
                    'events.start_date',
                    DB::raw('COUNT(ticket_purchases.id) as tickets_sold'),
                    DB::raw('SUM(ticket_purchases.total_amount) as revenue')
                ])
                ->leftJoin('ticket_purchases', function ($join) {
                    $join->on('events.id', '=', 'ticket_purchases.event_id')
                        ->where('ticket_purchases.status', '=', 'paid');
                })
                ->groupBy('events.id', 'events.title', 'events.cover_image_url', 'events.start_date')
                ->orderBy('tickets_sold', 'desc')
                ->limit(5)
                ->get();

            // Get revenue by day for last 7 days
            $revenueChart = TicketPurchase::selectRaw('
                DATE(created_at) as date,
                SUM(total_amount) as revenue,
                COUNT(*) as ticket_count
            ')
                ->where('status', 'paid')
                ->whereRaw('DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)')
                ->groupBy(DB::raw('DATE(created_at)'))
                ->orderBy('date', 'asc')
                ->get();

            $stats = [
                'users' => [
                    'total' => (int) ($usersStats->total_users ?? 0),
                    'attendees' => (int) ($usersStats->total_attendees ?? 0),
                    'organizers' => (int) ($usersStats->total_organizers ?? 0),
                    'admins' => (int) ($usersStats->total_admins ?? 0),
                    'newToday' => (int) ($usersStats->new_users_today ?? 0),
                    'newThisWeek' => (int) ($usersStats->new_users_week ?? 0),
                ],
                'events' => [
                    'total' => (int) ($eventsStats->total_events ?? 0),
                    'published' => (int) ($eventsStats->published_events ?? 0),
                    'draft' => (int) ($eventsStats->draft_events ?? 0),
                    'cancelled' => (int) ($eventsStats->cancelled_events ?? 0),
                    'completed' => (int) ($eventsStats->completed_events ?? 0),
                    'newToday' => (int) ($eventsStats->new_events_today ?? 0),
                    'newThisWeek' => (int) ($eventsStats->new_events_week ?? 0),
                ],
                'tickets' => [
                    'totalSold' => (int) ($ticketsStats->total_tickets_sold ?? 0),
                    'totalQuantity' => (int) ($ticketsStats->total_ticket_quantity ?? 0),
                    'soldToday' => (int) ($ticketsStats->tickets_sold_today ?? 0),
                    'soldThisWeek' => (int) ($ticketsStats->tickets_sold_week ?? 0),
                ],
                'revenue' => [
                    'total' => (float) ($ticketsStats->total_revenue ?? 0),
                    'today' => (float) ($ticketsStats->revenue_today ?? 0),
                    'thisWeek' => (float) ($ticketsStats->revenue_week ?? 0),
                    'thisMonth' => (float) ($ticketsStats->revenue_month ?? 0),
                ],
                'transactions' => [
                    'total' => (int) ($transactionsStats->total_transactions ?? 0),
                    'totalAmount' => (float) ($transactionsStats->total_transaction_amount ?? 0),
                    'successfulToday' => (int) ($transactionsStats->successful_transactions_today ?? 0),
                    'amountToday' => (float) ($transactionsStats->transaction_amount_today ?? 0),
                ],
                'categories' => [
                    'total' => (int) ($categoriesStats->total_categories ?? 0),
                ],
                'recentActivity' => $recentPurchases,
                'topEvents' => $topEvents,
                'revenueChart' => $revenueChart,
            ];

            return response()->json([
                'success' => true,
                'data' => $stats,
            ]);
        } catch (\Exception $e) {
            Log::error('Dashboard stats error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch dashboard statistics',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Subscribe to real-time dashboard updates
     * 
     * @route GET /api/v1/dashboard/realtime
     */
    public function subscribeToRealtimeUpdates(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            // TODO: Implement WebSocket/Socket.io for real-time updates
            return response()->json([
                'success' => true,
                'message' => 'Subscribed to real-time updates',
            ]);
        } catch (\Exception $e) {
            Log::error('Subscribe to realtime updates error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to subscribe to real-time updates',
            ], 500);
        }
    }
}
