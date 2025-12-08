import axios from 'axios';
import pool from '../config/database';
import { config } from '../config';
import { v4 as uuidv4 } from 'uuid';

// SmartSMS Solutions API Configuration
const SMARTSMS_BASE_URL = 'https://api.smartsmssolutions.com/sms/api.php';
const SMARTSMS_TOKEN = config.smartsms?.token || process.env.SMARTSMS_TOKEN || '';
const SMARTSMS_SENDER_ID = config.smartsms?.senderId || process.env.SMARTSMS_SENDER_ID || '';

interface SendSMSOptions {
  senderId?: string;
  type?: string;
  routing?: number;
}

interface SmartSMSResponse {
  success: boolean;
  message?: string;
  data?: any;
  message_id?: string;
  status?: string;
}

/**
 * Validate phone number format (Nigerian format)
 */
export const validatePhoneNumber = (phoneNumber: string): { valid: boolean; formatted?: string; error?: string } => {
  try {
    // Remove all non-digit characters
    let cleaned = phoneNumber.replace(/\D/g, '');

    // Check if it's a Nigerian number
    if (cleaned.startsWith('234')) {
      // Already has country code
      if (cleaned.length === 13) {
        return { valid: true, formatted: cleaned };
      }
    } else if (cleaned.startsWith('0')) {
      // Local format starting with 0
      if (cleaned.length === 11) {
        // Convert to international format
        cleaned = '234' + cleaned.substring(1);
        return { valid: true, formatted: cleaned };
      }
    } else if (cleaned.length === 10) {
      // Without leading 0
      cleaned = '234' + cleaned;
      return { valid: true, formatted: cleaned };
    }

    return { valid: false, error: 'Invalid phone number format' };
  } catch (error) {
    return { valid: false, error: 'Error validating phone number' };
  }
};

/**
 * Format phone number to international format
 */
export const formatPhoneNumber = (phoneNumber: string, countryCode: string = '234'): string => {
  const validation = validatePhoneNumber(phoneNumber);
  if (validation.valid && validation.formatted) {
    return validation.formatted;
  }
  return phoneNumber;
};

/**
 * Check if user has opted out of SMS
 */
export const checkOptOut = async (phoneNumber: string): Promise<boolean> => {
  try {
    const formatted = formatPhoneNumber(phoneNumber);
    const [rows] = await pool.execute(
      'SELECT id FROM sms_opt_outs WHERE phone_number = ?',
      [formatted]
    );
    return Array.isArray(rows) && rows.length > 0;
  } catch (error) {
    console.error('Error checking opt-out:', error);
    return false;
  }
};

/**
 * Opt out user from SMS
 */
export const optOutUser = async (userId: string, phoneNumber: string, reason?: string): Promise<boolean> => {
  try {
    const formatted = formatPhoneNumber(phoneNumber);
    const optOutId = uuidv4();
    
    await pool.execute(
      `INSERT INTO sms_opt_outs (id, user_id, phone_number, reason, created_at)
       VALUES (?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE reason = ?, created_at = NOW()`,
      [optOutId, userId, formatted, reason || null, reason || null]
    );

    return true;
  } catch (error) {
    console.error('Error opting out user:', error);
    return false;
  }
};

/**
 * Send single SMS using SmartSMS Solutions API
 */
export const sendSMS = async (
  phoneNumber: string,
  message: string,
  options: SendSMSOptions = {}
): Promise<{ success: boolean; messageId?: string; error?: string; response?: any }> => {
  try {
    // Validate phone number
    const validation = validatePhoneNumber(phoneNumber);
    if (!validation.valid) {
      return { success: false, error: validation.error || 'Invalid phone number' };
    }

    // Check opt-out
    const isOptedOut = await checkOptOut(phoneNumber);
    if (isOptedOut) {
      return { success: false, error: 'User has opted out of SMS' };
    }

    const formattedPhone = validation.formatted!;
    const senderId = options.senderId || SMARTSMS_SENDER_ID;
    const type = options.type || '0'; // 0 = plain text, 1 = flash, 2 = unicode
    const routing = options.routing || 3; // 3 = standard route

    // SmartSMS Solutions API endpoint
    const params = new URLSearchParams({
      token: SMARTSMS_TOKEN,
      to: formattedPhone,
      message: message,
      sender: senderId,
      type: type,
      routing: routing.toString(),
    });

    const response = await axios.get(`${SMARTSMS_BASE_URL}?${params.toString()}`);

    // Parse SmartSMS response
    // Response format can be: "OK|message_id", "1000|message_id", or JSON
    let responseText = response.data;
    
    // Handle JSON response
    if (typeof responseText === 'object') {
      if (responseText.success || responseText.status === 'success' || responseText.code === '1000') {
        return {
          success: true,
          messageId: responseText.message_id || responseText.id || responseText.data?.message_id,
          response: responseText,
        };
      } else {
        return {
          success: false,
          error: responseText.message || responseText.error || 'Failed to send SMS',
          response: responseText,
        };
      }
    }
    
    // Handle string response
    if (typeof responseText === 'string') {
      const parts = responseText.split('|');
      
      // Success codes: OK, 1000, SUCCESS
      if (parts[0] === 'OK' || parts[0] === '1000' || parts[0] === 'SUCCESS' || parts[0].includes('OK')) {
        const messageId = parts[1] || parts[0];
        return {
          success: true,
          messageId: messageId,
          response: responseText,
        };
      } else {
        return {
          success: false,
          error: parts[1] || parts[0] || 'Failed to send SMS',
          response: responseText,
        };
      }
    }

    // Default error
    return {
      success: false,
      error: 'Unexpected response format',
      response: responseText,
    };
  } catch (error: any) {
    console.error('Error sending SMS:', error);
    return {
      success: false,
      error: error.message || 'Failed to send SMS',
    };
  }
};

