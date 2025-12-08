import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface PromotionPlan {
  id: string;
  name: string;
  duration_days: number;
  amount: number;
  description: string | null;
  is_active: boolean;
  display_order: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreatePromotionPlanData {
  name: string;
  duration_days: number;
  amount: number;
  description?: string;
  is_active?: boolean;
  display_order?: number;
}

export interface UpdatePromotionPlanData {
  name?: string;
  duration_days?: number;
  amount?: number;
  description?: string;
  is_active?: boolean;
  display_order?: number;
}

export class PromotionPlanModel {
  static async create(data: CreatePromotionPlanData): Promise<PromotionPlan> {
    const id = uuidv4();
    const [result] = await pool.execute(
      `INSERT INTO promotion_plans 
       (id, name, duration_days, amount, description, is_active, display_order) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.name,
        data.duration_days,
        data.amount,
        data.description || null,
        data.is_active !== undefined ? data.is_active : true,
        data.display_order || 0,
      ]
    );
    return this.findById(id) as Promise<PromotionPlan>;
  }

  static async findById(id: string): Promise<PromotionPlan | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM promotion_plans WHERE id = ?`,
      [id]
    );
    const plans = rows as PromotionPlan[];
    return plans.length > 0 ? plans[0] : null;
  }

  static async findAll(activeOnly: boolean = false): Promise<PromotionPlan[]> {
    let query = `SELECT * FROM promotion_plans`;
    if (activeOnly) {
      query += ` WHERE is_active = TRUE`;
    }
    query += ` ORDER BY display_order ASC, name ASC`;
    const [rows] = await pool.execute(query);
    return rows as PromotionPlan[];
  }

  static async findByName(name: string): Promise<PromotionPlan | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM promotion_plans WHERE name = ?`,
      [name]
    );
    const plans = rows as PromotionPlan[];
    return plans.length > 0 ? plans[0] : null;
  }

  static async update(id: string, data: UpdatePromotionPlanData): Promise<PromotionPlan | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      values.push(data.name);
    }
    if (data.duration_days !== undefined) {
      updates.push('duration_days = ?');
      values.push(data.duration_days);
    }
    if (data.amount !== undefined) {
      updates.push('amount = ?');
      values.push(data.amount);
    }
    if (data.description !== undefined) {
      updates.push('description = ?');
      values.push(data.description);
    }
    if (data.is_active !== undefined) {
      updates.push('is_active = ?');
      values.push(data.is_active);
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
      `UPDATE promotion_plans SET ${updates.join(', ')} WHERE id = ?`,
      values
    );
    return this.findById(id);
  }

  static async delete(id: string): Promise<boolean> {
    const [result] = await pool.execute(
      `DELETE FROM promotion_plans WHERE id = ?`,
      [id]
    );
    return (result as any).affectedRows > 0;
  }
}

