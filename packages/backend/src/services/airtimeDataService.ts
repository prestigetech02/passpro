import axios from 'axios';
import pool from '../config/database';
import { config } from '../config';
import { v4 as uuidv4 } from 'uuid';
import { validatePhoneNumber, formatPhoneNumber } from './smsService';
import { deductFunds, getWalletBalance } from './walletService';

// SmartSMS Solutions API Configuration
const SMARTSMS_BASE_URL = 'https://app.smartsmssolutions.com/io/api/client/v1';
const SMARTSMS_TOKEN = config.smartsms?.token || process.env.SMARTSMS_TOKEN || '';

// Network providers
export const NETWORK_PROVIDERS = {
  MTN: 'MTN',
  AIRTEL: 'AIRTEL',
  GLO: 'GLO',
  ETISALAT: 'ETISALAT', // 9mobile
} as const;

export type NetworkProvider = typeof NETWORK_PROVIDERS[keyof typeof NETWORK_PROVIDERS];

/**
 * Convert phone number to local format for SmartSMS API
 * SmartSMS expects format: 080xxxxxxxx (not 234...)
 */
const convertToLocalFormat = (phoneNumber: string): string => {
  let cleaned = phoneNumber.replace(/\D/g, ''); // Remove non-digits
  
  // Convert from international (234...) to local (0...)
  if (cleaned.startsWith('234')) {
    cleaned = '0' + cleaned.substring(3);
  } else if (!cleaned.startsWith('0') && cleaned.length === 10) {
    // Add leading 0 if missing
    cleaned = '0' + cleaned;
  }
  
  return cleaned;
};

interface AirtimeRechargeRequest {
  phoneNumber: string;
  amount: number;
  network: NetworkProvider;
  paymentMethod?: 'wallet' | 'gateway'; // Payment method
}

interface DataPurchaseRequest {
  phoneNumber: string;
  dataPlan: string; // e.g., "1GB", "2GB", "500MB"
  network: NetworkProvider;
  amount: number; // Amount from the selected plan
  paymentMethod?: 'wallet' | 'gateway'; // Payment method
}

interface ServiceResponse {
  success: boolean;
  transactionId?: string;
  message?: string;
  error?: string;
  response?: any;
}

/**
 * Purchase airtime (recharge)
 */
