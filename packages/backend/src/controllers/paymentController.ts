import { Request, Response } from 'express';
import { initializePayment, verifyPayment, PaymentInitData } from '../services/paymentService';
import { validationResult } from 'express-validator';
import { AuthRequest } from '../middleware/auth';
import { TransactionModel } from '../models/Transaction';
import { TicketPurchaseModel } from '../models/TicketPurchase';
import { TicketModel } from '../models/Ticket';
import { UserModel } from '../models/User';
import { EventModel } from '../models/Event';
import { trackPurchase, updateEventRevenue } from '../services/analyticsService';

/**
 * Initialize payment
 * @route POST /api/v1/payments/initialize
 */
export const initializePaymentHandler = async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const {
      amount,
      email,
      firstName,
      lastName,
      phone,
      eventId,
      ticketSelections, // Array of { ticketId, quantity }
      currency = 'NGN',
      provider = 'paystack', // Default to paystack
    } = req.body;

    // Validate required fields
    if (!amount || !email || !eventId) {
      return res.status(400).json({
        success: false,
        message: 'Amount, email, and eventId are required',
      });
    }

    // Prepare payment initialization data
    const paymentData: PaymentInitData = {
      amount: parseFloat(amount),
      email,
      currency,
      metadata: {
        firstName,
        lastName,
        phone,
        eventId,
        ticketSelections,
        userId: (req as AuthRequest).user?.id || null,
      },
      callbackUrl: `${process.env.MOBILE_APP_URL || 'http://localhost:3002'}/payment/callback`,
    };

    // Get or create user ID
    let userId = (req as AuthRequest).user?.id;
    if (!userId) {
      // Try to find user by email
      const user = await UserModel.findByEmail(email);
      if (user) {
        userId = user.id;
      } else {
        // For now, we'll create a transaction without userId if user doesn't exist
        // In production, you might want to require authentication or create a guest user
        console.warn(`User not found for email: ${email}. Creating transaction without userId.`);
      }
    }

    // Initialize payment
    const result = await initializePayment(provider as 'paystack' | 'flutterwave', paymentData);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message || 'Failed to initialize payment',
        data: {
          reference: result.reference,
        },
      });
    }

    // Save transaction to database
    if (userId) {
      try {
        await TransactionModel.create({
          user_id: userId,
          provider: provider as 'paystack' | 'flutterwave',
          amount: parseFloat(amount),
          currency: currency,
          status: 'pending',
          reference: result.reference,
          metadata: {
            firstName,
            lastName,
            phone,
            email,
            eventId,
            ticketSelections,
            accessCode: result.accessCode,
          },
        });
      } catch (error) {
        console.error('Error saving transaction:', error);
        // Continue even if transaction save fails - payment is still initialized
      }
    }

    res.json({
      success: true,
      message: 'Payment initialized successfully',
      data: {
        authorization_url: result.authorizationUrl,
        reference: result.reference,
        access_code: result.accessCode,
        provider: result.provider,
      },
    });
  } catch (error: any) {
    console.error('Initialize payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to initialize payment',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get transaction status by reference
 * @route GET /api/v1/payments/transaction/:reference
 */
export const getTransactionStatusHandler = async (req: Request, res: Response) => {
  try {
    const { reference } = req.params;

    if (!reference) {
      return res.status(400).json({
        success: false,
        message: 'Transaction reference is required',
      });
    }

    // Find transaction in database
    const transaction = await TransactionModel.findByReference(reference);

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    res.json({
      success: true,
      data: {
        reference: transaction.reference,
        status: transaction.status,
        amount: transaction.amount,
        currency: transaction.currency,
        provider: transaction.provider,
        created_at: transaction.created_at,
        updated_at: transaction.updated_at,
      },
    });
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
 * Verify payment
 * @route GET /api/v1/payments/verify/:reference
 */
export const verifyPaymentHandler = async (req: Request, res: Response) => {
  try {
    const { reference } = req.params;
    const { provider = 'paystack' } = req.query;

    if (!reference) {
      return res.status(400).json({
        success: false,
        message: 'Payment reference is required',
      });
    }

    // Verify payment
    const result = await verifyPayment(provider as 'paystack' | 'flutterwave', reference);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message || 'Payment verification failed',
        data: {
          status: result.status,
          reference: result.reference,
        },
      });
    }

    res.json({
      success: true,
      message: 'Payment verified successfully',
      data: {
        status: result.status,
        amount: result.amount,
        currency: result.currency,
        reference: result.reference,
        transactionId: result.transactionId,
        customer: result.customer,
        metadata: result.metadata,
        provider: result.provider,
      },
    });
  } catch (error: any) {
    console.error('Verify payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify payment',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Paystack webhook handler
 * @route POST /api/v1/payments/webhook/paystack
 */
export const paystackWebhookHandler = async (req: Request, res: Response) => {
  try {
    const event = req.body;
    
    console.log('🔔 Webhook received:', {
      event: event.event,
      reference: event.data?.reference,
      timestamp: new Date().toISOString(),
    });

    // Verify webhook signature (Paystack sends a hash)
    // TODO: Implement signature verification for security

    if (event.event === 'charge.success') {
      const transaction = event.data;
      console.log('✅ Charge success event:', transaction.reference);

      // Verify the transaction
      const verification = await verifyPayment('paystack', transaction.reference);
      console.log('🔍 Verification result:', {
        success: verification.success,
        status: verification.status,
        reference: verification.reference,
      });

      if (verification.success && verification.status === 'success') {
        try {
          // Find existing transaction by reference
          const dbTransaction = await TransactionModel.findByReference(transaction.reference);
          
          if (dbTransaction) {
            console.log('📝 Found transaction in DB:', {
              id: dbTransaction.id,
              currentStatus: dbTransaction.status,
              reference: dbTransaction.reference,
            });
            
            // Update transaction status
            await TransactionModel.update(dbTransaction.id, {
              status: 'success',
              transaction_id: verification.transactionId || transaction.id,
              metadata: {
                ...(dbTransaction.metadata || {}),
                ...verification.metadata,
                verifiedAt: new Date().toISOString(),
                webhookReceived: true,
              },
            });
            console.log('✅ Transaction status updated to success');

            // Find existing purchases for this transaction
            const existingPurchases = await TicketPurchaseModel.findByTransactionId(dbTransaction.id);
            console.log('🎫 Found existing purchases:', existingPurchases.length);

            if (existingPurchases.length > 0) {
              // Update existing purchases to paid and generate QR codes
              const { generateTicketQRCode } = require('../services/qrCodeService');
              
              for (const purchase of existingPurchases) {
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
                await TicketPurchaseModel.update(purchase.id, {
                  status: 'paid',
                  qr_code: qrCodeDataUrl,
                  qr_code_expiry: expiry,
                });

                // Track purchase in analytics
                trackPurchase(
                  purchase.event_id,
                  purchase.id,
                  purchase.total_amount,
                  purchase.user_id,
                  {
                    ticket_id: purchase.ticket_id,
                    quantity: purchase.quantity,
                  }
                ).catch((err) => console.error('Error tracking purchase:', err));

                // Update event revenue
                updateEventRevenue(purchase.event_id, purchase.total_amount).catch((err) =>
                  console.error('Error updating event revenue:', err)
                );
              }
              
              console.log('✅ Updated', existingPurchases.length, 'purchases to paid status');

              // Send notifications
              const { sendUserNotification } = require('../services/notificationService');
              const { NOTIFICATION_TYPES } = require('@passpro/shared');
              const event = await EventModel.findById(existingPurchases[0].event_id);
              const user = await UserModel.findById(existingPurchases[0].user_id);

              if (event && user) {
                const totalTickets = existingPurchases.reduce((sum, p) => sum + p.quantity, 0);
                
                await sendUserNotification(
                  existingPurchases[0].user_id,
                  NOTIFICATION_TYPES.TICKET_PURCHASED,
                  '🎉 Tickets Booked Successfully!',
                  `You've successfully booked ${totalTickets} ticket${totalTickets > 1 ? 's' : ''} for ${event.title}. Your tickets are ready!`,
                  {
                    eventId: event.id,
                    eventTitle: event.title,
                    purchaseIds: existingPurchases.map((p) => p.id),
                    transactionId: dbTransaction.id,
                    totalTickets,
                  }
                );
                console.log('✅ Notification sent to user');
              }
            } else {
              // No existing purchases - try to create from metadata (fallback for old flow)
              // Get metadata from transaction
              const metadata = verification.metadata || dbTransaction.metadata || {};
              const { eventId, ticketSelections, userId } = metadata;

              if (eventId && ticketSelections && Array.isArray(ticketSelections)) {
              // Get user ID
              let userIdToUse = userId || dbTransaction.user_id;
              if (!userIdToUse && verification.customer?.email) {
                const user = await UserModel.findByEmail(verification.customer.email);
                if (user) {
                  userIdToUse = user.id;
                }
              }

              if (userIdToUse) {
                // Create ticket purchases
                const purchases = await Promise.all(
                  ticketSelections.map(async (selection: { ticketId: string; quantity: number; price?: number; fee?: number }) => {
                    // Get ticket details
                    const ticket = await TicketModel.findById(selection.ticketId);
                    if (!ticket) {
                      throw new Error(`Ticket ${selection.ticketId} not found`);
                    }

                    // Calculate total amount (price + fee) * quantity
                    const ticketPrice = selection.price || ticket.price;
                    const ticketFee = selection.fee || 0;
                    const totalAmount = (ticketPrice + ticketFee) * selection.quantity;

                    // Create purchase record
                    const purchase = await TicketPurchaseModel.create({
                      user_id: userIdToUse,
                      event_id: eventId,
                      ticket_id: selection.ticketId,
                      quantity: selection.quantity,
                      total_amount: totalAmount,
                      status: 'paid',
                      transaction_id: dbTransaction.id,
                    });

                    // Decrease available tickets
                    await TicketModel.decreaseAvailable(selection.ticketId, selection.quantity);

                    // Track purchase in analytics
                    trackPurchase(
                      eventId,
                      purchase.id,
                      totalAmount,
                      userIdToUse,
                      {
                        ticket_id: selection.ticketId,
                        quantity: selection.quantity,
                      }
                    ).catch((err) => console.error('Error tracking purchase:', err));

                    // Update event revenue
                    updateEventRevenue(eventId, totalAmount).catch((err) =>
                      console.error('Error updating event revenue:', err)
                    );

                    return purchase;
                  })
                );

                // Update transaction with purchase IDs
                if (purchases.length > 0) {
                  // For multiple purchases, we'll link the first one
                  // In a more complex system, you might want a separate orders table
                  await TransactionModel.update(dbTransaction.id, {
                    purchase_id: purchases[0].id,
                  });
                }

                console.log('Payment processed successfully:', {
                  reference: transaction.reference,
                  transactionId: dbTransaction.id,
                  purchases: purchases.length,
                });

                // Emit real-time dashboard update
                try {
                  const { emitDashboardUpdate } = require('../server');
                  emitDashboardUpdate('ticket_purchased', {
                    purchaseCount: purchases.length,
                    totalAmount: purchases.reduce((sum, p) => sum + Number(p.total_amount), 0),
                    eventId,
                    userId: userIdToUse,
                  });
                } catch (error) {
                  console.error('Error emitting dashboard update:', error);
                }

                // TODO: Send confirmation email
                // TODO: Generate QR codes for tickets
              } else {
                console.warn('Could not determine user ID for payment:', transaction.reference);
              }
              } else {
                console.warn('Missing eventId or ticketSelections in metadata:', transaction.reference);
              }
            }
          } else {
            // Transaction not found in DB - might be from external source
            // Create a new transaction record
            const customerEmail = verification.customer?.email || transaction.customer?.email;
            let userIdToUse: string | undefined;
            
            if (customerEmail) {
              const user = await UserModel.findByEmail(customerEmail);
              if (user) {
                userIdToUse = user.id;
              }
            }

            if (userIdToUse) {
              await TransactionModel.create({
                user_id: userIdToUse,
                provider: 'paystack',
                amount: verification.amount || transaction.amount / 100, // Convert from kobo
                currency: verification.currency || 'NGN',
                status: 'success',
                reference: transaction.reference,
                transaction_id: verification.transactionId || transaction.id,
                metadata: verification.metadata || {},
              });
            }
          }
        } catch (error: any) {
          console.error('Error processing payment:', error);
          // Don't throw - we still want to acknowledge the webhook
        }
      }
    } else if (event.event === 'charge.failed') {
      // Handle failed payment
      const transaction = event.data;
      const dbTransaction = await TransactionModel.findByReference(transaction.reference);
      
      if (dbTransaction) {
        await TransactionModel.update(dbTransaction.id, {
          status: 'failed',
        });
      }
    }

    // Always return 200 to acknowledge receipt
    res.status(200).json({ received: true });
  } catch (error: any) {
    console.error('Webhook error:', error);
    res.status(200).json({ received: true }); // Still return 200 to prevent retries
  }
};

