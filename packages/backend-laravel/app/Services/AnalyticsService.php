<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Models\Event;
use App\Models\Bookmark;

/**
 * Analytics Service
 * 
 * Event and user analytics tracking
 * 
 * @package App\Services
 */
class AnalyticsService
{
    /**
     * Track event view
     */
    public function trackEventView(string $eventId, ?string $userId = null, array $metadata = []): void
    {
        try {
            $this->trackEvent([
                'eventId' => $eventId,
                'userId' => $userId,
                'eventType' => 'view',
                'metadata' => $metadata,
            ]);
        } catch (\Exception $e) {
            Log::error('Error tracking event view: ' . $e->getMessage());
        }
    }

    /**
     * Track ticket view
     */
    public function trackTicketView(string $eventId, string $ticketId, ?string $userId = null): void
    {
        try {
            $this->trackEvent([
                'eventId' => $eventId,
                'userId' => $userId,
                'eventType' => 'ticket_view',
                'metadata' => ['ticket_id' => $ticketId],
            ]);
        } catch (\Exception $e) {
            Log::error('Error tracking ticket view: ' . $e->getMessage());
        }
    }

    /**
     * Track purchase
     */
    public function trackPurchase(
        string $eventId,
        string $purchaseId,
        float $amount,
        string $userId,
        array $metadata = []
    ): void {
        try {
            $this->trackEvent([
                'eventId' => $eventId,
                'userId' => $userId,
                'eventType' => 'purchase',
                'metadata' => array_merge([
                    'purchase_id' => $purchaseId,
                    'amount' => $amount,
                ], $metadata),
            ]);
        } catch (\Exception $e) {
            Log::error('Error tracking purchase: ' . $e->getMessage());
        }
    }

    /**
     * Track share
     */
    public function trackShare(string $eventId, string $userId, string $platform): void
    {
        try {
            $this->trackEvent([
                'eventId' => $eventId,
                'userId' => $userId,
                'eventType' => 'share',
                'metadata' => ['platform' => $platform],
            ]);
        } catch (\Exception $e) {
            Log::error('Error tracking share: ' . $e->getMessage());
        }
    }

    /**
     * Track bookmark
     */
    public function trackBookmark(string $eventId, string $userId, string $action): void
    {
        try {
            $this->trackEvent([
                'eventId' => $eventId,
                'userId' => $userId,
                'eventType' => 'bookmark',
                'metadata' => ['action' => $action],
            ]);
        } catch (\Exception $e) {
            Log::error('Error tracking bookmark: ' . $e->getMessage());
        }
    }

    /**
     * Track chat message
     */
    public function trackChatMessage(string $eventId, string $userId): void
    {
        try {
            $this->trackEvent([
                'eventId' => $eventId,
                'userId' => $userId,
                'eventType' => 'chat_message',
            ]);
        } catch (\Exception $e) {
            Log::error('Error tracking chat message: ' . $e->getMessage());
        }
    }

