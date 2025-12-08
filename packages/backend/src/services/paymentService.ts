import axios from 'axios';
import { config } from '../config';

// Paystack API base URL
const PAYSTACK_BASE_URL = 'https://api.paystack.co';

export type PaymentProvider = 'flutterwave' | 'paystack';

export interface PaymentInitData {
  amount: number;
  email: string;
  currency?: string;
  reference?: string;
  metadata?: Record<string, any>;
  callbackUrl?: string;
}

export interface PaymentInitResponse {
  success: boolean;
  provider: PaymentProvider;
  authorizationUrl?: string;
  accessCode?: string;
  reference: string;
  message?: string;
  error?: string;
}

export interface PaymentVerifyResponse {
  success: boolean;
  provider: PaymentProvider;
  status: 'success' | 'failed' | 'pending';
  amount: number;
  currency: string;
  reference: string;
  transactionId?: string;
  customer?: {
    email: string;
    name?: string;
  };
  metadata?: Record<string, any>;
  message?: string;
}

/**
 * Initialize Flutterwave payment
 */
const initializeFlutterwave = async (
  data: PaymentInitData
): Promise<PaymentInitResponse> => {
  if (!config.flutterwave.secretKey || config.flutterwave.secretKey.trim() === '') {
    return {
      success: false,
      provider: 'flutterwave',
      reference: data.reference || '',
      message: 'Flutterwave is not configured. Please use Paystack for now.',
      error: 'FLUTTERWAVE_NOT_CONFIGURED',
    };
  }

  try {
    const reference = data.reference || `FLW-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const currency = data.currency || 'NGN';

    const response = await axios.post(
      'https://api.flutterwave.com/v3/payments',
      {
        tx_ref: reference,
        amount: data.amount,
        currency: currency,
        redirect_url: data.callbackUrl || `${config.frontend.mobileAppUrl}/payment/callback`,
        payment_options: 'card, banktransfer, ussd',
        customer: {
          email: data.email,
        },
        customizations: {
          title: 'Passpro Ticket Purchase',
          description: 'Event ticket payment',
        },
        meta: data.metadata || {},
      },
      {
        headers: {
          Authorization: `Bearer ${config.flutterwave.secretKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (response.data.status === 'success') {
      return {
        success: true,
        provider: 'flutterwave',
        authorizationUrl: response.data.data.link,
        reference: reference,
      };
    }

    return {
      success: false,
      provider: 'flutterwave',
      reference: reference,
      message: response.data.message || 'Payment initialization failed',
    };
  } catch (error: any) {
    console.error('Flutterwave initialization error:', error);
    return {
      success: false,
      provider: 'flutterwave',
      reference: data.reference || '',
      message: error.response?.data?.message || 'Payment initialization failed',
    };
  }
};

/**
 * Initialize Paystack payment
 */
const initializePaystack = async (
  data: PaymentInitData
): Promise<PaymentInitResponse> => {
  if (!config.paystack.secretKey) {
    return {
      success: false,
      provider: 'paystack',
      reference: data.reference || '',
      message: 'Paystack not configured',
    };
  }

  try {
    const reference = data.reference || `PSK-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const currency = data.currency || 'NGN';
    const amountInKobo = Math.round(data.amount * 100); // Convert to kobo

    const response = await axios.post(
      `${PAYSTACK_BASE_URL}/transaction/initialize`,
      {
        email: data.email,
        amount: amountInKobo,
        currency: currency,
        reference: reference,
        callback_url: data.callbackUrl || `${config.frontend.mobileAppUrl}/payment/callback`,
        metadata: data.metadata || {},
      },
      {
        headers: {
          Authorization: `Bearer ${config.paystack.secretKey}`,
          'Content-Type': 'application/json',
        },
      }
    );

    if (response.data.status) {
      return {
        success: true,
        provider: 'paystack',
        authorizationUrl: response.data.data.authorization_url,
        accessCode: response.data.data.access_code,
        reference: reference,
      };
    }

    return {
      success: false,
      provider: 'paystack',
      reference: reference,
      message: response.data.message || 'Payment initialization failed',
    };
  } catch (error: any) {
    console.error('Paystack initialization error:', error);
    return {
      success: false,
      provider: 'paystack',
      reference: data.reference || '',
      message: error.response?.data?.message || error.message || 'Payment initialization failed',
    };
  }
};

/**
 * Initialize payment with specified provider
 */
export const initializePayment = async (
  provider: PaymentProvider,
  data: PaymentInitData
): Promise<PaymentInitResponse> => {
  switch (provider) {
    case 'flutterwave':
      return initializeFlutterwave(data);
    case 'paystack':
      return initializePaystack(data);
    default:
      return {
        success: false,
        provider,
        reference: data.reference || '',
        message: 'Invalid payment provider',
      };
  }
};

/**
 * Verify Flutterwave payment
 */
const verifyFlutterwave = async (
  transactionId: string
): Promise<PaymentVerifyResponse> => {
  try {
    const response = await axios.get(
      `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
      {
        headers: {
          Authorization: `Bearer ${config.flutterwave.secretKey}`,
        },
      }
    );

    if (response.data.status === 'success') {
      const transaction = response.data.data;
      return {
        success: true,
        provider: 'flutterwave',
        status: transaction.status === 'successful' ? 'success' : 'failed',
        amount: transaction.amount,
        currency: transaction.currency,
        reference: transaction.tx_ref,
        transactionId: transaction.id.toString(),
        customer: {
          email: transaction.customer?.email,
          name: transaction.customer?.name,
        },
        metadata: transaction.meta || {},
      };
    }

    return {
      success: false,
      provider: 'flutterwave',
      status: 'failed',
      amount: 0,
      currency: 'NGN',
      reference: transactionId,
      message: response.data.message || 'Payment verification failed',
    };
  } catch (error: any) {
    console.error('Flutterwave verification error:', error);
    return {
      success: false,
      provider: 'flutterwave',
      status: 'failed',
      amount: 0,
      currency: 'NGN',
      reference: transactionId,
      message: error.response?.data?.message || 'Payment verification failed',
    };
  }
};

