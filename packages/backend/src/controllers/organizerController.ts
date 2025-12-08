import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';

/**
 * Get top organizers (by event count and ticket sales)
 * @route   GET /api/v1/organizers/top
 * @access  Public
 */
export const getTopOrganizers = async (req: Request, res: Response) => {
  try {
    const { limit } = req.query;
    // Force conversion to integer base 10. If invalid (NaN), default to 10.
    const limitValue = typeof limit === 'string' ? (parseInt(limit, 10) || 10) : 10;

    const query = `
      SELECT 
        u.id,
        u.name,
        u.avatar,
        u.email,
        COUNT(DISTINCT e.id) as event_count,
        COUNT(DISTINCT tp.id) as total_ticket_purchases,
        SUM(CASE WHEN tp.status = 'paid' THEN tp.quantity ELSE 0 END) as total_tickets_sold,
        SUM(CASE WHEN tp.status = 'paid' THEN tp.total_amount ELSE 0 END) as total_revenue
      FROM users u
      LEFT JOIN events e ON u.id = e.organizer_id AND e.status = 'published'
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id
      WHERE u.role = 'organizer'
      GROUP BY u.id, u.name, u.avatar, u.email
      HAVING event_count > 0
      ORDER BY total_tickets_sold DESC, total_revenue DESC, event_count DESC
      LIMIT ?
    `;

    const [rows] = await pool.execute(query, [limitValue]);

    const organizers = (rows as any[]).map((row) => ({
      id: row.id,
      name: row.name,
      avatar: row.avatar,
      email: row.email,
      stats: {
        eventCount: Number(row.event_count) || 0,
        totalTicketPurchases: Number(row.total_ticket_purchases) || 0,
        totalTicketsSold: Number(row.total_tickets_sold) || 0,
        totalRevenue: Number(row.total_revenue) || 0,
      },
    }));

    res.json({
      success: true,
      data: organizers,
      count: organizers.length,
    });
  } catch (error: any) {
    console.error('Get top organizers error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get top organizers',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get organizer by ID with details and events
 * @route   GET /api/v1/organizers/:id
 * @access  Public (but can include follow status if authenticated)
 */
export const getOrganizerById = async (req: AuthRequest | Request, res: Response) => {
  try {
    const { id } = req.params;

    // Get organizer details with follower count
    const [userRows] = await pool.execute(
      `SELECT 
        u.id,
        u.name,
        u.avatar,
        u.email,
        u.created_at,
        COUNT(DISTINCT e.id) as event_count,
        COUNT(DISTINCT f.id) as follower_count
      FROM users u
      LEFT JOIN events e ON u.id = e.organizer_id AND e.status = 'published'
      LEFT JOIN follows f ON u.id = f.following_id
      WHERE u.id = ? AND u.role = 'organizer'
      GROUP BY u.id, u.name, u.avatar, u.email, u.created_at`,
      [id]
    );

    const users = userRows as any[];
    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Organizer not found',
      });
    }

    const organizer = users[0];

    // Check if current user is following (if authenticated)
    let isFollowing = false;
    if ('user' in req && req.user?.id) {
      const { FollowModel } = await import('../models/Follow');
      isFollowing = await FollowModel.isFollowing(req.user.id, id);
    }

    // Get organizer's published events
    const [eventRows] = await pool.execute(
      `SELECT 
        e.*,
        u.name as organizer_name,
        u.avatar as organizer_avatar,
        COUNT(DISTINCT tp.id) as attendee_count
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
      WHERE e.organizer_id = ? AND e.status = 'published'
      GROUP BY e.id, u.name, u.avatar
      ORDER BY e.start_date ASC`,
      [id]
    );

    const events = (eventRows as any[]).map((event) => {
      if (event.tags && typeof event.tags === 'string') {
        event.tags = JSON.parse(event.tags);
      }
      return {
        ...event,
        attendee_count: Number(event.attendee_count) || 0,
      };
    });

    res.json({
      success: true,
      data: {
        id: organizer.id,
        name: organizer.name,
        avatar: organizer.avatar,
        email: organizer.email,
        createdAt: organizer.created_at,
        stats: {
          eventCount: Number(organizer.event_count) || 0,
          followerCount: Number(organizer.follower_count) || 0,
        },
        isFollowing: isFollowing,
        events: events,
      },
    });
  } catch (error: any) {
    console.error('Get organizer by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get organizer details',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

