import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { SubscriptionPlanModel, CreateSubscriptionPlanData, UpdateSubscriptionPlanData } from '../models/SubscriptionPlan';

// Get all subscription plans (public endpoint - no auth required)
export const getSubscriptionPlans = async (req: Request, res: Response) => {
  try {
    const activeOnly = req.query.active_only === 'true';
    const planType = req.query.plan_type as 'free' | 'premium' | undefined;
    
    let plans;
    if (planType) {
      plans = await SubscriptionPlanModel.findByPlanType(planType, activeOnly);
    } else {
      plans = await SubscriptionPlanModel.findAll(activeOnly);
    }
    
    res.json({ success: true, data: plans, count: plans.length });
  } catch (error: any) {
    console.error('Get subscription plans error:', error);
    res.status(500).json({ success: false, message: 'Failed to get subscription plans', error: error.message });
  }
};

// Get subscription plan by ID
export const getSubscriptionPlanById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const plan = await SubscriptionPlanModel.findById(id);
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Subscription plan not found' });
    }
    res.json({ success: true, data: plan });
  } catch (error: any) {
    console.error('Get subscription plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to get subscription plan', error: error.message });
  }
};

// Get default subscription plan
export const getDefaultSubscriptionPlan = async (req: Request, res: Response) => {
  try {
    const plan = await SubscriptionPlanModel.findDefault();
    if (!plan) {
      return res.status(404).json({ success: false, message: 'Default subscription plan not found' });
    }
    res.json({ success: true, data: plan });
  } catch (error: any) {
    console.error('Get default subscription plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to get default subscription plan', error: error.message });
  }
};

// Create subscription plan (admin only)
export const createSubscriptionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { name, plan_type, billing_period, amount, description, features, restrictions, is_active, is_default, display_order } = req.body;

    if (!name || !plan_type || amount === undefined) {
      return res.status(400).json({ success: false, message: 'Name, plan_type, and amount are required' });
    }

    // Validate plan_type
    if (!['free', 'premium'].includes(plan_type)) {
      return res.status(400).json({ success: false, message: 'plan_type must be either "free" or "premium"' });
    }

    // Validate billing_period for premium plans
    if (plan_type === 'premium' && !billing_period) {
      return res.status(400).json({ success: false, message: 'billing_period is required for premium plans' });
    }

    if (plan_type === 'premium' && billing_period && !['monthly', 'biannually', 'annually', 'lifetime'].includes(billing_period)) {
      return res.status(400).json({ success: false, message: 'Invalid billing_period. Must be monthly, biannually, annually, or lifetime' });
    }

    // Check if plan with same name exists
    const existingPlan = await SubscriptionPlanModel.findByName(name);
    if (existingPlan) {
      return res.status(409).json({ success: false, message: 'Subscription plan with this name already exists' });
    }

    const planData: CreateSubscriptionPlanData = {
      name,
      plan_type,
      billing_period: plan_type === 'free' ? null : billing_period,
      amount,
      description,
      features: features || null,
      restrictions: restrictions || null,
      is_active,
      is_default,
      display_order,
    };

    const plan = await SubscriptionPlanModel.create(planData);
    res.status(201).json({ success: true, message: 'Subscription plan created successfully', data: plan });
  } catch (error: any) {
    console.error('Create subscription plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to create subscription plan', error: error.message });
  }
};

// Update subscription plan (admin only)
export const updateSubscriptionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { id } = req.params;
    const { name, plan_type, billing_period, amount, description, features, restrictions, is_active, is_default, display_order } = req.body;

    // Check if plan exists
    const existingPlan = await SubscriptionPlanModel.findById(id);
    if (!existingPlan) {
      return res.status(404).json({ success: false, message: 'Subscription plan not found' });
    }

    // Validate plan_type if provided
    if (plan_type && !['free', 'premium'].includes(plan_type)) {
      return res.status(400).json({ success: false, message: 'plan_type must be either "free" or "premium"' });
    }

    // Validate billing_period if provided
    if (billing_period !== undefined && billing_period !== null) {
      if (!['monthly', 'biannually', 'annually', 'lifetime'].includes(billing_period)) {
        return res.status(400).json({ success: false, message: 'Invalid billing_period. Must be monthly, biannually, annually, or lifetime' });
      }
    }

    // Check if name is being changed and if new name already exists
    if (name && name !== existingPlan.name) {
      const planWithName = await SubscriptionPlanModel.findByName(name);
      if (planWithName) {
        return res.status(409).json({ success: false, message: 'Subscription plan with this name already exists' });
      }
    }

    const updateData: UpdateSubscriptionPlanData = {
      name,
      plan_type,
      billing_period: billing_period === null ? null : billing_period,
      amount,
      description,
      features,
      restrictions,
      is_active,
      is_default,
      display_order,
    };

    const plan = await SubscriptionPlanModel.update(id, updateData);
    res.json({ success: true, message: 'Subscription plan updated successfully', data: plan });
  } catch (error: any) {
    console.error('Update subscription plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to update subscription plan', error: error.message });
  }
};

// Delete subscription plan (admin only)
export const deleteSubscriptionPlan = async (req: AuthRequest, res: Response) => {
  try {
    const user = req.user;
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { id } = req.params;
    
    try {
      const deleted = await SubscriptionPlanModel.delete(id);
      if (!deleted) {
        return res.status(404).json({ success: false, message: 'Subscription plan not found' });
      }
      res.json({ success: true, message: 'Subscription plan deleted successfully' });
    } catch (error: any) {
      if (error.message.includes('Cannot delete')) {
        return res.status(400).json({ success: false, message: error.message });
      }
      throw error;
    }
  } catch (error: any) {
    console.error('Delete subscription plan error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete subscription plan', error: error.message });
  }
};

