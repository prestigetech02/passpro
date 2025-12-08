import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';
import { sendBulkNotification, sendEventNotification } from '../services/notificationService';
import { v4 as uuidv4 } from 'uuid';
import { NOTIFICATION_TYPES } from '@passpro/shared';

interface BroadcastRequest {
  title: string;
  message: string;
  broadcast_type: 'all_users' | 'organizers' | 'event_attendees' | 'all_event_attendees' | 'custom';
  target_event_id?: string;
  target_user_ids?: string[];
  notification_type?: string;
  data?: Record<string, any>;
}

/**
 * Send broadcast notification to all users
 * @route POST /api/v1/admin/notifications/broadcast/all-users
 */
export const broadcastToAllUsers = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { title, message, notification_type = 'admin_broadcast', data } = req.body;

    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    // Create broadcast record
    const broadcastId = uuidv4();
    await pool.execute(
      `INSERT INTO admin_broadcasts 
       (id, admin_id, title, message, broadcast_type, notification_type, data, status, created_at)
       VALUES (?, ?, ?, ?, 'all_users', ?, ?, 'sending', NOW())`,
      [broadcastId, req.user.id, title, message, notification_type, JSON.stringify(data || {})]
    );

    // Get all users with FCM tokens
    const [users] = await pool.execute(
      `SELECT id FROM users WHERE fcm_token IS NOT NULL AND fcm_token != ''`
    );
    const userArray = users as any[];
    const userIds = userArray.map((u) => u.id);

    // Send notifications
    const result = await sendBulkNotification(userIds, notification_type, title, message, {
      broadcastId,
      ...data,
    });

    // Update broadcast record
    await pool.execute(
      `UPDATE admin_broadcasts 
       SET status = ?, total_recipients = ?, success_count = ?, failure_count = ?, sent_at = NOW()
       WHERE id = ?`,
      ['completed', userIds.length, result.successCount, result.failureCount, broadcastId]
    );

    res.json({
      success: true,
      message: 'Broadcast sent successfully',
      data: {
        broadcastId,
        totalRecipients: userIds.length,
        successCount: result.successCount,
        failureCount: result.failureCount,
      },
    });
  } catch (error: any) {
    console.error('Broadcast to all users error:', error);
    
    // Update broadcast status to failed if broadcastId exists
    if (req.body.broadcastId) {
      await pool.execute(
        `UPDATE admin_broadcasts SET status = 'failed', sent_at = NOW() WHERE id = ?`,
        [req.body.broadcastId]
      );
    }
    
    res.status(500).json({ success: false, message: 'Failed to send broadcast', error: error.message });
  }
};

/**
 * Send broadcast notification to organizers only
 * @route POST /api/v1/admin/notifications/broadcast/organizers
 */
export const broadcastToOrganizers = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { title, message, notification_type = 'admin_broadcast', data } = req.body;

    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    // Create broadcast record
    const broadcastId = uuidv4();
    await pool.execute(
      `INSERT INTO admin_broadcasts 
       (id, admin_id, title, message, broadcast_type, notification_type, data, status, created_at)
       VALUES (?, ?, ?, ?, 'organizers', ?, ?, 'sending', NOW())`,
      [broadcastId, req.user.id, title, message, notification_type, JSON.stringify(data || {})]
    );

    // Get all organizers with FCM tokens
    const [users] = await pool.execute(
      `SELECT id FROM users 
       WHERE role = 'organizer' AND fcm_token IS NOT NULL AND fcm_token != ''`
    );
    const userArray = users as any[];
    const userIds = userArray.map((u) => u.id);

    // Send notifications
    const result = await sendBulkNotification(userIds, notification_type, title, message, {
      broadcastId,
      ...data,
    });

    // Update broadcast record
    await pool.execute(
      `UPDATE admin_broadcasts 
       SET status = ?, total_recipients = ?, success_count = ?, failure_count = ?, sent_at = NOW()
       WHERE id = ?`,
      ['completed', userIds.length, result.successCount, result.failureCount, broadcastId]
    );

    res.json({
      success: true,
      message: 'Broadcast sent to organizers successfully',
      data: {
        broadcastId,
        totalRecipients: userIds.length,
        successCount: result.successCount,
        failureCount: result.failureCount,
      },
    });
  } catch (error: any) {
    console.error('Broadcast to organizers error:', error);
    res.status(500).json({ success: false, message: 'Failed to send broadcast', error: error.message });
  }
};

