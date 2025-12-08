import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { TicketPurchaseModel } from '../models/TicketPurchase';
import { EventModel } from '../models/Event';
import { PointsService } from '../services/pointsService';

/**
 * Verify ticket QR code (for event check-in)
 * @route   POST /api/v1/tickets/verify
 * @access  Private (Organizer/Admin)
 */
export const verifyTicket = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { qrCodeData, eventId } = req.body;

    if (!qrCodeData || !eventId) {
      return res.status(400).json({
        success: false,
        message: 'QR code data and event ID are required',
      });
    }

    // Parse QR code data - it's a JSON object with signature
    let qrData: any;
    try {
      qrData = typeof qrCodeData === 'string' ? JSON.parse(qrCodeData) : qrCodeData;
    } catch (error) {
      // Fallback: try parsing as pipe-separated format
      const qrParts = qrCodeData.split('|');
      if (qrParts.length < 3) {
        return res.status(400).json({
          success: false,
          message: 'Invalid QR code format',
        });
      }
      qrData = {
        purchaseId: qrParts[0],
        eventId: qrParts[1],
        userId: qrParts[2],
      };
    }

    const purchaseId = qrData.purchaseId || qrData.purchase_id;
    const qrEventId = qrData.eventId || qrData.event_id;
    const userId = qrData.userId || qrData.user_id;

    // Verify event ID matches
    if (qrEventId !== eventId) {
      return res.status(400).json({
        success: false,
        message: 'QR code does not match this event',
      });
    }

    // Get ticket purchase
    const purchase = await TicketPurchaseModel.findById(purchaseId);
    if (!purchase) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    // Verify purchase belongs to event
    if (purchase.event_id !== eventId) {
      return res.status(400).json({
        success: false,
        message: 'Ticket does not belong to this event',
      });
    }

    // Verify ticket is paid
    if (purchase.status !== 'paid') {
      return res.status(400).json({
        success: false,
        message: 'Ticket is not paid',
      });
    }

    // Check if ticket is already used
    if (purchase.used_at) {
      return res.status(400).json({
        success: false,
        message: 'Ticket has already been used',
        data: {
          usedAt: purchase.used_at,
        },
      });
    }

    // Get event to check if it has ended
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    // Get ticket information
    const { TicketModel } = await import('../models/Ticket');
    const ticket = await TicketModel.findById(purchase.ticket_id);
    const ticketType = ticket?.type_name || 'Standard';

    // Mark ticket as used
    await TicketPurchaseModel.update(purchaseId, {
      used_at: new Date(),
    });

    // Award attendance points (20 points for check-in)
    // Points are awarded regardless of event end date, but expire after 6 months of inactivity
    const now = new Date();
    const eventEndDate = new Date(event.end_date);
    const pointsAwarded = now >= eventEndDate ? 20 : 0;

    try {
      await PointsService.awardPoints({
        userId: purchase.user_id,
        points: 20,
        sourceType: 'event_attendance',
        sourceId: purchase.id,
        description: `Earned 20 PassPoints for attending ${event.title}`,
        // No expiresInMonths - will expire after 6 months of inactivity (handled by expiration service)
      });
    } catch (pointsError) {
      console.error('Error awarding attendance points:', pointsError);
      // Don't fail verification if points award fails
    }

    res.json({
      success: true,
      message: 'Ticket verified successfully',
      data: {
        purchaseId: purchase.id,
        ticketType: ticketType,
        verifiedAt: new Date(),
        pointsAwarded: pointsAwarded,
      },
    });
  } catch (error: any) {
    console.error('Verify ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify ticket',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

