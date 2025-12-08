import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth';
import {
  getBalance,
  getTransactions,
  deposit,
  verifyDeposit,
  getSettings,
  convertPoints,
  getAllWallets,
  getAllWalletTransactions,
  getWalletStats,
  adminAddFunds,
  adminDeductFunds,
  processRefund,
} from '../controllers/walletController';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Wallet balance
router.get('/balance', getBalance);

// Transactions
router.get('/transactions', getTransactions);

// Deposit
router.post('/deposit', deposit);
router.post('/verify-deposit', verifyDeposit);

// Convert PassPoints to wallet
router.post('/convert-points', convertPoints);

// Settings
router.get('/settings', getSettings);

// Admin routes - require admin authorization
router.get('/admin/all', authorize('admin'), getAllWallets);
router.get('/admin/transactions', authorize('admin'), getAllWalletTransactions);
router.get('/admin/stats', authorize('admin'), getWalletStats);
router.post('/admin/adjust/add', authorize('admin'), adminAddFunds);
router.post('/admin/adjust/deduct', authorize('admin'), adminDeductFunds);
router.post('/admin/refund', authorize('admin'), processRefund);

export default router;

