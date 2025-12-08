import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export enum AnalyticsEventType {
  VIEW = 'view',
  TICKET_VIEW = 'ticket_view',
  PURCHASE = 'purchase',
  SHARE = 'share',
  BOOKMARK = 'bookmark',
  CHAT_MESSAGE = 'chat_message',
  REFUND = 'refund',
}

export enum TrafficSourceType {
  DIRECT = 'direct',
  SEARCH = 'search',
  SOCIAL = 'social',
  REFERRAL = 'referral',
  EMAIL = 'email',
  SMS = 'sms',
  INFLUENCER = 'influencer',
  OTHER = 'other',
}

interface AnalyticsEvent {
  eventId: string;
  userId?: string;
  eventType: AnalyticsEventType;
  metadata?: Record<string, any>;
}

interface TrafficSource {
  eventId: string;
  sourceType: TrafficSourceType;
  sourceName?: string;
  date: Date;
}

/**
 * Track an analytics event
 */
export const trackEvent = async (data: AnalyticsEvent): Promise<void> => {
  try {
    const id = uuidv4();
    await pool.execute(
      `INSERT INTO event_analytics_events (id, event_id, user_id, event_type, metadata, created_at)
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        id,
        data.eventId,
        data.userId || null,
        data.eventType,
        data.metadata ? JSON.stringify(data.metadata) : null,
      ]
    );

    // Update real-time counters in events table
    await updateEventCounters(data.eventId, data.eventType);
  } catch (error) {
    console.error('Error tracking analytics event:', error);
    // Don't throw - analytics should not break the main flow
  }
};

/**
 * Track event view
 */
export const trackEventView = async (
  eventId: string,
  userId?: string,
  metadata?: Record<string, any>
): Promise<void> => {
  await trackEvent({
    eventId,
    userId,
    eventType: AnalyticsEventType.VIEW,
    metadata,
  });
};

/**
 * Track ticket view
 */
export const trackTicketView = async (
  eventId: string,
  ticketId: string,
  userId?: string
): Promise<void> => {
  await trackEvent({
    eventId,
    userId,
    eventType: AnalyticsEventType.TICKET_VIEW,
    metadata: { ticket_id: ticketId },
  });
};

/**
 * Track purchase
 */
export const trackPurchase = async (
  eventId: string,
  purchaseId: string,
  amount: number,
  userId: string,
  metadata?: Record<string, any>
): Promise<void> => {
  await trackEvent({
    eventId,
    userId,
    eventType: AnalyticsEventType.PURCHASE,
    metadata: {
      purchase_id: purchaseId,
      amount,
      ...metadata,
    },
  });
};

/**
 * Track share
 */
export const trackShare = async (
  eventId: string,
  userId: string,
  platform: string
): Promise<void> => {
  await trackEvent({
    eventId,
    userId,
    eventType: AnalyticsEventType.SHARE,
    metadata: { platform },
  });
};

/**
 * Track bookmark
 */
export const trackBookmark = async (
  eventId: string,
  userId: string,
  action: 'add' | 'remove'
): Promise<void> => {
  await trackEvent({
    eventId,
    userId,
    eventType: AnalyticsEventType.BOOKMARK,
    metadata: { action },
  });
};

/**
 * Track chat message
 */
export const trackChatMessage = async (
  eventId: string,
  userId: string
): Promise<void> => {
  await trackEvent({
    eventId,
    userId,
    eventType: AnalyticsEventType.CHAT_MESSAGE,
  });
};

/**
 * Track refund
 */
export const trackRefund = async (
  eventId: string,
  purchaseId: string,
  amount: number,
  userId: string
): Promise<void> => {
  await trackEvent({
    eventId,
    userId,
    eventType: AnalyticsEventType.REFUND,
    metadata: {
      purchase_id: purchaseId,
      amount,
    },
  });
};

/**
 * Track traffic source
 */
export const trackTrafficSource = async (data: TrafficSource): Promise<void> => {
  try {
    const dateStr = data.date.toISOString().split('T')[0];
    
    // Check if record exists
    const [existing] = await pool.execute(
      `SELECT id FROM event_traffic_sources 
       WHERE event_id = ? AND source_type = ? AND source_name = ? AND date = ?`,
      [data.eventId, data.sourceType, data.sourceName || null, dateStr]
    );

    const existingRecords = existing as any[];

    if (existingRecords.length > 0) {
      // Update existing record
      await pool.execute(
        `UPDATE event_traffic_sources 
         SET views = views + 1, updated_at = NOW()
         WHERE id = ?`,
        [existingRecords[0].id]
      );
    } else {
      // Insert new record
      const id = uuidv4();
      await pool.execute(
        `INSERT INTO event_traffic_sources (id, event_id, source_type, source_name, views, date, created_at)
         VALUES (?, ?, ?, ?, 1, ?, NOW())`,
        [id, data.eventId, data.sourceType, data.sourceName || null, dateStr]
      );
    }
  } catch (error) {
    console.error('Error tracking traffic source:', error);
  }
};

/**
 * Update real-time counters in events table
 */
const updateEventCounters = async (
  eventId: string,
  eventType: AnalyticsEventType
): Promise<void> => {
  try {
    switch (eventType) {
      case AnalyticsEventType.VIEW:
        await pool.execute(
          `UPDATE events SET total_views = total_views + 1 WHERE id = ?`,
          [eventId]
        );
        break;
      case AnalyticsEventType.PURCHASE:
        await pool.execute(
          `UPDATE events SET total_ticket_sales = total_ticket_sales + 1 WHERE id = ?`,
          [eventId]
        );
        break;
      // Note: Revenue is updated separately when purchase is confirmed
    }
  } catch (error) {
    console.error('Error updating event counters:', error);
  }
};

/**
 * Update event revenue
 */
export const updateEventRevenue = async (
  eventId: string,
  amount: number
): Promise<void> => {
  try {
    await pool.execute(
      `UPDATE events SET total_revenue = total_revenue + ? WHERE id = ?`,
      [amount, eventId]
    );
  } catch (error) {
    console.error('Error updating event revenue:', error);
  }
};

/**
 * Get event analytics for a date range
 */
export const getEventAnalytics = async (
  eventId: string,
  startDate: Date,
  endDate: Date
): Promise<any[]> => {
  try {
    const [rows] = await pool.execute(
      `SELECT * FROM event_analytics 
       WHERE event_id = ? AND date BETWEEN ? AND ?
       ORDER BY date ASC`,
      [eventId, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]
    );
    return rows as any[];
  } catch (error) {
    console.error('Error getting event analytics:', error);
    throw error;
  }
};

/**
 * Get real-time statistics for an event
 */
export const getRealTimeStats = async (eventId: string): Promise<any> => {
  try {
    // Get today's stats from analytics events
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const [todayStats] = await pool.execute(
      `SELECT 
        COUNT(*) as total_events,
        COUNT(DISTINCT user_id) as unique_users,
        SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END) as views,
        SUM(CASE WHEN event_type = 'ticket_view' THEN 1 ELSE 0 END) as ticket_views,
        SUM(CASE WHEN event_type = 'purchase' THEN 1 ELSE 0 END) as purchases,
        SUM(CASE WHEN event_type = 'share' THEN 1 ELSE 0 END) as shares,
        SUM(CASE WHEN event_type = 'chat_message' THEN 1 ELSE 0 END) as chat_messages
       FROM event_analytics_events
       WHERE event_id = ? AND created_at >= ?`,
      [eventId, today]
    );

    const stats = (todayStats as any[])[0] || {};

    // Get actual current bookmark count from event_bookmarks table
    const [bookmarkCount] = await pool.execute(
      `SELECT COUNT(*) as count FROM event_bookmarks WHERE event_id = ?`,
      [eventId]
    );
    const bookmarks = (bookmarkCount as any[])[0]?.count || 0;

    // Get aggregated revenue from today's purchases
    const [revenueStats] = await pool.execute(
      `SELECT 
        COALESCE(SUM(CAST(JSON_EXTRACT(metadata, '$.amount') AS DECIMAL(10, 2))), 0) as revenue
       FROM event_analytics_events
       WHERE event_id = ? AND event_type = 'purchase' AND created_at >= ?`,
      [eventId, today]
    );

    const revenue = (revenueStats as any[])[0]?.revenue || 0;

    return {
      ...stats,
      bookmarks: Number(bookmarks),
      revenue: Number(revenue),
    };
  } catch (error) {
    console.error('Error getting real-time stats:', error);
    throw error;
  }
};

/**
 * Get traffic sources for an event
 */
export const getTrafficSources = async (
  eventId: string,
  startDate: Date,
  endDate: Date
): Promise<any[]> => {
  try {
    const [rows] = await pool.execute(
      `SELECT 
        source_type,
        source_name,
        SUM(views) as total_views,
        SUM(conversions) as total_conversions,
        SUM(revenue) as total_revenue
       FROM event_traffic_sources
       WHERE event_id = ? AND date BETWEEN ? AND ?
       GROUP BY source_type, source_name
       ORDER BY total_views DESC`,
      [eventId, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]
    );
    return rows as any[];
  } catch (error) {
    console.error('Error getting traffic sources:', error);
    throw error;
  }
};

/**
 * Get trend data for a specific metric
 */
export const getEventTrends = async (
  eventId: string,
  metric: string,
  period: 'daily' | 'weekly' | 'monthly',
  startDate: Date,
  endDate: Date
): Promise<any[]> => {
  try {
    let dateFormat: string;
    let groupBy: string;

    switch (period) {
      case 'daily':
        dateFormat = '%Y-%m-%d';
        groupBy = 'DATE(date)';
        break;
      case 'weekly':
        dateFormat = '%Y-%u';
        groupBy = 'YEARWEEK(date)';
        break;
      case 'monthly':
        dateFormat = '%Y-%m';
        groupBy = 'DATE_FORMAT(date, "%Y-%m")';
        break;
      default:
        dateFormat = '%Y-%m-%d';
        groupBy = 'DATE(date)';
    }

    const [rows] = await pool.execute(
      `SELECT 
        ${groupBy} as period,
        SUM(${metric}) as value
       FROM event_analytics
       WHERE event_id = ? AND date BETWEEN ? AND ?
       GROUP BY ${groupBy}
       ORDER BY period ASC`,
      [eventId, startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]
    );
    return rows as any[];
  } catch (error) {
    console.error('Error getting event trends:', error);
    throw error;
  }
};

/**
 * Aggregate daily analytics from events table
 * This should be run daily via a cron job
 */
export const aggregateDailyAnalytics = async (date?: Date): Promise<void> => {
  try {
    const targetDate = date || new Date();
    targetDate.setHours(0, 0, 0, 0);
    const dateStr = targetDate.toISOString().split('T')[0];
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);

    // Get all events that had activity on this date
    const [events] = await pool.execute(
      `SELECT DISTINCT event_id FROM event_analytics_events
       WHERE DATE(created_at) = ?`,
      [dateStr]
    );

    const eventList = events as any[];

    for (const eventRow of eventList) {
      const eventId = eventRow.event_id;

      // Aggregate metrics for this event on this date
      const [metrics] = await pool.execute(
        `SELECT 
          COUNT(*) as total_events,
          COUNT(DISTINCT user_id) as unique_views,
          SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END) as views,
          SUM(CASE WHEN event_type = 'ticket_view' THEN 1 ELSE 0 END) as ticket_views,
          SUM(CASE WHEN event_type = 'purchase' THEN 1 ELSE 0 END) as ticket_sales,
          SUM(CASE WHEN event_type = 'share' THEN 1 ELSE 0 END) as shares,
          SUM(CASE WHEN event_type = 'bookmark' AND JSON_EXTRACT(metadata, '$.action') = 'add' THEN 1 ELSE 0 END) as bookmarks_added,
          SUM(CASE WHEN event_type = 'bookmark' AND JSON_EXTRACT(metadata, '$.action') = 'remove' THEN 1 ELSE 0 END) as bookmarks_removed,
          SUM(CASE WHEN event_type = 'chat_message' THEN 1 ELSE 0 END) as chat_messages,
          SUM(CASE WHEN event_type = 'refund' THEN 1 ELSE 0 END) as refunds,
          COALESCE(SUM(CASE WHEN event_type = 'purchase' THEN CAST(JSON_EXTRACT(metadata, '$.amount') AS DECIMAL(10, 2)) ELSE 0 END), 0) as revenue,
          COALESCE(SUM(CASE WHEN event_type = 'refund' THEN CAST(JSON_EXTRACT(metadata, '$.amount') AS DECIMAL(10, 2)) ELSE 0 END), 0) as refund_amount
         FROM event_analytics_events
         WHERE event_id = ? AND DATE(created_at) = ?`,
        [eventId, dateStr]
      );

      const metricData = (metrics as any[])[0] || {};

      // Get actual current bookmark count from event_bookmarks table
      const [bookmarkCount] = await pool.execute(
        `SELECT COUNT(*) as count FROM event_bookmarks WHERE event_id = ?`,
        [eventId]
      );
      const currentBookmarks = (bookmarkCount as any[])[0]?.count || 0;

      // Check if record exists
      const [existing] = await pool.execute(
        `SELECT id FROM event_analytics WHERE event_id = ? AND date = ?`,
        [eventId, dateStr]
      );

      const existingRecords = existing as any[];

      if (existingRecords.length > 0) {
        // Update existing record
        await pool.execute(
          `UPDATE event_analytics SET
           views = ?,
           unique_views = ?,
           ticket_views = ?,
           ticket_sales = ?,
           revenue = ?,
           refunds = ?,
           refund_amount = ?,
           shares = ?,
           bookmarks = ?,
           chat_messages = ?,
           updated_at = NOW()
           WHERE id = ?`,
          [
            metricData.views || 0,
            metricData.unique_views || 0,
            metricData.ticket_views || 0,
            metricData.ticket_sales || 0,
            metricData.revenue || 0,
            metricData.refunds || 0,
            metricData.refund_amount || 0,
            metricData.shares || 0,
            currentBookmarks, // Use actual current bookmark count
            metricData.chat_messages || 0,
            existingRecords[0].id,
          ]
        );
      } else {
        // Insert new record
        const id = uuidv4();
        await pool.execute(
          `INSERT INTO event_analytics (id, event_id, date, views, unique_views, ticket_views, ticket_sales, revenue, refunds, refund_amount, shares, bookmarks, chat_messages, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            id,
            eventId,
            dateStr,
            metricData.views || 0,
            metricData.unique_views || 0,
            metricData.ticket_views || 0,
            metricData.ticket_sales || 0,
            metricData.revenue || 0,
            metricData.refunds || 0,
            metricData.refund_amount || 0,
            metricData.shares || 0,
            currentBookmarks, // Use actual current bookmark count
            metricData.chat_messages || 0,
          ]
        );
      }
    }

    console.log(`✅ Aggregated analytics for ${eventList.length} events on ${dateStr}`);
  } catch (error) {
    console.error('Error aggregating daily analytics:', error);
    throw error;
  }
};

