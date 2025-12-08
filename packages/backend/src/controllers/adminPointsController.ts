import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';
import { PointsService } from '../services/pointsService';
import { v4 as uuidv4 } from 'uuid';

/**
 * Get all points transactions with filters (Admin only)
 * @route GET /api/v1/admin/points/transactions
 */
export const getAllPointsTransactions = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const {
      transactionType,
      sourceType,
      userId,
      search,
      startDate,
      endDate,
      limit = 50,
      offset = 0,
    } = req.query;

    let query = `
      SELECT 
        pt.*,
        u.id as user_id,
        u.name as user_name,
        u.email as user_email,
        u.avatar as user_avatar,
        up.points as user_current_balance
      FROM points_transactions pt
      LEFT JOIN users u ON pt.user_id = u.id
      LEFT JOIN user_points up ON pt.user_id = up.user_id
      WHERE 1=1
    `;

    const params: any[] = [];

    if (transactionType) {
      query += ` AND pt.transaction_type = ?`;
      params.push(transactionType);
    }

    if (sourceType) {
      query += ` AND pt.source_type = ?`;
      params.push(sourceType);
    }

    if (userId) {
      query += ` AND pt.user_id = ?`;
      params.push(userId);
    }

    if (startDate) {
      query += ` AND DATE(pt.created_at) >= ?`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND DATE(pt.created_at) <= ?`;
      params.push(endDate);
    }

    if (search) {
      query += ` AND (
        u.name LIKE ? OR 
        u.email LIKE ? OR 
        pt.description LIKE ? OR
        pt.source_type LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    query += ` ORDER BY pt.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [transactions] = await pool.execute(query, params);

    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total
      FROM points_transactions pt
      LEFT JOIN users u ON pt.user_id = u.id
      WHERE 1=1
    `;
    const countParams: any[] = [];

    if (transactionType) {
      countQuery += ` AND pt.transaction_type = ?`;
      countParams.push(transactionType);
    }

    if (sourceType) {
      countQuery += ` AND pt.source_type = ?`;
      countParams.push(sourceType);
    }

    if (userId) {
      countQuery += ` AND pt.user_id = ?`;
      countParams.push(userId);
    }

    if (startDate) {
      countQuery += ` AND DATE(pt.created_at) >= ?`;
      countParams.push(startDate);
    }

    if (endDate) {
      countQuery += ` AND DATE(pt.created_at) <= ?`;
      countParams.push(endDate);
    }

    if (search) {
      countQuery += ` AND (
        u.name LIKE ? OR 
        u.email LIKE ? OR 
        pt.description LIKE ? OR
        pt.source_type LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = (countResult as any[])[0]?.total || 0;

    res.json({
      success: true,
      data: transactions,
      total,
      limit: parseInt(limit as string, 10),
      offset: parseInt(offset as string, 10),
    });
  } catch (error: any) {
    console.error('Get all points transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get points transactions',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get points statistics (Admin only)
 * @route GET /api/v1/admin/points/stats
 */
export const getPointsStats = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { startDate, endDate } = req.query;

    let dateFilter = '';
    const params: any[] = [];

    if (startDate && endDate) {
      dateFilter = `AND DATE(pt.created_at) BETWEEN ? AND ?`;
      params.push(startDate, endDate);
    }

    // Total points in system
    const [totalPoints] = await pool.execute(
      `SELECT COALESCE(SUM(points), 0) as total FROM user_points`
    );

    // Total users with points
    const [usersWithPoints] = await pool.execute(
      `SELECT COUNT(*) as total FROM user_points WHERE points > 0`
    );

    // Points by transaction type
    const [pointsByType] = await pool.execute(
      `SELECT 
        transaction_type,
        COUNT(*) as count,
        SUM(CASE WHEN points > 0 THEN points ELSE 0 END) as total_earned,
        SUM(CASE WHEN points < 0 THEN ABS(points) ELSE 0 END) as total_spent
      FROM points_transactions pt
      WHERE 1=1 ${dateFilter || ''}
      GROUP BY transaction_type`,
      dateFilter ? params : []
    );

    // Points by source type
    const [pointsBySource] = await pool.execute(
      `SELECT 
        source_type,
        COUNT(*) as count,
        SUM(CASE WHEN points > 0 THEN points ELSE 0 END) as total_earned
      FROM points_transactions pt
      WHERE transaction_type = 'earned' ${dateFilter || ''}
      GROUP BY source_type
      ORDER BY total_earned DESC
      LIMIT 10`,
      dateFilter ? params : []
    );

    // Recent transactions (last 7 days)
    const [recentTransactions] = await pool.execute(
      `SELECT 
        DATE(created_at) as date,
        COUNT(*) as count,
        SUM(CASE WHEN points > 0 THEN points ELSE 0 END) as earned,
        SUM(CASE WHEN points < 0 THEN ABS(points) ELSE 0 END) as spent
      FROM points_transactions
      WHERE DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
      GROUP BY DATE(created_at)
      ORDER BY date DESC`
    );

    // Expiring points (next 30 days)
    const [expiringPoints] = await pool.execute(
      `SELECT 
        COUNT(*) as transactions_count,
        SUM(points) as total_points
      FROM points_transactions pt
      WHERE pt.expires_at IS NOT NULL
      AND pt.expires_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 30 DAY)
      AND pt.transaction_type = 'earned'
      AND pt.points > 0`
    );

    // Top users by points
    const [topUsers] = await pool.execute(
      `SELECT 
        up.user_id,
        u.name as user_name,
        u.email as user_email,
        up.points as balance,
        COALESCE(up.lifetime_points, 0) as lifetime_points
      FROM user_points up
      LEFT JOIN users u ON up.user_id = u.id
      ORDER BY up.points DESC
      LIMIT 10`
    );

    res.json({
      success: true,
      data: {
        totalPoints: (totalPoints as any[])[0]?.total || 0,
        usersWithPoints: (usersWithPoints as any[])[0]?.total || 0,
        pointsByType: pointsByType as any[],
        pointsBySource: pointsBySource as any[],
        recentTransactions: recentTransactions as any[],
        expiringPoints: (expiringPoints as any[])[0] || {},
        topUsers: topUsers as any[],
      },
    });
  } catch (error: any) {
    console.error('Get points stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get points statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Manually award points to a user (Admin only)
 * @route POST /api/v1/admin/points/award
 */
export const awardPoints = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { userId, points, description, expiresInMonths } = req.body;

    if (!userId || !points || points <= 0) {
      return res.status(400).json({
        success: false,
        message: 'User ID and positive points amount are required',
      });
    }

    // Verify user exists
    const [users] = await pool.execute('SELECT id FROM users WHERE id = ?', [userId]);
    if ((users as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Award points using the service
    const result = await PointsService.awardPoints({
      userId,
      points,
      sourceType: 'admin_adjustment',
      sourceId: req.user.id, // Admin user ID
      description: description || `Admin awarded ${points} points`,
      expiresInMonths: expiresInMonths || 24, // Default 24 months
    });

    res.json({
      success: true,
      message: 'Points awarded successfully',
      data: result,
    });
  } catch (error: any) {
    console.error('Award points error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to award points',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Manually deduct points from a user (Admin only)
 * @route POST /api/v1/admin/points/deduct
 */
export const deductPoints = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { userId, points, description } = req.body;

    if (!userId || !points || points <= 0) {
      return res.status(400).json({
        success: false,
        message: 'User ID and positive points amount are required',
      });
    }

    // Verify user exists and has enough points
    const [userPoints] = await pool.execute(
      'SELECT balance FROM user_points WHERE user_id = ?',
      [userId]
    );

    const balance = (userPoints as any[])[0]?.balance || 0;
    if (balance < points) {
      return res.status(400).json({
        success: false,
        message: `User has insufficient points. Current balance: ${balance}`,
      });
    }

    // Create a transaction record manually for admin deduction
    const { PointsTransactionModel } = await import('../models/PointsTransaction');
    const { PointsModel } = await import('../models/Points');
    
    // Create transaction record
    const transaction = await PointsTransactionModel.create({
      user_id: userId,
      points: -points, // Negative for deduction
      transaction_type: 'spent',
      source_type: 'admin_adjustment',
      source_id: req.user.id, // Admin user ID
      description: description || `Admin deducted ${points} points`,
    });

    // Update user points balance
    const updatedPoints = await PointsModel.updatePoints(
      userId,
      -points, // Negative delta
      false // Don't update lifetime points
    );

    const result = {
      success: true,
      newBalance: updatedPoints.points,
      transactionId: transaction.id,
    };

    res.json({
      success: true,
      message: 'Points deducted successfully',
      data: result,
    });
  } catch (error: any) {
    console.error('Deduct points error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to deduct points',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user points details (Admin only)
 * @route GET /api/v1/admin/points/users/:userId
 */
export const getUserPointsDetails = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { userId } = req.params;

    // Get user points balance
    const [userPoints] = await pool.execute(
      `SELECT * FROM user_points WHERE user_id = ?`,
      [userId]
    );

    // Get user details
    const [users] = await pool.execute(
      `SELECT id, name, email, avatar FROM users WHERE id = ?`,
      [userId]
    );

    if ((users as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Get recent transactions
    const [transactions] = await pool.execute(
      `SELECT * FROM points_transactions 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT 20`,
      [userId]
    );

    res.json({
      success: true,
      data: {
        user: (users as any[])[0],
        points: (userPoints as any[])[0] || { balance: 0, lifetime_points: 0 },
        recentTransactions: transactions as any[],
      },
    });
  } catch (error: any) {
    console.error('Get user points details error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user points details',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

