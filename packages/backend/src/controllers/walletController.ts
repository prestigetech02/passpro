import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import {
  getOrCreateWallet,
  getWalletBalance,
  getWalletTransactions,
  initializeWalletDeposit,
  verifyWalletDeposit,
  deductFunds,
  getWalletSettings,
  convertPointsToWallet,
} from '../services/walletService';

/**
 * Get wallet balance
 * @route GET /api/v1/wallet/balance
 */
export const getBalance = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const balance = await getWalletBalance(req.user.id);
    const wallet = await getOrCreateWallet(req.user.id);

    res.json({
      success: true,
      data: {
        balance,
        currency: wallet.currency,
        walletId: wallet.id,
      },
    });
  } catch (error: any) {
    console.error('Get wallet balance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get wallet balance',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get wallet transactions
 * @route GET /api/v1/wallet/transactions
 */
export const getTransactions = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { type, transactionType, limit = 50, offset = 0 } = req.query;

    const transactions = await getWalletTransactions(
      req.user.id,
      parseInt(limit as string, 10),
      parseInt(offset as string, 10),
      type as 'credit' | 'debit' | undefined,
      transactionType as string | undefined
    );

    res.json({
      success: true,
      data: {
        transactions,
        total: transactions.length,
      },
    });
  } catch (error: any) {
    console.error('Get wallet transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get wallet transactions',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Initialize wallet deposit
 * @route POST /api/v1/wallet/deposit
 */
export const deposit = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { amount, provider = 'paystack' } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid amount is required',
      });
    }

    // Get user email
    const userEmail = req.user.email || '';

    const result = await initializeWalletDeposit(
      req.user.id,
      parseFloat(amount),
      userEmail,
      provider
    );

    if (result.success) {
      res.json({
        success: true,
        message: 'Payment initialized successfully',
        data: {
          authorizationUrl: result.authorizationUrl,
          reference: result.reference,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to initialize deposit',
      });
    }
  } catch (error: any) {
    console.error('Wallet deposit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to initialize deposit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Verify wallet deposit
 * @route POST /api/v1/wallet/verify-deposit
 */
export const verifyDeposit = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { reference, provider = 'paystack' } = req.body;

    if (!reference) {
      return res.status(400).json({
        success: false,
        message: 'Payment reference is required',
      });
    }

    const result = await verifyWalletDeposit(reference, provider);

    if (result.success) {
      res.json({
        success: true,
        message: 'Deposit verified and funds added to wallet',
        data: {
          transactionId: result.transactionId,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to verify deposit',
      });
    }
  } catch (error: any) {
    console.error('Verify wallet deposit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify deposit',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get wallet settings
 * @route GET /api/v1/wallet/settings
 */
export const getSettings = async (req: AuthRequest, res: Response) => {
  try {
    const settings = await getWalletSettings();

    res.json({
      success: true,
      data: settings,
    });
  } catch (error: any) {
    console.error('Get wallet settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get wallet settings',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Convert PassPoints to wallet balance
 * @route POST /api/v1/wallet/convert-points
 */
export const convertPoints = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { amount } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid amount is required',
      });
    }

    const result = await convertPointsToWallet(req.user.id, parseFloat(amount));

    if (result.success) {
      res.json({
        success: true,
        message: 'PassPoints converted to wallet balance successfully',
        data: {
          transactionId: result.transactionId,
          walletTransactionId: result.walletTransactionId,
          pointsTransactionId: result.pointsTransactionId,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to convert PassPoints',
      });
    }
  } catch (error: any) {
    console.error('Convert points to wallet error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to convert PassPoints',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Deduct from wallet (internal use, requires admin or specific conditions)
 * Note: This should be called internally, not directly by users
 */
export const deductFromWallet = async (
  userId: string,
  amount: number,
  transactionType: 'ticket_purchase' | 'airtime_purchase' | 'data_purchase' | 'sms_campaign' | 'featured_event' | 'subscription',
  description: string,
  referenceId?: string
): Promise<{ success: boolean; transactionId?: string; error?: string }> => {
  return await deductFunds(userId, amount, transactionType, description, referenceId);
};

/**
 * Get all wallets (Admin only)
 * @route GET /api/v1/wallet/admin/all
 */
export const getAllWallets = async (req: AuthRequest, res: Response) => {
  try {
    const pool = (await import('../config/database')).default;
    const { search, limit = 50, offset = 0, status } = req.query;

    let query = `
      SELECT 
        w.id, w.user_id, w.balance, w.currency, w.status, w.created_at, w.updated_at,
        u.name as user_name, u.email as user_email, u.role as user_role, u.avatar as user_avatar
      FROM wallets w
      LEFT JOIN users u ON w.user_id = u.id
      WHERE 1=1
    `;
    const values: any[] = [];

    if (status && (status === 'active' || status === 'suspended' || status === 'closed')) {
      query += ' AND w.status = ?';
      values.push(status);
    }

    if (search && typeof search === 'string') {
      query += ' AND (u.name LIKE ? OR u.email LIKE ?)';
      const searchTerm = `%${search}%`;
      values.push(searchTerm, searchTerm);
    }

    query += ' ORDER BY w.updated_at DESC';

    // Apply pagination
    if (limit) {
      query += ' LIMIT ?';
      values.push(parseInt(limit as string));
      if (offset) {
        query += ' OFFSET ?';
        values.push(parseInt(offset as string));
      }
    }

    const [wallets] = await pool.execute(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM wallets w WHERE 1=1';
    const countValues: any[] = [];

    if (status && (status === 'active' || status === 'suspended' || status === 'closed')) {
      countQuery += ' AND w.status = ?';
      countValues.push(status);
    }

    if (search && typeof search === 'string') {
      countQuery += ' AND EXISTS (SELECT 1 FROM users u WHERE u.id = w.user_id AND (u.name LIKE ? OR u.email LIKE ?))';
      const searchTerm = `%${search}%`;
      countValues.push(searchTerm, searchTerm);
    }

    const [countRows] = await pool.execute(countQuery, countValues);
    const total = (countRows as any[])[0]?.total || 0;

    res.json({
      success: true,
      data: wallets,
      count: (wallets as any[]).length,
      total,
    });
  } catch (error: any) {
    console.error('Get all wallets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get wallets',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get all wallet transactions (Admin only)
 * @route GET /api/v1/wallet/admin/transactions
 */
export const getAllWalletTransactions = async (req: AuthRequest, res: Response) => {
  try {
    const pool = (await import('../config/database')).default;
    const { 
      type, 
      transactionType, 
      status,
      userId,
      limit = 50, 
      offset = 0,
      search 
    } = req.query;

    let query = `
      SELECT 
        wt.*,
        u.name as user_name, u.email as user_email, u.avatar as user_avatar
      FROM wallet_transactions wt
      LEFT JOIN users u ON wt.user_id = u.id
      WHERE 1=1
    `;
    const values: any[] = [];

    if (type && (type === 'credit' || type === 'debit')) {
      query += ' AND wt.type = ?';
      values.push(type);
    }

    if (transactionType) {
      query += ' AND wt.transaction_type = ?';
      values.push(transactionType);
    }

    if (status && (status === 'pending' || status === 'completed' || status === 'failed' || status === 'cancelled')) {
      query += ' AND wt.status = ?';
      values.push(status);
    }

    if (userId) {
      query += ' AND wt.user_id = ?';
      values.push(userId);
    }

    if (search && typeof search === 'string') {
      query += ' AND (u.name LIKE ? OR u.email LIKE ? OR wt.description LIKE ? OR wt.payment_reference LIKE ?)';
      const searchTerm = `%${search}%`;
      values.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    query += ' ORDER BY wt.created_at DESC';

    // Apply pagination
    if (limit) {
      query += ' LIMIT ?';
      values.push(parseInt(limit as string));
      if (offset) {
        query += ' OFFSET ?';
        values.push(parseInt(offset as string));
      }
    }

    const [transactions] = await pool.execute(query, values);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM wallet_transactions wt WHERE 1=1';
    const countValues: any[] = [];

    if (type && (type === 'credit' || type === 'debit')) {
      countQuery += ' AND wt.type = ?';
      countValues.push(type);
    }

    if (transactionType) {
      countQuery += ' AND wt.transaction_type = ?';
      countValues.push(transactionType);
    }

    if (status && (status === 'pending' || status === 'completed' || status === 'failed' || status === 'cancelled')) {
      countQuery += ' AND wt.status = ?';
      countValues.push(status);
    }

    if (userId) {
      countQuery += ' AND wt.user_id = ?';
      countValues.push(userId);
    }

    if (search && typeof search === 'string') {
      countQuery += ' AND EXISTS (SELECT 1 FROM users u WHERE u.id = wt.user_id AND (u.name LIKE ? OR u.email LIKE ?)) OR wt.description LIKE ? OR wt.payment_reference LIKE ?';
      const searchTerm = `%${search}%`;
      countValues.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const [countRows] = await pool.execute(countQuery, countValues);
    const total = (countRows as any[])[0]?.total || 0;

    // Parse metadata JSON
    const transactionsArray = (transactions as any[]).map((tx) => ({
      ...tx,
      metadata: tx.metadata ? (typeof tx.metadata === 'string' ? JSON.parse(tx.metadata) : tx.metadata) : {},
    }));

    res.json({
      success: true,
      data: transactionsArray,
      count: transactionsArray.length,
      total,
    });
  } catch (error: any) {
    console.error('Get all wallet transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get wallet transactions',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get wallet statistics (Admin only)
 * @route GET /api/v1/wallet/admin/stats
 */
export const getWalletStats = async (req: AuthRequest, res: Response) => {
  try {
    const pool = (await import('../config/database')).default;

    // Get total wallets
    const [walletCountRows] = await pool.execute('SELECT COUNT(*) as total FROM wallets');
    const totalWallets = (walletCountRows as any[])[0]?.total || 0;

    // Get total balance
    const [balanceRows] = await pool.execute('SELECT SUM(balance) as total_balance FROM wallets WHERE status = "active"');
    const totalBalance = parseFloat((balanceRows as any[])[0]?.total_balance || '0');

    // Get total transactions
    const [transactionCountRows] = await pool.execute('SELECT COUNT(*) as total FROM wallet_transactions');
    const totalTransactions = (transactionCountRows as any[])[0]?.total || 0;

    // Get active wallets
    const [activeWalletsRows] = await pool.execute('SELECT COUNT(*) as total FROM wallets WHERE status = "active"');
    const activeWallets = (activeWalletsRows as any[])[0]?.total || 0;

    // Get total credit transactions amount
    const [creditRows] = await pool.execute(
      'SELECT SUM(amount) as total FROM wallet_transactions WHERE type = "credit" AND status = "completed"'
    );
    const totalCredits = parseFloat((creditRows as any[])[0]?.total || '0');

    // Get total debit transactions amount
    const [debitRows] = await pool.execute(
      'SELECT SUM(amount) as total FROM wallet_transactions WHERE type = "debit" AND status = "completed"'
    );
    const totalDebits = parseFloat((debitRows as any[])[0]?.total || '0');

    res.json({
      success: true,
      data: {
        totalWallets,
        activeWallets,
        totalBalance,
        totalTransactions,
        totalCredits,
        totalDebits,
      },
    });
  } catch (error: any) {
    console.error('Get wallet stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get wallet statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Manual wallet adjustment by admin (add funds)
 * @route POST /api/v1/wallet/admin/adjust/add
 */
export const adminAddFunds = async (req: AuthRequest, res: Response) => {
  try {
    const { userId, amount, description, reference } = req.body;

    if (!userId || !amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid userId and amount (greater than 0) are required',
      });
    }

    const { addFunds } = await import('../services/walletService');
    const { UserModel } = await import('../models/User');
    
    // Verify user exists
    const user = await UserModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const paymentReference = reference || `ADMIN-ADJUST-${Date.now()}`;
    const result = await addFunds(
      userId,
      parseFloat(amount),
      paymentReference,
      {
        adminId: req.user?.id,
        adminEmail: req.user?.email,
        description: description || `Manual adjustment by admin`,
        type: 'admin_adjustment',
        timestamp: new Date().toISOString(),
      }
    );

    if (result.success) {
      res.json({
        success: true,
        message: 'Funds added successfully',
        data: {
          transactionId: result.transactionId,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to add funds',
      });
    }
  } catch (error: any) {
    console.error('Admin add funds error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add funds',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Manual wallet adjustment by admin (deduct funds/refund)
 * @route POST /api/v1/wallet/admin/adjust/deduct
 */
export const adminDeductFunds = async (req: AuthRequest, res: Response) => {
  try {
    const { userId, amount, description, reference, transactionType = 'refund' } = req.body;

    if (!userId || !amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid userId and amount (greater than 0) are required',
      });
    }

    const { deductFunds } = await import('../services/walletService');
    const { UserModel } = await import('../models/User');
    
    // Verify user exists
    const user = await UserModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const result = await deductFunds(
      userId,
      parseFloat(amount),
      transactionType as any,
      description || `Manual adjustment by admin`,
      reference,
      {
        adminId: req.user?.id,
        adminEmail: req.user?.email,
        type: 'admin_adjustment',
        timestamp: new Date().toISOString(),
      }
    );

    if (result.success) {
      res.json({
        success: true,
        message: 'Funds deducted successfully',
        data: {
          transactionId: result.transactionId,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to deduct funds',
      });
    }
  } catch (error: any) {
    console.error('Admin deduct funds error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to deduct funds',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Process refund for a transaction
 * @route POST /api/v1/wallet/admin/refund
 */
export const processRefund = async (req: AuthRequest, res: Response) => {
  try {
    const { transactionId, amount, description } = req.body;

    if (!transactionId) {
      return res.status(400).json({
        success: false,
        message: 'Transaction ID is required',
      });
    }

    const pool = (await import('../config/database')).default;
    
    // Get original transaction
    const [transactions] = await pool.execute(
      'SELECT * FROM wallet_transactions WHERE id = ?',
      [transactionId]
    );
    
    const transactionArray = transactions as any[];
    if (transactionArray.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    const originalTransaction = transactionArray[0];
    
    // Determine refund amount
    const refundAmount = amount ? parseFloat(amount) : originalTransaction.amount;
    
    if (refundAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Refund amount must be greater than 0',
      });
    }

    // If original was a debit, refund means adding funds (credit)
    // If original was a credit, refund means deducting funds (debit)
    const { addFunds, deductFunds } = await import('../services/walletService');
    
    let result;
    if (originalTransaction.type === 'debit') {
      // Original was a deduction, refund means adding back
      result = await addFunds(
        originalTransaction.user_id,
        refundAmount,
        `REFUND-${transactionId}`,
        {
          adminId: req.user?.id,
          adminEmail: req.user?.email,
          originalTransactionId: transactionId,
          description: description || `Refund for transaction ${transactionId}`,
          type: 'refund',
          timestamp: new Date().toISOString(),
        }
      );
    } else {
      // Original was a credit, refund means deducting
      result = await deductFunds(
        originalTransaction.user_id,
        refundAmount,
        'refund',
        description || `Refund for transaction ${transactionId}`,
        `REFUND-${transactionId}`,
        {
          adminId: req.user?.id,
          adminEmail: req.user?.email,
          originalTransactionId: transactionId,
          type: 'refund',
          timestamp: new Date().toISOString(),
        }
      );
    }

    if (result.success) {
      res.json({
        success: true,
        message: 'Refund processed successfully',
        data: {
          transactionId: result.transactionId,
          refundAmount,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to process refund',
      });
    }
  } catch (error: any) {
    console.error('Process refund error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process refund',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

