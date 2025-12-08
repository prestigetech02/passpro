import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { PromotionPlanModel, CreatePromotionPlanData, UpdatePromotionPlanData } from '../models/PromotionPlan';
import { EventModel } from '../models/Event';
import pool from '../config/database';
import { deductFunds, getWalletBalance } from '../services/walletService';
import { initializePayment } from '../services/paymentService';

// Get all promotion plans (public endpoint - no auth required)
export const getPromotionPlans = async (req: Request, res: Response) => {
  try {
    const activeOnly = req.query.active_only === 'true';
    const plans = await PromotionPlanModel.findAll(activeOnly);
    res.json({ success: true, data: plans, count: plans.length });
  } catch (error: any) {
    console.error('Get promotion plans error:', error);
    res.status(500).json({ success: false, message: 'Failed to get promotion plans', error: error.message });
  }
};

// Get promotion plan by ID
export const getPromotionPlanById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const plan = await PromotionPlanModel.findById(id);
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Promotion plan not found' });
    }
    res.json({ success: true, data: plan });
  } catch (error: any) {
    console.error('Get promotion plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to get promotion plan', error: error.message });
  }
};

// Create promotion plan (admin only)
export const createPromotionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { name, duration_days, amount, description, is_active, display_order } = req.body;

    if (!name || !duration_days || amount === undefined) {
      return res.status(400).json({ success: false, message: 'Name, duration_days, and amount are required' });
    }

    // Check if plan with same name exists
    const existingPlan = await PromotionPlanModel.findByName(name);
    if (existingPlan) {
      return res.status(409).json({ success: false, message: 'Promotion plan with this name already exists' });
    }

    const planData: CreatePromotionPlanData = {
      name,
      duration_days,
      amount,
      description,
      is_active,
      display_order,
    };

    const plan = await PromotionPlanModel.create(planData);
    res.status(201).json({ success: true, message: 'Promotion plan created successfully', data: plan });
  } catch (error: any) {
    console.error('Create promotion plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to create promotion plan', error: error.message });
  }
};

// Update promotion plan (admin only)
export const updatePromotionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { id } = req.params;
    const { name, duration_days, amount, description, is_active, display_order } = req.body;

    // Check if plan exists
    const existingPlan = await PromotionPlanModel.findById(id);
    if (!existingPlan) {
      return res.status(404).json({ success: false, message: 'Promotion plan not found' });
    }

    // Check if name is being changed and if new name already exists
    if (name && name !== existingPlan.name) {
      const planWithName = await PromotionPlanModel.findByName(name);
      if (planWithName) {
        return res.status(409).json({ success: false, message: 'Promotion plan with this name already exists' });
      }
    }

    const updateData: UpdatePromotionPlanData = {
      name,
      duration_days,
      amount,
      description,
      is_active,
      display_order,
    };

    const plan = await PromotionPlanModel.update(id, updateData);
    res.json({ success: true, message: 'Promotion plan updated successfully', data: plan });
  } catch (error: any) {
    console.error('Update promotion plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to update promotion plan', error: error.message });
  }
};

// Delete promotion plan (admin only)
export const deletePromotionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { id } = req.params;
    const deleted = await PromotionPlanModel.delete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Promotion plan not found' });
    }
    res.json({ success: true, message: 'Promotion plan deleted successfully' });
  } catch (error: any) {
    console.error('Delete promotion plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete promotion plan', error: error.message });
  }
};