/**
 * Send broadcast notification to event attendees
 * @route POST /api/v1/admin/notifications/broadcast/event-attendees
 */
export const broadcastToEventAttendees = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { title, message, event_id, event_ids, notification_type = 'admin_broadcast', data } = req.body;

    // Support both single event_id (backward compatibility) and array of event_ids
    const eventIds = event_ids && Array.isArray(event_ids) ? event_ids : (event_id ? [event_id] : []);

    if (!title || !message || eventIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Title, message, and at least one event_id are required' });
    }

    // Verify all events exist
    const placeholders = eventIds.map(() => '?').join(',');
    const [events] = await pool.execute(`SELECT id FROM events WHERE id IN (${placeholders})`, eventIds);
    const foundEventIds = (events as any[]).map((e) => e.id);
    const missingEvents = eventIds.filter((id) => !foundEventIds.includes(id));
    
    if (missingEvents.length > 0) {
      return res.status(404).json({ success: false, message: `Events not found: ${missingEvents.join(', ')}` });
    }

    // Create broadcast record
    const broadcastId = uuidv4();
    const primaryEventId = eventIds[0]; // Store first event ID for backward compatibility
    await pool.execute(
      `INSERT INTO admin_broadcasts 
       (id, admin_id, title, message, broadcast_type, target_event_id, notification_type, data, status, created_at)
       VALUES (?, ?, ?, ?, 'event_attendees', ?, ?, ?, 'sending', NOW())`,
      [broadcastId, req.user.id, title, message, primaryEventId, notification_type, JSON.stringify({ ...data, event_ids: eventIds })]
    );

    // Get all unique users who purchased tickets for any of the events
    const purchasePlaceholders = eventIds.map(() => '?').join(',');
    const [purchases] = await pool.execute(
      `SELECT DISTINCT user_id FROM ticket_purchases 
       WHERE event_id IN (${purchasePlaceholders}) AND status = 'paid' 
       AND user_id IN (SELECT id FROM users WHERE fcm_token IS NOT NULL AND fcm_token != '')`,
      eventIds
    );
    const userIds = (purchases as any[]).map((p) => p.user_id);

    // Send notifications to all event attendees
    const result = await sendBulkNotification(userIds, notification_type, title, message, {
      broadcastId,
      eventIds,
      ...data,
    });

    const totalRecipients = userIds.length;

    // Update broadcast record
    await pool.execute(
      `UPDATE admin_broadcasts 
       SET status = ?, total_recipients = ?, success_count = ?, failure_count = ?, sent_at = NOW()
       WHERE id = ?`,
      ['completed', totalRecipients, result.successCount, result.failureCount, broadcastId]
    );

    res.json({
      success: true,
      message: 'Broadcast sent to event attendees successfully',
      data: {
        broadcastId,
        totalRecipients,
        eventCount: eventIds.length,
        successCount: result.successCount,
        failureCount: result.failureCount,
      },
    });
  } catch (error: any) {
    console.error('Broadcast to event attendees error:', error);
    res.status(500).json({ success: false, message: 'Failed to send broadcast', error: error.message });
  }
};

/**
 * Send broadcast notification to all event attendees (all events)
 * @route POST /api/v1/admin/notifications/broadcast/all-event-attendees
 */
