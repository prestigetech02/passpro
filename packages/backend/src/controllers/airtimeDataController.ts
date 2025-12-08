import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import {
  purchaseAirtime,
  purchaseData,
  getDataPlans,
  getTransactionStatus,
  getUserTransactions,
  NETWORK_PROVIDERS,
} from '../services/airtimeDataService';

/**
 * Purchase airtime (recharge)
 * @route POST /api/v1/airtime-data/airtime
 */
export const rechargeAirtime = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { phoneNumber, amount, network, paymentMethod } = req.body;

    if (!phoneNumber || !amount || !network) {
      return res.status(400).json({
        success: false,
        message: 'Phone number, amount, and network are required',
      });
    }

    // Validate network
    if (!Object.values(NETWORK_PROVIDERS).includes(network)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid network provider. Must be one of: MTN, AIRTEL, GLO, ETISALAT',
      });
    }

    // Validate amount
    if (amount < 50) {
      return res.status(400).json({
        success: false,
        message: 'Minimum recharge amount is 50 NGN',
      });
    }

    // Validate payment method
    const validPaymentMethods = ['wallet', 'gateway'];
    if (paymentMethod && !validPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method. Must be "wallet" or "gateway"',
      });
    }

    const result = await purchaseAirtime(
      {
        phoneNumber,
        amount: parseFloat(amount),
        network,
        paymentMethod: paymentMethod || 'gateway',
      },
      req.user.id
    );

    if (result.success) {
      res.json({
        success: true,
        message: result.message || 'Airtime recharge successful',
        data: {
          transactionId: result.transactionId,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to recharge airtime',
      });
    }
  } catch (error: any) {
    console.error('Recharge airtime error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to recharge airtime',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Purchase internet data
 * @route POST /api/v1/airtime-data/data
 */
export const purchaseInternetData = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { phoneNumber, dataPlan, network, amount, paymentMethod } = req.body;

    if (!phoneNumber || !dataPlan || !network || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Phone number, data plan, network, and amount are required',
      });
    }

    // Validate network
    if (!Object.values(NETWORK_PROVIDERS).includes(network)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid network provider. Must be one of: MTN, AIRTEL, GLO, ETISALAT',
      });
    }

    // Validate amount
    if (amount < 50) {
      return res.status(400).json({
        success: false,
        message: 'Invalid data plan amount. Minimum is 50 NGN',
      });
    }

    // Validate payment method
    const validPaymentMethods = ['wallet', 'gateway'];
    if (paymentMethod && !validPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method. Must be "wallet" or "gateway"',
      });
    }

    const result = await purchaseData(
      {
        phoneNumber,
        dataPlan,
        network,
        amount: parseFloat(amount),
        paymentMethod: paymentMethod || 'gateway',
      },
      req.user.id
    );

    if (result.success) {
      res.json({
        success: true,
        message: result.message || 'Data purchase successful',
        data: {
          transactionId: result.transactionId,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to purchase data',
      });
    }
  } catch (error: any) {
    console.error('Purchase data error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to purchase data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get available data plans for a network
 * @route GET /api/v1/airtime-data/data-plans/:network?phone=080xxxxxxxx
 * Note: SmartSMS requires a phone number to fetch data plans
 */
export const getNetworkDataPlans = async (req: AuthRequest, res: Response) => {
  try {
    const { network } = req.params;
    const { phone } = req.query; // Phone number from query parameter

    if (!network || !Object.values(NETWORK_PROVIDERS).includes(network as any)) {
      return res.status(400).json({
        success: false,
        message: 'Valid network provider is required (MTN, AIRTEL, GLO, ETISALAT)',
      });
    }

    // Phone number is required by SmartSMS API
    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required as query parameter (e.g., ?phone=08012345678)',
      });
    }

    const result = await getDataPlans(network as any, phone as string);

    if (result.success) {
      res.json({
        success: true,
        data: {
          network,
          plans: result.plans || [],
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to get data plans',
      });
    }
  } catch (error: any) {
    console.error('Get data plans error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get data plans',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get transaction status
 * @route GET /api/v1/airtime-data/transaction/:transactionId
 */
export const getAirtimeDataTransactionStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { transactionId } = req.params;

    if (!transactionId) {
      return res.status(400).json({
        success: false,
        message: 'Transaction ID is required',
      });
    }

    const result = await getTransactionStatus(transactionId);

    if (result.success) {
      res.json({
        success: true,
        data: {
          transactionId,
          status: result.status,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to get transaction status',
      });
    }
  } catch (error: any) {
    console.error('Get transaction status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transaction status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user's transaction history
 * @route GET /api/v1/airtime-data/transactions
 */
export const getMyTransactions = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { type, limit = 50, offset = 0 } = req.query;

    // If admin, get all transactions; otherwise get user's transactions
    const userId = req.user.role === 'admin' ? undefined : req.user.id;

    const transactions = await getUserTransactions(
      userId,
      type as 'airtime' | 'data' | undefined,
      parseInt(limit as string, 10),
      parseInt(offset as string, 10)
    );

    res.json({
      success: true,
      data: {
        transactions,
        total: transactions.length,
      },
    });
  } catch (error: any) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transactions',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get network providers list
 * @route GET /api/v1/airtime-data/networks
 */
export const getNetworks = async (req: AuthRequest, res: Response) => {
  try {
    res.json({
      success: true,
      data: {
        networks: Object.values(NETWORK_PROVIDERS).map((network) => ({
          code: network,
          name: network === 'ETISALAT' ? '9mobile' : network,
        })),
      },
    });
  } catch (error: any) {
    console.error('Get networks error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get networks',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};


