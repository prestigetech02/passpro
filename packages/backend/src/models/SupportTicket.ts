import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assigned_to: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface SupportTicketReply {
  id: string;
  ticket_id: string;
  user_id: string;
  message: string;
  is_admin_reply: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateSupportTicketData {
  user_id: string;
  subject: string;
  message: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
}

export interface UpdateSupportTicketData {
  status?: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  assigned_to?: string | null;
}

export class SupportTicketModel {
  static async create(data: CreateSupportTicketData): Promise<SupportTicket> {
    const id = uuidv4();
    const priority = data.priority || 'medium';
    const status = 'open';

    await pool.execute(
      `INSERT INTO support_tickets (id, user_id, subject, message, status, priority) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, data.user_id, data.subject, data.message, status, priority]
    );

    return this.findById(id) as Promise<SupportTicket>;
  }

  static async findById(id: string): Promise<SupportTicket | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM support_tickets WHERE id = ?`,
      [id]
    );
    const tickets = rows as SupportTicket[];
    return tickets.length > 0 ? tickets[0] : null;
  }

  static async findByUserId(userId: string): Promise<SupportTicket[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC`,
      [userId]
    );
    return rows as SupportTicket[];
  }

  static async findAll(filters?: {
    status?: string;
    priority?: string;
    assigned_to?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ tickets: SupportTicket[]; total: number }> {
    let query = 'SELECT * FROM support_tickets WHERE 1=1';
    const values: any[] = [];

    if (filters?.status) {
      query += ' AND status = ?';
      values.push(filters.status);
    }

    if (filters?.priority) {
      query += ' AND priority = ?';
      values.push(filters.priority);
    }

    if (filters?.assigned_to) {
      query += ' AND assigned_to = ?';
      values.push(filters.assigned_to);
    }

    // Get total count
    const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total');
    const [countRows] = await pool.execute(countQuery, values);
    const total = (countRows as any[])[0]?.total || 0;

    query += ' ORDER BY created_at DESC';

    if (filters?.limit) {
      query += ' LIMIT ?';
      values.push(filters.limit);
      if (filters?.offset) {
        query += ' OFFSET ?';
        values.push(filters.offset);
      }
    }

    const [rows] = await pool.execute(query, values);
    return {
      tickets: rows as SupportTicket[],
      total,
    };
  }

  static async update(id: string, data: UpdateSupportTicketData): Promise<SupportTicket | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.status !== undefined) {
      updates.push('status = ?');
      values.push(data.status);
    }

    if (data.priority !== undefined) {
      updates.push('priority = ?');
      values.push(data.priority);
    }

    if (data.assigned_to !== undefined) {
      updates.push('assigned_to = ?');
      values.push(data.assigned_to);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    await pool.execute(
      `UPDATE support_tickets SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  static async delete(id: string): Promise<boolean> {
    const [result] = await pool.execute(
      `DELETE FROM support_tickets WHERE id = ?`,
      [id]
    );
    return (result as any).affectedRows > 0;
  }
}

export class SupportTicketReplyModel {
  static async create(data: {
    ticket_id: string;
    user_id: string;
    message: string;
    is_admin_reply: boolean;
  }): Promise<SupportTicketReply> {
    const id = uuidv4();

    await pool.execute(
      `INSERT INTO support_ticket_replies (id, ticket_id, user_id, message, is_admin_reply) VALUES (?, ?, ?, ?, ?)`,
      [id, data.ticket_id, data.user_id, data.message, data.is_admin_reply]
    );

    return this.findById(id) as Promise<SupportTicketReply>;
  }

  static async findById(id: string): Promise<SupportTicketReply | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM support_ticket_replies WHERE id = ?`,
      [id]
    );
    const replies = rows as SupportTicketReply[];
    return replies.length > 0 ? replies[0] : null;
  }

  static async findByTicketId(ticketId: string): Promise<SupportTicketReply[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM support_ticket_replies WHERE ticket_id = ? ORDER BY created_at ASC`,
      [ticketId]
    );
    return rows as SupportTicketReply[];
  }
}

