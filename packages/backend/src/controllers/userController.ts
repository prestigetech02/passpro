import { Request, Response } from 'express';
import { UserModel } from '../models/User';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';

/**
 * Get all users (Admin only)
 */
export const getUsers = async (req: AuthRequest, res: Response) => {
  try {
    const { role, search, limit, offset } = req.query;

    let query = 'SELECT id, email, name, role, avatar, email_verified, phone, country, state, is_active, created_at, updated_at FROM users WHERE 1=1';
    const values: any[] = [];

    // Filter by role if provided
    if (role && (role === 'attendee' || role === 'organizer' || role === 'admin')) {
      query += ' AND role = ?';
      values.push(role);
    }

    // Search by name or email
    if (search && typeof search === 'string') {
      query += ' AND (name LIKE ? OR email LIKE ?)';
      const searchTerm = `%${search}%`;
      values.push(searchTerm, searchTerm);
    }

    // Order by created_at descending
    query += ' ORDER BY created_at DESC';

    // Apply pagination
    if (limit) {
      query += ' LIMIT ?';
      values.push(parseInt(limit as string));
      if (offset) {
        query += ' OFFSET ?';
        values.push(parseInt(offset as string));
      }
    }

    const [rows] = await pool.execute(query, values);

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
    const countValues: any[] = [];

    if (role && (role === 'attendee' || role === 'organizer' || role === 'admin')) {
      countQuery += ' AND role = ?';
      countValues.push(role);
    }

    if (search && typeof search === 'string') {
      countQuery += ' AND (name LIKE ? OR email LIKE ?)';
      const searchTerm = `%${search}%`;
      countValues.push(searchTerm, searchTerm);
    }

    const [countRows] = await pool.execute(countQuery, countValues);
    const total = (countRows as any[])[0]?.total || 0;

    res.json({
      success: true,
      data: rows,
      count: (rows as any[]).length,
      total,
    });
  } catch (error: any) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get users',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get user by ID (Admin only)
 */
export const getUser = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const user = await UserModel.findById(id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Remove password_hash from response
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      data: userWithoutPassword,
    });
  } catch (error: any) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Disable user (Admin only)
 */
export const disableUser = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Prevent disabling yourself
    if (id === req.user?.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot disable your own account',
      });
    }

    const user = await UserModel.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Prevent disabling other admins
    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot disable admin accounts',
      });
    }

    await UserModel.update(id, { is_active: false });

    res.json({
      success: true,
      message: 'User disabled successfully',
    });
  } catch (error: any) {
    console.error('Disable user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disable user',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Enable user (Admin only)
 */
export const enableUser = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    const user = await UserModel.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    await UserModel.update(id, { is_active: true });

    res.json({
      success: true,
      message: 'User enabled successfully',
    });
  } catch (error: any) {
    console.error('Enable user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to enable user',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Delete user (Admin only)
 */
export const deleteUser = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Prevent deleting yourself
    if (id === req.user?.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own account',
      });
    }

    const user = await UserModel.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Prevent deleting other admins
    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot delete admin accounts',
      });
    }

    // Delete user (cascade will handle related records if foreign keys are set up)
    await pool.execute('DELETE FROM users WHERE id = ?', [id]);

    res.json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error: any) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete user',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