export const purchaseAirtime = async (
  request: AirtimeRechargeRequest,
  userId?: string
): Promise<ServiceResponse> => {
  try {
    // Validate phone number
    const validation = validatePhoneNumber(request.phoneNumber);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error || 'Invalid phone number',
      };
    }

    const formattedPhone = validation.formatted!;

    // Validate amount (minimum usually 50 NGN)
    if (request.amount < 50) {
      return {
        success: false,
        error: 'Minimum recharge amount is 50 NGN',
      };
    }

    // Handle wallet payment if selected
    if (request.paymentMethod === 'wallet' && userId) {
      const walletBalance = await getWalletBalance(userId);
      if (walletBalance < request.amount) {
        return {
          success: false,
          error: `Insufficient wallet balance. Your balance is ₦${walletBalance.toFixed(2)}, but you need ₦${request.amount.toFixed(2)}`,
        };
      }

      // Deduct from wallet first
      const deductResult = await deductFunds(
        userId,
        request.amount,
        'airtime_purchase',
        `Airtime purchase: ${request.network} - ${formattedPhone}`,
        undefined,
        { phoneNumber: formattedPhone, network: request.network }
      );

      if (!deductResult.success) {
        return {
          success: false,
          error: deductResult.error || 'Failed to deduct from wallet',
        };
      }
    }

    // SmartSMS Solutions Airtime Recharge API
    // Endpoint: POST /airtime/buy/
    // Body: formdata with phone, amount, token, ref_id
    // Note: SmartSMS expects LOCAL format phone number (080xxxxxxxx)
    const localFormatPhone = convertToLocalFormat(request.phoneNumber);
    const ourRefId = uuidv4(); // Generate unique reference ID - we'll use this if SmartSMS doesn't return one
    const formData = new URLSearchParams();
    formData.append('phone', localFormatPhone);
    formData.append('amount', request.amount.toString());
    formData.append('token', SMARTSMS_TOKEN);
    formData.append('ref_id', ourRefId);

    let response;
    try {
      response = await axios.post(
        `${SMARTSMS_BASE_URL}/airtime/buy/`,
        formData.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 30000, // 30 second timeout
        }
      );
    } catch (error: any) {
      console.error('Airtime purchase API error:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
      });
      throw error;
    }

    // Parse response
    const responseData = response.data;
    let transactionId: string | undefined;
    let success = false;
    let message = '';
    let error = '';

    console.log('SmartSMS Airtime Purchase Response:', JSON.stringify(responseData, null, 2));

    // Handle different response formats
    if (typeof responseData === 'string') {
      // String format: "OK|transaction_id" or "ERROR|error_message"
      const parts = responseData.split('|');
      if (parts[0] === 'OK' || parts[0] === '1000' || parts[0] === 'SUCCESS') {
        success = true;
        transactionId = parts[1] || parts[0] || ourRefId; // Use our ref_id if SmartSMS doesn't provide one
        message = 'Airtime recharge successful';
      } else {
        success = false;
        error = parts[1] || parts[0] || 'Failed to recharge airtime';
      }
    } else if (typeof responseData === 'object') {
      // JSON format
      if (responseData.success || responseData.status === 'success' || responseData.code === '1000' || responseData.status_code === '1000') {
        success = true;
        // Try multiple possible fields for transaction ID
        transactionId = responseData.transaction_id 
          || responseData.id 
          || responseData.data?.transaction_id
          || responseData.ref_id
          || responseData.reference
          || ourRefId; // Fallback to our ref_id
        message = responseData.message || 'Airtime recharge successful';
      } else {
        success = false;
        error = responseData.message || responseData.error || 'Failed to recharge airtime';
      }
    }

    // If we still don't have a transactionId but the purchase was successful, use our ref_id
    if (success && !transactionId) {
      transactionId = ourRefId;
      console.log('Using our ref_id as transactionId:', transactionId);
    }

    // Handle failed purchase - refund wallet if wallet payment was used
    if (!success && request.paymentMethod === 'wallet' && userId) {
      try {
        // Refund the deducted amount back to wallet
        const { addFunds } = await import('./walletService');
        await addFunds(
          userId,
          request.amount,
          'refund_airtime_purchase',
          { reason: 'Airtime purchase failed', originalTransactionId: transactionId }
        );
      } catch (refundError) {
        console.error('Error refunding wallet after failed purchase:', refundError);
      }
    }

    // Save transaction to database if user provided
    // Always save if we have a userId, even if transactionId is missing (we'll use our ref_id)
    if (userId) {
      try {
        const transactionRecordId = uuidv4();
        const finalTransactionId = transactionId || ourRefId; // Use our ref_id if SmartSMS didn't provide one
        
        await pool.execute(
          `INSERT INTO airtime_data_transactions 
           (id, user_id, type, phone_number, amount, network, data_plan, transaction_id, status, created_at)
           VALUES (?, ?, 'airtime', ?, ?, ?, NULL, ?, ?, NOW())`,
          [
            transactionRecordId,
            userId,
            formattedPhone,
            request.amount,
            request.network,
            finalTransactionId,
            success ? 'success' : 'failed',
          ]
        );
        console.log('✅ Airtime transaction saved to database:', {
          id: transactionRecordId,
          userId,
          transactionId: finalTransactionId,
          status: success ? 'success' : 'failed',
        });
      } catch (dbError) {
        console.error('❌ Error saving airtime transaction:', dbError);
        // Don't fail the entire operation if DB save fails
      }
    } else {
      console.warn('⚠️ No userId provided, transaction not saved to database');
    }

    return {
      success,
      transactionId,
      message: success ? message : undefined,
      error: success ? undefined : error,
      response: responseData,
    };
  } catch (error: any) {
    console.error('Error purchasing airtime:', error);
    return {
      success: false,
      error: error.message || 'Failed to purchase airtime',
    };
  }
};

/**
 * Purchase internet data
 */
