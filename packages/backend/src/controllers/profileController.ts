import { Response } from 'express';
import { UserModel } from '../models/User';
import { TransactionModel } from '../models/Transaction';
import { TicketPurchaseModel } from '../models/TicketPurchase';
import { EventModel } from '../models/Event';
import { validationResult } from 'express-validator';
import { AuthRequest } from '../middleware/auth';
import { uploadFile } from '../services/cloudinaryService';
import pool from '../config/database';

/**
 * Get current user profile
 * @route   GET /api/v1/profile
 * @access  Private
 */
export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const user = await UserModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      data: userWithoutPassword,
    });
  } catch (error: any) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get profile',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Update user profile
 * @route   PUT /api/v1/profile
 * @access  Private
 */
export const updateProfile = async (req: AuthRequest, res: Response) => {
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

    const { 
      name, 
      fcm_token, 
      phone, 
      street, 
      town, 
      country, 
      state, 
      interests,
      login_alerts_enabled
    } = req.body;

    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (fcm_token !== undefined) updateData.fcm_token = fcm_token;
    if (phone !== undefined) updateData.phone = phone;
    if (street !== undefined) updateData.street = street;
    if (town !== undefined) updateData.town = town;
    if (country !== undefined) updateData.country = country;
    if (state !== undefined) updateData.state = state;
    if (interests !== undefined) updateData.interests = interests;
    if (login_alerts_enabled !== undefined) updateData.login_alerts_enabled = login_alerts_enabled;

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    const updatedUser = await UserModel.update(req.user.id, updateData);
    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = updatedUser;

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: userWithoutPassword,
    });
  } catch (error: any) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Update user avatar
 * @route   PUT /api/v1/profile/avatar
 * @access  Private
 */
