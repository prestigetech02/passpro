import pool from '../config/database';
import { PointsTransactionModel } from './PointsTransaction';

export interface UserPoints {
  user_id: string;
  points: number;
  level: number;
  lifetime_points: number;
  points_expiring_soon: number;
  last_updated: Date;
  updated_at: Date;
}

export class PointsModel {
  /**
   * Get user points
   */
  static async findByUserId(userId: string): Promise<UserPoints | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM user_points WHERE user_id = ?`,
      [userId]
    );
    const points = rows as UserPoints[];
    return points.length > 0 ? points[0] : null;
  }

  /**
   * Create or initialize user points
   */
  static async createOrInitialize(userId: string): Promise<UserPoints> {
    const existing = await this.findByUserId(userId);
    if (existing) {
      return existing;
    }

    await pool.execute(
      `INSERT INTO user_points (user_id, points, level, lifetime_points, points_expiring_soon)
       VALUES (?, 0, 1, 0, 0)`,
      [userId]
    );
    return this.findByUserId(userId) as Promise<UserPoints>;
  }

  /**
   * Update user points balance
   */
  static async updatePoints(
    userId: string,
    pointsDelta: number,
    updateLifetime: boolean = false
  ): Promise<UserPoints> {
    // Ensure user points record exists
    await this.createOrInitialize(userId);

    if (updateLifetime && pointsDelta > 0) {
      // Update both current points and lifetime points
      await pool.execute(
        `UPDATE user_points 
         SET points = points + ?, 
             lifetime_points = lifetime_points + ?,
             last_updated = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [pointsDelta, pointsDelta, userId]
      );
    } else {
      // Update only current points
      await pool.execute(
        `UPDATE user_points 
         SET points = points + ?, 
             last_updated = CURRENT_TIMESTAMP
         WHERE user_id = ?`,
        [pointsDelta, userId]
      );
    }

    return this.findByUserId(userId) as Promise<UserPoints>;
  }

  /**
   * Set user points to a specific value
   */
  static async setPoints(userId: string, points: number): Promise<UserPoints> {
    await this.createOrInitialize(userId);
    await pool.execute(
      `UPDATE user_points 
       SET points = ?, last_updated = CURRENT_TIMESTAMP
       WHERE user_id = ?`,
      [points, userId]
    );
    return this.findByUserId(userId) as Promise<UserPoints>;
  }

  /**
   * Update expiring points count
   */
  static async updateExpiringPoints(
    userId: string,
    expiringCount: number
  ): Promise<void> {
    await this.createOrInitialize(userId);
    await pool.execute(
      `UPDATE user_points 
       SET points_expiring_soon = ?
       WHERE user_id = ?`,
      [expiringCount, userId]
    );
  }

  /**
   * Calculate lifetime points from transactions
   */
  static async calculateLifetimePoints(userId: string): Promise<number> {
    const [rows] = await pool.execute(
      `SELECT COALESCE(SUM(points), 0) as total 
       FROM points_transactions 
       WHERE user_id = ? AND transaction_type = 'earned'`,
      [userId]
    );
    const result = rows as any[];
    return result[0]?.total || 0;
  }

  /**
   * Get points leaderboard
   */
  static async getLeaderboard(limit: number = 10): Promise<UserPoints[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM user_points 
       ORDER BY points DESC, lifetime_points DESC 
       LIMIT ?`,
      [limit]
    );
    return rows as UserPoints[];
  }
}

