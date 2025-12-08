import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';

/**
 * Get payment statistics and analytics
 * @route GET /api/v1/admin/payments/stats
 */
export const getPaymentStats = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { startDate, endDate } = req.query;
    
    // Default to last 30 days if no date range provided
    const start = startDate 
      ? new Date(startDate as string)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    // Format dates for SQL
    const startDateStr = start.toISOString().split('T')[0];
    const endDateStr = end.toISOString().split('T')[0];

    // Total revenue (all credit transactions)
    const [totalRevenue] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) as total FROM wallet_transactions
       WHERE type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [startDateStr, endDateStr]
    );

    // Revenue by transaction type
    const [revenueByType] = await pool.execute(
      `SELECT 
         transaction_type,
         COALESCE(SUM(amount), 0) as total,
         COUNT(*) as count
       FROM wallet_transactions
       WHERE type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?
       GROUP BY transaction_type`,
      [startDateStr, endDateStr]
    );

    // Total expenses (all debit transactions)
    const [totalExpenses] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) as total FROM wallet_transactions
       WHERE type = 'debit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [startDateStr, endDateStr]
    );

    // Commission revenue (platform income from ticket sales)
    const [commissionRevenue] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count
       FROM wallet_transactions
       WHERE transaction_type = 'commission' AND type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [startDateStr, endDateStr]
    );

    // Ticket sales revenue (total ticket purchases)
    const [ticketSalesRevenue] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count
       FROM wallet_transactions
       WHERE transaction_type = 'ticket_purchase' AND type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [startDateStr, endDateStr]
    );

    // Promotion revenue (featured events)
    const [promotionRevenue] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count
       FROM wallet_transactions
       WHERE transaction_type = 'featured_event' AND type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [startDateStr, endDateStr]
    );

    // Subscription revenue
    const [subscriptionRevenue] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count
       FROM wallet_transactions
       WHERE transaction_type = 'subscription' AND type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [startDateStr, endDateStr]
    );

    // SMS campaign revenue
    const [smsRevenue] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count
       FROM wallet_transactions
       WHERE transaction_type = 'sms_campaign' AND type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [startDateStr, endDateStr]
    );

    // Airtime/Data revenue
    const [airtimeDataRevenue] = await pool.execute(
      `SELECT COALESCE(SUM(amount), 0) as total, COUNT(*) as count
       FROM wallet_transactions
       WHERE transaction_type IN ('airtime_purchase', 'data_purchase') 
       AND type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?`,
      [startDateStr, endDateStr]
    );

    // Daily revenue trend
    const [dailyRevenue] = await pool.execute(
      `SELECT 
         DATE(created_at) as date,
         COALESCE(SUM(amount), 0) as revenue
       FROM wallet_transactions
       WHERE type = 'credit' AND status = 'completed'
       AND DATE(created_at) BETWEEN ? AND ?
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      [startDateStr, endDateStr]
    );

    // Transaction count by status
    const [transactionsByStatus] = await pool.execute(
      `SELECT 
         status,
         COUNT(*) as count,
         COALESCE(SUM(amount), 0) as total
       FROM wallet_transactions
       WHERE DATE(created_at) BETWEEN ? AND ?
       GROUP BY status`,
      [startDateStr, endDateStr]
    );

    res.json({
      success: true,
      data: {
        dateRange: {
          start: startDateStr,
          end: endDateStr,
        },
        summary: {
          totalRevenue: parseFloat((totalRevenue as any[])[0]?.total || 0),
          totalExpenses: parseFloat((totalExpenses as any[])[0]?.total || 0),
          netRevenue: parseFloat((totalRevenue as any[])[0]?.total || 0) - parseFloat((totalExpenses as any[])[0]?.total || 0),
        },
        revenueStreams: {
          commission: {
            total: parseFloat((commissionRevenue as any[])[0]?.total || 0),
            count: (commissionRevenue as any[])[0]?.count || 0,
          },
          ticketSales: {
            total: parseFloat((ticketSalesRevenue as any[])[0]?.total || 0),
            count: (ticketSalesRevenue as any[])[0]?.count || 0,
          },
          promotions: {
            total: parseFloat((promotionRevenue as any[])[0]?.total || 0),
            count: (promotionRevenue as any[])[0]?.count || 0,
          },
          subscriptions: {
            total: parseFloat((subscriptionRevenue as any[])[0]?.total || 0),
            count: (subscriptionRevenue as any[])[0]?.count || 0,
          },
          smsCampaigns: {
            total: parseFloat((smsRevenue as any[])[0]?.total || 0),
            count: (smsRevenue as any[])[0]?.count || 0,
          },
          airtimeData: {
            total: parseFloat((airtimeDataRevenue as any[])[0]?.total || 0),
            count: (airtimeDataRevenue as any[])[0]?.count || 0,
          },
        },
        revenueByType: (revenueByType as any[]).map((item) => ({
          type: item.transaction_type,
          total: parseFloat(item.total || 0),
          count: item.count,
        })),
        dailyRevenueTrend: (dailyRevenue as any[]).map((item) => ({
          date: item.date,
          revenue: parseFloat(item.revenue || 0),
        })),
        transactionsByStatus: (transactionsByStatus as any[]).map((item) => ({
          status: item.status,
          count: item.count,
          total: parseFloat(item.total || 0),
        })),
      },
    });
  } catch (error: any) {
    console.error('Get payment stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to get payment stats', error: error.message });
  }
};

/**
 * Get all revenue transactions with filters
 * @route GET /api/v1/admin/payments/transactions
 */
export const getRevenueTransactions = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { 
      transaction_type, 
      status, 
      startDate, 
      endDate, 
      limit = 100, 
      offset = 0 
    } = req.query;

    let query = `
      SELECT 
        wt.*,
        u.name as user_name,
        u.email as user_email,
        u.role as user_role
      FROM wallet_transactions wt
      LEFT JOIN users u ON wt.user_id = u.id
      WHERE wt.type = 'credit'
    `;
    const params: any[] = [];

    if (transaction_type) {
      query += ` AND wt.transaction_type = ?`;
      params.push(transaction_type);
    }

    if (status) {
      query += ` AND wt.status = ?`;
      params.push(status);
    }

    if (startDate) {
      query += ` AND DATE(wt.created_at) >= ?`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND DATE(wt.created_at) <= ?`;
      params.push(endDate);
    }

    query += ` ORDER BY wt.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [transactions] = await pool.execute(query, params);

    // Get total count
    let countQuery = `SELECT COUNT(*) as count FROM wallet_transactions WHERE type = 'credit'`;
    const countParams: any[] = [];

    if (transaction_type) {
      countQuery += ` AND transaction_type = ?`;
      countParams.push(transaction_type);
    }

    if (status) {
      countQuery += ` AND status = ?`;
      countParams.push(status);
    }

    if (startDate) {
      countQuery += ` AND DATE(created_at) >= ?`;
      countParams.push(startDate);
    }

    if (endDate) {
      countQuery += ` AND DATE(created_at) <= ?`;
      countParams.push(endDate);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = (countResult as any[])[0]?.count || 0;

    // Parse JSON fields
    const transactionsArray = (transactions as any[]).map((transaction) => {
      const parsed = {
        ...transaction,
        amount: parseFloat(transaction.amount || 0),
        data: transaction.data ? JSON.parse(transaction.data) : null,
      };
      return parsed;
    });

    res.json({
      success: true,
      data: transactionsArray,
      pagination: {
        total,
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
      },
    });
  } catch (error: any) {
    console.error('Get revenue transactions error:', error);
    res.status(500).json({ success: false, message: 'Failed to get transactions', error: error.message });
  }
};

