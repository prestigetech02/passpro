import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  rechargeAirtime,
  purchaseInternetData,
  getNetworkDataPlans,
  getAirtimeDataTransactionStatus,
  getMyTransactions,
  getNetworks,
} from '../controllers/airtimeDataController';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Network providers
router.get('/networks', getNetworks);

// Airtime recharge
router.post('/airtime', rechargeAirtime);

// Internet data
router.post('/data', purchaseInternetData);
router.get('/data-plans/:network', getNetworkDataPlans);

// Transactions
router.get('/transactions', getMyTransactions);
router.get('/transaction/:transactionId', getAirtimeDataTransactionStatus);

export default router;



