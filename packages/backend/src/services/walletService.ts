import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import { initializePayment, verifyPayment, PaymentProvider } from './paymentService';
import { PointsService } from './pointsService';

/**
 * Get or create wallet for user
 */
export const getOrCreateWallet = async (userId: string): Promise<{
  id: string;
  balance: number;
  currency: string;
}> => {
  try {
    // Check if wallet exists
    const [wallets] = await pool.execute(
      'SELECT * FROM wallets WHERE user_id = ?',
      [userId]
    );

    const walletArray = wallets as any[];

    if (walletArray.length > 0) {
      return {
        id: walletArray[0].id,
        balance: parseFloat(walletArray[0].balance || 0),
        currency: walletArray[0].currency || 'NGN',
      };
    }

    // Create new wallet
    const walletId = uuidv4();
    await pool.execute(
      `INSERT INTO wallets (id, user_id, balance, currency, status, created_at)
       VALUES (?, ?, 0.00, 'NGN', 'active', NOW())`,
      [walletId, userId]
    );

    return {
      id: walletId,
      balance: 0,
      currency: 'NGN',
    };
  } catch (error) {
    console.error('Error getting/creating wallet:', error);
    throw new Error('Failed to get or create wallet');
  }
};

/**
 * Get wallet balance
 */
export const getWalletBalance = async (userId: string): Promise<number> => {
  try {
    const wallet = await getOrCreateWallet(userId);
    return wallet.balance;
  } catch (error) {
    console.error('Error getting wallet balance:', error);
    return 0;
  }
};

/**
 * Add funds to wallet (credit transaction)
 */
export const addFunds = async (
  userId: string,
  amount: number,
  paymentReference: string,
  metadata?: Record<string, any>
): Promise<{ success: boolean; transactionId?: string; error?: string }> => {
  try {
    if (amount <= 0) {
      return { success: false, error: 'Amount must be greater than 0' };
    }

    const wallet = await getOrCreateWallet(userId);
    const balanceBefore = wallet.balance;
    const balanceAfter = balanceBefore + amount;

    // Update wallet balance
    await pool.execute(
      'UPDATE wallets SET balance = ?, updated_at = NOW() WHERE id = ?',
      [balanceAfter, wallet.id]
    );

    // Create transaction record
    const transactionId = uuidv4();
    await pool.execute(
      `INSERT INTO wallet_transactions 
       (id, wallet_id, user_id, type, amount, balance_before, balance_after, 
        transaction_type, description, status, payment_reference, metadata, created_at)
       VALUES (?, ?, ?, 'credit', ?, ?, ?, 'deposit', ?, 'completed', ?, ?, NOW())`,
      [
        transactionId,
        wallet.id,
        userId,
        amount,
        balanceBefore,
        balanceAfter,
        `Wallet deposit: ₦${amount.toFixed(2)}`,
        paymentReference,
        JSON.stringify(metadata || {}),
      ]
    );

    return { success: true, transactionId };
  } catch (error: any) {
    console.error('Error adding funds:', error);
    return { success: false, error: error.message || 'Failed to add funds' };
  }
};

/**
 * Deduct funds from wallet (debit transaction)
 */
export const deductFunds = async (
  userId: string,
  amount: number,
  transactionType: 'ticket_purchase' | 'airtime_purchase' | 'data_purchase' | 'sms_campaign' | 'featured_event' | 'subscription' | 'refund',
  description: string,
  referenceId?: string,
  metadata?: Record<string, any>
): Promise<{ success: boolean; transactionId?: string; error?: string }> => {
  try {
    if (amount <= 0) {
      return { success: false, error: 'Amount must be greater than 0' };
    }

    const wallet = await getOrCreateWallet(userId);
    const balanceBefore = wallet.balance;

    if (balanceBefore < amount) {
      return { success: false, error: 'Insufficient wallet balance' };
    }

    const balanceAfter = balanceBefore - amount;

    // Update wallet balance
    await pool.execute(
      'UPDATE wallets SET balance = ?, updated_at = NOW() WHERE id = ?',
      [balanceAfter, wallet.id]
    );

    // Create transaction record
    const transactionId = uuidv4();
    await pool.execute(
      `INSERT INTO wallet_transactions 
       (id, wallet_id, user_id, type, amount, balance_before, balance_after, 
        transaction_type, reference_id, description, status, metadata, created_at)
       VALUES (?, ?, ?, 'debit', ?, ?, ?, ?, ?, ?, 'completed', ?, NOW())`,
      [
        transactionId,
        wallet.id,
        userId,
        amount,
        balanceBefore,
        balanceAfter,
        transactionType,
        referenceId || null,
        description,
        JSON.stringify(metadata || {}),
      ]
    );

    return { success: true, transactionId };
  } catch (error: any) {
    console.error('Error deducting funds:', error);
    return { success: false, error: error.message || 'Failed to deduct funds' };
  }
};

/**
 * Get wallet transactions
 */
export const getWalletTransactions = async (
  userId: string,
  limit: number = 50,
  offset: number = 0,
  type?: 'credit' | 'debit',
  transactionType?: string
): Promise<Array<any>> => {
  try {
    let query = `
      SELECT * FROM wallet_transactions 
      WHERE user_id = ?
    `;
    const params: any[] = [userId];

    if (type) {
      query += ` AND type = ?`;
      params.push(type);
    }

    if (transactionType) {
      query += ` AND transaction_type = ?`;
      params.push(transactionType);
    }

    query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [transactions] = await pool.execute(query, params);
    const transactionArray = transactions as any[];

    return transactionArray.map((tx) => ({
      ...tx,
      metadata: tx.metadata ? JSON.parse(tx.metadata) : {},
    }));
  } catch (error) {
    console.error('Error getting wallet transactions:', error);
    return [];
  }
};