export const purchaseData = async (
  request: DataPurchaseRequest,
  userId?: string
): Promise<ServiceResponse> => {
  try {
    // Validate phone number
    const validation = validatePhoneNumber(request.phoneNumber);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.error || 'Invalid phone number',
      };
    }

    const formattedPhone = validation.formatted!;

    // Validate amount (minimum usually 50 NGN)
    if (!request.amount || request.amount < 50) {
      return {
        success: false,
        error: 'Invalid data plan amount. Minimum is 50 NGN',
      };
    }

    // Handle wallet payment if selected
    if (request.paymentMethod === 'wallet' && userId) {
      const walletBalance = await getWalletBalance(userId);
      if (walletBalance < request.amount) {
        return {
          success: false,
          error: `Insufficient wallet balance. Your balance is ₦${walletBalance.toFixed(2)}, but you need ₦${request.amount.toFixed(2)}`,
        };
      }

      // Deduct from wallet first
      const deductResult = await deductFunds(
        userId,
        request.amount,
        'data_purchase',
        `Data purchase: ${request.network} - ${request.dataPlan} for ${formattedPhone}`,
        undefined,
        { phoneNumber: formattedPhone, network: request.network, dataPlan: request.dataPlan }
      );

      if (!deductResult.success) {
        return {
          success: false,
          error: deductResult.error || 'Failed to deduct from wallet',
        };
      }
    }

    // SmartSMS Solutions Data Purchase API
    // Endpoint: POST /internet_data/buy/
    // Body: formdata with phone, product_name, token, ref_id
    // Note: SmartSMS expects LOCAL format phone number (080xxxxxxxx)
    const localFormatPhone = convertToLocalFormat(request.phoneNumber);
    const ourRefId = uuidv4(); // Generate unique reference ID - we'll use this if SmartSMS doesn't return one
    const formData = new URLSearchParams();
    formData.append('phone', localFormatPhone);
    formData.append('product_name', request.dataPlan); // Use dataPlan as product_name
    formData.append('token', SMARTSMS_TOKEN);
    formData.append('ref_id', ourRefId);

    let response;
    try {
      response = await axios.post(
        `${SMARTSMS_BASE_URL}/internet_data/buy/`,
        formData.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 30000, // 30 second timeout
        }
      );
    } catch (error: any) {
      console.error('Data purchase API error:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
      });
      throw error;
    }

    // Parse response
    const responseData = response.data;
    let transactionId: string | undefined;
    let success = false;
    let message = '';
    let error = '';

    console.log('SmartSMS Data Purchase Response:', JSON.stringify(responseData, null, 2));

    // Handle different response formats
    if (typeof responseData === 'string') {
      const parts = responseData.split('|');
      if (parts[0] === 'OK' || parts[0] === '1000' || parts[0] === 'SUCCESS') {
        success = true;
        transactionId = parts[1] || parts[0] || ourRefId; // Use our ref_id if SmartSMS doesn't provide one
        message = 'Data purchase successful';
      } else {
        success = false;
        error = parts[1] || parts[0] || 'Failed to purchase data';
      }
    } else if (typeof responseData === 'object') {
      if (responseData.success || responseData.status === 'success' || responseData.code === '1000' || responseData.status_code === '1000') {
        success = true;
        // Try multiple possible fields for transaction ID
        transactionId = responseData.transaction_id 
          || responseData.id 
          || responseData.data?.transaction_id
          || responseData.ref_id
          || responseData.reference
          || ourRefId; // Fallback to our ref_id
        message = responseData.message || 'Data purchase successful';
      } else {
        success = false;
        error = responseData.message || responseData.error || 'Failed to purchase data';
      }
    }

    // If we still don't have a transactionId but the purchase was successful, use our ref_id
    if (success && !transactionId) {
      transactionId = ourRefId;
      console.log('Using our ref_id as transactionId:', transactionId);
    }

    // Handle failed purchase - refund wallet if wallet payment was used
    if (!success && request.paymentMethod === 'wallet' && userId) {
      try {
        // Refund the deducted amount back to wallet
        const { addFunds } = await import('./walletService');
        await addFunds(
          userId,
          request.amount,
          'refund_data_purchase',
          { reason: 'Data purchase failed', originalTransactionId: transactionId }
        );
      } catch (refundError) {
        console.error('Error refunding wallet after failed purchase:', refundError);
      }
    }

    // Save transaction to database if user provided
    // Always save if we have a userId, even if transactionId is missing (we'll use our ref_id)
    if (userId) {
      try {
        const transactionRecordId = uuidv4();
        // Use amount from request (selected plan amount)
        const amount = request.amount || responseData?.amount || 0;
        const finalTransactionId = transactionId || ourRefId; // Use our ref_id if SmartSMS didn't provide one

        await pool.execute(
          `INSERT INTO airtime_data_transactions
           (id, user_id, type, phone_number, amount, network, data_plan, transaction_id, status, created_at)
           VALUES (?, ?, 'data', ?, ?, ?, ?, ?, ?, NOW())`,
          [
            transactionRecordId,
            userId,
            formattedPhone,
            amount,
            request.network,
            request.dataPlan,
            finalTransactionId,
            success ? 'success' : 'failed',
          ]
        );
        console.log('✅ Data transaction saved to database:', {
          id: transactionRecordId,
          userId,
          transactionId: finalTransactionId,
          status: success ? 'success' : 'failed',
        });
      } catch (dbError) {
        console.error('❌ Error saving data transaction:', dbError);
        // Don't fail the entire operation if DB save fails
      }
    } else {
      console.warn('⚠️ No userId provided, transaction not saved to database');
    }

    return {
      success,
      transactionId,
      message: success ? message : undefined,
      error: success ? undefined : error,
      response: responseData,
    };
  } catch (error: any) {
    console.error('Error purchasing data:', error);
    return {
      success: false,
      error: error.message || 'Failed to purchase data',
    };
  }
};