export const broadcastToAllEventAttendees = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { title, message, notification_type = 'admin_broadcast', data } = req.body;

    if (!title || !message) {
      return res.status(400).json({ success: false, message: 'Title and message are required' });
    }

    // Create broadcast record
    const broadcastId = uuidv4();
    await pool.execute(
      `INSERT INTO admin_broadcasts 
       (id, admin_id, title, message, broadcast_type, notification_type, data, status, created_at)
       VALUES (?, ?, ?, ?, 'all_event_attendees', ?, ?, 'sending', NOW())`,
      [broadcastId, req.user.id, title, message, notification_type, JSON.stringify(data || {})]
    );

    // Get all unique users who have purchased tickets
    const [purchases] = await pool.execute(
      `SELECT DISTINCT user_id FROM ticket_purchases 
       WHERE status = 'paid' AND user_id IN (
         SELECT id FROM users WHERE fcm_token IS NOT NULL AND fcm_token != ''
       )`
    );
    const purchaseArray = purchases as any[];
    const userIds = purchaseArray.map((p) => p.user_id);

    // Send notifications
    const result = await sendBulkNotification(userIds, notification_type, title, message, {
      broadcastId,
      ...data,
    });

    // Update broadcast record
    await pool.execute(
      `UPDATE admin_broadcasts 
       SET status = ?, total_recipients = ?, success_count = ?, failure_count = ?, sent_at = NOW()
       WHERE id = ?`,
      ['completed', userIds.length, result.successCount, result.failureCount, broadcastId]
    );

    res.json({
      success: true,
      message: 'Broadcast sent to all event attendees successfully',
      data: {
        broadcastId,
        totalRecipients: userIds.length,
        successCount: result.successCount,
        failureCount: result.failureCount,
      },
    });
  } catch (error: any) {
    console.error('Broadcast to all event attendees error:', error);
    res.status(500).json({ success: false, message: 'Failed to send broadcast', error: error.message });
  }
};

/**
 * Send broadcast notification to custom user list
 * @route POST /api/v1/admin/notifications/broadcast/custom
 */
export const broadcastToCustomUsers = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { title, message, user_ids, notification_type = 'admin_broadcast', data } = req.body;

    if (!title || !message || !user_ids || !Array.isArray(user_ids) || user_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Title, message, and user_ids array are required',
      });
    }

    // Create broadcast record
    const broadcastId = uuidv4();
    await pool.execute(
      `INSERT INTO admin_broadcasts 
       (id, admin_id, title, message, broadcast_type, target_user_ids, notification_type, data, status, created_at)
       VALUES (?, ?, ?, ?, 'custom', ?, ?, ?, 'sending', NOW())`,
      [
        broadcastId,
        req.user.id,
        title,
        message,
        JSON.stringify(user_ids),
        notification_type,
        JSON.stringify(data || {}),
      ]
    );

    // Send notifications
    const result = await sendBulkNotification(user_ids, notification_type, title, message, {
      broadcastId,
      ...data,
    });

    // Update broadcast record
    await pool.execute(
      `UPDATE admin_broadcasts 
       SET status = ?, total_recipients = ?, success_count = ?, failure_count = ?, sent_at = NOW()
       WHERE id = ?`,
      ['completed', user_ids.length, result.successCount, result.failureCount, broadcastId]
    );

    res.json({
      success: true,
      message: 'Broadcast sent to custom users successfully',
      data: {
        broadcastId,
        totalRecipients: user_ids.length,
        successCount: result.successCount,
        failureCount: result.failureCount,
      },
    });
  } catch (error: any) {
    console.error('Broadcast to custom users error:', error);
    res.status(500).json({ success: false, message: 'Failed to send broadcast', error: error.message });
  }
};

/**
 * Get all admin broadcasts (history)
 * @route GET /api/v1/admin/notifications/broadcasts
 */
