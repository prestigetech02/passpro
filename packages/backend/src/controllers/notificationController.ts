import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';

/**
 * Get all notifications for authenticated user
 * @route GET /api/v1/notifications
 */
export const getNotifications = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { read, type, limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT 
        id,
        user_id,
        type,
        title,
        message,
        data,
        \`read\`,
        created_at,
        updated_at
      FROM notifications
      WHERE user_id = ?
    `;
    const params: any[] = [req.user.id];

    // Filter by read status
    if (read !== undefined) {
      query += ` AND \`read\` = ?`;
      params.push(read === 'true' ? 1 : 0);
    }

    // Filter by type
    if (type) {
      query += ` AND type = ?`;
      params.push(type);
    }

    // Order by created_at DESC (newest first)
    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [notifications] = await pool.execute(query, params);

    // Parse JSON data field
    const notificationsArray = (notifications as any[]).map((notification) => {
      if (notification.data && typeof notification.data === 'string') {
        try {
          notification.data = JSON.parse(notification.data);
        } catch (e) {
          notification.data = {};
        }
      }
      return {
        ...notification,
        read: Boolean(notification.read),
      };
    });

    // Get unread count
    const [unreadCountResult] = await pool.execute(
      `SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND \`read\` = false`,
      [req.user.id]
    );
    const unreadCount = (unreadCountResult as any[])[0]?.count || 0;

    res.json({
      success: true,
      data: {
        notifications: notificationsArray,
        unreadCount: Number(unreadCount),
        total: notificationsArray.length,
      },
    });
  } catch (error: any) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get notifications',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Mark notification as read
 * @route PUT /api/v1/notifications/:id/read
 */
export const markNotificationAsRead = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { id } = req.params;

    // Verify notification belongs to user
    const [notifications] = await pool.execute(
      `SELECT id FROM notifications WHERE id = ? AND user_id = ?`,
      [id, req.user.id]
    );

    if ((notifications as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    // Update notification
    await pool.execute(
      `UPDATE notifications SET \`read\` = true, updated_at = NOW() WHERE id = ? AND user_id = ?`,
      [id, req.user.id]
    );

    res.json({
      success: true,
      message: 'Notification marked as read',
    });
  } catch (error: any) {
    console.error('Mark notification as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark notification as read',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Mark all notifications as read
 * @route PUT /api/v1/notifications/read-all
 */
export const markAllNotificationsAsRead = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Update all notifications for user
    await pool.execute(
      `UPDATE notifications SET \`read\` = true, updated_at = NOW() WHERE user_id = ? AND \`read\` = false`,
      [req.user.id]
    );

    res.json({
      success: true,
      message: 'All notifications marked as read',
    });
  } catch (error: any) {
    console.error('Mark all notifications as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark all notifications as read',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Delete notification
 * @route DELETE /api/v1/notifications/:id
 */
export const deleteNotification = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { id } = req.params;

    // Verify notification belongs to user
    const [notifications] = await pool.execute(
      `SELECT id FROM notifications WHERE id = ? AND user_id = ?`,
      [id, req.user.id]
    );

    if ((notifications as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    // Delete notification
    await pool.execute(`DELETE FROM notifications WHERE id = ? AND user_id = ?`, [id, req.user.id]);

    res.json({
      success: true,
      message: 'Notification deleted',
    });
  } catch (error: any) {
    console.error('Delete notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete notification',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get unread notification count
 * @route GET /api/v1/notifications/unread-count
 */
export const getUnreadCount = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const [result] = await pool.execute(
      `SELECT COUNT(*) as count FROM notifications WHERE user_id = ? AND \`read\` = false`,
      [req.user.id]
    );

    const count = (result as any[])[0]?.count || 0;

    res.json({
      success: true,
      data: {
        unreadCount: Number(count),
      },
    });
  } catch (error: any) {
    console.error('Get unread count error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get unread count',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