/**
 * Get available data plans for a network
 * Note: SmartSMS requires a phone number to fetch data plans
 * This function will need to be updated to accept a phone number parameter
 */
export const getDataPlans = async (
  network: NetworkProvider,
  phoneNumber?: string
): Promise<{
  success: boolean;
  plans?: Array<{ code: string; name: string; amount: number; validity?: string }>;
  error?: string;
}> => {
  try {
    // Check if token is configured
    if (!SMARTSMS_TOKEN) {
      console.error('SmartSMS token is not configured');
      return {
        success: false,
        error: 'SmartSMS token is not configured. Please set SMARTSMS_TOKEN in your environment variables.',
      };
    }

    // SmartSMS requires a phone number to fetch data plans
    // If no phone number provided, we'll use a placeholder format
    // The actual phone number should be provided by the frontend
    if (!phoneNumber) {
      // Use a generic format - frontend should provide actual phone number
      phoneNumber = '08000000000'; // Placeholder - should be replaced with actual phone
      console.warn('No phone number provided for data plans. Using placeholder. Frontend should provide actual phone number.');
    }

    // Format phone number - SmartSMS expects LOCAL format (080xxxxxxxx), not international
    const localFormatPhone = convertToLocalFormat(phoneNumber);
    
    // Validate local format (should be 11 digits starting with 0)
    if (!localFormatPhone.startsWith('0') || localFormatPhone.length !== 11) {
      return {
        success: false,
        error: 'Invalid phone number format. Please use format: 08012345678',
      };
    }
    console.log(`Fetching data plans for ${network} from SmartSMS...`);
    console.log(`Base URL: ${SMARTSMS_BASE_URL}`);
    console.log(`Phone (local format): ${localFormatPhone}`);

    // SmartSMS Solutions Data Plans API
    // Endpoint: GET /internet_data/products/?phone=080xxxxxxxx&token=your-apix-token
    // Note: SmartSMS expects LOCAL format phone number (080xxxxxxxx)
    const queryParams = new URLSearchParams({
      phone: localFormatPhone,
      token: SMARTSMS_TOKEN,
    });

    const endpoint = `${SMARTSMS_BASE_URL}/internet_data/products/?${queryParams.toString()}`;
    console.log(`Calling endpoint: ${endpoint.replace(SMARTSMS_TOKEN, '***')}`); // Hide token in logs

    const response = await axios.get(endpoint, {
      timeout: 30000, // 30 second timeout
    });

    console.log(`Response status: ${response.status}`);
    console.log(`Response data:`, JSON.stringify(response.data, null, 2));

    const responseData = response.data;

    // Parse response - format may vary
    // SmartSMS returns: { success: true, data: { products: [...] } }
    console.log('🔍 Parsing response data structure...');
    console.log('Response data keys:', Object.keys(responseData || {}));
    console.log('Has data property:', !!responseData?.data);
    console.log('Has data.products:', !!responseData?.data?.products);
    console.log('data.products is array:', Array.isArray(responseData?.data?.products));
    console.log('data.products length:', responseData?.data?.products?.length || 0);
    
    let productsArray: any[] = [];

    if (Array.isArray(responseData)) {
      productsArray = responseData;
      console.log('✅ Found array at root level');
    } else if (responseData?.data?.products && Array.isArray(responseData.data.products)) {
      // SmartSMS format: { success: true, data: { products: [...] } }
      productsArray = responseData.data.products;
      console.log('✅ Found products in data.products');
    } else if (responseData?.plans && Array.isArray(responseData.plans)) {
      productsArray = responseData.plans;
      console.log('✅ Found plans at root level');
    } else if (responseData?.data && Array.isArray(responseData.data)) {
      productsArray = responseData.data;
      console.log('✅ Found array in data property');
    } else if (responseData?.products && Array.isArray(responseData.products)) {
      productsArray = responseData.products;
      console.log('✅ Found products at root level');
    } else {
      console.log('❌ No products array found in any expected location');
    }

    if (productsArray.length > 0) {
      console.log(`Successfully retrieved ${productsArray.length} data plans`);
      return {
        success: true,
        plans: productsArray.map((plan: any) => {
          // Extract amount from "value" field (e.g., "NGN 11000.0000")
          let amount = 0;
          if (plan.value) {
            const valueStr = String(plan.value).replace(/[^0-9.]/g, '');
            amount = parseFloat(valueStr) || 0;
          } else {
            amount = parseFloat(plan.amount || plan.price || plan.cost || 0);
          }

          return {
            code: plan.code || plan.product_name || plan.name || `PLAN_${amount}`,
            name: plan.product_name || plan.name || plan.description || plan.code || 'Data Plan',
            amount: amount,
            validity: plan.validity || plan.duration || plan.expires_in || 'N/A',
            volume: plan.volume || plan.data_volume || null,
          };
        }),
      };
    } else if (responseData.error || responseData.message) {
      // API returned an error message
      console.error('SmartSMS API error:', responseData.error || responseData.message);
      return {
        success: false,
        error: responseData.error || responseData.message || 'API returned an error',
      };
    } else {
      console.error('Unexpected response format:', JSON.stringify(responseData, null, 2));
      return {
        success: false,
        error: `Unable to parse data plans. Response: ${JSON.stringify(responseData)}`,
      };
    }
  } catch (error: any) {
    console.error('Error getting data plans:', {
      message: error.message,
      stack: error.stack,
      response: error.response?.data,
      status: error.response?.status,
      statusText: error.response?.statusText,
    });
    return {
      success: false,
      error: error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to get data plans',
    };
  }
};