export const getAllBroadcasts = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { status, broadcast_type, limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT 
        ab.*,
        u.name as admin_name,
        u.email as admin_email,
        e.title as event_title
      FROM admin_broadcasts ab
      LEFT JOIN users u ON ab.admin_id = u.id
      LEFT JOIN events e ON ab.target_event_id = e.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status) {
      query += ` AND ab.status = ?`;
      params.push(status);
    }

    if (broadcast_type) {
      query += ` AND ab.broadcast_type = ?`;
      params.push(broadcast_type);
    }

    query += ` ORDER BY ab.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [broadcasts] = await pool.execute(query, params);

    // Parse JSON fields
    const broadcastsArray = (broadcasts as any[]).map((broadcast) => {
      const parsed = {
        ...broadcast,
        data: broadcast.data ? JSON.parse(broadcast.data) : null,
        target_user_ids: broadcast.target_user_ids ? JSON.parse(broadcast.target_user_ids) : null,
      };
      return parsed;
    });

    // Get total count
    let countQuery = `SELECT COUNT(*) as count FROM admin_broadcasts WHERE 1=1`;
    const countParams: any[] = [];
    if (status) {
      countQuery += ` AND status = ?`;
      countParams.push(status);
    }
    if (broadcast_type) {
      countQuery += ` AND broadcast_type = ?`;
      countParams.push(broadcast_type);
    }
    const [countResult] = await pool.execute(countQuery, countParams);
    const total = (countResult as any[])[0]?.count || 0;

    res.json({
      success: true,
      data: broadcastsArray,
      pagination: {
        total,
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
      },
    });
  } catch (error: any) {
    console.error('Get all broadcasts error:', error);
    res.status(500).json({ success: false, message: 'Failed to get broadcasts', error: error.message });
  }
};

/**
 * Get all notifications (admin view)
 * @route GET /api/v1/admin/notifications/all
 */
export const getAllNotifications = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { user_id, type, read, limit = 100, offset = 0 } = req.query;

    let query = `
      SELECT 
        n.*,
        u.name as user_name,
        u.email as user_email,
        u.role as user_role
      FROM notifications n
      LEFT JOIN users u ON n.user_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (user_id) {
      query += ` AND n.user_id = ?`;
      params.push(user_id);
    }

    if (type) {
      query += ` AND n.type = ?`;
      params.push(type);
    }

    if (read !== undefined) {
      query += ` AND n.\`read\` = ?`;
      params.push(read === 'true' ? 1 : 0);
    }

    query += ` ORDER BY n.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [notifications] = await pool.execute(query, params);

    // Parse JSON data field
    const notificationsArray = (notifications as any[]).map((notification) => {
      const parsed = {
        ...notification,
        read: Boolean(notification.read),
        data: notification.data ? JSON.parse(notification.data) : null,
      };
      return parsed;
    });

    // Get total count
    let countQuery = `SELECT COUNT(*) as count FROM notifications WHERE 1=1`;
    const countParams: any[] = [];
    if (user_id) {
      countQuery += ` AND user_id = ?`;
      countParams.push(user_id);
    }
    if (type) {
      countQuery += ` AND type = ?`;
      countParams.push(type);
    }
    if (read !== undefined) {
      countQuery += ` AND \`read\` = ?`;
      countParams.push(read === 'true' ? 1 : 0);
    }
    const [countResult] = await pool.execute(countQuery, countParams);
    const total = (countResult as any[])[0]?.count || 0;

    res.json({
      success: true,
      data: notificationsArray,
      pagination: {
        total,
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
      },
    });
  } catch (error: any) {
    console.error('Get all notifications error:', error);
    res.status(500).json({ success: false, message: 'Failed to get notifications', error: error.message });
  }
};

/**
 * Get notification statistics
 * @route GET /api/v1/admin/notifications/stats
 */
export const getNotificationStats = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    // Get stats
    const [totalNotifications] = await pool.execute(`SELECT COUNT(*) as count FROM notifications`);
    const [unreadNotifications] = await pool.execute(
      `SELECT COUNT(*) as count FROM notifications WHERE \`read\` = false`
    );
    const [totalBroadcasts] = await pool.execute(`SELECT COUNT(*) as count FROM admin_broadcasts`);
    const [completedBroadcasts] = await pool.execute(
      `SELECT COUNT(*) as count FROM admin_broadcasts WHERE status = 'completed'`
    );
    const [totalBroadcastRecipients] = await pool.execute(
      `SELECT SUM(total_recipients) as total FROM admin_broadcasts WHERE status = 'completed'`
    );

    res.json({
      success: true,
      data: {
        totalNotifications: (totalNotifications as any[])[0]?.count || 0,
        unreadNotifications: (unreadNotifications as any[])[0]?.count || 0,
        totalBroadcasts: (totalBroadcasts as any[])[0]?.count || 0,
        completedBroadcasts: (completedBroadcasts as any[])[0]?.count || 0,
        totalBroadcastRecipients: (totalBroadcastRecipients as any[])[0]?.total || 0,
      },
    });
  } catch (error: any) {
    console.error('Get notification stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to get stats', error: error.message });
  }
};

