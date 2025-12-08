import { Request, Response } from 'express';
import { TicketModel, CreateTicketData, UpdateTicketData } from '../models/Ticket';
import { EventModel } from '../models/Event';
import { validationResult } from 'express-validator';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';

/**
 * Create a new ticket
 */
export const createTicket = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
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

    const { event_id, type_name, price, quantity, is_group_ticket, group_size, description, sale_start_date, sale_end_date } = req.body;

    // Verify event exists and belongs to organizer
    const event = await EventModel.findById(event_id);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    // Check if user is organizer of this event or admin
    if (event.organizer_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You can only create tickets for your own events',
      });
    }

    // Validate group ticket
    if (is_group_ticket && !group_size) {
      return res.status(400).json({
        success: false,
        message: 'Group size is required for group tickets',
      });
    }

    if (!is_group_ticket && group_size) {
      return res.status(400).json({
        success: false,
        message: 'Group size should only be set for group tickets',
      });
    }

    const ticketData: CreateTicketData = {
      event_id,
      type_name,
      price: parseFloat(price),
      quantity: quantity ? parseInt(quantity) : null, // null = unlimited
      is_group_ticket: is_group_ticket || false,
      group_size: is_group_ticket ? (group_size ? parseInt(group_size) : null) : null,
      description,
      sale_start_date: new Date(sale_start_date),
      sale_end_date: new Date(sale_end_date),
    };

    const ticket = await TicketModel.create(ticketData);

    res.status(201).json({
      success: true,
      message: 'Ticket created successfully',
      data: ticket,
    });
  } catch (error: any) {
    console.error('Create ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create ticket',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get tickets for an event
 */
export const getEventTickets = async (req: Request, res: Response) => {
  try {
    const { eventId } = req.params;

    // Verify event exists
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    const tickets = await TicketModel.findByEvent(eventId);

    // Get sold count for each ticket
    const ticketsWithSoldCount = await Promise.all(
      tickets.map(async (ticket) => {
        // Calculate sold count from ticket_purchases
        const [purchaseRows] = await pool.execute(
          `SELECT SUM(quantity) as total_sold 
           FROM ticket_purchases 
           WHERE ticket_id = ? AND status = 'paid'`,
          [ticket.id]
        );

        const purchases = purchaseRows as any[];
        const soldCount = purchases[0]?.total_sold 
          ? parseInt(purchases[0].total_sold) 
          : 0;

        return {
          ...ticket,
          sold_count: soldCount,
        };
      })
    );

    res.json({
      success: true,
      data: ticketsWithSoldCount,
      count: ticketsWithSoldCount.length,
    });
  } catch (error: any) {
    console.error('Get event tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get tickets',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get ticket by ID
 */
export const getTicket = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const ticket = await TicketModel.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    // Get availability info
    const availability = await TicketModel.getAvailability(id);

    res.json({
      success: true,
      data: {
        ...ticket,
        availability,
      },
    });
  } catch (error: any) {
    console.error('Get ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get ticket',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Update ticket
 */
export const updateTicket = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { id } = req.params;

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Get ticket and verify ownership
    const ticket = await TicketModel.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    // Get event and check ownership
    const event = await EventModel.findById(ticket.event_id);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    if (event.organizer_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You can only update tickets for your own events',
      });
    }

    const updateData: UpdateTicketData = {};

    if (req.body.type_name) updateData.type_name = req.body.type_name;
    if (req.body.price !== undefined) updateData.price = parseFloat(req.body.price);
    if (req.body.quantity !== undefined) {
      updateData.quantity = req.body.quantity ? parseInt(req.body.quantity) : null;
    }
    if (req.body.is_group_ticket !== undefined) updateData.is_group_ticket = req.body.is_group_ticket;
    if (req.body.group_size !== undefined) {
      updateData.group_size = req.body.group_size ? parseInt(req.body.group_size) : null;
    }
    if (req.body.description !== undefined) updateData.description = req.body.description;
    if (req.body.sale_start_date) updateData.sale_start_date = new Date(req.body.sale_start_date);
    if (req.body.sale_end_date) updateData.sale_end_date = new Date(req.body.sale_end_date);

    const updatedTicket = await TicketModel.update(id, updateData);

    res.json({
      success: true,
      message: 'Ticket updated successfully',
      data: updatedTicket,
    });
  } catch (error: any) {
    console.error('Update ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update ticket',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Delete ticket
 */
export const deleteTicket = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Get ticket and verify ownership
    const ticket = await TicketModel.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    // Get event and check ownership
    const event = await EventModel.findById(ticket.event_id);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    if (event.organizer_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You can only delete tickets for your own events',
      });
    }

    const deleted = await TicketModel.delete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    res.json({
      success: true,
      message: 'Ticket deleted successfully',
    });
  } catch (error: any) {
    console.error('Delete ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete ticket',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get all tickets (admin only)
 */
export const getAllTickets = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin access required',
      });
    }

    const { eventId, limit = 100, offset = 0 } = req.query;

    let query = `
      SELECT 
        t.*,
        e.title as event_title,
        e.organizer_id,
        u.name as organizer_name,
        u.email as organizer_email,
        COALESCE(SUM(CASE WHEN tp.status = 'paid' THEN tp.quantity ELSE 0 END), 0) as sold_count
      FROM tickets t
      LEFT JOIN events e ON t.event_id = e.id
      LEFT JOIN users u ON e.organizer_id = u.id
      LEFT JOIN ticket_purchases tp ON t.id = tp.ticket_id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (eventId) {
      query += ` AND t.event_id = ?`;
      params.push(eventId);
    }

    query += ` GROUP BY t.id ORDER BY t.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [tickets] = await pool.execute(query, params);

    res.json({
      success: true,
      data: {
        tickets: tickets as any[],
        total: (tickets as any[]).length,
      },
    });
  } catch (error: any) {
    console.error('Get all tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get tickets',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

