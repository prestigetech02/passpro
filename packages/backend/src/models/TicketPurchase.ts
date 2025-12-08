import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface TicketPurchase {
  id: string;
  user_id: string;
  event_id: string;
  ticket_id: string;
  quantity: number;
  total_amount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded';
  qr_code: string | null;
  qr_code_expiry: Date | null;
  transaction_id: string | null;
  used_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTicketPurchaseData {
  user_id: string;
  event_id: string;
  ticket_id: string;
  quantity: number;
  total_amount: number;
  status?: 'pending' | 'paid' | 'cancelled' | 'refunded';
  transaction_id?: string | null;
}

export interface UpdateTicketPurchaseData {
  status?: 'pending' | 'paid' | 'cancelled' | 'refunded';
  qr_code?: string | null;
  qr_code_expiry?: Date | null;
  transaction_id?: string | null;
  used_at?: Date | null;
}

export class TicketPurchaseModel {
  /**
   * Create a new ticket purchase
   */
  static async create(data: CreateTicketPurchaseData): Promise<TicketPurchase> {
    const id = uuidv4();
    
    const [result] = await pool.execute(
      `INSERT INTO ticket_purchases (
        id, user_id, event_id, ticket_id, quantity,
        total_amount, status, transaction_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.event_id,
        data.ticket_id,
        data.quantity,
        data.total_amount,
        data.status || 'pending',
        data.transaction_id || null,
      ]
    );

    return this.findById(id) as Promise<TicketPurchase>;
  }

  /**
   * Create multiple ticket purchases (for multiple ticket types in one order)
   */
  static async createMultiple(
    purchases: CreateTicketPurchaseData[]
  ): Promise<TicketPurchase[]> {
    const createdPurchases: TicketPurchase[] = [];
    
    for (const purchase of purchases) {
      const created = await this.create(purchase);
      createdPurchases.push(created);
    }

    return createdPurchases;
  }

  /**
   * Find purchase by ID
   */
  static async findById(id: string): Promise<TicketPurchase | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM ticket_purchases WHERE id = ?',
      [id]
    );

    const purchases = rows as TicketPurchase[];
    return purchases.length > 0 ? this.mapRow(purchases[0]) : null;
  }

  /**
   * Find purchases by user
   */
  static async findByUserId(userId: string): Promise<TicketPurchase[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM ticket_purchases WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    const purchases = rows as TicketPurchase[];
    return purchases.map(p => this.mapRow(p));
  }

  /**
   * Find purchases by user and event
   */
  static async findByUserIdAndEventId(userId: string, eventId: string): Promise<TicketPurchase[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM ticket_purchases WHERE user_id = ? AND event_id = ? ORDER BY created_at DESC',
      [userId, eventId]
    );

    return (rows as TicketPurchase[]).map(row => this.mapRow(row));
  }

  /**
   * Find purchases by event
   */
  static async findByEventId(eventId: string): Promise<TicketPurchase[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM ticket_purchases WHERE event_id = ? ORDER BY created_at DESC',
      [eventId]
    );

    return (rows as TicketPurchase[]).map(row => this.mapRow(row));
  }

  /**
   * Find purchases by transaction ID
   */
  static async findByTransactionId(transactionId: string): Promise<TicketPurchase[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM ticket_purchases WHERE transaction_id = ?',
      [transactionId]
    );

    return (rows as TicketPurchase[]).map(row => this.mapRow(row));
  }

  /**
   * Update purchase
   */
  static async update(
    id: string,
    data: UpdateTicketPurchaseData
  ): Promise<TicketPurchase | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.status !== undefined) {
      updates.push('status = ?');
      values.push(data.status);
    }
    if (data.qr_code !== undefined) {
      updates.push('qr_code = ?');
      values.push(data.qr_code);
    }
    if (data.qr_code_expiry !== undefined) {
      updates.push('qr_code_expiry = ?');
      values.push(data.qr_code_expiry);
    }
    if (data.transaction_id !== undefined) {
      updates.push('transaction_id = ?');
      values.push(data.transaction_id);
    }
    if (data.used_at !== undefined) {
      updates.push('used_at = ?');
      values.push(data.used_at);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    await pool.execute(
      `UPDATE ticket_purchases SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  /**
   * Map database row to TicketPurchase object
   */
  private static mapRow(row: any): TicketPurchase {
    return {
      ...row,
      qr_code_expiry: row.qr_code_expiry ? new Date(row.qr_code_expiry) : null,
      used_at: row.used_at ? new Date(row.used_at) : null,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

