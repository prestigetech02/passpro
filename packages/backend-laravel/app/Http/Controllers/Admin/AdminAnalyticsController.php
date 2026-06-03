<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\Event;
use App\Models\TicketPurchase;
use App\Models\Transaction;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AdminAnalyticsController extends Controller
{
    /**
     * Get comprehensive admin analytics
     * 
     * @route GET /api/v1/admin/analytics
     */
    public function getAdminAnalytics(Request $request): JsonResponse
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

            // Build date filter
            $dateFilter = '';
            $dateParams = [];
            
            if ($startDate && $endDate) {
                $dateFilter = 'AND DATE(created_at) BETWEEN ? AND ?';
                $dateParams = [$startDate, $endDate];
            }

            // 1. OVERVIEW STATS
            
            // User Metrics
            $userData = User::selectRaw('
                COUNT(*) as total_users,
                COUNT(CASE WHEN role = "attendee" THEN 1 END) as total_attendees,
                COUNT(CASE WHEN role = "organizer" THEN 1 END) as total_organizers,
                COUNT(CASE WHEN role = "admin" THEN 1 END) as total_admins,
                COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_users_today,
                COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_users_week,
                COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN 1 END) as new_users_month,
                COUNT(CASE WHEN DATE(updated_at) >= DATE_SUB(CURDATE(), INTERVAL 1 DAY) THEN 1 END) as active_users_today,
                COUNT(CASE WHEN DATE(updated_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as active_users_week,
                COUNT(CASE WHEN DATE(updated_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN 1 END) as active_users_month
            ')->first();

            // Event Metrics
            $eventData = Event::selectRaw('
                COUNT(*) as total_events,
                COUNT(CASE WHEN status = "published" THEN 1 END) as published_events,
                COUNT(CASE WHEN status = "draft" THEN 1 END) as draft_events,
                COUNT(CASE WHEN status = "cancelled" THEN 1 END) as cancelled_events,
                COUNT(CASE WHEN status = "completed" THEN 1 END) as completed_events,
                COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_events_today,
                COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_events_week,
                COUNT(CASE WHEN start_date > NOW() THEN 1 END) as upcoming_events,
                COUNT(CASE WHEN end_date < NOW() THEN 1 END) as past_events
            ')->first();

            // Engagement Metrics
            $engagementData = DB::table('events as e')
                ->leftJoin('ticket_purchases as tp', function($join) {
                    $join->on('e.id', '=', 'tp.event_id')
                         ->where('tp.status', '=', 'paid');
                })
                ->selectRaw('
                    COALESCE(SUM(e.total_views), 0) as total_event_views,
                    COUNT(DISTINCT tp.id) as total_bookings,
                    COALESCE(SUM(tp.total_amount), 0) as total_revenue,
                    COALESCE(AVG(tp.total_amount), 0) as avg_revenue_per_event
                ')
                ->first();

            $totalViews = (float) ($engagementData->total_event_views ?? 0);
            $totalBookings = (float) ($engagementData->total_bookings ?? 0);
            $conversionRate = $totalViews > 0 ? ($totalBookings / $totalViews) * 100 : 0;

            // 2. REVENUE ANALYTICS
            
            // Revenue trends (daily)
            $revenueTrendQuery = TicketPurchase::where('status', 'paid');
            if ($startDate && $endDate) {
                $revenueTrendQuery->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
            } else {
                $revenueTrendQuery->orderBy('created_at', 'desc')->limit(365);
            }
            $revenueTrend = $revenueTrendQuery
                ->selectRaw('DATE(created_at) as date, COALESCE(SUM(total_amount), 0) as revenue')
                ->groupBy(DB::raw('DATE(created_at)'))
                ->orderBy('date', 'asc')
                ->get();

            // Revenue by category
            $revenueByCategory = Category::selectRaw('
                c.name as category_name,
                COALESCE(SUM(tp.total_amount), 0) as revenue,
                COUNT(DISTINCT tp.id) as bookings
            ')
            ->from('categories as c')
            ->leftJoin('events as e', 'c.id', '=', 'e.category_id')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->when($startDate && $endDate, function($query) use ($startDate, $endDate) {
                $query->whereBetween(DB::raw('DATE(tp.created_at)'), [$startDate, $endDate]);
            })
            ->groupBy('c.id', 'c.name')
            ->orderBy('revenue', 'desc')
            ->get();

            // Revenue by location
            $revenueByLocation = Event::selectRaw('
                e.location_city,
                e.location_state,
                COALESCE(SUM(tp.total_amount), 0) as revenue,
                COUNT(DISTINCT tp.id) as bookings,
                COUNT(DISTINCT e.id) as event_count
            ')
            ->from('events as e')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->when($startDate && $endDate, function($query) use ($startDate, $endDate) {
                $query->whereBetween(DB::raw('DATE(tp.created_at)'), [$startDate, $endDate]);
            })
            ->groupBy('e.location_city', 'e.location_state')
            ->havingRaw('revenue > 0')
            ->orderBy('revenue', 'desc')
            ->limit(20)
            ->get();

            // Top earning events
            $topEarningEvents = Event::selectRaw('
                e.id,
                e.title,
                e.start_date,
                e.location_city,
                COALESCE(SUM(tp.total_amount), 0) as revenue,
                COUNT(tp.id) as bookings
            ')
            ->from('events as e')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->when($startDate && $endDate, function($query) use ($startDate, $endDate) {
                $query->whereBetween(DB::raw('DATE(tp.created_at)'), [$startDate, $endDate]);
            })
            ->groupBy('e.id', 'e.title', 'e.start_date', 'e.location_city')
            ->havingRaw('revenue > 0')
            ->orderBy('revenue', 'desc')
            ->limit(10)
            ->get();

            // 3. USER ANALYTICS
            
            // User growth trend (monthly)
            $userGrowthQuery = User::selectRaw('
                DATE_FORMAT(created_at, "%Y-%m") as month,
                COUNT(*) as new_users
            ');
            if ($startDate && $endDate) {
                $userGrowthQuery->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
            }
            $userGrowth = $userGrowthQuery
                ->groupBy(DB::raw('DATE_FORMAT(created_at, "%Y-%m")'))
                ->orderBy('month', 'asc')
                ->get();

            // User distribution by role
            $userDistribution = User::selectRaw('role, COUNT(*) as count')
                ->groupBy('role')
                ->get();

            // User activity trends
            $activityTrendQuery = User::selectRaw('
                DATE(updated_at) as date,
                COUNT(DISTINCT id) as active_users
            ');
            if ($startDate && $endDate) {
                $activityTrendQuery->whereBetween(DB::raw('DATE(updated_at)'), [$startDate, $endDate]);
            } else {
                $activityTrendQuery->orderBy('date', 'desc')->limit(365);
            }
            $userActivityTrend = $activityTrendQuery
                ->groupBy(DB::raw('DATE(updated_at)'))
                ->orderBy('date', $startDate && $endDate ? 'asc' : 'desc')
                ->get();

            // Geographic distribution
            $userGeography = User::selectRaw('
                COALESCE(country, "Unknown") as country,
                COALESCE(state, "Unknown") as state,
                COUNT(*) as user_count
            ')
            ->groupBy('country', 'state')
            ->orderBy('user_count', 'desc')
            ->limit(20)
            ->get();

            // 4. EVENT ANALYTICS
            
            // Most viewed events (using ticket purchases as proxy for views)
            $mostViewedEvents = Event::selectRaw('
                e.id,
                e.title,
                e.start_date,
                e.location_city,
                COUNT(DISTINCT tp.id) as total_views,
                COUNT(tp.id) as total_ticket_sales,
                COALESCE(SUM(tp.total_amount), 0) as total_revenue
            ')
            ->from('events as e')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->groupBy('e.id', 'e.title', 'e.start_date', 'e.location_city')
            ->orderBy('total_views', 'desc')
            ->limit(10)
            ->get();

            // Most booked events
            $mostBookedEvents = Event::selectRaw('
                e.id,
                e.title,
                e.start_date,
                e.location_city,
                COUNT(tp.id) as bookings,
                COALESCE(SUM(tp.total_amount), 0) as revenue
            ')
            ->from('events as e')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->groupBy('e.id', 'e.title', 'e.start_date', 'e.location_city')
            ->orderBy('bookings', 'desc')
            ->limit(10)
            ->get();

            // Events by category popularity
            $categoryPopularity = Category::selectRaw('
                c.name as category_name,
                COUNT(e.id) as event_count,
                COALESCE(SUM(e.total_views), 0) as total_views,
                COUNT(DISTINCT tp.id) as bookings
            ')
            ->from('categories as c')
            ->leftJoin('events as e', 'c.id', '=', 'e.category_id')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->groupBy('c.id', 'c.name')
            ->orderBy('event_count', 'desc')
            ->get();

            // Events created over time
            $eventsCreatedQuery = Event::selectRaw('
                DATE_FORMAT(created_at, "%Y-%m") as month,
                COUNT(*) as events_created
            ');
            if ($startDate && $endDate) {
                $eventsCreatedQuery->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
            }
            $eventsCreatedTrend = $eventsCreatedQuery
                ->groupBy(DB::raw('DATE_FORMAT(created_at, "%Y-%m")'))
                ->orderBy('month', 'asc')
                ->get();

            // Event status distribution
            $eventStatusDistribution = Event::selectRaw('status, COUNT(*) as count')
                ->groupBy('status')
                ->get();

            // 5. ENGAGEMENT ANALYTICS
            
            // Bookings/tickets trends
            $bookingsTrendQuery = TicketPurchase::where('status', 'paid');
            if ($startDate && $endDate) {
                $bookingsTrendQuery->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
            } else {
                $bookingsTrendQuery->orderBy('created_at', 'desc')->limit(365);
            }
            $bookingsTrend = $bookingsTrendQuery
                ->selectRaw('
                    DATE(created_at) as date,
                    COUNT(*) as bookings,
                    COALESCE(SUM(quantity), 0) as tickets_sold,
                    COALESCE(SUM(total_amount), 0) as revenue
                ')
                ->groupBy(DB::raw('DATE(created_at)'))
                ->orderBy('date', $startDate && $endDate ? 'asc' : 'desc')
                ->get();

            // Average booking value
            $avgBookingValue = TicketPurchase::where('status', 'paid')
                ->selectRaw('
                    COALESCE(AVG(total_amount), 0) as avg_value,
                    COALESCE(MIN(total_amount), 0) as min_value,
                    COALESCE(MAX(total_amount), 0) as max_value
                ')
                ->first();

            // 6. GEOGRAPHIC ANALYTICS
            
            // Events by city/state
            $eventsByLocation = Event::selectRaw('
                location_city,
                location_state,
                location_country,
                COUNT(*) as event_count
            ')
            ->groupBy('location_city', 'location_state', 'location_country')
            ->orderBy('event_count', 'desc')
            ->limit(20)
            ->get();

            // Users by location
            $usersByLocation = User::selectRaw('
                COALESCE(country, "Unknown") as country,
                COALESCE(state, "Unknown") as state,
                COUNT(*) as user_count
            ')
            ->groupBy('country', 'state')
            ->orderBy('user_count', 'desc')
            ->limit(20)
            ->get();

            // 7. CONVERSION ANALYTICS
            
            // Funnel metrics (simplified - would need event_analytics_events table)
            $funnelData = (object) [
                'total_views' => $totalViews,
                'ticket_views' => 0, // Would need analytics table
                'purchases' => $totalBookings,
            ];
            
            $views = (float) ($funnelData->total_views ?? 0);
            $ticketViews = (float) ($funnelData->ticket_views ?? 0);
            $purchases = (float) ($funnelData->purchases ?? 0);
            
            $viewToTicketViewRate = $views > 0 ? ($ticketViews / $views) * 100 : 0;
            $ticketViewToPurchaseRate = $ticketViews > 0 ? ($purchases / $ticketViews) * 100 : 0;
            $overallConversionRate = $views > 0 ? ($purchases / $views) * 100 : 0;

            // Top conversion events
            $topConversionEvents = Event::selectRaw('
                e.id,
                e.title,
                e.total_views,
                COUNT(tp.id) as bookings,
                CASE 
                    WHEN e.total_views > 0 THEN (COUNT(tp.id) / e.total_views) * 100
                    ELSE 0
                END as conversion_rate,
                COALESCE(SUM(tp.total_amount), 0) as revenue
            ')
            ->from('events as e')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->where('e.total_views', '>', 0)
            ->groupBy('e.id', 'e.title', 'e.total_views')
            ->havingRaw('bookings > 0')
            ->orderBy('conversion_rate', 'desc')
            ->limit(10)
            ->get();

            // Category conversion rates
            $categoryConversion = Category::selectRaw('
                c.name as category_name,
                COALESCE(SUM(e.total_views), 0) as total_views,
                COUNT(DISTINCT tp.id) as bookings,
                CASE 
                    WHEN SUM(e.total_views) > 0 THEN (COUNT(DISTINCT tp.id) / SUM(e.total_views)) * 100
                    ELSE 0
                END as conversion_rate
            ')
            ->from('categories as c')
            ->leftJoin('events as e', 'c.id', '=', 'e.category_id')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->groupBy('c.id', 'c.name')
            ->havingRaw('total_views > 0')
            ->orderBy('conversion_rate', 'desc')
            ->get();

            // 8. COMPARATIVE ANALYTICS
            
            // Period over period comparison
            $periodComparison = null;
            if ($startDate && $endDate) {
                $start = new \DateTime($startDate);
                $end = new \DateTime($endDate);
                $daysDiff = $end->diff($start)->days;
                
                $prevStart = clone $start;
                $prevStart->modify("-{$daysDiff} days");
                $prevEnd = clone $start;
                $prevEnd->modify('-1 day');
                
                $prevStartStr = $prevStart->format('Y-m-d');
                $prevEndStr = $prevEnd->format('Y-m-d');
                
                $currentPeriod = TicketPurchase::where('status', 'paid')
                    ->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate])
                    ->selectRaw('
                        COUNT(DISTINCT id) as bookings,
                        COALESCE(SUM(total_amount), 0) as revenue
                    ')
                    ->first();
                
                $currentUsers = User::whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate])
                    ->count();
                
                $previousPeriod = TicketPurchase::where('status', 'paid')
                    ->whereBetween(DB::raw('DATE(created_at)'), [$prevStartStr, $prevEndStr])
                    ->selectRaw('
                        COUNT(DISTINCT id) as bookings,
                        COALESCE(SUM(total_amount), 0) as revenue
                    ')
                    ->first();
                
                $previousUsers = User::whereBetween(DB::raw('DATE(created_at)'), [$prevStartStr, $prevEndStr])
                    ->count();
                
                $current = (object) [
                    'bookings' => (float) ($currentPeriod->bookings ?? 0),
                    'revenue' => (float) ($currentPeriod->revenue ?? 0),
                    'newUsers' => (float) $currentUsers,
                ];
                
                $previous = (object) [
                    'bookings' => (float) ($previousPeriod->bookings ?? 0),
                    'revenue' => (float) ($previousPeriod->revenue ?? 0),
                    'newUsers' => (float) $previousUsers,
                ];
                
                $bookingsChange = $previous->bookings > 0
                    ? (($current->bookings - $previous->bookings) / $previous->bookings) * 100
                    : 0;
                $revenueChange = $previous->revenue > 0
                    ? (($current->revenue - $previous->revenue) / $previous->revenue) * 100
                    : 0;
                $usersChange = $previous->newUsers > 0
                    ? (($current->newUsers - $previous->newUsers) / $previous->newUsers) * 100
                    : 0;
                
                $periodComparison = [
                    'current' => $current,
                    'previous' => $previous,
                    'bookingsChange' => $bookingsChange,
                    'revenueChange' => $revenueChange,
                    'usersChange' => $usersChange,
                ];
            }

            // Organizer performance ranking
            $organizerPerformance = User::selectRaw('
                u.id,
                u.name,
                u.email,
                COUNT(DISTINCT e.id) as events_created,
                COUNT(DISTINCT tp.id) as total_bookings,
                COALESCE(SUM(tp.total_amount), 0) as total_revenue
            ')
            ->from('users as u')
            ->leftJoin('events as e', 'u.id', '=', 'e.organizer_id')
            ->leftJoin('ticket_purchases as tp', function($join) {
                $join->on('e.id', '=', 'tp.event_id')
                     ->where('tp.status', '=', 'paid');
            })
            ->where('u.role', 'organizer')
            ->groupBy('u.id', 'u.name', 'u.email')
            ->havingRaw('events_created > 0')
            ->orderBy('total_revenue', 'desc')
            ->limit(10)
            ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'dateRange' => $startDate && $endDate ? ['start' => $startDate, 'end' => $endDate] : ['start' => null, 'end' => null],
                    
                    'overview' => [
                        'users' => [
                            'total' => (int) ($userData->total_users ?? 0),
                            'attendees' => (int) ($userData->total_attendees ?? 0),
                            'organizers' => (int) ($userData->total_organizers ?? 0),
                            'admins' => (int) ($userData->total_admins ?? 0),
                            'newToday' => (int) ($userData->new_users_today ?? 0),
                            'newThisWeek' => (int) ($userData->new_users_week ?? 0),
                            'newThisMonth' => (int) ($userData->new_users_month ?? 0),
                            'activeToday' => (int) ($userData->active_users_today ?? 0),
                            'activeThisWeek' => (int) ($userData->active_users_week ?? 0),
                            'activeThisMonth' => (int) ($userData->active_users_month ?? 0),
                        ],
                        'events' => [
                            'total' => (int) ($eventData->total_events ?? 0),
                            'published' => (int) ($eventData->published_events ?? 0),
                            'draft' => (int) ($eventData->draft_events ?? 0),
                            'cancelled' => (int) ($eventData->cancelled_events ?? 0),
                            'completed' => (int) ($eventData->completed_events ?? 0),
                            'newToday' => (int) ($eventData->new_events_today ?? 0),
                            'newThisWeek' => (int) ($eventData->new_events_week ?? 0),
                            'upcoming' => (int) ($eventData->upcoming_events ?? 0),
                            'past' => (int) ($eventData->past_events ?? 0),
                        ],
                        'engagement' => [
                            'totalEventViews' => (int) ($engagementData->total_event_views ?? 0),
                            'totalBookings' => (int) ($engagementData->total_bookings ?? 0),
                            'totalRevenue' => (float) ($engagementData->total_revenue ?? 0),
                            'avgRevenuePerEvent' => (float) ($engagementData->avg_revenue_per_event ?? 0),
                            'conversionRate' => round($conversionRate, 2),
                        ],
                    ],
                    
                    'revenue' => [
                        'trend' => $revenueTrend->map(fn($item) => [
                            'date' => $item->date,
                            'revenue' => (float) $item->revenue,
                        ]),
                        'byCategory' => $revenueByCategory->map(fn($item) => [
                            'category' => $item->category_name,
                            'revenue' => (float) $item->revenue,
                            'bookings' => (int) $item->bookings,
                        ]),
                        'byLocation' => $revenueByLocation->map(fn($item) => [
                            'city' => $item->location_city,
                            'state' => $item->location_state,
                            'revenue' => (float) $item->revenue,
                            'bookings' => (int) $item->bookings,
                            'eventCount' => (int) $item->event_count,
                        ]),
                        'topEarningEvents' => $topEarningEvents->map(fn($item) => [
                            'id' => $item->id,
                            'title' => $item->title,
                            'startDate' => $item->start_date,
                            'city' => $item->location_city,
                            'revenue' => (float) $item->revenue,
                            'bookings' => (int) $item->bookings,
                        ]),
                    ],
                    
                    'users' => [
                        'growthTrend' => $userGrowth->map(fn($item) => [
                            'month' => $item->month,
                            'newUsers' => (int) $item->new_users,
                        ]),
                        'distribution' => $userDistribution->map(fn($item) => [
                            'role' => $item->role,
                            'count' => (int) $item->count,
                        ]),
                        'activityTrend' => $userActivityTrend->map(fn($item) => [
                            'date' => $item->date,
                            'activeUsers' => (int) $item->active_users,
                        ]),
                        'geography' => $userGeography->map(fn($item) => [
                            'country' => $item->country,
                            'state' => $item->state,
                            'userCount' => (int) $item->user_count,
                        ]),
                    ],
                    
                    'events' => [
                        'mostViewed' => $mostViewedEvents->map(fn($item) => [
                            'id' => $item->id,
                            'title' => $item->title,
                            'startDate' => $item->start_date,
                            'city' => $item->location_city,
                            'views' => (int) ($item->total_views ?? 0),
                            'sales' => (int) ($item->total_ticket_sales ?? 0),
                            'revenue' => (float) ($item->total_revenue ?? 0),
                        ]),
                        'mostBooked' => $mostBookedEvents->map(fn($item) => [
                            'id' => $item->id,
                            'title' => $item->title,
                            'startDate' => $item->start_date,
                            'city' => $item->location_city,
                            'bookings' => (int) $item->bookings,
                            'revenue' => (float) $item->revenue,
                        ]),
                        'byCategory' => $categoryPopularity->map(fn($item) => [
                            'category' => $item->category_name,
                            'eventCount' => (int) $item->event_count,
                            'totalViews' => (int) $item->total_views,
                            'bookings' => (int) $item->bookings,
                        ]),
                        'createdTrend' => $eventsCreatedTrend->map(fn($item) => [
                            'month' => $item->month,
                            'eventsCreated' => (int) $item->events_created,
                        ]),
                        'statusDistribution' => $eventStatusDistribution->map(fn($item) => [
                            'status' => $item->status,
                            'count' => (int) $item->count,
                        ]),
                    ],
                    
                    'engagement' => [
                        'bookingsTrend' => $bookingsTrend->map(fn($item) => [
                            'date' => $item->date,
                            'bookings' => (int) $item->bookings,
                            'ticketsSold' => (int) $item->tickets_sold,
                            'revenue' => (float) $item->revenue,
                        ]),
                        'avgBookingValue' => [
                            'average' => (float) ($avgBookingValue->avg_value ?? 0),
                            'min' => (float) ($avgBookingValue->min_value ?? 0),
                            'max' => (float) ($avgBookingValue->max_value ?? 0),
                        ],
                    ],
                    
                    'geography' => [
                        'eventsByLocation' => $eventsByLocation->map(fn($item) => [
                            'city' => $item->location_city,
                            'state' => $item->location_state,
                            'country' => $item->location_country,
                            'eventCount' => (int) $item->event_count,
                        ]),
                        'usersByLocation' => $usersByLocation->map(fn($item) => [
                            'country' => $item->country,
                            'state' => $item->state,
                            'userCount' => (int) $item->user_count,
                        ]),
                    ],
                    
                    'conversion' => [
                        'funnel' => [
                            'totalViews' => (int) $views,
                            'ticketViews' => (int) $ticketViews,
                            'purchases' => (int) $purchases,
                            'viewToTicketViewRate' => round($viewToTicketViewRate, 2),
                            'ticketViewToPurchaseRate' => round($ticketViewToPurchaseRate, 2),
                            'overallConversionRate' => round($overallConversionRate, 2),
                        ],
                        'topEvents' => $topConversionEvents->map(fn($item) => [
                            'id' => $item->id,
                            'title' => $item->title,
                            'views' => (int) $item->total_views,
                            'bookings' => (int) $item->bookings,
                            'conversionRate' => round((float) $item->conversion_rate, 2),
                            'revenue' => (float) $item->revenue,
                        ]),
                        'byCategory' => $categoryConversion->map(fn($item) => [
                            'category' => $item->category_name,
                            'views' => (int) $item->total_views,
                            'bookings' => (int) $item->bookings,
                            'conversionRate' => round((float) $item->conversion_rate, 2),
                        ]),
                    ],
                    
                    'comparison' => [
                        'periodOverPeriod' => $periodComparison,
                        'organizerPerformance' => $organizerPerformance->map(fn($item) => [
                            'id' => $item->id,
                            'name' => $item->name,
                            'email' => $item->email,
                            'eventsCreated' => (int) $item->events_created,
                            'totalBookings' => (int) $item->total_bookings,
                            'totalRevenue' => (float) $item->total_revenue,
                        ]),
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get admin analytics error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get analytics',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
