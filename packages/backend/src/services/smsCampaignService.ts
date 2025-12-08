import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import { sendBulkSMS, formatPhoneNumber, checkOptOut } from './smsService';
import { deductFunds, getWalletBalance } from './walletService';

interface CreateCampaignData {
  eventId: string;
  organizerId: string;
  name: string;
  message: string;
  templateId?: string;
  recipientType: 'all' | 'purchased' | 'bookmarked' | 'custom';
  recipientFilters?: any;
  scheduledAt?: Date;
}

interface Recipient {
  userId: string;
  phoneNumber: string;
  name?: string;
}

/**
 * Get recipients based on campaign filters
 */
export const getRecipients = async (campaignData: CreateCampaignData): Promise<Recipient[]> => {
  const { eventId, recipientType, recipientFilters } = campaignData;
  const recipients: Recipient[] = [];

  try {
    if (recipientType === 'all') {
      // Get all users who have any interaction with the event
      const [users] = await pool.execute(
        `SELECT DISTINCT u.id, u.phone, u.name
         FROM users u
         LEFT JOIN ticket_purchases tp ON u.id = tp.user_id AND tp.event_id = ?
         LEFT JOIN bookmarks b ON u.id = b.user_id AND b.event_id = ?
         WHERE (tp.id IS NOT NULL OR b.id IS NOT NULL)
         AND u.phone IS NOT NULL
         AND u.sms_opt_in = TRUE
         AND u.sms_notifications_enabled = TRUE`,
        [eventId, eventId]
      );

      const userArray = users as any[];
      for (const user of userArray) {
        if (user.phone) {
          const formatted = formatPhoneNumber(user.phone);
          const isOptedOut = await checkOptOut(formatted);
          if (!isOptedOut) {
            recipients.push({
              userId: user.id,
              phoneNumber: formatted,
              name: user.name,
            });
          }
        }
      }
    } else if (recipientType === 'purchased') {
      // Get users who purchased tickets
      const [users] = await pool.execute(
        `SELECT DISTINCT u.id, u.phone, u.name
         FROM users u
         INNER JOIN ticket_purchases tp ON u.id = tp.user_id
         WHERE tp.event_id = ?
         AND tp.status = 'paid'
         AND u.phone IS NOT NULL
         AND u.sms_opt_in = TRUE
         AND u.sms_notifications_enabled = TRUE`,
        [eventId]
      );

      const userArray = users as any[];
      for (const user of userArray) {
        if (user.phone) {
          const formatted = formatPhoneNumber(user.phone);
          const isOptedOut = await checkOptOut(formatted);
          if (!isOptedOut) {
            recipients.push({
              userId: user.id,
              phoneNumber: formatted,
              name: user.name,
            });
          }
        }
      }
    } else if (recipientType === 'bookmarked') {
      // Get users who bookmarked the event
      const [users] = await pool.execute(
        `SELECT DISTINCT u.id, u.phone, u.name
         FROM users u
         INNER JOIN bookmarks b ON u.id = b.user_id
         WHERE b.event_id = ?
         AND u.phone IS NOT NULL
         AND u.sms_opt_in = TRUE
         AND u.sms_notifications_enabled = TRUE`,
        [eventId]
      );

      const userArray = users as any[];
      for (const user of userArray) {
        if (user.phone) {
          const formatted = formatPhoneNumber(user.phone);
          const isOptedOut = await checkOptOut(formatted);
          if (!isOptedOut) {
            recipients.push({
              userId: user.id,
              phoneNumber: formatted,
              name: user.name,
            });
          }
        }
      }
    } else if (recipientType === 'custom' && recipientFilters) {
      // Custom filters - can be extended based on needs
      let query = `
        SELECT DISTINCT u.id, u.phone, u.name
        FROM users u
        INNER JOIN ticket_purchases tp ON u.id = tp.user_id
        WHERE tp.event_id = ?
        AND tp.status = 'paid'
        AND u.phone IS NOT NULL
        AND u.sms_opt_in = TRUE
        AND u.sms_notifications_enabled = TRUE
      `;
      const params: any[] = [eventId];

      // Add custom filters here if needed
      if (recipientFilters.ticketType) {
        query += ` AND tp.ticket_id = ?`;
        params.push(recipientFilters.ticketType);
      }

      const [users] = await pool.execute(query, params);
      const userArray = users as any[];
      for (const user of userArray) {
        if (user.phone) {
          const formatted = formatPhoneNumber(user.phone);
          const isOptedOut = await checkOptOut(formatted);
          if (!isOptedOut) {
            recipients.push({
              userId: user.id,
              phoneNumber: formatted,
              name: user.name,
            });
          }
        }
      }
    }

    return recipients;
  } catch (error) {
    console.error('Error getting recipients:', error);
    return [];
  }
};

