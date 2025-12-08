import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { SupportTicketModel, SupportTicketReplyModel } from '../models/SupportTicket';
import pool from '../config/database';
import { io } from '../server';
import { sendUserNotification } from '../services/notificationService';

// Get all support tickets (Admin only)
export const getAllSupportTickets = async (req: AuthRequest, res: Response) => {
  try {
    const { status, priority, assigned_to, limit, offset, search } = req.query;

    let query = `
      SELECT 
        st.*,
        u.name as user_name,
        u.email as user_email,
        u.avatar as user_avatar,
        a.name as assigned_to_name,
        a.email as assigned_to_email,
        COUNT(DISTINCT str.id) as reply_count
      FROM support_tickets st
      LEFT JOIN users u ON st.user_id = u.id
      LEFT JOIN users a ON st.assigned_to = a.id
      LEFT JOIN support_ticket_replies str ON st.id = str.ticket_id
      WHERE 1=1
    `;
    const values: any[] = [];

    if (status) {
      query += ' AND st.status = ?';
      values.push(status);
    }

    if (priority) {
      query += ' AND st.priority = ?';
      values.push(priority);
    }

    if (assigned_to) {
      query += ' AND st.assigned_to = ?';
      values.push(assigned_to);
    }

    if (search) {
      query += ' AND (st.subject LIKE ? OR st.message LIKE ? OR u.name LIKE ? OR u.email LIKE ?)';
      const searchTerm = `%${search}%`;
      values.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }

    query += ' GROUP BY st.id, st.user_id, st.subject, st.message, st.status, st.priority, st.assigned_to, st.created_at, st.updated_at, u.name, u.email, u.avatar, a.name, a.email';
    query += ' ORDER BY st.created_at DESC';

    // Get total count
    const countQuery = query.replace(
      'SELECT st.*, u.name as user_name, u.email as user_email, u.avatar as user_avatar, a.name as assigned_to_name, a.email as assigned_to_email, COUNT(DISTINCT str.id) as reply_count',
      'SELECT COUNT(DISTINCT st.id) as total'
    ).replace(' GROUP BY st.id, st.user_id, st.subject, st.message, st.status, st.priority, st.assigned_to, st.created_at, st.updated_at, u.name, u.email, u.avatar, a.name, a.email', '')
     .replace(' ORDER BY st.created_at DESC', '');

    const [countRows] = await pool.execute(countQuery, values);
    const total = (countRows as any[])[0]?.total || 0;

    if (limit) {
      query += ' LIMIT ?';
      values.push(parseInt(limit as string));
      if (offset) {
        query += ' OFFSET ?';
        values.push(parseInt(offset as string));
      }
    }

    const [rows] = await pool.execute(query, values);
    const tickets = rows as any[];

    res.json({
      success: true,
      data: tickets,
      total,
      count: tickets.length,
    });
  } catch (error: any) {
    console.error('Get all support tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get support tickets',
      error: error.message,
    });
  }
};

// Get support ticket by ID
export const getSupportTicket = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Get ticket with user info
    const [ticketRows] = await pool.execute(
      `SELECT 
        st.*,
        u.name as user_name,
        u.email as user_email,
        u.avatar as user_avatar,
        a.name as assigned_to_name,
        a.email as assigned_to_email
      FROM support_tickets st
      LEFT JOIN users u ON st.user_id = u.id
      LEFT JOIN users a ON st.assigned_to = a.id
      WHERE st.id = ?`,
      [id]
    );

    const tickets = ticketRows as any[];
    if (tickets.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found',
      });
    }

    const ticket = tickets[0];

    // Get replies
    const replies = await SupportTicketReplyModel.findByTicketId(id);
    const replyData = await Promise.all(
      replies.map(async (reply) => {
        const [userRows] = await pool.execute(
          `SELECT id, name, email, avatar, role FROM users WHERE id = ?`,
          [reply.user_id]
        );
        const users = userRows as any[];
        return {
          ...reply,
          user_name: users[0]?.name || '',
          user_email: users[0]?.email || '',
          user_avatar: users[0]?.avatar || null,
          user_role: users[0]?.role || '',
        };
      })
    );

    res.json({
      success: true,
      data: {
        ...ticket,
        replies: replyData,
      },
    });
  } catch (error: any) {
    console.error('Get support ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get support ticket',
      error: error.message,
    });
  }
};

// Update support ticket (Admin only)
export const updateSupportTicket = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, priority, assigned_to } = req.body;

    const ticket = await SupportTicketModel.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found',
      });
    }

    const updatedTicket = await SupportTicketModel.update(id, {
      status,
      priority,
      assigned_to,
    });

    res.json({
      success: true,
      data: updatedTicket,
      message: 'Support ticket updated successfully',
    });
  } catch (error: any) {
    console.error('Update support ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update support ticket',
      error: error.message,
    });
  }
};

