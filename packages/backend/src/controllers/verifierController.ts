import { Request, Response } from 'express';
import { UserModel } from '../models/User';
import { generateAccessToken, generateRefreshToken } from '../utils/jwt';
import { validationResult } from 'express-validator';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';

/**
 * Verifier app login - Only for organizers
 * @route   POST /api/v1/verifier/login
 * @access  Public
 */
export const verifierLogin = async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { email, password } = req.body;

    // Find user by email
    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Check if user is an organizer
    if (user.role !== 'organizer') {
      return res.status(403).json({
        success: false,
        message: 'Only organizers can access the verifier app',
      });
    }

    // Check if user is active
    if (user.is_active === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been disabled. Please contact support.',
      });
    }

    // Verify password
    const isPasswordValid = await UserModel.verifyPassword(user, password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Generate tokens
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: userWithoutPassword,
        accessToken,
        refreshToken,
      },
    });
  } catch (error: any) {
    console.error('Verifier login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get verifier dashboard stats
 * @route   GET /api/v1/verifier/dashboard
 * @access  Private (Organizer only)
 */
export const getVerifierDashboard = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user.id;

    // Verify user is an organizer
    const user = await UserModel.findById(userId);
    if (!user || user.role !== 'organizer') {
      return res.status(403).json({
        success: false,
        message: 'Only organizers can access this endpoint',
      });
    }

    // Get today's stats
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStart = today.toISOString();
    const todayEnd = new Date(today.getTime() + 24 * 60 * 60 * 1000).toISOString();

    // Get total events
    const [eventRows] = await pool.execute(
      `SELECT COUNT(*) as total FROM events WHERE organizer_id = ?`,
      [userId]
    );
    const totalEvents = (eventRows as any[])[0]?.total || 0;

    // Get today's scans
    const [scanRows] = await pool.execute(
      `SELECT COUNT(*) as total 
       FROM ticket_verifications 
       WHERE event_id IN (SELECT id FROM events WHERE organizer_id = ?)
       AND verified_at >= ? AND verified_at < ?`,
      [userId, todayStart, todayEnd]
    );
    const todayScans = (scanRows as any[])[0]?.total || 0;

    // Get total verified tickets
    const [totalScanRows] = await pool.execute(
      `SELECT COUNT(*) as total 
       FROM ticket_verifications 
       WHERE event_id IN (SELECT id FROM events WHERE organizer_id = ?)`,
      [userId]
    );
    const totalScans = (totalScanRows as any[])[0]?.total || 0;

    // Get upcoming events (next 7 days)
    const sevenDaysFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const [upcomingRows] = await pool.execute(
      `SELECT id, name, start_date, end_date, location, status
       FROM events 
       WHERE organizer_id = ? 
       AND start_date >= ? 
       AND start_date <= ?
       AND status = 'published'
       ORDER BY start_date ASC
       LIMIT 10`,
      [userId, todayStart, sevenDaysFromNow]
    );
    const upcomingEvents = (upcomingRows as any[]).map((row) => ({
      id: row.id,
      name: row.name,
      startDate: row.start_date,
      endDate: row.end_date,
      location: row.location,
      status: row.status,
    }));

    // Get recent verifications (last 10)
    const [recentRows] = await pool.execute(
      `SELECT 
        tv.id,
        tv.ticket_purchase_id,
        tv.verified_at,
        tv.status,
        e.name as event_name,
        u.name as attendee_name
       FROM ticket_verifications tv
       JOIN events e ON tv.event_id = e.id
       LEFT JOIN ticket_purchases tp ON tv.ticket_purchase_id = tp.id
       LEFT JOIN users u ON tp.user_id = u.id
       WHERE e.organizer_id = ?
       ORDER BY tv.verified_at DESC
       LIMIT 10`,
      [userId]
    );
    const recentVerifications = (recentRows as any[]).map((row) => ({
      id: row.id,
      ticketPurchaseId: row.ticket_purchase_id,
      verifiedAt: row.verified_at,
      status: row.status,
      eventName: row.event_name,
      attendeeName: row.attendee_name,
    }));

    res.json({
      success: true,
      data: {
        stats: {
          totalEvents: Number(totalEvents),
          todayScans: Number(todayScans),
          totalScans: Number(totalScans),
        },
        upcomingEvents,
        recentVerifications,
      },
    });
  } catch (error: any) {
    console.error('Get verifier dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dashboard data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};


