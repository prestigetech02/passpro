import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface PointsTransaction {
  id: string;
  user_id: string;
  points: number;
  transaction_type: 'earned' | 'spent' | 'expired' | 'refunded';
  source_type: string;
  source_id?: string;
  description?: string;
  expires_at?: Date;
  created_at: Date;
}

export interface CreateTransactionData {
  user_id: string;
  points: number;
  transaction_type: 'earned' | 'spent' | 'expired' | 'refunded';
  source_type: string;
  source_id?: string;
  description?: string;
  expires_at?: Date;
}

export class PointsTransactionModel {
  /**
   * Create a new points transaction
   */
  static async create(data: CreateTransactionData): Promise<PointsTransaction> {
    const id = uuidv4();
    await pool.execute(
      `INSERT INTO points_transactions 
       (id, user_id, points, transaction_type, source_type, source_id, description, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.points,
        data.transaction_type,
        data.source_type,
        data.source_id || null,
        data.description || null,
        data.expires_at || null,
      ]
    );
    return this.findById(id) as Promise<PointsTransaction>;
  }

  /**
   * Find transaction by ID
   */
  static async findById(id: string): Promise<PointsTransaction | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM points_transactions WHERE id = ?`,
      [id]
    );
    const transactions = rows as PointsTransaction[];
    return transactions.length > 0 ? transactions[0] : null;
  }

  /**
   * Get user's points transactions
   */
  static async findByUserId(
    userId: string,
    limit: number = 50,
    offset: number = 0,
    transactionType?: string
  ): Promise<PointsTransaction[]> {
    let query = `SELECT * FROM points_transactions WHERE user_id = ?`;
    const params: any[] = [userId];

    if (transactionType) {
      query += ` AND transaction_type = ?`;
      params.push(transactionType);
    }

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [rows] = await pool.execute(query, params);
    return rows as PointsTransaction[];
  }

  /**
   * Get transactions by source
   */
  static async findBySource(
    sourceType: string,
    sourceId: string
  ): Promise<PointsTransaction[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM points_transactions 
       WHERE source_type = ? AND source_id = ? 
       ORDER BY created_at DESC`,
      [sourceType, sourceId]
    );
    return rows as PointsTransaction[];
  }

  /**
   * Get expiring points for a user
   */
  static async findExpiringPoints(
    userId: string,
    days: number = 30
  ): Promise<PointsTransaction[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM points_transactions 
       WHERE user_id = ? 
       AND transaction_type = 'earned'
       AND expires_at IS NOT NULL
       AND expires_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL ? DAY)
       ORDER BY expires_at ASC`,
      [userId, days]
    );
    return rows as PointsTransaction[];
  }

  /**
   * Get total points earned by source type
   */
  static async getTotalPointsBySource(
    userId: string,
    sourceType: string
  ): Promise<number> {
    const [rows] = await pool.execute(
      `SELECT COALESCE(SUM(points), 0) as total 
       FROM points_transactions 
       WHERE user_id = ? AND source_type = ? AND transaction_type = 'earned'`,
      [userId, sourceType]
    );
    const result = rows as any[];
    return result[0]?.total || 0;
  }

  /**
   * Find transaction by source type and source ID
   */
  static async findBySourceIdAndType(
    sourceId: string,
    sourceType: string
  ): Promise<PointsTransaction | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM points_transactions 
       WHERE source_type = ? AND source_id = ? 
       LIMIT 1`,
      [sourceType, sourceId]
    );
    const transactions = rows as PointsTransaction[];
    return transactions.length > 0 ? transactions[0] : null;
  }
}

