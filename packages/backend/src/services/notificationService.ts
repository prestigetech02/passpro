import pool from '../config/database';
import { sendNotification, sendMulticastNotification, sendTopicNotification } from './fcmService';
import { NOTIFICATION_TYPES } from '@passpro/shared';
import { v4 as uuidv4 } from 'uuid';

/**
 * Save notification to database
 */
const saveNotification = async (
  userId: string,
  type: string,
  title: string,
  message: string,
  data?: Record<string, any>
): Promise<string | null> => {
  try {
    const notificationId = uuidv4();
    const [result] = await pool.execute(
      `INSERT INTO notifications (id, user_id, type, title, message, data, \`read\`, created_at)
       VALUES (?, ?, ?, ?, ?, ?, false, NOW())`,
      [notificationId, userId, type, title, message, JSON.stringify(data || {})]
    );

    return notificationId;
  } catch (error) {
    console.error('Error saving notification:', error);
    return null;
  }
};

/**
 * Send notification to user
 */
export const sendUserNotification = async (
  userId: string,
  type: string,
  title: string,
  message: string,
  data?: Record<string, any>
): Promise<boolean> => {
  try {
    // Get user's FCM token
    const [users] = await pool.execute(
      'SELECT fcm_token FROM users WHERE id = ? AND fcm_token IS NOT NULL',
      [userId]
    );

    const userArray = users as any[];
    if (!userArray || userArray.length === 0 || !userArray[0].fcm_token) {
      // Save notification even if no FCM token (for in-app notifications)
      await saveNotification(userId, type, title, message, data);
      return false;
    }

    const fcmToken = userArray[0].fcm_token;

    // Send push notification
    const sent = await sendNotification(fcmToken, title, message, {
      type,
      ...data,
    });

    // Save notification to database
    await saveNotification(userId, type, title, message, data);

    return sent;
  } catch (error) {
    console.error('Error sending user notification:', error);
    return false;
  }
};

/**
 * Send notification to multiple users
 */
export const sendBulkNotification = async (
  userIds: string[],
  type: string,
  title: string,
  message: string,
  data?: Record<string, any>
): Promise<{ successCount: number; failureCount: number }> => {
  try {
    if (userIds.length === 0) {
      return { successCount: 0, failureCount: 0 };
    }

    // Get FCM tokens for users
    const placeholders = userIds.map(() => '?').join(',');
    const [users] = await pool.execute(
      `SELECT id, fcm_token FROM users 
       WHERE id IN (${placeholders}) AND fcm_token IS NOT NULL`,
      userIds
    );

    const userArray = users as any[];
    const fcmTokens = userArray
      .map((user) => user.fcm_token)
      .filter((token) => token);

    if (fcmTokens.length === 0) {
      // Save notifications even if no FCM tokens
      for (const userId of userIds) {
        await saveNotification(userId, type, title, message, data);
      }
      return { successCount: 0, failureCount: userIds.length };
    }

    // Send multicast notification
    const result = await sendMulticastNotification(fcmTokens, title, message, {
      type,
      ...data,
    });

    // Save notifications to database for all users
    for (const userId of userIds) {
      await saveNotification(userId, type, title, message, data);
    }

    return result;
  } catch (error) {
    console.error('Error sending bulk notification:', error);
    return { successCount: 0, failureCount: userIds.length };
  }
};

/**
 * Send event notification to all attendees
 */
export const sendEventNotification = async (
  eventId: string,
  type: string,
  title: string,
  message: string,
  data?: Record<string, any>
): Promise<{ successCount: number; failureCount: number }> => {
  try {
    // Get all users who purchased tickets for this event
    const [purchases] = await pool.execute(
      `SELECT DISTINCT user_id FROM ticket_purchases 
       WHERE event_id = ? AND status = 'paid'`,
      [eventId]
    );

    const purchaseArray = purchases as any[];
    const userIds = purchaseArray.map((p) => p.user_id);

    if (userIds.length === 0) {
      return { successCount: 0, failureCount: 0 };
    }

    return sendBulkNotification(userIds, type, title, message, {
      eventId,
      ...data,
    });
  } catch (error) {
    console.error('Error sending event notification:', error);
    return { successCount: 0, failureCount: 0 };
  }
};

/**
 * Send notification to event chat room subscribers
 */
export const sendChatNotification = async (
  chatRoomId: string,
  senderName: string,
  message: string
): Promise<boolean> => {
  try {
    // Get chat room topic
    const topic = `chat_${chatRoomId}`;
    
    return await sendTopicNotification(
      topic,
      `New message from ${senderName}`,
      message,
      {
        type: NOTIFICATION_TYPES.NEW_MESSAGE,
        chatRoomId,
      }
    );
  } catch (error) {
    console.error('Error sending chat notification:', error);
    return false;
  }
};

