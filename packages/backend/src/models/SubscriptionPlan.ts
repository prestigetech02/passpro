import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface SubscriptionPlan {
  id: string;
  name: string;
  plan_type: 'free' | 'premium';
  billing_period: 'monthly' | 'biannually' | 'annually' | 'lifetime' | null;
  amount: number;
  description: string | null;
  features: Record<string, any> | null;
  restrictions: Record<string, any> | null;
  is_active: boolean;
  is_default: boolean;
  display_order: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreateSubscriptionPlanData {
  name: string;
  plan_type: 'free' | 'premium';
  billing_period?: 'monthly' | 'biannually' | 'annually' | 'lifetime' | null;
  amount: number;
  description?: string;
  features?: Record<string, any>;
  restrictions?: Record<string, any>;
  is_active?: boolean;
  is_default?: boolean;
  display_order?: number;
}

export interface UpdateSubscriptionPlanData {
  name?: string;
  plan_type?: 'free' | 'premium';
  billing_period?: 'monthly' | 'biannually' | 'annually' | 'lifetime' | null;
  amount?: number;
  description?: string;
  features?: Record<string, any>;
  restrictions?: Record<string, any>;
  is_active?: boolean;
  is_default?: boolean;
  display_order?: number;
}

export class SubscriptionPlanModel {
  static async create(data: CreateSubscriptionPlanData): Promise<SubscriptionPlan> {
    const id = uuidv4();
    
    // If setting as default, unset other default plans
    if (data.is_default) {
      await pool.execute(
        `UPDATE subscription_plans SET is_default = FALSE WHERE is_default = TRUE`
      );
    }
    
    const [result] = await pool.execute(
      `INSERT INTO subscription_plans 
       (id, name, plan_type, billing_period, amount, description, features, restrictions, is_active, is_default, display_order) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.name,
        data.plan_type,
        data.billing_period || null,
        data.amount,
        data.description || null,
        data.features ? JSON.stringify(data.features) : null,
        data.restrictions ? JSON.stringify(data.restrictions) : null,
        data.is_active !== undefined ? data.is_active : true,
        data.is_default || false,
        data.display_order || 0,
      ]
    );
    return this.findById(id) as Promise<SubscriptionPlan>;
  }

  static async findById(id: string): Promise<SubscriptionPlan | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM subscription_plans WHERE id = ?`,
      [id]
    );
    const plans = rows as any[];
    if (plans.length === 0) return null;
    
    const plan = plans[0];
    return {
      ...plan,
      features: plan.features ? JSON.parse(plan.features) : null,
      restrictions: plan.restrictions ? JSON.parse(plan.restrictions) : null,
    };
  }

  static async findAll(activeOnly: boolean = false): Promise<SubscriptionPlan[]> {
    let query = `SELECT * FROM subscription_plans`;
    if (activeOnly) {
      query += ` WHERE is_active = TRUE`;
    }
    query += ` ORDER BY display_order ASC, name ASC`;
    const [rows] = await pool.execute(query);
    const plans = rows as any[];
    
    return plans.map((plan) => ({
      ...plan,
      features: plan.features ? JSON.parse(plan.features) : null,
      restrictions: plan.restrictions ? JSON.parse(plan.restrictions) : null,
    }));
  }

  static async findByPlanType(planType: 'free' | 'premium', activeOnly: boolean = false): Promise<SubscriptionPlan[]> {
    let query = `SELECT * FROM subscription_plans WHERE plan_type = ?`;
    if (activeOnly) {
      query += ` AND is_active = TRUE`;
    }
    query += ` ORDER BY display_order ASC, name ASC`;
    const [rows] = await pool.execute(query, [planType]);
    const plans = rows as any[];
    
    return plans.map((plan) => ({
      ...plan,
      features: plan.features ? JSON.parse(plan.features) : null,
      restrictions: plan.restrictions ? JSON.parse(plan.restrictions) : null,
    }));
  }

  static async findDefault(): Promise<SubscriptionPlan | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM subscription_plans WHERE is_default = TRUE LIMIT 1`
    );
    const plans = rows as any[];
    if (plans.length === 0) return null;
    
    const plan = plans[0];
    return {
      ...plan,
      features: plan.features ? JSON.parse(plan.features) : null,
      restrictions: plan.restrictions ? JSON.parse(plan.restrictions) : null,
    };
  }

  static async findByName(name: string): Promise<SubscriptionPlan | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM subscription_plans WHERE name = ?`,
      [name]
    );
    const plans = rows as any[];
    if (plans.length === 0) return null;
    
    const plan = plans[0];
    return {
      ...plan,
      features: plan.features ? JSON.parse(plan.features) : null,
      restrictions: plan.restrictions ? JSON.parse(plan.restrictions) : null,
    };
  }

  static async update(id: string, data: UpdateSubscriptionPlanData): Promise<SubscriptionPlan | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      values.push(data.name);
    }
    if (data.plan_type !== undefined) {
      updates.push('plan_type = ?');
      values.push(data.plan_type);
    }
    if (data.billing_period !== undefined) {
      updates.push('billing_period = ?');
      values.push(data.billing_period || null);
    }
    if (data.amount !== undefined) {
      updates.push('amount = ?');
      values.push(data.amount);
    }
    if (data.description !== undefined) {
      updates.push('description = ?');
      values.push(data.description || null);
    }
    if (data.features !== undefined) {
      updates.push('features = ?');
      values.push(data.features ? JSON.stringify(data.features) : null);
    }
    if (data.restrictions !== undefined) {
      updates.push('restrictions = ?');
      values.push(data.restrictions ? JSON.stringify(data.restrictions) : null);
    }
    if (data.is_active !== undefined) {
      updates.push('is_active = ?');
      values.push(data.is_active);
    }
    if (data.is_default !== undefined) {
      // If setting as default, unset other default plans
      if (data.is_default) {
        await pool.execute(
          `UPDATE subscription_plans SET is_default = FALSE WHERE is_default = TRUE AND id != ?`,
          [id]
        );
      }
      updates.push('is_default = ?');
      values.push(data.is_default);
    }
    if (data.display_order !== undefined) {
      updates.push('display_order = ?');
      values.push(data.display_order);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    await pool.execute(
      `UPDATE subscription_plans SET ${updates.join(', ')} WHERE id = ?`,
      values
    );
    return this.findById(id);
  }

  static async delete(id: string): Promise<boolean> {
    // Don't allow deletion of default plan
    const plan = await this.findById(id);
    if (plan && plan.is_default) {
      throw new Error('Cannot delete the default subscription plan');
    }
    
    const [result] = await pool.execute(
      `DELETE FROM subscription_plans WHERE id = ?`,
      [id]
    );
    return (result as any).affectedRows > 0;
  }
}