/**
 * Send bulk SMS
 */
export const sendBulkSMS = async (
  recipients: Array<{ phoneNumber: string; userId: string; message?: string }>,
  message: string,
  campaignId?: string
): Promise<{ successCount: number; failureCount: number; results: Array<{ phoneNumber: string; success: boolean; messageId?: string; error?: string }> }> => {
  const results: Array<{ phoneNumber: string; success: boolean; messageId?: string; error?: string }> = [];
  let successCount = 0;
  let failureCount = 0;

  for (const recipient of recipients) {
    // Check opt-out
    const isOptedOut = await checkOptOut(recipient.phoneNumber);
    if (isOptedOut) {
      results.push({
        phoneNumber: recipient.phoneNumber,
        success: false,
        error: 'User opted out',
      });
      failureCount++;
      continue;
    }

    const msg = recipient.message || message;
    const result = await sendSMS(recipient.phoneNumber, msg);

    if (result.success) {
      successCount++;
      
      // Save to database if campaign ID provided
      if (campaignId && result.messageId) {
        try {
          const messageId = uuidv4();
          await pool.execute(
            `INSERT INTO sms_messages 
             (id, campaign_id, recipient_id, phone_number, message, status, provider_message_id, sent_at, created_at)
             VALUES (?, ?, ?, ?, ?, 'sent', ?, NOW(), NOW())`,
            [messageId, campaignId, recipient.userId, recipient.phoneNumber, msg, result.messageId]
          );
        } catch (error) {
          console.error('Error saving SMS message:', error);
        }
      }
    } else {
      failureCount++;
      
      // Save failed message to database
      if (campaignId) {
        try {
          const messageId = uuidv4();
          await pool.execute(
            `INSERT INTO sms_messages 
             (id, campaign_id, recipient_id, phone_number, message, status, error_message, created_at)
             VALUES (?, ?, ?, ?, ?, 'failed', ?, NOW())`,
            [messageId, campaignId, recipient.userId, recipient.phoneNumber, msg, result.error || 'Unknown error']
          );
        } catch (error) {
          console.error('Error saving failed SMS message:', error);
        }
      }
    }

    results.push({
      phoneNumber: recipient.phoneNumber,
      success: result.success,
      messageId: result.messageId,
      error: result.error,
    });

    // Add small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  return { successCount, failureCount, results };
};

/**
 * Get delivery status from SmartSMS Solutions
 */
export const getDeliveryStatus = async (messageId: string): Promise<{ status: string; delivered: boolean; error?: string }> => {
  try {
    if (!SMARTSMS_TOKEN) {
      return { status: 'unknown', delivered: false, error: 'SmartSMS token not configured' };
    }

    // SmartSMS Solutions delivery status endpoint
    const params = new URLSearchParams({
      token: SMARTSMS_TOKEN,
      message_id: messageId,
    });

    const response = await axios.get(`${SMARTSMS_BASE_URL}?${params.toString()}`);

    // Parse response
    const responseText = response.data;
    
    // Response format varies, typically: "DELIVERED" or "PENDING" or "FAILED"
    if (responseText.includes('DELIVERED') || responseText.includes('delivered')) {
      return { status: 'delivered', delivered: true };
    } else if (responseText.includes('PENDING') || responseText.includes('pending')) {
      return { status: 'pending', delivered: false };
    } else if (responseText.includes('FAILED') || responseText.includes('failed')) {
      return { status: 'failed', delivered: false };
    }

    return { status: 'unknown', delivered: false };
  } catch (error: any) {
    console.error('Error getting delivery status:', error);
    return { status: 'error', delivered: false, error: error.message };
  }
};

/**
 * Update delivery status in database
 */
export const updateDeliveryStatus = async (messageId: string, status: string, deliveredAt?: Date): Promise<boolean> => {
  try {
    const updateFields: string[] = ['status = ?'];
    const params: any[] = [status];

    if (deliveredAt) {
      updateFields.push('delivered_at = ?');
      params.push(deliveredAt);
    }

    params.push(messageId);

    await pool.execute(
      `UPDATE sms_messages SET ${updateFields.join(', ')}, updated_at = NOW() WHERE provider_message_id = ?`,
      params
    );

    return true;
  } catch (error) {
    console.error('Error updating delivery status:', error);
    return false;
  }
};

