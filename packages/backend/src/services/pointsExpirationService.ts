import { PointsTransactionModel } from '../models/PointsTransaction';
import { PointsModel } from '../models/Points';
import { sendUserNotification } from './notificationService';
import { NOTIFICATION_TYPES } from '@passpro/shared';
import pool from '../config/database';

/**
 * Service for handling points expiration
 */
export class PointsExpirationService {
  /**
   * Expire points based on inactivity (6 months)
   * Points expire if user hasn't earned any new points in 6 months
   */
  static async expireInactivePoints(): Promise<{
    expiredCount: number;
    usersAffected: number;
  }> {
    try {
      // Find users with points that haven't earned new points in 6 months
      const [users] = await pool.execute(
        `SELECT DISTINCT user_id 
         FROM points_transactions pt
         INNER JOIN user_points up ON pt.user_id = up.user_id
         WHERE pt.transaction_type = 'earned'
         AND pt.created_at < DATE_SUB(NOW(), INTERVAL 6 MONTH)
         AND pt.user_id NOT IN (
           SELECT DISTINCT user_id 
           FROM points_transactions 
           WHERE transaction_type = 'earned' 
           AND created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
         )
         AND up.points > 0`
      );

      const userArray = users as any[];
      let totalExpired = 0;
      let usersAffected = 0;

      for (const user of userArray) {
        const userId = user.user_id;

        // Get all earned points transactions older than 6 months
        const [oldTransactions] = await pool.execute(
          `SELECT id, points, created_at 
           FROM points_transactions 
           WHERE user_id = ? 
           AND transaction_type = 'earned'
           AND created_at < DATE_SUB(NOW(), INTERVAL 6 MONTH)
           AND id NOT IN (
             SELECT id FROM points_transactions 
             WHERE transaction_type = 'expired' 
             AND source_id IS NOT NULL
           )`,
          [userId]
        );

        const transactions = oldTransactions as any[];
        let expiredPoints = 0;

        for (const transaction of transactions) {
          // Check if this transaction hasn't already been expired
          const [existingExpired] = await pool.execute(
            `SELECT id FROM points_transactions 
             WHERE transaction_type = 'expired' 
             AND source_id = ?`,
            [transaction.id]
          );

          if ((existingExpired as any[]).length === 0) {
            // Create expiration transaction
            await PointsTransactionModel.create({
              user_id: userId,
              points: -transaction.points,
              transaction_type: 'expired',
              source_type: 'inactivity',
              source_id: transaction.id,
              description: `Points expired due to inactivity (6 months)`,
            });

            expiredPoints += transaction.points;
          }
        }

        if (expiredPoints > 0) {
          // Update user points balance
          await PointsModel.updatePoints(userId, -expiredPoints, false);
          totalExpired += expiredPoints;
          usersAffected++;
        }
      }

      return {
        expiredCount: totalExpired,
        usersAffected,
      };
    } catch (error) {
      console.error('Error expiring inactive points:', error);
      return { expiredCount: 0, usersAffected: 0 };
    }
  }

  /**
   * Expire purchase points after 24 months
   */
  static async expirePurchasePoints(): Promise<{
    expiredCount: number;
    usersAffected: number;
  }> {
    try {
      // Find purchase points transactions older than 24 months
      const [transactions] = await pool.execute(
        `SELECT pt.id, pt.user_id, pt.points, pt.created_at
         FROM points_transactions pt
         WHERE pt.transaction_type = 'earned'
         AND pt.source_type = 'ticket_purchase'
         AND pt.created_at < DATE_SUB(NOW(), INTERVAL 24 MONTH)
         AND pt.id NOT IN (
           SELECT source_id FROM points_transactions 
           WHERE transaction_type = 'expired' 
           AND source_id IS NOT NULL
         )`
      );

      const transactionArray = transactions as any[];
      let totalExpired = 0;
      const affectedUsers = new Set<string>();

      for (const transaction of transactionArray) {
        // Create expiration transaction
        await PointsTransactionModel.create({
          user_id: transaction.user_id,
          points: -transaction.points,
          transaction_type: 'expired',
          source_type: 'purchase_expiration',
          source_id: transaction.id,
          description: `Purchase points expired after 24 months`,
        });

        // Update user points balance
        await PointsModel.updatePoints(transaction.user_id, -transaction.points, false);
        totalExpired += transaction.points;
        affectedUsers.add(transaction.user_id);
      }

      return {
        expiredCount: totalExpired,
        usersAffected: affectedUsers.size,
      };
    } catch (error) {
      console.error('Error expiring purchase points:', error);
      return { expiredCount: 0, usersAffected: 0 };
    }
  }

  /**
   * Send notifications for points expiring in 30 days
   */
  static async notifyExpiringPoints(): Promise<{
    notificationsSent: number;
  }> {
    try {
      // Find users with points expiring in the next 30 days
      const [users] = await pool.execute(
        `SELECT DISTINCT pt.user_id, SUM(pt.points) as expiring_points
         FROM points_transactions pt
         INNER JOIN user_points up ON pt.user_id = up.user_id
         WHERE pt.transaction_type = 'earned'
         AND pt.expires_at IS NOT NULL
         AND pt.expires_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 30 DAY)
         AND pt.id NOT IN (
           SELECT source_id FROM points_transactions 
           WHERE transaction_type = 'expired' 
           AND source_id IS NOT NULL
         )
         GROUP BY pt.user_id`
      );

      const userArray = users as any[];
      let notificationsSent = 0;

      for (const user of userArray) {
        const userId = user.user_id;
        const expiringPoints = user.expiring_points;

        // Check if we've already sent a notification for this user in the last 7 days
        const [recentNotification] = await pool.execute(
          `SELECT id FROM notifications 
           WHERE user_id = ? 
           AND type = 'POINTS_EXPIRING'
           AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)`,
          [userId]
        );

        if ((recentNotification as any[]).length === 0) {
          await sendUserNotification(
            userId,
            'POINTS_EXPIRING',
            '⚠️ Points Expiring Soon!',
            `You have ${expiringPoints} PassPoints expiring in the next 30 days. Use them before they expire!`,
            {
              expiringPoints,
              daysUntilExpiration: 30,
            }
          );
          notificationsSent++;
        }
      }

      return { notificationsSent };
    } catch (error) {
      console.error('Error sending expiring points notifications:', error);
      return { notificationsSent: 0 };
    }
  }

  /**
   * Run all expiration checks (to be called by cron job)
   */
  static async runExpirationChecks(): Promise<{
    inactiveExpired: number;
    purchaseExpired: number;
    notificationsSent: number;
  }> {
    const inactiveResult = await this.expireInactivePoints();
    const purchaseResult = await this.expirePurchasePoints();
    const notificationResult = await this.notifyExpiringPoints();

    return {
      inactiveExpired: inactiveResult.expiredCount,
      purchaseExpired: purchaseResult.expiredCount,
      notificationsSent: notificationResult.notificationsSent,
    };
  }
}

