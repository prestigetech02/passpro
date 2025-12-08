import { Request, Response } from 'express';
import pool from '../config/database';
import { AuthRequest } from '../middleware/auth';
import { io } from '../server';

/**
 * Get dashboard statistics (Admin only)
 * @route   GET /api/v1/dashboard/stats
 * @access  Private (Admin only)
 */
export const getDashboardStats = async (req: AuthRequest, res: Response) => {
  try {
    // Get total users count
    const [usersResult] = await pool.execute(
      `SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN role = 'attendee' THEN 1 END) as total_attendees,
        COUNT(CASE WHEN role = 'organizer' THEN 1 END) as total_organizers,
        COUNT(CASE WHEN role = 'admin' THEN 1 END) as total_admins,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_users_today,
        COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_users_week
      FROM users`
    );
    const usersStats = (usersResult as any[])[0];

    // Get total events count
    const [eventsResult] = await pool.execute(
      `SELECT 
        COUNT(*) as total_events,
        COUNT(CASE WHEN status = 'published' THEN 1 END) as published_events,
        COUNT(CASE WHEN status = 'draft' THEN 1 END) as draft_events,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_events,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_events,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_events_today,
        COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_events_week
      FROM events`
    );
    const eventsStats = (eventsResult as any[])[0];

    // Get total tickets sold and revenue
    const [ticketsResult] = await pool.execute(
      `SELECT 
        COUNT(*) as total_tickets_sold,
        SUM(quantity) as total_ticket_quantity,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as total_revenue,
        SUM(CASE WHEN status = 'paid' AND DATE(created_at) = CURDATE() THEN total_amount ELSE 0 END) as revenue_today,
        SUM(CASE WHEN status = 'paid' AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN total_amount ELSE 0 END) as revenue_week,
        SUM(CASE WHEN status = 'paid' AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN total_amount ELSE 0 END) as revenue_month,
        COUNT(CASE WHEN status = 'paid' AND DATE(created_at) = CURDATE() THEN 1 END) as tickets_sold_today,
        COUNT(CASE WHEN status = 'paid' AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as tickets_sold_week
      FROM ticket_purchases`
    );
    const ticketsStats = (ticketsResult as any[])[0];

    // Get total transactions
    const [transactionsResult] = await pool.execute(
      `SELECT 
        COUNT(*) as total_transactions,
        SUM(CASE WHEN status = 'success' THEN amount ELSE 0 END) as total_transaction_amount,
        COUNT(CASE WHEN status = 'success' AND DATE(created_at) = CURDATE() THEN 1 END) as successful_transactions_today,
        SUM(CASE WHEN status = 'success' AND DATE(created_at) = CURDATE() THEN amount ELSE 0 END) as transaction_amount_today
      FROM transactions`
    );
    const transactionsStats = (transactionsResult as any[])[0];

    // Get total categories
    const [categoriesResult] = await pool.execute(
      `SELECT COUNT(*) as total_categories FROM categories`
    );
    const categoriesStats = (categoriesResult as any[])[0];

    // Get recent activity (last 10 ticket purchases)
    const [recentPurchases] = await pool.execute(
      `SELECT 
        tp.id,
        tp.quantity,
        tp.total_amount,
        tp.status,
        tp.created_at,
        u.name as user_name,
        u.email as user_email,
        e.title as event_title,
        t.type_name as ticket_type
      FROM ticket_purchases tp
      JOIN users u ON tp.user_id = u.id
      JOIN events e ON tp.event_id = e.id
      JOIN tickets t ON tp.ticket_id = t.id
      ORDER BY tp.created_at DESC
      LIMIT 10`
    );

    // Get top events by ticket sales
    const [topEvents] = await pool.execute(
      `SELECT 
        e.id,
        e.title,
        e.cover_image_url,
        e.start_date,
        COUNT(tp.id) as tickets_sold,
        SUM(tp.total_amount) as revenue
      FROM events e
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
      GROUP BY e.id, e.title, e.cover_image_url, e.start_date
      ORDER BY tickets_sold DESC
      LIMIT 5`
    );

    // Get revenue by day for last 7 days
    const [revenueChart] = await pool.execute(
      `SELECT 
        DATE(created_at) as date,
        SUM(total_amount) as revenue,
        COUNT(*) as ticket_count
      FROM ticket_purchases
      WHERE status = 'paid' 
        AND DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
      GROUP BY DATE(created_at)
      ORDER BY date ASC`
    );

    const stats = {
      users: {
        total: Number(usersStats.total_users) || 0,
        attendees: Number(usersStats.total_attendees) || 0,
        organizers: Number(usersStats.total_organizers) || 0,
        admins: Number(usersStats.total_admins) || 0,
        newToday: Number(usersStats.new_users_today) || 0,
        newThisWeek: Number(usersStats.new_users_week) || 0,
      },
      events: {
        total: Number(eventsStats.total_events) || 0,
        published: Number(eventsStats.published_events) || 0,
        draft: Number(eventsStats.draft_events) || 0,
        cancelled: Number(eventsStats.cancelled_events) || 0,
        completed: Number(eventsStats.completed_events) || 0,
        newToday: Number(eventsStats.new_events_today) || 0,
        newThisWeek: Number(eventsStats.new_events_week) || 0,
      },
      tickets: {
        totalSold: Number(ticketsStats.total_tickets_sold) || 0,
        totalQuantity: Number(ticketsStats.total_ticket_quantity) || 0,
        soldToday: Number(ticketsStats.tickets_sold_today) || 0,
        soldThisWeek: Number(ticketsStats.tickets_sold_week) || 0,
      },
      revenue: {
        total: Number(ticketsStats.total_revenue) || 0,
        today: Number(ticketsStats.revenue_today) || 0,
        thisWeek: Number(ticketsStats.revenue_week) || 0,
        thisMonth: Number(ticketsStats.revenue_month) || 0,
      },
      transactions: {
        total: Number(transactionsStats.total_transactions) || 0,
        totalAmount: Number(transactionsStats.total_transaction_amount) || 0,
        successfulToday: Number(transactionsStats.successful_transactions_today) || 0,
        amountToday: Number(transactionsStats.transaction_amount_today) || 0,
      },
      categories: {
        total: Number(categoriesStats.total_categories) || 0,
      },
      recentActivity: recentPurchases as any[],
      topEvents: topEvents as any[],
      revenueChart: revenueChart as any[],
    };

    res.json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get real-time dashboard updates via WebSocket
 * This endpoint is used to subscribe to real-time updates
 * @route   GET /api/v1/dashboard/realtime
 * @access  Private (Admin only)
 */
export const subscribeToRealtimeUpdates = async (req: AuthRequest, res: Response) => {
  try {
    // This endpoint can be used to trigger initial data fetch
    // Real-time updates are sent via Socket.io
    res.json({
      success: true,
      message: 'Subscribed to real-time updates',
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Failed to subscribe to real-time updates',
    });
  }
};

