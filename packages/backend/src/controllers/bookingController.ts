import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { AuthRequest } from '../middleware/auth';
import { TicketModel } from '../models/Ticket';
import { TicketPurchaseModel, CreateTicketPurchaseData } from '../models/TicketPurchase';
import { TransactionModel } from '../models/Transaction';
import { EventModel } from '../models/Event';
import { UserModel } from '../models/User';
import { generateTicketQRCode } from '../services/qrCodeService';
import { sendTicketPDF } from '../services/emailService';
import { initializePayment, PaymentInitData } from '../services/paymentService';
import { sendUserNotification } from '../services/notificationService';
import { NOTIFICATION_TYPES } from '@passpro/shared';
import { v4 as uuidv4 } from 'uuid';
import puppeteer from 'puppeteer';

interface TicketSelection {
  ticket_id: string;
  quantity: number;
}

/**
 * Book tickets for an event
 * @route POST /api/v1/bookings
 */
export const bookTickets = async (req: AuthRequest, res: Response) => {
  try {
    // Log incoming request for debugging
    console.log('=== Booking Request ===');
    console.log('Body:', JSON.stringify(req.body, null, 2));
    console.log('User:', req.user?.id);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { event_id, ticket_selections, payment_provider = 'paystack', points_to_use } = req.body;

    // Validate payment provider configuration
    if (payment_provider === 'flutterwave') {
      const { config } = require('../config');
      if (!config.flutterwave.secretKey || config.flutterwave.secretKey.trim() === '') {
        return res.status(400).json({
          success: false,
          message: 'Flutterwave payment is not yet available. Please use Paystack for now.',
          error: 'FLUTTERWAVE_NOT_CONFIGURED',
        });
      }
    }

    // Validate event exists
    const event = await EventModel.findById(event_id);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    // Validate event is published
    if (event.status !== 'published') {
      return res.status(400).json({
        success: false,
        message: 'Event is not available for booking',
      });
    }

    // Validate ticket selections
    if (!ticket_selections || !Array.isArray(ticket_selections) || ticket_selections.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one ticket selection is required',
      });
    }

    // Validate and check availability for each ticket
    const validatedSelections: Array<{
      ticket: any;
      quantity: number;
      totalAmount: number;
      subtotal: number;
      fees: number;
    }> = [];

    let grandTotal = 0;

    for (const selection of ticket_selections as TicketSelection[]) {
      const { ticket_id, quantity } = selection;

      if (!ticket_id || !quantity || quantity <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid ticket selection: ticket_id and quantity (greater than 0) are required',
        });
      }

      // Get ticket
      const ticket = await TicketModel.findById(ticket_id);
      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: `Ticket with ID ${ticket_id} not found`,
        });
      }

      // Verify ticket belongs to event
      if (ticket.event_id !== event_id) {
        return res.status(400).json({
          success: false,
          message: `Ticket ${ticket_id} does not belong to event ${event_id}`,
        });
      }

      // Check availability
      const isAvailable = await TicketModel.isAvailable(ticket_id, quantity);
      if (!isAvailable) {
        return res.status(400).json({
          success: false,
          message: `Ticket "${ticket.type_name}" is not available (requested: ${quantity})`,
        });
      }

      // Calculate total for this ticket type
      // Fee: 6% + 100 Naira per ticket
      const ticketSubtotal = ticket.price * quantity;
      const feePerTicket = Math.round(ticket.price * 0.06) + 100; // 6% + 100 Naira
      const totalFees = feePerTicket * quantity;
      const totalAmount = ticketSubtotal + totalFees;
      grandTotal += totalAmount;

      validatedSelections.push({
        ticket,
        quantity,
        totalAmount,
        subtotal: ticketSubtotal,
        fees: totalFees,
      });
    }

    // Apply points discount if user wants to use points
    let pointsDiscount = 0;
    let pointsUsed = 0;
    let finalAmount = grandTotal;

    if (points_to_use && points_to_use > 0) {
      try {
        const { PointsRedemptionService } = require('../services/pointsRedemptionService');
        const redemptionResult = await PointsRedemptionService.applyPointsDiscount({
          userId: req.user.id,
          totalAmount: grandTotal,
          pointsToUse: points_to_use,
        });
        pointsDiscount = redemptionResult.discountAmount;
        pointsUsed = redemptionResult.pointsUsed;
        finalAmount = redemptionResult.finalAmount;
      } catch (pointsError: any) {
        return res.status(400).json({
          success: false,
          message: pointsError.message || 'Failed to apply points discount',
          error: 'POINTS_REDEMPTION_FAILED',
        });
      }
    }

    // Get user email and name for payment
    const userEmail = req.user.email;
    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'User email is required for booking',
      });
    }

    // Get user details for name
    const user = await UserModel.findById(req.user.id);
    const userName = user?.name || 'User';

    // Create transaction reference
    const transactionReference = `TXN-${Date.now()}-${uuidv4().substring(0, 8).toUpperCase()}`;

    // Initialize payment
    // Note: We don't need a callback URL for mobile app - the WebView handles success detection
    const paymentData: PaymentInitData = {
      amount: finalAmount, // Use final amount after points discount
      email: userEmail,
      currency: 'NGN',
      metadata: {
        eventId: event_id,
        eventTitle: event.title,
        ticketSelections: ticket_selections,
        userId: req.user.id,
        userName: userName,
      },
      // Use a custom deep link that won't cause navigation issues
      // The WebView will detect success before this URL is reached
      callbackUrl: 'passpro://payment/callback',
    };

    const paymentResult = await initializePayment(
      payment_provider as 'paystack' | 'flutterwave',
      paymentData
    );

    if (!paymentResult.success) {
      return res.status(400).json({
        success: false,
        message: paymentResult.message || 'Failed to initialize payment',
        error: paymentResult.error,
      });
    }

    // Create transaction record
    const transaction = await TransactionModel.create({
      user_id: req.user.id,
      provider: payment_provider as 'paystack' | 'flutterwave',
      amount: finalAmount, // Use final amount after points discount
      currency: 'NGN',
      status: 'pending',
      reference: paymentResult.reference || transactionReference,
      metadata: {
        originalAmount: grandTotal,
        pointsDiscount,
        pointsUsed,
        finalAmount,
        eventId: event_id,
        eventTitle: event.title,
        ticketSelections: ticket_selections,
      },
    });

    // Calculate total fees for breakdown
    const totalFees = validatedSelections.reduce((sum, selection) => sum + (selection.fees || 0), 0);
    const totalSubtotal = validatedSelections.reduce((sum, selection) => sum + (selection.subtotal || 0), 0);

    // Create ticket purchases (with pending status - will be updated after payment)
    // total_amount includes fees (subtotal + fees)
    const purchases: CreateTicketPurchaseData[] = validatedSelections.map((selection) => ({
      user_id: req.user!.id,
      event_id: event_id,
      ticket_id: selection.ticket.id,
      quantity: selection.quantity,
      total_amount: selection.totalAmount, // This includes fees
      status: 'pending',
      transaction_id: transaction.id,
    }));

    const createdPurchases = await TicketPurchaseModel.createMultiple(purchases);

    // Update transaction with purchase IDs
    const purchaseIds = createdPurchases.map((p) => p.id).join(',');
    await TransactionModel.update(transaction.id, {
      purchase_id: purchaseIds, // Store comma-separated IDs for now
      metadata: {
        ...transaction.metadata,
        purchaseIds: createdPurchases.map((p) => p.id),
      },
    });

    // Return booking details with payment info
    res.status(201).json({
      success: true,
      message: 'Booking created successfully. Please complete payment.',
      data: {
        booking_id: transaction.id,
        transaction_reference: transaction.reference,
        event: {
          id: event.id,
          title: event.title,
        },
        tickets: createdPurchases.map((purchase, index) => {
          const selection = validatedSelections[index];
          return {
            purchase_id: purchase.id,
            ticket_type: selection.ticket.type_name,
            quantity: purchase.quantity,
            unit_price: selection.ticket.price,
            unit_fee: Math.round(selection.ticket.price * 0.06) + 100, // 6% + 100 per ticket
            subtotal: selection.subtotal || (selection.ticket.price * selection.quantity),
            fees: selection.fees || 0,
            total_amount: purchase.total_amount,
          };
        }),
        subtotal: totalSubtotal,
        fees: totalFees,
        total_amount: finalAmount, // Use final amount after points discount
        original_amount: grandTotal,
        points_discount: pointsDiscount,
        points_used: pointsUsed,
        currency: 'NGN',
        payment: {
          provider: payment_provider,
          authorization_url: paymentResult.authorizationUrl,
          reference: paymentResult.reference,
        },
        status: 'pending',
      },
    });
  } catch (error: any) {
    console.error('Book tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to book tickets',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Confirm booking after payment (webhook/callback handler)
 * This is called after payment is verified
 * @route POST /api/v1/bookings/confirm
 */
export const confirmBooking = async (req: Request, res: Response) => {
  try {
    const { transaction_reference, payment_status, payment_provider = 'paystack' } = req.body;

    if (!transaction_reference) {
      return res.status(400).json({
        success: false,
        message: 'Transaction reference is required',
      });
    }

    // Find transaction
    const transaction = await TransactionModel.findByReference(transaction_reference);
    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    // Find associated purchases
    const purchases = await TicketPurchaseModel.findByTransactionId(transaction.id);

    if (purchases.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No purchases found for this transaction',
      });
    }

    // If transaction is still pending, verify payment directly from Paystack
    let isPaymentSuccessful = payment_status === 'success' || transaction.status === 'success';
    
    if (!isPaymentSuccessful && transaction.status === 'pending') {
      // Verify payment directly from payment provider
      const { verifyPayment } = require('../services/paymentService');
      try {
        const verification = await verifyPayment(payment_provider as 'paystack' | 'flutterwave', transaction_reference);
        
        if (verification.success && verification.status === 'success') {
          isPaymentSuccessful = true;
          // Update transaction status immediately
          await TransactionModel.update(transaction.id, {
            status: 'success',
            transaction_id: verification.transactionId || transaction.transaction_id,
            metadata: {
              ...(transaction.metadata || {}),
              ...verification.metadata,
              verifiedAt: new Date().toISOString(),
              verifiedBy: 'confirmBooking',
            },
          });
          console.log('Payment verified and transaction updated:', transaction_reference);
        }
      } catch (verifyError) {
        console.error('Error verifying payment in confirmBooking:', verifyError);
        // Continue with existing status check
      }
    }

    // If payment is successful
    if (isPaymentSuccessful) {
      // Update transaction status
      await TransactionModel.update(transaction.id, {
        status: 'success',
      });

      // Update purchases to paid and generate QR codes
      const updatedPurchases = [];
      for (const purchase of purchases) {
        // Decrease available tickets
        const ticket = await TicketModel.findById(purchase.ticket_id);
        if (ticket) {
          await TicketModel.decreaseAvailable(purchase.ticket_id, purchase.quantity);
        }

        // Generate QR code
        const { qrCodeDataUrl, qrCodeData, expiry } = await generateTicketQRCode({
          ticketId: purchase.ticket_id,
          purchaseId: purchase.id,
          eventId: purchase.event_id,
          userId: purchase.user_id,
        });

        // Update purchase with QR code and paid status
        const updatedPurchase = await TicketPurchaseModel.update(purchase.id, {
          status: 'paid',
          qr_code: qrCodeDataUrl,
          qr_code_expiry: expiry,
        });

        updatedPurchases.push({
          ...updatedPurchase,
          qr_code: qrCodeDataUrl,
          qr_code_expiry: expiry,
        });
      }

      // Get event details for notification
      const event = await EventModel.findById(purchases[0].event_id);
      const user = await UserModel.findById(purchases[0].user_id);

        // Send notification to user (attendee) about successful booking
        if (event && user) {
          const totalTickets = purchases.reduce((sum, p) => sum + p.quantity, 0);
          
          // Award points for ticket purchase (10 points per ticket)
          const pointsPerTicket = 10;
          const pointsEarned = totalTickets * pointsPerTicket;
          
          try {
            const { PointsService } = require('../services/pointsService');
            await PointsService.awardPoints({
              userId: purchases[0].user_id,
              points: pointsEarned,
              sourceType: 'ticket_purchase',
              sourceId: transaction.id,
              description: `Earned ${pointsEarned} PassPoints for purchasing ${totalTickets} ticket${totalTickets > 1 ? 's' : ''}`,
              expiresInMonths: 24, // Purchase points expire after 24 months
            });
          } catch (pointsError) {
            console.error('Error awarding points:', pointsError);
            // Don't fail the booking if points award fails
          }
          
          await sendUserNotification(
            purchases[0].user_id,
            NOTIFICATION_TYPES.TICKET_PURCHASED,
            '🎉 Tickets Booked Successfully!',
            `You've successfully booked ${totalTickets} ticket${totalTickets > 1 ? 's' : ''} for ${event.title}. You earned ${pointsEarned} PassPoints!`,
            {
              eventId: event.id,
              eventTitle: event.title,
              purchaseIds: purchases.map((p) => p.id),
              transactionId: transaction.id,
              totalTickets,
              pointsEarned,
            }
          );

        // Send notification to organizer about ticket sale
        const organizer = await UserModel.findById(event.organizer_id);
        if (organizer && organizer.id !== purchases[0].user_id) {
          await sendUserNotification(
            event.organizer_id,
            NOTIFICATION_TYPES.TICKET_SOLD,
            '🎫 New Ticket Sale!',
            `${user.name} purchased ${totalTickets} ticket${totalTickets > 1 ? 's' : ''} for "${event.title}"`,
            {
              eventId: event.id,
              eventTitle: event.title,
              buyerId: purchases[0].user_id,
              buyerName: user.name,
              purchaseIds: purchases.map((p) => p.id),
              transactionId: transaction.id,
              totalTickets,
            }
          );
        }

        // Send proximity notifications (async, don't wait)
        try {
          const {
            notifyNearbyUsersAttendingSameEvent,
            notifyNearbyContactsAboutTicketPurchase,
            notifyContactsAttendingSameEvent,
          } = require('../services/proximityNotificationService');

          // Get purchaser's location
          const purchaser = await UserModel.findById(purchases[0].user_id);
          if (purchaser && purchaser.location_latitude && purchaser.location_longitude && event.location_latitude && event.location_longitude) {
            const purchaserLocation = {
              latitude: purchaser.location_latitude,
              longitude: purchaser.location_longitude,
            };
            const eventLocation = {
              latitude: event.location_latitude,
              longitude: event.location_longitude,
            };

            // Notify nearby users attending the same event
            notifyNearbyUsersAttendingSameEvent(
              event.id,
              event.title,
              purchases[0].user_id,
              purchaserLocation,
              10 // 10km radius
            ).catch((error: any) => {
              console.error('Error notifying nearby users attending same event:', error);
            });

            // Notify nearby contacts about ticket purchase
            notifyNearbyContactsAboutTicketPurchase(
              event.id,
              event.title,
              purchases[0].user_id,
              purchaserLocation,
              10 // 10km radius
            ).catch((error: any) => {
              console.error('Error notifying nearby contacts about ticket purchase:', error);
            });

            // Notify contacts who are attending the same event
            notifyContactsAttendingSameEvent(
              event.id,
              event.title,
              purchases[0].user_id,
              purchaserLocation,
              10 // 10km radius
            ).catch((error: any) => {
              console.error('Error notifying contacts attending same event:', error);
            });
          }
        } catch (error) {
          console.error('Error setting up proximity notifications:', error);
        }
      }

      return res.json({
        success: true,
        message: 'Booking confirmed successfully',
        data: {
          transaction_id: transaction.id,
          purchases: updatedPurchases,
        },
      });
    } else {
      // Payment failed - update status
      await TransactionModel.update(transaction.id, {
        status: 'failed',
      });

      // Update purchases to cancelled
      for (const purchase of purchases) {
        await TicketPurchaseModel.update(purchase.id, {
          status: 'cancelled',
        });
      }

      return res.status(400).json({
        success: false,
        message: 'Payment failed. Booking cancelled.',
        data: {
          transaction_id: transaction.id,
        },
      });
    }
  } catch (error: any) {
    console.error('Confirm booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to confirm booking',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user's bookings
 * @route GET /api/v1/bookings
 */
export const getMyBookings = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const purchases = await TicketPurchaseModel.findByUserId(req.user.id);

    // Enrich with event and ticket details
    const enrichedPurchases = await Promise.all(
      purchases.map(async (purchase) => {
        const event = await EventModel.findById(purchase.event_id);
        const ticket = await TicketModel.findById(purchase.ticket_id);

        return {
          ...purchase,
          event: event
            ? {
                id: event.id,
                title: event.title,
                start_date: event.start_date,
                end_date: event.end_date,
                venue: event.venue,
                location_city: event.location_city,
                location_country: event.location_country,
                cover_image_url: event.cover_image_url,
              }
            : null,
          ticket: ticket
            ? {
                id: ticket.id,
                type_name: ticket.type_name,
                price: ticket.price,
              }
            : null,
        };
      })
    );

    res.json({
      success: true,
      data: enrichedPurchases,
      count: enrichedPurchases.length,
    });
  } catch (error: any) {
    console.error('Get my bookings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get bookings',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get booking by ID
 * @route GET /api/v1/bookings/:id
 */
export const getBooking = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { id } = req.params;

    // Find purchase
    const purchase = await TicketPurchaseModel.findById(id);
    if (!purchase) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Verify ownership
    if (purchase.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You can only view your own bookings',
      });
    }

    // Get transaction
    const transaction = purchase.transaction_id
      ? await TransactionModel.findById(purchase.transaction_id)
      : null;

    // Get event and ticket details
    const event = await EventModel.findById(purchase.event_id);
    const ticket = await TicketModel.findById(purchase.ticket_id);

    res.json({
      success: true,
      data: {
        ...purchase,
        transaction,
        event: event
          ? {
              id: event.id,
              title: event.title,
              start_date: event.start_date,
              end_date: event.end_date,
              venue: event.venue,
              location_address: event.location_address,
              location_city: event.location_city,
              location_country: event.location_country,
              cover_image_url: event.cover_image_url,
            }
          : null,
        ticket: ticket
          ? {
              id: ticket.id,
              type_name: ticket.type_name,
              price: ticket.price,
              description: ticket.description,
            }
          : null,
      },
    });
  } catch (error: any) {
    console.error('Get booking error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get booking',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Share ticket via email (generates PDF with recipient details and sends email)
 * @route POST /api/v1/bookings/:id/share
 */
export const shareTicket = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { recipientName, recipientEmail } = req.body;

    if (!recipientName || !recipientEmail) {
      return res.status(400).json({
        success: false,
        message: 'Recipient name and email are required',
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(recipientEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email format',
      });
    }

    // Find purchase
    const purchase = await TicketPurchaseModel.findById(id);
    if (!purchase) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Get event and ticket details
    const event = await EventModel.findById(purchase.event_id);
    const ticket = await TicketModel.findById(purchase.ticket_id);
    
    if (!event || !ticket) {
      return res.status(404).json({
        success: false,
        message: 'Event or ticket not found',
      });
    }

    // Get user details (original purchaser)
    const user = await UserModel.findById(purchase.user_id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Get or generate QR code
    let qrCodeDataUrl = purchase.qr_code;
    if (!qrCodeDataUrl) {
      const { qrCodeDataUrl: generatedQR } = await generateTicketQRCode({
        ticketId: purchase.ticket_id,
        purchaseId: purchase.id,
        eventId: purchase.event_id,
        userId: purchase.user_id,
      });
      qrCodeDataUrl = generatedQR;
    }

    // Format dates
    const formatDate = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    const formatTime = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    };

    const formatDateTime = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      const dateStr = formatDate(d);
      const timeStr = formatTime(d);
      return `${dateStr} • ${timeStr}`;
    };

    // Escape HTML to prevent XSS
    const escapeHtml = (text: string) => {
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    // Format number with commas for thousands
    const formatAmount = (amount: number | string): string => {
      const num = typeof amount === 'string' ? parseFloat(amount) : amount;
      return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    };

    // Generate simple 10-digit ticket ID (deterministic based on purchase ID)
    const generateTicketId = (purchaseId: string): string => {
      // Create a hash from purchase ID to get consistent 10-digit number
      let hash = 0;
      for (let i = 0; i < purchaseId.length; i++) {
        const char = purchaseId.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32-bit integer
      }
      // Convert to positive number and ensure it's exactly 10 digits
      // Use modulo to keep it in 10-digit range, then pad if needed
      const num = Math.abs(hash) % 9000000000 + 1000000000; // Range: 1000000000 to 9999999999
      return num.toString();
    };
    const ticketNumber = generateTicketId(purchase.id);

    // Get logo URL from environment or use default
    const logoUrl = process.env.LOGO_URL || process.env.APP_LOGO_URL || '';

    // Create HTML template with recipient details
    const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ticket - ${escapeHtml(event.title)}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Raleway:wght@400;600;700&display=swap');
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Raleway', sans-serif;
            background: #FFFFFF;
            color: #212121;
            padding: 40px;
            line-height: 1.6;
        }
        
        .ticket-container {
            max-width: 800px;
            margin: 0 auto;
            background: #FFFFFF;
            border: 2px solid #E0E0E0;
            border-radius: 16px;
            overflow: hidden;
        }
        
        .ticket-header {
            background: linear-gradient(135deg, #FF8200 0%, #FF8200 100%);
            color: #FFFFFF;
            padding: 40px;
            text-align: center;
        }
        
        .logo-container {
            margin-bottom: 20px;
        }
        
        .logo-container img {
            max-width: 120px;
            max-height: 60px;
            object-fit: contain;
        }
        
        .ticket-header h1 {
            font-size: 32px;
            font-weight: 700;
            margin-bottom: 8px;
        }
        
        .ticket-header .ticket-type {
            font-size: 18px;
            font-weight: 700;
            margin-bottom: 10px;
            opacity: 0.95;
        }
        
        .ticket-header p {
            font-size: 16px;
            opacity: 0.95;
        }
        
        .ticket-body {
            padding: 40px;
        }
        
        .event-section {
            margin-bottom: 30px;
        }
        
        .event-title {
            font-size: 28px;
            font-weight: 700;
            color: #212121;
            margin-bottom: 20px;
            border-bottom: 2px solid #FF8200;
            padding-bottom: 15px;
        }
        
        .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 30px;
        }
        
        .info-item {
            background: #F5F5F5;
            padding: 15px;
            border-radius: 8px;
        }
        
        .info-label {
            font-size: 12px;
            color: #757575;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 5px;
        }
        
        .info-value {
            font-size: 16px;
            font-weight: 600;
            color: #212121;
        }
        
        .info-detail {
            margin-bottom: 12px;
        }
        
        .info-detail:last-child {
            margin-bottom: 0;
        }
        
        .combined-section {
            background: #164473;
            color: #FFFFFF;
            padding: 25px;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        
        .combined-section-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
        }
        
        .combined-section h3 {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
            grid-column: 1 / -1;
        }
        
        .combined-details {
            font-size: 14px;
            line-height: 1.8;
        }
        
        .combined-amount {
            text-align: center;
            display: flex;
            flex-direction: column;
            justify-content: center;
        }
        
        .combined-amount-label {
            font-size: 12px;
            color: rgba(255, 255, 255, 0.8);
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
        }
        
        .combined-amount-value {
            font-size: 28px;
            font-weight: 700;
            color: #FF8200;
        }
        
        .qr-section {
            text-align: center;
            margin: 40px 0;
            padding: 30px;
            background: #F5F5F5;
            border-radius: 12px;
        }
        
        .qr-code {
            display: inline-block;
            padding: 20px;
            background: #FFFFFF;
            border-radius: 8px;
            margin-bottom: 15px;
        }
        
        .qr-code img {
            width: 200px;
            height: 200px;
        }
        
        .ticket-number {
            font-size: 14px;
            color: #757575;
            font-family: monospace;
            margin-top: 10px;
        }
        
        .user-section {
            background: #164473;
            color: #FFFFFF;
            padding: 25px;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        
        .user-section h3 {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
        }
        
        .user-details {
            font-size: 14px;
            line-height: 1.8;
        }
        
        .amount-section {
            text-align: center;
            padding: 25px;
            background: #F5F5F5;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        
        .amount-label {
            font-size: 14px;
            color: #757575;
            margin-bottom: 10px;
        }
        
        .amount-value {
            font-size: 36px;
            font-weight: 700;
            color: #FF8200;
        }
        
        .footer {
            text-align: center;
            padding: 20px;
            border-top: 1px solid #E0E0E0;
            color: #757575;
            font-size: 12px;
        }
        
        .ticket-id {
            font-family: monospace;
            font-size: 12px;
            color: #757575;
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div class="ticket-container">
        <div class="ticket-header">
            ${logoUrl ? `
            <div class="logo-container">
                <img src="${logoUrl}" alt="PassPro Logo" />
            </div>
            ` : ''}
            <h1>PassPro</h1>
            <div class="ticket-type">${escapeHtml(ticket.type_name)} Ticket</div>
        </div>
        
        <div class="ticket-body">
            <div class="event-section">
                <h2 class="event-title">${escapeHtml(event.title)}</h2>
                
                <div class="info-grid">
                    <div class="info-item">
                        <div class="info-detail">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                                <div>
                                    <div class="info-label">Event Date</div>
                                    <div class="info-value">${formatDate(event.start_date)}</div>
                                </div>
                                <div style="text-align: right;">
                                    <div class="info-label">Time</div>
                                    <div class="info-value">${formatTime(event.start_date)}</div>
                                </div>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <div>
                                    <div class="info-label">Purchase Date</div>
                                    <div class="info-value">${formatDate(purchase.created_at)}</div>
                                </div>
                                <div style="text-align: right;">
                                    <div class="info-label">Time</div>
                                    <div class="info-value">${formatTime(purchase.created_at)}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="info-item">
                        <div class="info-detail">
                            <div class="info-label">Venue</div>
                            <div class="info-value">${escapeHtml(event.venue || 'TBA')}</div>
                        </div>
                        <div class="info-detail">
                            <div class="info-label">Location</div>
                            <div class="info-value">${event.location_city ? `${escapeHtml(event.location_city)}, ${escapeHtml(event.location_country || '')}` : 'TBA'}</div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="combined-section">
                <h3>Ticket Holder & Amount</h3>
                <div class="combined-section-grid">
                    <div class="combined-details">
                        <div><strong>Name:</strong> ${escapeHtml(recipientName)}</div>
                        <div><strong>Email:</strong> ${escapeHtml(recipientEmail)}</div>
                        <div><strong>Ticket ID:</strong> <span style="font-family: monospace;">${ticketNumber}</span></div>
                    </div>
                    <div class="combined-amount">
                        <div class="combined-amount-label">Total Amount</div>
                        <div class="combined-amount-value">₦${formatAmount(purchase.total_amount)}</div>
                    </div>
                </div>
            </div>
            
            <div class="qr-section">
                <div class="qr-code">
                    <img src="${qrCodeDataUrl}" alt="QR Code" />
                </div>
                <div class="ticket-number">Ticket Number: ${ticketNumber}</div>
            </div>
        </div>
        
        <div class="footer">
            <p>This is your official event ticket. Please present this ticket at the venue.</p>
            <div class="ticket-id">Booking ID: ${purchase.id} • Ticket: ${ticketNumber}</div>
        </div>
    </div>
</body>
</html>
    `;

    // Generate PDF using Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    
    const page = await browser.newPage();
    await page.setContent(htmlTemplate, { waitUntil: 'networkidle0' });
    
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '0',
        right: '0',
        bottom: '0',
        left: '0',
      },
    });
    
    await browser.close();

    // Send PDF via email
    const emailResult = await sendTicketPDF(
      recipientEmail,
      recipientName,
      event.title,
      pdfBuffer
    );

    if (!emailResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send email',
        error: emailResult.error,
      });
    }

    res.json({
      success: true,
      message: 'Ticket shared successfully',
    });
  } catch (error: any) {
    console.error('Share ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to share ticket',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Download ticket as PDF
 * @route GET /api/v1/bookings/:id/download
 */
export const downloadTicketPDF = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Find purchase
    const purchase = await TicketPurchaseModel.findById(id);
    if (!purchase) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Get event and ticket details
    const event = await EventModel.findById(purchase.event_id);
    const ticket = await TicketModel.findById(purchase.ticket_id);
    
    if (!event || !ticket) {
      return res.status(404).json({
        success: false,
        message: 'Event or ticket not found',
      });
    }

    // Get user details (original purchaser)
    const user = await UserModel.findById(purchase.user_id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Get or generate QR code
    let qrCodeDataUrl = purchase.qr_code;
    if (!qrCodeDataUrl) {
      // Generate QR code if not exists
      const { qrCodeDataUrl: generatedQR } = await generateTicketQRCode({
        ticketId: purchase.ticket_id,
        purchaseId: purchase.id,
        eventId: purchase.event_id,
        userId: purchase.user_id,
      });
      qrCodeDataUrl = generatedQR;
    }

    // Format dates
    const formatDate = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    const formatTime = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    };

    const formatDateTime = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      const dateStr = formatDate(d);
      const timeStr = formatTime(d);
      return `${dateStr} • ${timeStr}`;
    };

    // Escape HTML to prevent XSS
    const escapeHtml = (text: string) => {
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    // Format number with commas for thousands
    const formatAmount = (amount: number | string): string => {
      const num = typeof amount === 'string' ? parseFloat(amount) : amount;
      return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    };

    // Get recipient details if shared (from query params)
    const recipientName = req.query.recipientName as string | undefined;
    const recipientEmail = req.query.recipientEmail as string | undefined;
    const isShared = !!(recipientName && recipientEmail);
    
    // Use recipient details if shared, otherwise use original purchaser
    const ticketHolderName = isShared ? recipientName : user.name;
    const ticketHolderEmail = isShared ? recipientEmail : user.email;
    const ticketHolderPhone = isShared ? undefined : user.phone;
    
    // Generate simple 10-digit ticket ID (deterministic based on purchase ID)
    const generateTicketId = (purchaseId: string): string => {
      // Create a hash from purchase ID to get consistent 10-digit number
      let hash = 0;
      for (let i = 0; i < purchaseId.length; i++) {
        const char = purchaseId.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32-bit integer
      }
      // Convert to positive number and ensure it's exactly 10 digits
      // Use modulo to keep it in 10-digit range, then pad if needed
      const num = Math.abs(hash) % 9000000000 + 1000000000; // Range: 1000000000 to 9999999999
      return num.toString();
    };
    const ticketNumber = generateTicketId(purchase.id);
    
    // Get logo URL from environment or use default
    const logoUrl = process.env.LOGO_URL || process.env.APP_LOGO_URL || '';
    
    // Create HTML template
    const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ticket - ${escapeHtml(event.title)}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Raleway:wght@400;600;700&display=swap');
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Raleway', sans-serif;
            background: #FFFFFF;
            color: #212121;
            padding: 40px;
            line-height: 1.6;
        }
        
        .ticket-container {
            max-width: 800px;
            margin: 0 auto;
            background: #FFFFFF;
            border: 2px solid #E0E0E0;
            border-radius: 16px;
            overflow: hidden;
        }
        
        .ticket-header {
            background: linear-gradient(135deg, #FF8200 0%, #FF8200 100%);
            color: #FFFFFF;
            padding: 40px;
            text-align: center;
        }
        
        .logo-container {
            margin-bottom: 20px;
        }
        
        .logo-container img {
            max-width: 120px;
            max-height: 60px;
            object-fit: contain;
        }
        
        .ticket-header h1 {
            font-size: 32px;
            font-weight: 700;
            margin-bottom: 8px;
        }
        
        .ticket-header .ticket-type {
            font-size: 18px;
            font-weight: 700;
            margin-bottom: 10px;
            opacity: 0.95;
        }
        
        .ticket-header p {
            font-size: 16px;
            opacity: 0.95;
        }
        
        .ticket-body {
            padding: 40px;
        }
        
        .event-section {
            margin-bottom: 30px;
        }
        
        .event-title {
            font-size: 28px;
            font-weight: 700;
            color: #212121;
            margin-bottom: 20px;
            border-bottom: 2px solid #FF8200;
            padding-bottom: 15px;
        }
        
        .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 30px;
        }
        
        .info-item {
            background: #F5F5F5;
            padding: 15px;
            border-radius: 8px;
        }
        
        .info-label {
            font-size: 12px;
            color: #757575;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 5px;
        }
        
        .info-value {
            font-size: 16px;
            font-weight: 600;
            color: #212121;
        }
        
        .info-detail {
            margin-bottom: 12px;
        }
        
        .info-detail:last-child {
            margin-bottom: 0;
        }
        
        .combined-section {
            background: #164473;
            color: #FFFFFF;
            padding: 25px;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        
        .combined-section-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
        }
        
        .combined-section h3 {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
            grid-column: 1 / -1;
        }
        
        .combined-details {
            font-size: 14px;
            line-height: 1.8;
        }
        
        .combined-amount {
            text-align: center;
            display: flex;
            flex-direction: column;
            justify-content: center;
        }
        
        .combined-amount-label {
            font-size: 12px;
            color: rgba(255, 255, 255, 0.8);
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
        }
        
        .combined-amount-value {
            font-size: 28px;
            font-weight: 700;
            color: #FF8200;
        }
        
        .qr-section {
            text-align: center;
            margin: 40px 0;
            padding: 30px;
            background: #F5F5F5;
            border-radius: 12px;
        }
        
        .qr-code {
            display: inline-block;
            padding: 20px;
            background: #FFFFFF;
            border-radius: 8px;
            margin-bottom: 15px;
        }
        
        .qr-code img {
            width: 200px;
            height: 200px;
        }
        
        .ticket-number {
            font-size: 14px;
            color: #757575;
            font-family: monospace;
            margin-top: 10px;
        }
        
        .user-section {
            background: #164473;
            color: #FFFFFF;
            padding: 25px;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        
        .user-section h3 {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
        }
        
        .user-details {
            font-size: 14px;
            line-height: 1.8;
        }
        
        .amount-section {
            text-align: center;
            padding: 25px;
            background: #F5F5F5;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        
        .amount-label {
            font-size: 14px;
            color: #757575;
            margin-bottom: 10px;
        }
        
        .amount-value {
            font-size: 36px;
            font-weight: 700;
            color: #FF8200;
        }
        
        .footer {
            text-align: center;
            padding: 20px;
            border-top: 1px solid #E0E0E0;
            color: #757575;
            font-size: 12px;
        }
        
        .ticket-id {
            font-family: monospace;
            font-size: 12px;
            color: #757575;
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div class="ticket-container">
        <div class="ticket-header">
            ${logoUrl ? `
            <div class="logo-container">
                <img src="${logoUrl}" alt="PassPro Logo" />
            </div>
            ` : ''}
            <h1>PassPro</h1>
            <div class="ticket-type">${escapeHtml(ticket.type_name)} Ticket</div>
            <p>Event Ticket</p>
        </div>
        
        <div class="ticket-body">
            <div class="event-section">
                <h2 class="event-title">${escapeHtml(event.title)}</h2>
                
                <div class="info-grid">
                    <div class="info-item">
                        <div class="info-detail">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                                <div>
                                    <div class="info-label">Event Date</div>
                                    <div class="info-value">${formatDate(event.start_date)}</div>
                                </div>
                                <div style="text-align: right;">
                                    <div class="info-label">Time</div>
                                    <div class="info-value">${formatTime(event.start_date)}</div>
                                </div>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <div>
                                    <div class="info-label">Purchase Date</div>
                                    <div class="info-value">${formatDate(purchase.created_at)}</div>
                                </div>
                                <div style="text-align: right;">
                                    <div class="info-label">Time</div>
                                    <div class="info-value">${formatTime(purchase.created_at)}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="info-item">
                        <div class="info-detail">
                            <div class="info-label">Venue</div>
                            <div class="info-value">${escapeHtml(event.venue || 'TBA')}</div>
                        </div>
                        <div class="info-detail">
                            <div class="info-label">Location</div>
                            <div class="info-value">${event.location_city ? `${escapeHtml(event.location_city)}, ${escapeHtml(event.location_country || '')}` : 'TBA'}</div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="combined-section">
                <h3>Ticket Holder & Amount</h3>
                <div class="combined-section-grid">
                    <div class="combined-details">
                        <div><strong>Name:</strong> ${escapeHtml(ticketHolderName)}</div>
                        <div><strong>Email:</strong> ${escapeHtml(ticketHolderEmail)}</div>
                        <div><strong>Ticket ID:</strong> <span style="font-family: monospace;">${ticketNumber}</span></div>
                    </div>
                    <div class="combined-amount">
                        <div class="combined-amount-label">Total Amount</div>
                        <div class="combined-amount-value">₦${formatAmount(purchase.total_amount)}</div>
                    </div>
                </div>
            </div>
            
            <div class="qr-section">
                <div class="qr-code">
                    <img src="${qrCodeDataUrl}" alt="QR Code" />
                </div>
                <div class="ticket-number">Ticket Number: ${ticketNumber}</div>
            </div>
        </div>
        
        <div class="footer">
            <p>This is your official event ticket. Please present this ticket at the venue.</p>
            <div class="ticket-id">Booking ID: ${purchase.id} • Ticket: ${ticketNumber}</div>
        </div>
    </div>
</body>
</html>
    `;

    // Generate PDF using Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    
    const page = await browser.newPage();
    await page.setContent(htmlTemplate, { waitUntil: 'networkidle0' });
    
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '0',
        right: '0',
        bottom: '0',
        left: '0',
      },
    });
    
    await browser.close();

    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    const fileName = isShared 
      ? `ticket_${purchase.id}_shared.pdf`
      : `ticket_${purchase.id}.pdf`;
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', pdfBuffer.length.toString());

    // Send PDF
    res.send(pdfBuffer);
  } catch (error: any) {
    console.error('Download ticket PDF error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate PDF',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