/**
 * Verify Paystack payment
 */
const verifyPaystack = async (
  reference: string
): Promise<PaymentVerifyResponse> => {
  if (!config.paystack.secretKey) {
    return {
      success: false,
      provider: 'paystack',
      status: 'failed',
      amount: 0,
      currency: 'NGN',
      reference: reference,
      message: 'Paystack not configured',
    };
  }

  try {
    const response = await axios.get(
      `${PAYSTACK_BASE_URL}/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${config.paystack.secretKey}`,
        },
      }
    );

    if (response.data.status) {
      const transaction = response.data.data;
      return {
        success: true,
        provider: 'paystack',
        status: transaction.status === 'success' ? 'success' : 'failed',
        amount: transaction.amount / 100, // Convert from kobo
        currency: transaction.currency,
        reference: transaction.reference,
        transactionId: transaction.id.toString(),
        customer: {
          email: transaction.customer?.email,
          name: `${transaction.customer?.first_name || ''} ${transaction.customer?.last_name || ''}`.trim(),
        },
        metadata: transaction.metadata || {},
      };
    }

    return {
      success: false,
      provider: 'paystack',
      status: 'failed',
      amount: 0,
      currency: 'NGN',
      reference: reference,
      message: response.data.message || 'Payment verification failed',
    };
  } catch (error: any) {
    console.error('Paystack verification error:', error);
    return {
      success: false,
      provider: 'paystack',
      status: 'failed',
      amount: 0,
      currency: 'NGN',
      reference: reference,
      message: error.response?.data?.message || error.message || 'Payment verification failed',
    };
  }
};

/**
 * Verify payment with specified provider
 */
export const verifyPayment = async (
  provider: PaymentProvider,
  transactionIdOrReference: string
): Promise<PaymentVerifyResponse> => {
  switch (provider) {
    case 'flutterwave':
      return verifyFlutterwave(transactionIdOrReference);
    case 'paystack':
      return verifyPaystack(transactionIdOrReference);
    default:
      return {
        success: false,
        provider,
        status: 'failed',
        amount: 0,
        currency: 'NGN',
        reference: transactionIdOrReference,
        message: 'Invalid payment provider',
      };
  }
};