/**
 * Get transaction status
 */
export const getTransactionStatus = async (transactionId: string): Promise<{
  success: boolean;
  status?: string;
  error?: string;
}> => {
  try {
    // Check database first
    const [transactions] = await pool.execute(
      `SELECT status FROM airtime_data_transactions WHERE transaction_id = ?`,
      [transactionId]
    );

    if (Array.isArray(transactions) && transactions.length > 0) {
      return {
        success: true,
        status: (transactions[0] as any).status,
      };
    }

    // Query provider API if not in database
    const params = {
      token: SMARTSMS_TOKEN,
      transaction_id: transactionId,
    };

    const response = await axios.get(`${SMARTSMS_BASE_URL}/api/transaction/status`, { params });
    const responseData = response.data;

    if (responseData.status || responseData.success) {
      return {
        success: true,
        status: responseData.status || (responseData.success ? 'success' : 'failed'),
      };
    }

    return {
      success: false,
      error: 'Unable to get transaction status',
    };
  } catch (error: any) {
    console.error('Error getting transaction status:', error);
    return {
      success: false,
      error: error.message || 'Failed to get transaction status',
    };
  }
};

/**
 * Get user's transaction history (or all transactions if userId is undefined - admin only)
 */
export const getUserTransactions = async (
  userId: string | undefined,
  type?: 'airtime' | 'data',
  limit: number = 50,
  offset: number = 0
): Promise<Array<any>> => {
  try {
    let query = `
      SELECT 
        adt.*,
        u.name as user_name,
        u.email as user_email
      FROM airtime_data_transactions adt
      LEFT JOIN users u ON adt.user_id = u.id
    `;
    const params: any[] = [];

    if (userId) {
      query += ` WHERE adt.user_id = ?`;
      params.push(userId);
    }

    if (type) {
      query += userId ? ` AND adt.type = ?` : ` WHERE adt.type = ?`;
      params.push(type);
    }

    query += ` ORDER BY adt.created_at DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [transactions] = await pool.execute(query, params);
    return transactions as any[];
  } catch (error) {
    console.error('Error getting transactions:', error);
    return [];
  }
};