// Activate promotion plan for an event (organizer only)
export const activatePromotionPlan = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const { eventId, promotionPlanId, paymentMethod = 'gateway' } = req.body;

    if (!eventId || !promotionPlanId) {
      return res.status(400).json({ success: false, message: 'Event ID and promotion plan ID are required' });
    }

    // Validate payment method
    const validPaymentMethods = ['wallet', 'gateway'];
    if (!validPaymentMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method. Must be "wallet" or "gateway"',
      });
    }

    // Get promotion plan
    const plan = await PromotionPlanModel.findById(promotionPlanId);
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Promotion plan not found' });
    }

    if (!plan.is_active) {
      return res.status(400).json({ success: false, message: 'Promotion plan is not active' });
    }

    // Get event and verify ownership
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.organizer_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You do not have permission to promote this event' });
    }

    // Check if event already has an active promotion
    const [existingPromotions] = await pool.execute(
      `SELECT * FROM event_promotions 
       WHERE event_id = ? AND expires_at > NOW() AND status = 'active'`,
      [eventId]
    );

    const existingPromotionsArray = existingPromotions as any[];
    if (existingPromotionsArray.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Event already has an active promotion. Please wait for it to expire.',
      });
    }

    // Handle wallet payment if selected
    if (paymentMethod === 'wallet') {
      const walletBalance = await getWalletBalance(req.user.id);
      if (walletBalance < plan.amount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient wallet balance. Your balance is ₦${walletBalance.toFixed(2)}, but you need ₦${plan.amount.toFixed(2)}`,
        });
      }

      // Deduct from wallet
      const deductResult = await deductFunds(
        req.user.id,
        plan.amount,
        'featured_event',
        `Event Promotion: ${plan.name} - ${event.title}`,
        eventId,
        {
          eventId,
          promotionPlanId,
          planName: plan.name,
          durationDays: plan.duration_days,
        }
      );

      if (!deductResult.success) {
        return res.status(400).json({
          success: false,
          message: deductResult.error || 'Failed to deduct from wallet',
        });
      }

      // Activate promotion
      const promotionId = await activateEventPromotion(eventId, promotionPlanId, req.user.id);

      return res.json({
        success: true,
        message: 'Event promotion activated successfully',
        data: {
          promotionId,
          eventId,
          planName: plan.name,
          expiresAt: new Date(Date.now() + plan.duration_days * 24 * 60 * 60 * 1000),
          amount: plan.amount,
          paymentMethod: 'wallet',
        },
      });
    } else {
      // Gateway payment - initialize payment
      const paymentData = await initializePayment('paystack', {
        amount: plan.amount,
        email: req.user.email,
        currency: 'NGN',
        reference: `PROMO-${eventId}-${Date.now()}`,
        metadata: {
          userId: req.user.id,
          eventId,
          promotionPlanId,
          type: 'event_promotion',
          planName: plan.name,
        },
      });

      return res.json({
        success: true,
        message: 'Payment initialized',
        data: {
          authorizationUrl: paymentData.authorizationUrl,
          reference: paymentData.reference,
          eventId,
          promotionPlanId,
          amount: plan.amount,
          paymentMethod: 'gateway',
        },
      });
    }
  } catch (error: any) {
    console.error('Activate promotion plan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to activate promotion plan',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

// Helper function to activate event promotion
async function activateEventPromotion(
  eventId: string,
  promotionPlanId: string,
  organizerId: string
): Promise<string> {
  const { v4: uuidv4 } = require('uuid');
  const promotionId = uuidv4();

  // Get promotion plan details
  const plan = await PromotionPlanModel.findById(promotionPlanId);
  if (!plan) {
    throw new Error('Promotion plan not found');
  }

  // Calculate expiration date
  const expiresAt = new Date(Date.now() + plan.duration_days * 24 * 60 * 60 * 1000);

  // Check if event_promotions table exists, if not, just update event directly
  try {
    // Try to create promotion record (table may not exist yet)
    await pool.execute(
      `INSERT INTO event_promotions 
       (id, event_id, promotion_plan_id, organizer_id, status, expires_at, created_at)
       VALUES (?, ?, ?, ?, 'active', ?, NOW())`,
      [promotionId, eventId, promotionPlanId, organizerId, expiresAt]
    );
  } catch (error: any) {
    // Table doesn't exist yet, just log and continue
    console.log('event_promotions table does not exist, skipping promotion record creation');
  }

  // Set event as featured
  await pool.execute(
    `UPDATE events SET is_featured = 1, updated_at = NOW() WHERE id = ?`,
    [eventId]
  );

  return promotionId;
}