    /**
     * Track refund
     */
    public function trackRefund(string $eventId, string $purchaseId, float $amount, string $userId): void
    {
        try {
            $this->trackEvent([
                'eventId' => $eventId,
                'userId' => $userId,
                'eventType' => 'refund',
                'metadata' => [
                    'purchase_id' => $purchaseId,
                    'amount' => $amount,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Error tracking refund: ' . $e->getMessage());
        }
    }

    /**
     * Track an analytics event
     */
    protected function trackEvent(array $data): void
    {
        try {
            DB::table('event_analytics_events')->insert([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'event_id' => $data['eventId'],
                'user_id' => $data['userId'] ?? null,
                'event_type' => $data['eventType'],
                'metadata' => $data['metadata'] ? json_encode($data['metadata']) : null,
                'created_at' => now(),
            ]);

            // Update real-time counters in events table
            $this->updateEventCounters($data['eventId'], $data['eventType']);
        } catch (\Exception $e) {
            Log::error('Error tracking analytics event: ' . $e->getMessage());
        }
    }

    /**
     * Update real-time counters in events table
     */
    protected function updateEventCounters(string $eventId, string $eventType): void
    {
        try {
            switch ($eventType) {
                case 'view':
                    DB::table('events')
                        ->where('id', $eventId)
                        ->increment('total_views');
                    break;
                case 'purchase':
                    DB::table('events')
                        ->where('id', $eventId)
                        ->increment('total_ticket_sales');
                    break;
            }
        } catch (\Exception $e) {
            Log::error('Error updating event counters: ' . $e->getMessage());
        }
    }

    /**
     * Update event revenue
     */
    public function updateEventRevenue(string $eventId, float $amount): void
    {
        try {
            DB::table('events')
                ->where('id', $eventId)
                ->increment('total_revenue', $amount);
        } catch (\Exception $e) {
            Log::error('Error updating event revenue: ' . $e->getMessage());
        }
    }

    /**
     * Get event analytics for a date range
     */
    public function getEventAnalytics(string $eventId, \DateTime $startDate, \DateTime $endDate): array
    {
        try {
            $analytics = DB::table('event_analytics')
                ->where('event_id', $eventId)
                ->whereBetween('date', [
                    $startDate->format('Y-m-d'),
                    $endDate->format('Y-m-d'),
                ])
                ->orderBy('date', 'asc')
                ->get();

            return $analytics->toArray();
        } catch (\Exception $e) {
            Log::error('Error getting event analytics: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Get real-time statistics for an event
     */
    public function getRealTimeStats(string $eventId): array
    {
        try {
            $today = now()->startOfDay();

            $todayStats = DB::table('event_analytics_events')
                ->where('event_id', $eventId)
                ->where('created_at', '>=', $today)
                ->selectRaw('
                    COUNT(*) as total_events,
                    COUNT(DISTINCT user_id) as unique_users,
                    SUM(CASE WHEN event_type = "view" THEN 1 ELSE 0 END) as views,
                    SUM(CASE WHEN event_type = "ticket_view" THEN 1 ELSE 0 END) as ticket_views,
                    SUM(CASE WHEN event_type = "purchase" THEN 1 ELSE 0 END) as purchases,
                    SUM(CASE WHEN event_type = "share" THEN 1 ELSE 0 END) as shares,
                    SUM(CASE WHEN event_type = "chat_message" THEN 1 ELSE 0 END) as chat_messages
                ')
                ->first();

            // Get actual current bookmark count from event_bookmarks table
            $bookmarks = Bookmark::where('event_id', $eventId)->count();

            // Get aggregated revenue from today's purchases
            $revenueStats = DB::table('event_analytics_events')
                ->where('event_id', $eventId)
                ->where('event_type', 'purchase')
                ->where('created_at', '>=', $today)
                ->selectRaw('
                    COALESCE(SUM(CAST(JSON_EXTRACT(metadata, "$.amount") AS DECIMAL(10, 2))), 0) as revenue
                ')
                ->first();

            return [
                'total_events' => (int) ($todayStats->total_events ?? 0),
                'unique_users' => (int) ($todayStats->unique_users ?? 0),
                'views' => (int) ($todayStats->views ?? 0),
                'ticket_views' => (int) ($todayStats->ticket_views ?? 0),
                'purchases' => (int) ($todayStats->purchases ?? 0),
                'shares' => (int) ($todayStats->shares ?? 0),
                'chat_messages' => (int) ($todayStats->chat_messages ?? 0),
                'bookmarks' => (int) $bookmarks,
                'revenue' => (float) ($revenueStats->revenue ?? 0),
            ];
        } catch (\Exception $e) {
            Log::error('Error getting real-time stats: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Get traffic sources for an event
     */
    public function getTrafficSources(string $eventId, \DateTime $startDate, \DateTime $endDate): array
    {
        try {
            $sources = DB::table('event_traffic_sources')
                ->where('event_id', $eventId)
                ->whereBetween('date', [
                    $startDate->format('Y-m-d'),
                    $endDate->format('Y-m-d'),
                ])
                ->selectRaw('
                    source_type,
                    source_name,
                    SUM(views) as total_views,
                    SUM(conversions) as total_conversions,
                    SUM(revenue) as total_revenue
                ')
                ->groupBy('source_type', 'source_name')
                ->orderBy('total_views', 'desc')
                ->get();

            return $sources->toArray();
        } catch (\Exception $e) {
            Log::error('Error getting traffic sources: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Get trend data for a specific metric
     */
    public function getEventTrends(
        string $eventId,
        string $metric,
        string $period,
        \DateTime $startDate,
        \DateTime $endDate
    ): array {
        try {
            $dateFormat = match ($period) {
                'daily' => '%Y-%m-%d',
                'weekly' => '%Y-%u',
                'monthly' => '%Y-%m',
                default => '%Y-%m-%d',
            };

            $groupBy = match ($period) {
                'daily' => 'DATE(date)',
                'weekly' => 'YEARWEEK(date)',
                'monthly' => 'DATE_FORMAT(date, "%Y-%m")',
                default => 'DATE(date)',
            };

            $trends = DB::table('event_analytics')
                ->where('event_id', $eventId)
                ->whereBetween('date', [
                    $startDate->format('Y-m-d'),
                    $endDate->format('Y-m-d'),
                ])
                ->selectRaw("
                    {$groupBy} as period,
                    SUM({$metric}) as value
                ")
                ->groupByRaw($groupBy)
                ->orderBy('period', 'asc')
                ->get();

            return $trends->toArray();
        } catch (\Exception $e) {
            Log::error('Error getting event trends: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Track traffic source
     */
    public function trackTrafficSource(array $data): void
    {
        try {
            $dateStr = $data['date']->format('Y-m-d');
            
            // Check if record exists
            $existing = DB::table('event_traffic_sources')
                ->where('event_id', $data['eventId'])
                ->where('source_type', $data['sourceType'])
                ->where('source_name', $data['sourceName'] ?? null)
                ->where('date', $dateStr)
                ->first();

            if ($existing) {
                // Update existing record
                DB::table('event_traffic_sources')
                    ->where('id', $existing->id)
                    ->update([
                        'views' => DB::raw('views + 1'),
                        'updated_at' => now(),
                    ]);
            } else {
                // Insert new record
                DB::table('event_traffic_sources')->insert([
                    'id' => \Illuminate\Support\Str::uuid()->toString(),
                    'event_id' => $data['eventId'],
                    'source_type' => $data['sourceType'],
                    'source_name' => $data['sourceName'] ?? null,
                    'views' => 1,
                    'date' => $dateStr,
                    'created_at' => now(),
                ]);
            }
        } catch (\Exception $e) {
            Log::error('Error tracking traffic source: ' . $e->getMessage());
        }
    }
}
