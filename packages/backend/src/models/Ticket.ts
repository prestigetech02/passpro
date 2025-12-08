import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface Ticket {
  id: string;
  event_id: string;
  type_name: string;
  price: number;
  quantity: number | null; // NULL means unlimited
  available: number | null; // NULL means unlimited
  is_group_ticket: boolean;
  group_size: number | null; // Number of people (if group ticket)
  description?: string;
  sale_start_date: Date;
  sale_end_date: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTicketData {
  event_id: string;
  type_name: string;
  price: number;
  quantity?: number | null; // NULL or undefined = unlimited
  is_group_ticket: boolean;
  group_size?: number | null; // Required if is_group_ticket is true
  description?: string;
  sale_start_date: Date;
  sale_end_date: Date;
}

export interface UpdateTicketData {
  type_name?: string;
  price?: number;
  quantity?: number | null;
  is_group_ticket?: boolean;
  group_size?: number | null;
  description?: string;
  sale_start_date?: Date;
  sale_end_date?: Date;
}

export class TicketModel {
  /**
   * Create a new ticket
   */
  static async create(data: CreateTicketData): Promise<Ticket> {
    const id = uuidv4();
    
    // If quantity is not provided or 0, set to NULL (unlimited)
    const quantity = data.quantity && data.quantity > 0 ? data.quantity : null;
    const available = quantity; // Initially available equals quantity

    const [result] = await pool.execute(
      `INSERT INTO tickets (
        id, event_id, type_name, price, quantity, available,
        is_group_ticket, group_size, description,
        sale_start_date, sale_end_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.event_id,
        data.type_name,
        data.price,
        quantity,
        available,
        data.is_group_ticket,
        data.group_size || null,
        data.description || null,
        data.sale_start_date,
        data.sale_end_date,
      ]
    );

    return this.findById(id) as Promise<Ticket>;
  }

  /**
   * Find ticket by ID
   */
  static async findById(id: string): Promise<Ticket | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM tickets WHERE id = ?',
      [id]
    );

    const tickets = rows as Ticket[];
    return tickets.length > 0 ? tickets[0] : null;
  }

  /**
   * Find tickets by event
   */
  static async findByEvent(eventId: string): Promise<Ticket[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM tickets WHERE event_id = ? ORDER BY created_at ASC',
      [eventId]
    );

    return rows as Ticket[];
  }

  /**
   * Update ticket
   */
  static async update(id: string, data: UpdateTicketData): Promise<Ticket | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.type_name !== undefined) {
      updates.push('type_name = ?');
      values.push(data.type_name);
    }
    if (data.price !== undefined) {
      updates.push('price = ?');
      values.push(data.price);
    }
    if (data.quantity !== undefined) {
      // NULL or 0 means unlimited
      const quantity = data.quantity && data.quantity > 0 ? data.quantity : null;
      updates.push('quantity = ?');
      values.push(quantity);
      // Update available if quantity changes
      updates.push('available = ?');
      values.push(quantity);
    }
    if (data.is_group_ticket !== undefined) {
      updates.push('is_group_ticket = ?');
      values.push(data.is_group_ticket);
    }
    if (data.group_size !== undefined) {
      updates.push('group_size = ?');
      values.push(data.group_size);
    }
    if (data.description !== undefined) {
      updates.push('description = ?');
      values.push(data.description);
    }
    if (data.sale_start_date !== undefined) {
      updates.push('sale_start_date = ?');
      values.push(data.sale_start_date);
    }
    if (data.sale_end_date !== undefined) {
      updates.push('sale_end_date = ?');
      values.push(data.sale_end_date);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    await pool.execute(
      `UPDATE tickets SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  /**
   * Delete ticket
   */
  static async delete(id: string): Promise<boolean> {
    try {
      await pool.execute('DELETE FROM tickets WHERE id = ?', [id]);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Decrease available tickets (when purchased)
   */
  static async decreaseAvailable(id: string, quantity: number): Promise<boolean> {
    try {
      // Only decrease if not unlimited (available is not NULL)
      await pool.execute(
        `UPDATE tickets 
         SET available = available - ? 
         WHERE id = ? AND available IS NOT NULL AND available >= ?`,
        [quantity, id, quantity]
      );
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Check if ticket is available for purchase
   */
  static async isAvailable(id: string, requestedQuantity: number): Promise<boolean> {
    const ticket = await this.findById(id);
    if (!ticket) return false;

    // Check sale dates
    const now = new Date();
    if (now < ticket.sale_start_date || now > ticket.sale_end_date) {
      return false;
    }

    // If unlimited (available is NULL), always available
    if (ticket.available === null) {
      return true;
    }

    // Check if enough tickets available
    return ticket.available >= requestedQuantity;
  }

  /**
   * Get ticket availability info
   */
  static async getAvailability(id: string): Promise<{
    available: number | null;
    isUnlimited: boolean;
    isOnSale: boolean;
  }> {
    const ticket = await this.findById(id);
    if (!ticket) {
      throw new Error('Ticket not found');
    }

    const now = new Date();
    const isOnSale = now >= ticket.sale_start_date && now <= ticket.sale_end_date;

    return {
      available: ticket.available,
      isUnlimited: ticket.available === null,
      isOnSale,
    };
  }
}