/**
 * Initialize wallet deposit payment
 */
export const initializeWalletDeposit = async (
  userId: string,
  amount: number,
  email: string,
  provider: PaymentProvider = 'paystack'
): Promise<{
  success: boolean;
  authorizationUrl?: string;
  reference?: string;
  error?: string;
}> => {
  try {
    if (amount <= 0) {
      return { success: false, error: 'Amount must be greater than 0' };
    }

    // Initialize payment
    const paymentInit = await initializePayment(provider, {
      amount,
      email,
      currency: 'NGN',
      metadata: {
        userId,
        type: 'wallet_deposit',
      },
    });

    if (paymentInit.success && paymentInit.authorizationUrl) {
      return {
        success: true,
        authorizationUrl: paymentInit.authorizationUrl,
        reference: paymentInit.reference,
      };
    }

    return { success: false, error: paymentInit.error || 'Failed to initialize payment' };
  } catch (error: any) {
    console.error('Error initializing wallet deposit:', error);
    return { success: false, error: error.message || 'Failed to initialize deposit' };
  }
};

/**
 * Verify and complete wallet deposit
 */
export const verifyWalletDeposit = async (
  reference: string,
  provider: PaymentProvider = 'paystack'
): Promise<{
  success: boolean;
  transactionId?: string;
  error?: string;
}> => {
  try {
    // Verify payment
    const verification = await verifyPayment(provider, reference);

    if (!verification.success || verification.status !== 'success') {
      return { success: false, error: 'Payment verification failed' };
    }

    // Get metadata
    const metadata = verification.metadata || {};
    const userId = metadata.userId;

    if (!userId) {
      return { success: false, error: 'User ID not found in payment metadata' };
    }

    // Add funds to wallet
    const result = await addFunds(
      userId,
      verification.amount / 100, // Convert from kobo to naira
      reference,
      {
        provider,
        transactionId: verification.transactionId,
        email: verification.customer?.email,
      }
    );

    return result;
  } catch (error: any) {
    console.error('Error verifying wallet deposit:', error);
    return { success: false, error: error.message || 'Failed to verify deposit' };
  }
};

/**
 * Get wallet settings (min withdrawal, withdrawal fee, etc.)
 */
export const getWalletSettings = async (): Promise<{
  minWithdrawalAmount: number;
  withdrawalFeePercentage: number;
}> => {
  try {
    const [settings] = await pool.execute(
      `SELECT \`key\`, value FROM settings WHERE \`key\` IN ('min_withdrawal_amount', 'withdrawal_fee_percentage')`
    );

    const settingsArray = settings as any[];
    const settingsMap: Record<string, number> = {};

    settingsArray.forEach((setting) => {
      settingsMap[setting.key] = parseFloat(setting.value || '0');
    });

    return {
      minWithdrawalAmount: settingsMap['min_withdrawal_amount'] || 1000,
      withdrawalFeePercentage: settingsMap['withdrawal_fee_percentage'] || 2,
    };
  } catch (error) {
    console.error('Error getting wallet settings:', error);
    return {
      minWithdrawalAmount: 1000,
      withdrawalFeePercentage: 2,
    };
  }
};

/**
 * Convert PassPoints to wallet balance (1 PassPoint = 1 Naira)
 */
export const convertPointsToWallet = async (
  userId: string,
  amount: number // Amount in Naira to add to wallet (equals points to spend)
): Promise<{
  success: boolean;
  transactionId?: string;
  walletTransactionId?: string;
  pointsTransactionId?: string;
  error?: string;
}> => {
  try {
    if (amount <= 0) {
      return { success: false, error: 'Amount must be greater than 0' };
    }

    // Check if user has enough points (1 PassPoint = 1 Naira)
    const pointsBalance = await PointsService.getPointsBalance(userId);
    if (pointsBalance.points < amount) {
      return { success: false, error: 'Insufficient PassPoints balance' };
    }

    // Spend points (deduct from balance)
    const pointsResult = await PointsService.spendPoints({
      userId,
      points: amount, // Spend points equal to the amount in Naira
      description: `Converted ${amount} PassPoints to ₦${amount} wallet balance`,
    });

    if (!pointsResult.success) {
      return { success: false, error: 'Failed to deduct PassPoints' };
    }

    // Add funds to wallet
    const paymentReference = `POINTS-CONV-${Date.now()}`;
    const walletResult = await addFunds(
      userId,
      amount, // Add the same amount in Naira
      paymentReference,
      {
        source: 'points_conversion',
        pointsSpent: amount,
        pointsTransactionId: pointsResult.transactionId,
        description: `Converted ${amount} PassPoints to wallet balance`,
      }
    );

    if (!walletResult.success) {
      // If wallet addition fails, we should refund the points
      // For now, we'll just return an error
      // TODO: Implement points refund mechanism
      return { success: false, error: walletResult.error || 'Failed to add funds to wallet' };
    }

    return {
      success: true,
      transactionId: walletResult.transactionId,
      walletTransactionId: walletResult.transactionId,
      pointsTransactionId: pointsResult.transactionId,
    };
  } catch (error: any) {
    console.error('Error converting points to wallet:', error);
    return { success: false, error: error.message || 'Failed to convert points to wallet' };
  }
};