// Add reply to support ticket
export const addSupportTicketReply = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const ticket = await SupportTicketModel.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found',
      });
    }

    const isAdminReply = userRole === 'admin';

    // If admin is replying, update ticket status to in_progress if it's open
    if (isAdminReply && ticket.status === 'open') {
      await SupportTicketModel.update(id, { status: 'in_progress' });
    }

    const reply = await SupportTicketReplyModel.create({
      ticket_id: id,
      user_id: userId,
      message,
      is_admin_reply: isAdminReply,
    });

    // If admin is replying, send notification to ticket owner
    if (isAdminReply && ticket.user_id !== userId) {
      try {
        // Get ticket owner info
        const [ownerRows] = await pool.execute(
          `SELECT id, name, email FROM users WHERE id = ?`,
          [ticket.user_id]
        );
        const owners = ownerRows as any[];
        const owner = owners[0];

        if (owner) {
          // Send push notification
          await sendUserNotification(
            ticket.user_id,
            'support_ticket_reply',
            'New Reply on Your Support Ticket',
            `Admin replied to your ticket: "${ticket.subject}"`,
            {
              ticketId: id,
              replyId: reply.id,
              type: 'support_ticket_reply',
            }
          );

          // Get admin name
          const [adminRows] = await pool.execute(
            `SELECT name FROM users WHERE id = ?`,
            [userId]
          );
          const admins = adminRows as any[];
          const adminName = admins[0]?.name || 'Admin';

          // Send real-time socket notification
          io.to(`user:${ticket.user_id}`).emit('support_ticket:reply', {
            ticketId: id,
            replyId: reply.id,
            message: message.substring(0, 100), // Truncate for notification
            adminName: adminName,
            timestamp: new Date().toISOString(),
          });
        }
      } catch (notifError) {
        // Log error but don't fail the request
        console.error('Error sending support ticket notification:', notifError);
      }
    }

    res.status(201).json({
      success: true,
      data: reply,
      message: 'Reply added successfully',
    });
  } catch (error: any) {
    console.error('Add support ticket reply error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add reply',
      error: error.message,
    });
  }
};

// Delete support ticket (Admin only)
export const deleteSupportTicket = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const ticket = await SupportTicketModel.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found',
      });
    }

    await SupportTicketModel.delete(id);

    res.json({
      success: true,
      message: 'Support ticket deleted successfully',
    });
  } catch (error: any) {
    console.error('Delete support ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete support ticket',
      error: error.message,
    });
  }
};

// Create support ticket (User)
export const createSupportTicket = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { subject, message, priority } = req.body;

    if (!subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'Subject and message are required',
      });
    }

    const ticket = await SupportTicketModel.create({
      user_id: userId,
      subject,
      message,
      priority: priority || 'medium',
    });

    res.status(201).json({
      success: true,
      data: ticket,
      message: 'Support ticket created successfully',
    });
  } catch (error: any) {
    console.error('Create support ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create support ticket',
      error: error.message,
    });
  }
};

// Get user's support tickets
export const getUserSupportTickets = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const tickets = await SupportTicketModel.findByUserId(userId);

    // Get reply count for each ticket
    const ticketsWithReplyCount = await Promise.all(
      tickets.map(async (ticket) => {
        const replies = await SupportTicketReplyModel.findByTicketId(ticket.id);
        return {
          ...ticket,
          reply_count: replies.length,
        };
      })
    );

    res.json({
      success: true,
      data: ticketsWithReplyCount,
      count: ticketsWithReplyCount.length,
    });
  } catch (error: any) {
    console.error('Get user support tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get support tickets',
      error: error.message,
    });
  }
};

// Get user's support ticket by ID (User or Admin)
export const getUserSupportTicket = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Get ticket with user info
    const [ticketRows] = await pool.execute(
      `SELECT 
        st.*,
        u.name as user_name,
        u.email as user_email,
        u.avatar as user_avatar,
        a.name as assigned_to_name,
        a.email as assigned_to_email
      FROM support_tickets st
      LEFT JOIN users u ON st.user_id = u.id
      LEFT JOIN users a ON st.assigned_to = a.id
      WHERE st.id = ?`,
      [id]
    );

    const tickets = ticketRows as any[];
    if (tickets.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found',
      });
    }

    const ticket = tickets[0];

    // Check if ticket belongs to user (unless admin)
    if (userRole !== 'admin' && ticket.user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    // Get replies with user info
    const replies = await SupportTicketReplyModel.findByTicketId(id);
    const replyData = await Promise.all(
      replies.map(async (reply) => {
        const [userRows] = await pool.execute(
          `SELECT id, name, email, avatar, role FROM users WHERE id = ?`,
          [reply.user_id]
        );
        const users = userRows as any[];
        return {
          ...reply,
          user_name: users[0]?.name || '',
          user_email: users[0]?.email || '',
          user_avatar: users[0]?.avatar || null,
          user_role: users[0]?.role || '',
        };
      })
    );

    res.json({
      success: true,
      data: {
        ...ticket,
        replies: replyData,
      },
    });
  } catch (error: any) {
    console.error('Get user support ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get support ticket',
      error: error.message,
    });
  }
};

// Add reply to support ticket (User)
export const addUserSupportTicketReply = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'Message is required',
      });
    }

    const ticket = await SupportTicketModel.findById(id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found',
      });
    }

    // Check if ticket belongs to user (unless admin)
    if (userRole !== 'admin' && ticket.user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied',
      });
    }

    const isAdminReply = userRole === 'admin';

    // If user is replying, update status to open if it was closed
    if (!isAdminReply && ticket.status === 'closed') {
      await SupportTicketModel.update(id, { status: 'open' });
    }

    const reply = await SupportTicketReplyModel.create({
      ticket_id: id,
      user_id: userId,
      message,
      is_admin_reply: isAdminReply,
    });

    // Get user info for reply
    const [userRows] = await pool.execute(
      `SELECT id, name, email, avatar, role FROM users WHERE id = ?`,
      [userId]
    );
    const users = userRows as any[];
    const replyData = {
      ...reply,
      user_name: users[0]?.name || '',
      user_email: users[0]?.email || '',
      user_avatar: users[0]?.avatar || null,
      user_role: users[0]?.role || '',
    };

    res.status(201).json({
      success: true,
      data: replyData,
      message: 'Reply added successfully',
    });
  } catch (error: any) {
    console.error('Add user support ticket reply error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add reply',
      error: error.message,
    });
  }
};

