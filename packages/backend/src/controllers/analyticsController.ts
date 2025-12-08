import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import {
  getEventAnalytics,
  getRealTimeStats,
  getTrafficSources,
  getEventTrends,
} from '../services/analyticsService';
import { EventModel } from '../models/Event';

/**
 * Get event analytics
 * @route   GET /api/v1/analytics/events/:eventId
 * @access  Private (Organizer only - must own the event)
 */
export const getEventAnalyticsData = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Verify user owns the event
    const belongsToOrganizer = await EventModel.belongsToOrganizer(eventId, userId);
    if (!belongsToOrganizer) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view analytics for this event',
      });
    }

    // Parse date range from query params
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default: 30 days ago
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date(); // Default: today

    // Validate dates
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Use YYYY-MM-DD',
      });
    }

    const analytics = await getEventAnalytics(eventId, startDate, endDate);

    res.json({
      success: true,
      data: analytics,
      count: analytics.length,
      dateRange: {
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0],
      },
    });
  } catch (error: any) {
    console.error('Get event analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get event analytics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get real-time statistics for an event
 * @route   GET /api/v1/analytics/events/:eventId/realtime
 * @access  Private (Organizer only)
 */
export const getEventRealTimeStats = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Verify user owns the event
    const belongsToOrganizer = await EventModel.belongsToOrganizer(eventId, userId);
    if (!belongsToOrganizer) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view analytics for this event',
      });
    }

    const stats = await getRealTimeStats(eventId);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    console.error('Get real-time stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get real-time statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get traffic sources for an event
 * @route   GET /api/v1/analytics/events/:eventId/traffic-sources
 * @access  Private (Organizer only)
 */
export const getEventTrafficSources = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Verify user owns the event
    const belongsToOrganizer = await EventModel.belongsToOrganizer(eventId, userId);
    if (!belongsToOrganizer) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view analytics for this event',
      });
    }

    // Parse date range from query params
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default: 30 days ago
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date(); // Default: today

    // Validate dates
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Use YYYY-MM-DD',
      });
    }

    const trafficSources = await getTrafficSources(eventId, startDate, endDate);

    res.json({
      success: true,
      data: trafficSources,
      count: trafficSources.length,
    });
  } catch (error: any) {
    console.error('Get traffic sources error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get traffic sources',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get trend data for a specific metric
 * @route   GET /api/v1/analytics/events/:eventId/trends
 * @access  Private (Organizer only)
 */
export const getEventTrendsData = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;
    const { metric, period } = req.query;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Verify user owns the event
    const belongsToOrganizer = await EventModel.belongsToOrganizer(eventId, userId);
    if (!belongsToOrganizer) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view analytics for this event',
      });
    }

    // Validate metric
    const validMetrics = ['views', 'unique_views', 'ticket_views', 'ticket_sales', 'revenue', 'shares', 'bookmarks', 'chat_messages'];
    if (!metric || !validMetrics.includes(metric as string)) {
      return res.status(400).json({
        success: false,
        message: `Invalid metric. Must be one of: ${validMetrics.join(', ')}`,
      });
    }

    // Validate period
    const validPeriods = ['daily', 'weekly', 'monthly'];
    const analyticsPeriod = (period as string) || 'daily';
    if (!validPeriods.includes(analyticsPeriod)) {
      return res.status(400).json({
        success: false,
        message: `Invalid period. Must be one of: ${validPeriods.join(', ')}`,
      });
    }

    // Parse date range from query params
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default: 30 days ago
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date(); // Default: today

    // Validate dates
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Use YYYY-MM-DD',
      });
    }

    const trends = await getEventTrends(
      eventId,
      metric as string,
      analyticsPeriod as 'daily' | 'weekly' | 'monthly',
      startDate,
      endDate
    );

    res.json({
      success: true,
      data: trends,
      metric,
      period: analyticsPeriod,
      dateRange: {
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0],
      },
    });
  } catch (error: any) {
    console.error('Get event trends error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get event trends',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Export analytics data
 * @route   GET /api/v1/analytics/events/:eventId/export
 * @access  Private (Organizer only)
 */
export const exportEventAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const { format } = req.query;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Verify user owns the event
    const belongsToOrganizer = await EventModel.belongsToOrganizer(eventId, userId);
    if (!belongsToOrganizer) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to export analytics for this event',
      });
    }

    // Parse date range
    const startDate = req.query.startDate
      ? new Date(req.query.startDate as string)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = req.query.endDate
      ? new Date(req.query.endDate as string)
      : new Date();

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Use YYYY-MM-DD',
      });
    }

    const analytics = await getEventAnalytics(eventId, startDate, endDate);
    const exportFormat = (format as string) || 'json';

    if (exportFormat === 'csv') {
      // Convert to CSV
      const csvHeaders = ['Date', 'Views', 'Unique Views', 'Ticket Views', 'Ticket Sales', 'Revenue', 'Refunds', 'Refund Amount', 'Shares', 'Bookmarks', 'Chat Messages'];
      const csvRows = analytics.map((row: any) => [
        row.date,
        row.views,
        row.unique_views,
        row.ticket_views,
        row.ticket_sales,
        row.revenue,
        row.refunds,
        row.refund_amount,
        row.shares,
        row.bookmarks,
        row.chat_messages,
      ]);

      const csvContent = [
        csvHeaders.join(','),
        ...csvRows.map((row: any[]) => row.join(',')),
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="event-analytics-${eventId}-${Date.now()}.csv"`);
      res.send(csvContent);
    } else {
      // Return JSON
      res.json({
        success: true,
        data: analytics,
        count: analytics.length,
        dateRange: {
          start: startDate.toISOString().split('T')[0],
          end: endDate.toISOString().split('T')[0],
        },
      });
    }
  } catch (error: any) {
    console.error('Export analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export analytics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};


