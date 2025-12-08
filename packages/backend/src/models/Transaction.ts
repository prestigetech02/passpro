import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface Transaction {
  id: string;
  user_id: string;
  purchase_id: string | null;
  provider: 'flutterwave' | 'paystack';
  amount: number;
  currency: string;
  status: 'pending' | 'success' | 'failed' | 'refunded';
  reference: string;
  transaction_id: string | null;
  metadata: any;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTransactionData {
  user_id: string;
  purchase_id?: string | null;
  provider: 'flutterwave' | 'paystack';
  amount: number;
  currency?: string;
  status?: 'pending' | 'success' | 'failed' | 'refunded';
  reference: string;
  transaction_id?: string | null;
  metadata?: any;
}

export interface UpdateTransactionData {
  purchase_id?: string | null;
  status?: 'pending' | 'success' | 'failed' | 'refunded';
  transaction_id?: string | null;
  metadata?: any;
}

export class TransactionModel {
  /**
   * Create a new transaction
   */
  static async create(data: CreateTransactionData): Promise<Transaction> {
    const id = uuidv4();
    
    const [result] = await pool.execute(
      `INSERT INTO transactions (
        id, user_id, purchase_id, provider, amount, currency,
        status, reference, transaction_id, metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.user_id,
        data.purchase_id || null,
        data.provider,
        data.amount,
        data.currency || 'NGN',
        data.status || 'pending',
        data.reference,
        data.transaction_id || null,
        data.metadata ? JSON.stringify(data.metadata) : null,
      ]
    );

    return this.findByReference(data.reference) as Promise<Transaction>;
  }

  /**
   * Find transaction by ID
   */
  static async findById(id: string): Promise<Transaction | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM transactions WHERE id = ?',
      [id]
    );

    const transactions = rows as Transaction[];
    return transactions.length > 0 ? this.mapRow(transactions[0]) : null;
  }

  /**
   * Find transaction by reference
   */
  static async findByReference(reference: string): Promise<Transaction | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM transactions WHERE reference = ?',
      [reference]
    );

    const transactions = rows as Transaction[];
    return transactions.length > 0 ? this.mapRow(transactions[0]) : null;
  }

  /**
   * Find transactions by user
   */
  static async findByUserId(userId: string): Promise<Transaction[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    return (rows as Transaction[]).map(row => this.mapRow(row));
  }

  /**
   * Update transaction
   */
  static async update(id: string, data: UpdateTransactionData): Promise<Transaction | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.purchase_id !== undefined) {
      updates.push('purchase_id = ?');
      values.push(data.purchase_id);
    }
    if (data.status !== undefined) {
      updates.push('status = ?');
      values.push(data.status);
    }
    if (data.transaction_id !== undefined) {
      updates.push('transaction_id = ?');
      values.push(data.transaction_id);
    }
    if (data.metadata !== undefined) {
      updates.push('metadata = ?');
      values.push(JSON.stringify(data.metadata));
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    await pool.execute(
      `UPDATE transactions SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  /**
   * Update transaction by reference
   */
  static async updateByReference(
    reference: string,
    data: UpdateTransactionData
  ): Promise<Transaction | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.purchase_id !== undefined) {
      updates.push('purchase_id = ?');
      values.push(data.purchase_id);
    }
    if (data.status !== undefined) {
      updates.push('status = ?');
      values.push(data.status);
    }
    if (data.transaction_id !== undefined) {
      updates.push('transaction_id = ?');
      values.push(data.transaction_id);
    }
    if (data.metadata !== undefined) {
      updates.push('metadata = ?');
      values.push(JSON.stringify(data.metadata));
    }

    if (updates.length === 0) {
      return this.findByReference(reference);
    }

    values.push(reference);

    await pool.execute(
      `UPDATE transactions SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE reference = ?`,
      values
    );

    return this.findByReference(reference);
  }

  /**
   * Map database row to Transaction object
   */
  private static mapRow(row: any): Transaction {
    return {
      ...row,
      metadata: row.metadata ? JSON.parse(row.metadata) : null,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