export const updateAvatar = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Avatar image is required',
      });
    }

    // Upload avatar to Cloudinary (preserve aspect ratio)
    let avatarUrl: string;
    try {
      const uploadResult = await uploadFile(req.file, 'avatars', 5, true); // preserveAspectRatio = true
      avatarUrl = uploadResult.secure_url;
    } catch (error: any) {
      return res.status(400).json({
        success: false,
        message: 'Image upload failed',
        error: error.message,
      });
    }

    // Update user avatar
    const updatedUser = await UserModel.update(req.user.id, { avatar: avatarUrl });
    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = updatedUser;

    res.json({
      success: true,
      message: 'Avatar updated successfully',
      data: userWithoutPassword,
    });
  } catch (error: any) {
    console.error('Update avatar error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update avatar',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Change password
 * @route   PUT /api/v1/profile/change-password
 * @access  Private
 */
export const changePassword = async (req: AuthRequest, res: Response) => {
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

    const { currentPassword, newPassword } = req.body;

    // Get user
    const user = await UserModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Verify current password
    const isPasswordValid = await UserModel.verifyPassword(user, currentPassword);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    // Update password
    await UserModel.updatePassword(req.user.id, newPassword);

    res.json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error: any) {
    console.error('Change password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to change password',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user's transaction history
 * @route   GET /api/v1/profile/transactions
 * @access  Private
 */
export const getTransactions = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const limit = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 10;
    const offset = typeof req.query.offset === 'string' ? parseInt(req.query.offset, 10) : 0;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    // Build query
    let query = 'SELECT * FROM transactions WHERE user_id = ?';
    const params: any[] = [req.user.id];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);

    const [rows] = await pool.execute(query, params);
    const transactions = (rows as any[]).map((row: any) => ({
      ...row,
      metadata: row.metadata ? JSON.parse(row.metadata) : null,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    }));

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM transactions WHERE user_id = ?';
    const countParams: any[] = [req.user.id];
    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }
    const [countRows] = await pool.execute(countQuery, countParams);
    const total = (countRows as any[])[0].total;

    res.json({
      success: true,
      data: transactions,
      pagination: {
        total,
        limit,
        offset,
      },
    });
  } catch (error: any) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transactions',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user's purchased tickets
 * @route   GET /api/v1/profile/tickets
 * @access  Private
 */
export const getTickets = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { status, limit = '50', offset = '0' } = req.query;
    const limitVal = typeof limit === 'string' ? parseInt(limit, 10) : 50;
    const offsetVal = typeof offset === 'string' ? parseInt(offset, 10) : 0;
    const statusVal = typeof status === 'string' ? status : undefined;

    // Build query with event and ticket details
    let query = `
      SELECT 
        tp.*,
        e.title as event_title,
        e.cover_image_url as event_image,
        e.start_date as event_start_date,
        e.end_date as event_end_date,
        e.venue as event_venue,
        t.type_name as ticket_type,
        t.price as ticket_price
      FROM ticket_purchases tp
      INNER JOIN events e ON tp.event_id = e.id
      INNER JOIN tickets t ON tp.ticket_id = t.id
      WHERE tp.user_id = ?
    `;
    const params: any[] = [req.user.id];

    if (statusVal) {
      query += ' AND tp.status = ?';
      params.push(statusVal);
    }

    query += ' ORDER BY tp.created_at DESC LIMIT ? OFFSET ?';
    params.push(limitVal, offsetVal);

    const [rows] = await pool.execute(query, params);
    const tickets = (rows as any[]).map((row: any) => ({
      id: row.id,
      user_id: row.user_id,
      event_id: row.event_id,
      ticket_id: row.ticket_id,
      quantity: row.quantity,
      total_amount: row.total_amount,
      status: row.status,
      qr_code: row.qr_code,
      qr_code_expiry: row.qr_code_expiry ? new Date(row.qr_code_expiry) : null,
      transaction_id: row.transaction_id,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      event: {
        id: row.event_id,
        title: row.event_title,
        cover_image_url: row.event_image,
        start_date: new Date(row.event_start_date),
        end_date: new Date(row.event_end_date),
        venue: row.event_venue,
      },
      ticket: {
        id: row.ticket_id,
        type_name: row.ticket_type,
        price: parseFloat(row.ticket_price),
      },
    }));

    // Get total count
    let countQuery = 'SELECT COUNT(*) as total FROM ticket_purchases WHERE user_id = ?';
    const countParams: any[] = [req.user.id];
    if (statusVal) {
      countQuery += ' AND status = ?';
      countParams.push(statusVal);
    }
    const [countRows] = await pool.execute(countQuery, countParams);
    const total = (countRows as any[])[0].total;

    res.json({
      success: true,
      data: tickets,
      pagination: {
        total,
        limit: limitVal,
        offset: offsetVal,
      },
    });
  } catch (error: any) {
    console.error('Get tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get tickets',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user's event history (attended events)
 * @route   GET /api/v1/profile/events
 * @access  Private
 */
export const getEventHistory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { limit = '50', offset = '0' } = req.query;
    const limitVal = typeof limit === 'string' ? parseInt(limit, 10) : 50;
    const offsetVal = typeof offset === 'string' ? parseInt(offset, 10) : 0;

    // Get events where user has purchased tickets and event has ended
    const query = `
      SELECT DISTINCT
        e.*,
        c.name as category_name,
        COUNT(DISTINCT tp.id) as tickets_purchased,
        SUM(tp.total_amount) as total_spent
      FROM events e
      INNER JOIN ticket_purchases tp ON e.id = tp.event_id
      INNER JOIN categories c ON e.category_id = c.id
      WHERE tp.user_id = ?
        AND tp.status = 'paid'
        AND e.end_date < NOW()
      GROUP BY e.id
      ORDER BY e.end_date DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await pool.execute(query, [
      req.user.id,
      limitVal,
      offsetVal,
    ]);

    const events = (rows as any[]).map((row: any) => ({
      id: row.id,
      organizer_id: row.organizer_id,
      title: row.title,
      description: row.description,
      venue: row.venue,
      location: {
        latitude: parseFloat(row.location_latitude),
        longitude: parseFloat(row.location_longitude),
        address: row.location_address,
        city: row.location_city,
        state: row.location_state,
        country: row.location_country,
      },
      start_date: new Date(row.start_date),
      end_date: new Date(row.end_date),
      cover_image_url: row.cover_image_url,
      category_id: row.category_id,
      category_name: row.category_name,
      tags: row.tags ? JSON.parse(row.tags) : [],
      is_featured: Boolean(row.is_featured),
      commission_paid_by: row.commission_paid_by,
      status: row.status,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      tickets_purchased: row.tickets_purchased,
      total_spent: parseFloat(row.total_spent),
    }));

    // Get total count
    const [countRows] = await pool.execute(
      `SELECT COUNT(DISTINCT e.id) as total
       FROM events e
       INNER JOIN ticket_purchases tp ON e.id = tp.event_id
       WHERE tp.user_id = ? AND tp.status = 'paid' AND e.end_date < NOW()`,
      [req.user.id]
    );
    const total = (countRows as any[])[0].total;

    res.json({
      success: true,
      data: events,
      pagination: {
        total,
        limit: limitVal,
        offset: offsetVal,
      },
    });
  } catch (error: any) {
    console.error('Get event history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get event history',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

