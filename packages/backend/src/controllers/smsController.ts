import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import {
  sendSMS,
  sendBulkSMS,
  validatePhoneNumber,
  formatPhoneNumber,
  getDeliveryStatus,
  optOutUser,
  checkOptOut,
} from '../services/smsService';
import {
  createCampaign,
  sendCampaign,
  getCampaignStatus,
  cancelCampaign,
  getRecipients,
} from '../services/smsCampaignService';

/**
 * Validate phone number
 * @route POST /api/v1/sms/validate-phone
 */
export const validatePhone = async (req: AuthRequest, res: Response) => {
  try {
    const { phoneNumber } = req.body;

    if (!phoneNumber) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required',
      });
    }

    const validation = validatePhoneNumber(phoneNumber);

    res.json({
      success: true,
      data: {
        valid: validation.valid,
        formatted: validation.formatted,
        error: validation.error,
      },
    });
  } catch (error: any) {
    console.error('Validate phone error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to validate phone number',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Send single SMS
 * @route POST /api/v1/sms/send
 */
export const sendSingleSMS = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { phoneNumber, message, senderId } = req.body;

    if (!phoneNumber || !message) {
      return res.status(400).json({
        success: false,
        message: 'Phone number and message are required',
      });
    }

    const result = await sendSMS(phoneNumber, message, { senderId });

    if (result.success) {
      res.json({
        success: true,
        message: 'SMS sent successfully',
        data: {
          messageId: result.messageId,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to send SMS',
      });
    }
  } catch (error: any) {
    console.error('Send SMS error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send SMS',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get delivery status
 * @route GET /api/v1/sms/delivery-status/:messageId
 */
export const getSMSDeliveryStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { messageId } = req.params;

    if (!messageId) {
      return res.status(400).json({
        success: false,
        message: 'Message ID is required',
      });
    }

    // Try to get from database first
    const [messages] = await pool.execute(
      `SELECT * FROM sms_messages WHERE provider_message_id = ? OR id = ?`,
      [messageId, messageId]
    );

    const messagesArray = messages as any[];
    let status = { status: 'unknown', delivered: false };

    if (messagesArray.length > 0) {
      const message = messagesArray[0];
      status = {
        status: message.status,
        delivered: message.status === 'delivered',
      };
    } else {
      // Query provider API
      status = await getDeliveryStatus(messageId);
    }

    res.json({
      success: true,
      data: status,
    });
  } catch (error: any) {
    console.error('Get delivery status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get delivery status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Create SMS campaign
 * @route POST /api/v1/sms/campaigns
 */
export const createSmsCampaign = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { eventId, name, message, templateId, recipientType, recipientFilters, scheduledAt } = req.body;

    if (!eventId || !name || !message || !recipientType) {
      return res.status(400).json({
        success: false,
        message: 'Event ID, name, message, and recipient type are required',
      });
    }

    // Verify user is organizer and owns the event
    const [events] = await pool.execute(
      `SELECT id FROM events WHERE id = ? AND organizer_id = ?`,
      [eventId, req.user.id]
    );

    if ((events as any[]).length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to create campaigns for this event',
      });
    }

    const campaignId = await createCampaign({
      eventId,
      organizerId: req.user.id,
      name,
      message,
      templateId,
      recipientType,
      recipientFilters,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
    });

    res.json({
      success: true,
      message: 'Campaign created successfully',
      data: {
        campaignId,
      },
    });
  } catch (error: any) {
    console.error('Create campaign error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create campaign',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get all campaigns for organizer (or all campaigns for admin)
 * @route GET /api/v1/sms/campaigns
 */
export const getCampaigns = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { eventId, status, limit = 50, offset = 0 } = req.query;
    const isAdmin = req.user.role === 'admin';

    let query = `
      SELECT 
        sc.*,
        e.title as event_title,
        u.name as organizer_name,
        u.email as organizer_email
      FROM sms_campaigns sc
      INNER JOIN events e ON sc.event_id = e.id
      LEFT JOIN users u ON sc.organizer_id = u.id
    `;
    const params: any[] = [];

    if (!isAdmin) {
      query += ` WHERE sc.organizer_id = ?`;
      params.push(req.user.id);
    } else {
      query += ` WHERE 1=1`;
    }

    if (eventId) {
      query += ` AND sc.event_id = ?`;
      params.push(eventId);
    }

    if (status) {
      query += ` AND sc.status = ?`;
      params.push(status);
    }

    query += ` ORDER BY sc.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [campaigns] = await pool.execute(query, params);

    const campaignsArray = (campaigns as any[]).map((campaign) => ({
      ...campaign,
      recipient_filters: campaign.recipient_filters ? JSON.parse(campaign.recipient_filters) : null,
    }));

    res.json({
      success: true,
      data: {
        campaigns: campaignsArray,
        total: campaignsArray.length,
      },
    });
  } catch (error: any) {
    console.error('Get campaigns error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get campaigns',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get campaign details
 * @route GET /api/v1/sms/campaigns/:id
 */
export const getCampaignDetails = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { id } = req.params;
    const isAdmin = req.user.role === 'admin';

    const campaign = await getCampaignStatus(id);

    if (!campaign) {
      return res.status(404).json({
        success: false,
        message: 'Campaign not found',
      });
    }

    // Verify ownership (admin can view all)
    if (!isAdmin && campaign.organizer_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this campaign',
      });
    }

    res.json({
      success: true,
      data: campaign,
    });
  } catch (error: any) {
    console.error('Get campaign details error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get campaign details',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Send campaign
 * @route POST /api/v1/sms/campaigns/:id/send
 */
export const sendSmsCampaign = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { id } = req.params;
    const { paymentMethod = 'gateway' } = req.body;

    // Validate payment method
    const validPaymentMethods = ['wallet', 'gateway'];
    if (paymentMethod && !validPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method. Must be "wallet" or "gateway"',
      });
    }

    // Verify ownership
    const [campaigns] = await pool.execute(
      `SELECT organizer_id, total_recipients FROM sms_campaigns WHERE id = ?`,
      [id]
    );

    if ((campaigns as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Campaign not found',
      });
    }

    const campaign = (campaigns as any[])[0];

    if (campaign.organizer_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to send this campaign',
      });
    }

    const result = await sendCampaign(id, req.user.id, paymentMethod);

    if (result.success) {
      res.json({
        success: true,
        message: 'Campaign sent successfully',
        data: result.data,
      });
    } else {
      res.status(400).json({
        success: false,
        message: result.error || 'Failed to send campaign',
      });
    }
  } catch (error: any) {
    console.error('Send campaign error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send campaign',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Cancel campaign
 * @route DELETE /api/v1/sms/campaigns/:id
 */
export const cancelSmsCampaign = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { id } = req.params;

    // Verify ownership
    const [campaigns] = await pool.execute(
      `SELECT organizer_id FROM sms_campaigns WHERE id = ?`,
      [id]
    );

    if ((campaigns as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Campaign not found',
      });
    }

    if ((campaigns as any[])[0].organizer_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to cancel this campaign',
      });
    }

    const success = await cancelCampaign(id);

    if (success) {
      res.json({
        success: true,
        message: 'Campaign cancelled successfully',
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Failed to cancel campaign',
      });
    }
  } catch (error: any) {
    console.error('Cancel campaign error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel campaign',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Opt out of SMS
 * @route POST /api/v1/sms/opt-out
 */
export const optOut = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { phoneNumber, reason } = req.body;

    if (!phoneNumber) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required',
      });
    }

    const success = await optOutUser(req.user.id, phoneNumber, reason);

    if (success) {
      // Update user preferences
      await pool.execute(
        `UPDATE users SET sms_opt_in = FALSE, sms_notifications_enabled = FALSE WHERE id = ?`,
        [req.user.id]
      );

      res.json({
        success: true,
        message: 'Successfully opted out of SMS',
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Failed to opt out',
      });
    }
  } catch (error: any) {
    console.error('Opt out error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to opt out',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get all SMS messages (admin only)
 * @route GET /api/v1/sms/messages
 */
export const getAllMessages = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required',
      });
    }

    const { campaignId, status, limit = 100, offset = 0 } = req.query;

    let query = `
      SELECT 
        sm.*,
        sc.name as campaign_name,
        u.name as recipient_name,
        u.email as recipient_email
      FROM sms_messages sm
      LEFT JOIN sms_campaigns sc ON sm.campaign_id = sc.id
      LEFT JOIN users u ON sm.recipient_id = u.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (campaignId) {
      query += ` AND sm.campaign_id = ?`;
      params.push(campaignId);
    }

    if (status) {
      query += ` AND sm.status = ?`;
      params.push(status);
    }

    query += ` ORDER BY sm.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [messages] = await pool.execute(query, params);

    res.json({
      success: true,
      data: {
        messages: messages as any[],
        total: (messages as any[]).length,
      },
    });
  } catch (error: any) {
    console.error('Get all messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get messages',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};


