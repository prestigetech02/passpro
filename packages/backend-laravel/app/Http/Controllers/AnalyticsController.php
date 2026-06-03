<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use App\Services\AnalyticsService;
use App\Models\Event;

class AnalyticsController extends Controller
{
    protected $analyticsService;

    public function __construct(AnalyticsService $analyticsService)
    {
        $this->analyticsService = $analyticsService;
    }

    /**
     * Get event analytics
     * @route   GET /api/v1/analytics/events/:eventId
     * @access  Private (Organizer only - must own the event)
     */
    public function getEventAnalyticsData(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Verify user owns the event
            $event = Event::find($eventId);
            if (!$event || ($event->organizer_id !== $user->id && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to view analytics for this event',
                ], 403);
            }

            // Parse date range from query params
            $startDate = $request->query('startDate')
                ? new \DateTime($request->query('startDate'))
                : new \DateTime('-30 days');
            $endDate = $request->query('endDate')
                ? new \DateTime($request->query('endDate'))
                : new \DateTime();

            // Validate dates
            if (!$startDate || !$endDate) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid date format. Use YYYY-MM-DD',
                ], 400);
            }

            $analytics = $this->analyticsService->getEventAnalytics($eventId, $startDate, $endDate);

            return response()->json([
                'success' => true,
                'data' => $analytics,
                'count' => count($analytics),
                'dateRange' => [
                    'start' => $startDate->format('Y-m-d'),
                    'end' => $endDate->format('Y-m-d'),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get event analytics',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get real-time statistics for an event
     * @route   GET /api/v1/analytics/events/:eventId/realtime
     * @access  Private (Organizer only)
     */
    public function getEventRealTimeStats(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Verify user owns the event
            $event = Event::find($eventId);
            if (!$event || ($event->organizer_id !== $user->id && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to view analytics for this event',
                ], 403);
            }

            $stats = $this->analyticsService->getRealTimeStats($eventId);

            return response()->json([
                'success' => true,
                'data' => $stats,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get real-time statistics',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get traffic sources for an event
     * @route   GET /api/v1/analytics/events/:eventId/traffic-sources
     * @access  Private (Organizer only)
     */
    public function getEventTrafficSources(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Verify user owns the event
            $event = Event::find($eventId);
            if (!$event || ($event->organizer_id !== $user->id && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to view analytics for this event',
                ], 403);
            }

            // Parse date range from query params
            $startDate = $request->query('startDate')
                ? new \DateTime($request->query('startDate'))
                : new \DateTime('-30 days');
            $endDate = $request->query('endDate')
                ? new \DateTime($request->query('endDate'))
                : new \DateTime();

            // Validate dates
            if (!$startDate || !$endDate) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid date format. Use YYYY-MM-DD',
                ], 400);
            }

            $trafficSources = $this->analyticsService->getTrafficSources($eventId, $startDate, $endDate);

            return response()->json([
                'success' => true,
                'data' => $trafficSources,
                'count' => count($trafficSources),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get traffic sources',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get trend data for a specific metric
     * @route   GET /api/v1/analytics/events/:eventId/trends
     * @access  Private (Organizer only)
     */
    public function getEventTrendsData(Request $request, string $eventId): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Verify user owns the event
            $event = Event::find($eventId);
            if (!$event || ($event->organizer_id !== $user->id && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to view analytics for this event',
                ], 403);
            }

            $metric = $request->query('metric');
            $period = $request->query('period', 'daily');

            // Validate metric
            $validMetrics = ['views', 'unique_views', 'ticket_views', 'ticket_sales', 'revenue', 'shares', 'bookmarks', 'chat_messages'];
            if (!$metric || !in_array($metric, $validMetrics)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid metric. Must be one of: ' . implode(', ', $validMetrics),
                ], 400);
            }

            // Validate period
            $validPeriods = ['daily', 'weekly', 'monthly'];
            if (!in_array($period, $validPeriods)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid period. Must be one of: ' . implode(', ', $validPeriods),
                ], 400);
            }

            // Parse date range from query params
            $startDate = $request->query('startDate')
                ? new \DateTime($request->query('startDate'))
                : new \DateTime('-30 days');
            $endDate = $request->query('endDate')
                ? new \DateTime($request->query('endDate'))
                : new \DateTime();

            // Validate dates
            if (!$startDate || !$endDate) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid date format. Use YYYY-MM-DD',
                ], 400);
            }

            $trends = $this->analyticsService->getEventTrends($eventId, $metric, $period, $startDate, $endDate);

            return response()->json([
                'success' => true,
                'data' => $trends,
                'metric' => $metric,
                'period' => $period,
                'dateRange' => [
                    'start' => $startDate->format('Y-m-d'),
                    'end' => $endDate->format('Y-m-d'),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get event trends',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Export analytics data
     * @route   GET /api/v1/analytics/events/:eventId/export
     * @access  Private (Organizer only)
     */
    public function exportEventAnalytics(Request $request, string $eventId): JsonResponse|\Symfony\Component\HttpFoundation\StreamedResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Verify user owns the event
            $event = Event::find($eventId);
            if (!$event || ($event->organizer_id !== $user->id && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to export analytics for this event',
                ], 403);
            }

            $format = $request->query('format', 'json');

            // Parse date range
            $startDate = $request->query('startDate')
                ? new \DateTime($request->query('startDate'))
                : new \DateTime('-30 days');
            $endDate = $request->query('endDate')
                ? new \DateTime($request->query('endDate'))
                : new \DateTime();

            if (!$startDate || !$endDate) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid date format. Use YYYY-MM-DD',
                ], 400);
            }

            $analytics = $this->analyticsService->getEventAnalytics($eventId, $startDate, $endDate);

            if ($format === 'csv') {
                // Convert to CSV
                $csvHeaders = ['Date', 'Views', 'Unique Views', 'Ticket Views', 'Ticket Sales', 'Revenue', 'Refunds', 'Refund Amount', 'Shares', 'Bookmarks', 'Chat Messages'];
                $csvRows = array_map(function ($row) {
                    return [
                        $row->date ?? '',
                        $row->views ?? 0,
                        $row->unique_views ?? 0,
                        $row->ticket_views ?? 0,
                        $row->ticket_sales ?? 0,
                        $row->revenue ?? 0,
                        $row->refunds ?? 0,
                        $row->refund_amount ?? 0,
                        $row->shares ?? 0,
                        $row->bookmarks ?? 0,
                        $row->chat_messages ?? 0,
                    ];
                }, $analytics);

                $csvContent = implode(',', $csvHeaders) . "\n";
                foreach ($csvRows as $row) {
                    $csvContent .= implode(',', $row) . "\n";
                }

                return response()->streamDownload(function () use ($csvContent) {
                    echo $csvContent;
                }, "event-analytics-{$eventId}-" . time() . '.csv', [
                    'Content-Type' => 'text/csv',
                ]);
            } else {
                // Return JSON
                return response()->json([
                    'success' => true,
                    'data' => $analytics,
                    'count' => count($analytics),
                    'dateRange' => [
                        'start' => $startDate->format('Y-m-d'),
                        'end' => $endDate->format('Y-m-d'),
                    ],
                ]);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to export analytics',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