/**
 * Create SMS campaign
 */
export const createCampaign = async (campaignData: CreateCampaignData): Promise<string> => {
  const campaignId = uuidv4();
  const recipients = await getRecipients(campaignData);

  await pool.execute(
    `INSERT INTO sms_campaigns 
     (id, event_id, organizer_id, name, message, template_id, recipient_type, recipient_filters, 
      scheduled_at, status, total_recipients, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [
      campaignId,
      campaignData.eventId,
      campaignData.organizerId,
      campaignData.name,
      campaignData.message,
      campaignData.templateId || null,
      campaignData.recipientType,
      JSON.stringify(campaignData.recipientFilters || {}),
      campaignData.scheduledAt || null,
      campaignData.scheduledAt ? 'scheduled' : 'draft',
      recipients.length,
    ]
  );

  return campaignId;
};

// SMS cost per message in NGN (configurable, default 4 NGN)
const SMS_COST_PER_MESSAGE = parseFloat(process.env.SMS_COST_PER_MESSAGE || '4');

/**
 * Send campaign
 */
export const sendCampaign = async (
  campaignId: string,
  organizerId?: string,
  paymentMethod: 'wallet' | 'gateway' = 'gateway'
): Promise<{ success: boolean; error?: string; data?: any }> => {
  try {
    // Get campaign
    const [campaigns] = await pool.execute(
      `SELECT * FROM sms_campaigns WHERE id = ?`,
      [campaignId]
    );

    const campaignArray = campaigns as any[];
    if (campaignArray.length === 0) {
      return { success: false, error: 'Campaign not found' };
    }

    const campaign = campaignArray[0];

    if (campaign.status === 'completed' || campaign.status === 'sending') {
      return { success: false, error: 'Campaign already sent or in progress' };
    }

    // Get recipients to calculate cost
    const recipients = await getRecipients({
      eventId: campaign.event_id,
      organizerId: campaign.organizer_id,
      name: campaign.name,
      message: campaign.message,
      recipientType: campaign.recipient_type,
      recipientFilters: campaign.recipient_filters ? JSON.parse(campaign.recipient_filters) : null,
    });

    if (recipients.length === 0) {
      await pool.execute(
        `UPDATE sms_campaigns SET status = 'failed', updated_at = NOW() WHERE id = ?`,
        [campaignId]
      );
      return { success: false, error: 'No recipients found' };
    }

    // Calculate total cost (SMS cost per message * number of recipients)
    const totalCost = recipients.length * SMS_COST_PER_MESSAGE;

    // Handle wallet payment if selected
    if (paymentMethod === 'wallet' && organizerId) {
      const walletBalance = await getWalletBalance(organizerId);
      if (walletBalance < totalCost) {
        return {
          success: false,
          error: `Insufficient wallet balance. Your balance is ₦${walletBalance.toFixed(2)}, but you need ₦${totalCost.toFixed(2)} for ${recipients.length} SMS`,
        };
      }

      // Deduct from wallet first
      const deductResult = await deductFunds(
        organizerId,
        totalCost,
        'sms_campaign',
        `SMS Campaign: ${campaign.name} - ${recipients.length} messages`,
        campaignId,
        {
          campaignId,
          eventId: campaign.event_id,
          recipientCount: recipients.length,
          costPerMessage: SMS_COST_PER_MESSAGE,
        }
      );

      if (!deductResult.success) {
        return {
          success: false,
          error: deductResult.error || 'Failed to deduct from wallet',
        };
      }
    }

    // Update status to sending
    await pool.execute(
      `UPDATE sms_campaigns SET status = 'sending', updated_at = NOW() WHERE id = ?`,
      [campaignId]
    );

    // Send bulk SMS
    const result = await sendBulkSMS(
      recipients.map(r => ({ phoneNumber: r.phoneNumber, userId: r.userId })),
      campaign.message,
      campaignId
    );

    // Update campaign status
    await pool.execute(
      `UPDATE sms_campaigns 
       SET status = 'completed', 
           sent_count = ?, 
           failed_count = ?,
           updated_at = NOW()
       WHERE id = ?`,
      [result.successCount, result.failureCount, campaignId]
    );

    // If wallet payment and some messages failed, refund proportional amount
    if (paymentMethod === 'wallet' && organizerId && result.failureCount > 0) {
      const refundAmount = result.failureCount * SMS_COST_PER_MESSAGE;
      if (refundAmount > 0) {
        const { addFunds } = await import('./walletService');
        try {
          await addFunds(
            organizerId,
            refundAmount,
            `Refund for failed SMS: Campaign ${campaign.name}`,
            {
              campaignId,
              refundReason: 'failed_sms',
              failedCount: result.failureCount,
            }
          );
        } catch (refundError) {
          console.error('Error refunding wallet after failed SMS:', refundError);
          // Don't fail the entire operation if refund fails
        }
      }
    }

    return {
      success: true,
      data: {
        sentCount: result.successCount,
        failedCount: result.failureCount,
        totalCost: paymentMethod === 'wallet' ? totalCost : undefined,
      },
    };
  } catch (error: any) {
    console.error('Error sending campaign:', error);
    
    // Update campaign status to failed
    await pool.execute(
      `UPDATE sms_campaigns SET status = 'failed', updated_at = NOW() WHERE id = ?`,
      [campaignId]
    );

    // If wallet payment was used and we failed, try to refund
    if (paymentMethod === 'wallet' && organizerId) {
      try {
        // Get campaign details for refund
        const [campaigns] = await pool.execute(
          `SELECT * FROM sms_campaigns WHERE id = ?`,
          [campaignId]
        );
        const campaignArray = campaigns as any[];
        if (campaignArray.length > 0) {
          const campaign = campaignArray[0];
          const recipients = await getRecipients({
            eventId: campaign.event_id,
            organizerId: campaign.organizer_id,
            name: campaign.name,
            message: campaign.message,
            recipientType: campaign.recipient_type,
            recipientFilters: campaign.recipient_filters ? JSON.parse(campaign.recipient_filters) : null,
          });
          const refundAmount = recipients.length * SMS_COST_PER_MESSAGE;
          if (refundAmount > 0) {
            const { addFunds } = await import('./walletService');
            await addFunds(
              organizerId,
              refundAmount,
              `Refund for failed SMS campaign: ${campaign.name}`,
              {
                campaignId,
                refundReason: 'campaign_failed',
              }
            );
          }
        }
      } catch (refundError) {
        console.error('Error refunding wallet after campaign failure:', refundError);
      }
    }

    return { success: false, error: error.message || 'Failed to send campaign' };
  }
};

/**
 * Get campaign status
 */
export const getCampaignStatus = async (campaignId: string): Promise<any> => {
  const [campaigns] = await pool.execute(
    `SELECT * FROM sms_campaigns WHERE id = ?`,
    [campaignId]
  );

  const campaignArray = campaigns as any[];
  if (campaignArray.length === 0) {
    return null;
  }

  const campaign = campaignArray[0];

  // Get message statistics
  const [stats] = await pool.execute(
    `SELECT 
       COUNT(*) as total,
       SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent,
       SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered,
       SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
     FROM sms_messages WHERE campaign_id = ?`,
    [campaignId]
  );

  const statsArray = stats as any[];
  const statistics = statsArray[0] || {};

  return {
    ...campaign,
    recipient_filters: campaign.recipient_filters ? JSON.parse(campaign.recipient_filters) : null,
    statistics: {
      total: Number(statistics.total || 0),
      sent: Number(statistics.sent || 0),
      delivered: Number(statistics.delivered || 0),
      failed: Number(statistics.failed || 0),
    },
  };
};

/**
 * Cancel campaign
 */
export const cancelCampaign = async (campaignId: string): Promise<boolean> => {
  try {
    await pool.execute(
      `UPDATE sms_campaigns SET status = 'cancelled', updated_at = NOW() WHERE id = ? AND status IN ('draft', 'scheduled')`,
      [campaignId]
    );
    return true;
  } catch (error) {
    console.error('Error cancelling campaign:', error);
    return false;
  }
};



