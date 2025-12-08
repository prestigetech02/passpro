import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';

/**
 * Get comprehensive admin analytics
 * @route GET /api/v1/admin/analytics
 */
export const getAdminAnalytics = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { startDate, endDate } = req.query;
    
    // Build date filter - default to all time if no dates provided
    let dateFilter = '';
    const params: any[] = [];
    
    if (startDate && endDate) {
      dateFilter = `AND DATE(created_at) BETWEEN ? AND ?`;
      params.push(startDate, endDate);
    }

    // ===== 1. OVERVIEW STATS =====
    
    // User Metrics
    const [usersStats] = await pool.execute(
      `SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN role = 'attendee' THEN 1 END) as total_attendees,
        COUNT(CASE WHEN role = 'organizer' THEN 1 END) as total_organizers,
        COUNT(CASE WHEN role = 'admin' THEN 1 END) as total_admins,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_users_today,
        COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_users_week,
        COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN 1 END) as new_users_month,
        COUNT(CASE WHEN DATE(updated_at) >= DATE_SUB(CURDATE(), INTERVAL 1 DAY) THEN 1 END) as active_users_today,
        COUNT(CASE WHEN DATE(updated_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as active_users_week,
        COUNT(CASE WHEN DATE(updated_at) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) THEN 1 END) as active_users_month
      FROM users`
    );
    const userData = (usersStats as any[])[0] || {};

    // Event Metrics
    const [eventsStats] = await pool.execute(
      `SELECT 
        COUNT(*) as total_events,
        COUNT(CASE WHEN status = 'published' THEN 1 END) as published_events,
        COUNT(CASE WHEN status = 'draft' THEN 1 END) as draft_events,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_events,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_events,
        COUNT(CASE WHEN DATE(created_at) = CURDATE() THEN 1 END) as new_events_today,
        COUNT(CASE WHEN DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 1 END) as new_events_week,
        COUNT(CASE WHEN start_date > NOW() THEN 1 END) as upcoming_events,
        COUNT(CASE WHEN end_date < NOW() THEN 1 END) as past_events
      FROM events`
    );
    const eventData = (eventsStats as any[])[0] || {};

    // Engagement Metrics
    const [engagementStats] = await pool.execute(
      `SELECT 
        COALESCE(SUM(total_views), 0) as total_event_views,
        COUNT(DISTINCT tp.id) as total_bookings,
        COALESCE(SUM(tp.total_amount), 0) as total_revenue,
        COALESCE(AVG(tp.total_amount), 0) as avg_revenue_per_event
      FROM events e
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'`
    );
    const engagementData = (engagementStats as any[])[0] || {};

    // Calculate conversion rate (views to purchases)
    const totalViews = parseFloat(engagementData.total_event_views || 0);
    const totalBookings = parseFloat(engagementData.total_bookings || 0);
    const conversionRate = totalViews > 0 ? (totalBookings / totalViews) * 100 : 0;

    // ===== 2. REVENUE ANALYTICS =====
    
    // Revenue trends (daily)
    const revenueTrendQuery = startDate && endDate
      ? `SELECT DATE(created_at) as date, COALESCE(SUM(total_amount), 0) as revenue
         FROM ticket_purchases
         WHERE status = 'paid' AND DATE(created_at) BETWEEN ? AND ?
         GROUP BY DATE(created_at)
         ORDER BY date ASC`
      : `SELECT DATE(created_at) as date, COALESCE(SUM(total_amount), 0) as revenue
         FROM ticket_purchases
         WHERE status = 'paid'
         GROUP BY DATE(created_at)
         ORDER BY date ASC
         LIMIT 365`;
    
    const revenueTrendParams = startDate && endDate ? [startDate, endDate] : [];
    const [revenueTrend] = await pool.execute(revenueTrendQuery, revenueTrendParams);

    // Revenue by category
    const revenueByCategoryQuery = `SELECT 
      c.name as category_name,
      COALESCE(SUM(tp.total_amount), 0) as revenue,
      COUNT(DISTINCT tp.id) as bookings
    FROM categories c
    LEFT JOIN events e ON c.id = e.category_id
    LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
    ${startDate && endDate ? `WHERE DATE(tp.created_at) BETWEEN ? AND ?` : ''}
    GROUP BY c.id, c.name
    ORDER BY revenue DESC`;
    
    const [revenueByCategory] = await pool.execute(
      revenueByCategoryQuery,
      startDate && endDate ? [startDate, endDate] : []
    );

    // Revenue by location/city
    const revenueByLocationQuery = `SELECT 
      e.location_city,
      e.location_state,
      COALESCE(SUM(tp.total_amount), 0) as revenue,
      COUNT(DISTINCT tp.id) as bookings,
      COUNT(DISTINCT e.id) as event_count
    FROM events e
    LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
    ${startDate && endDate ? `WHERE DATE(tp.created_at) BETWEEN ? AND ?` : ''}
    GROUP BY e.location_city, e.location_state
    HAVING revenue > 0
    ORDER BY revenue DESC
    LIMIT 20`;
    
    const [revenueByLocation] = await pool.execute(
      revenueByLocationQuery,
      startDate && endDate ? [startDate, endDate] : []
    );

    // Top earning events
    const topEventsQuery = `SELECT 
      e.id,
      e.title,
      e.start_date,
      e.location_city,
      COALESCE(SUM(tp.total_amount), 0) as revenue,
      COUNT(tp.id) as bookings
    FROM events e
    LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
    ${startDate && endDate ? `WHERE DATE(tp.created_at) BETWEEN ? AND ?` : ''}
    GROUP BY e.id, e.title, e.start_date, e.location_city
    HAVING revenue > 0
    ORDER BY revenue DESC
    LIMIT 10`;
    
    const [topEarningEvents] = await pool.execute(
      topEventsQuery,
      startDate && endDate ? [startDate, endDate] : []
    );

    // ===== 3. USER ANALYTICS =====
    
    // User growth trend (monthly)
    const userGrowthQuery = `SELECT 
      DATE_FORMAT(created_at, '%Y-%m') as month,
      COUNT(*) as new_users
    FROM users
    ${startDate && endDate ? `WHERE DATE(created_at) BETWEEN ? AND ?` : ''}
    GROUP BY DATE_FORMAT(created_at, '%Y-%m')
    ORDER BY month ASC`;
    
    const [userGrowth] = await pool.execute(
      userGrowthQuery,
      startDate && endDate ? [startDate, endDate] : []
    );

    // User distribution by role
    const [userDistribution] = await pool.execute(
      `SELECT role, COUNT(*) as count FROM users GROUP BY role`
    );

    // User activity trends (daily active users)
    const activityTrendQuery = startDate && endDate
      ? `SELECT DATE(updated_at) as date, COUNT(DISTINCT id) as active_users
         FROM users
         WHERE DATE(updated_at) BETWEEN ? AND ?
         GROUP BY DATE(updated_at)
         ORDER BY date ASC`
      : `SELECT DATE(updated_at) as date, COUNT(DISTINCT id) as active_users
         FROM users
         GROUP BY DATE(updated_at)
         ORDER BY date DESC
         LIMIT 365`;
    
    const [userActivityTrend] = await pool.execute(
      activityTrendQuery,
      startDate && endDate ? [startDate, endDate] : []
    );

    // Geographic distribution (users by country/state)
    const [userGeography] = await pool.execute(
      `SELECT 
        COALESCE(country, 'Unknown') as country,
        COALESCE(state, 'Unknown') as state,
        COUNT(*) as user_count
      FROM users
      GROUP BY country, state
      ORDER BY user_count DESC
      LIMIT 20`
    );

    // ===== 4. EVENT ANALYTICS =====
    
    // Most viewed events
    const [mostViewedEvents] = await pool.execute(
      `SELECT 
        id,
        title,
        start_date,
        location_city,
        total_views,
        total_ticket_sales,
        total_revenue
      FROM events
      ORDER BY total_views DESC
      LIMIT 10`
    );

    // Most booked events
    const [mostBookedEvents] = await pool.execute(
      `SELECT 
        e.id,
        e.title,
        e.start_date,
        e.location_city,
        COUNT(tp.id) as bookings,
        COALESCE(SUM(tp.total_amount), 0) as revenue
      FROM events e
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
      GROUP BY e.id, e.title, e.start_date, e.location_city
      ORDER BY bookings DESC
      LIMIT 10`
    );

    // Events by category popularity
    const [categoryPopularity] = await pool.execute(
      `SELECT 
        c.name as category_name,
        COUNT(e.id) as event_count,
        COALESCE(SUM(e.total_views), 0) as total_views,
        COUNT(DISTINCT tp.id) as bookings
      FROM categories c
      LEFT JOIN events e ON c.id = e.category_id
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
      GROUP BY c.id, c.name
      ORDER BY event_count DESC`
    );

    // Events created over time
    const eventsCreatedQuery = `SELECT 
      DATE_FORMAT(created_at, '%Y-%m') as month,
      COUNT(*) as events_created
    FROM events
    ${startDate && endDate ? `WHERE DATE(created_at) BETWEEN ? AND ?` : ''}
    GROUP BY DATE_FORMAT(created_at, '%Y-%m')
    ORDER BY month ASC`;
    
    const [eventsCreatedTrend] = await pool.execute(
      eventsCreatedQuery,
      startDate && endDate ? [startDate, endDate] : []
    );

    // Event status distribution
    const [eventStatusDistribution] = await pool.execute(
      `SELECT status, COUNT(*) as count FROM events GROUP BY status`
    );

    // ===== 5. ENGAGEMENT ANALYTICS =====
    
    // Event views over time
    const viewsTrendQuery = startDate && endDate
      ? `SELECT 
          DATE(created_at) as date,
          COUNT(*) as views,
          COUNT(DISTINCT user_id) as unique_views
        FROM event_analytics_events
        WHERE event_type = 'view' AND DATE(created_at) BETWEEN ? AND ?
        GROUP BY DATE(created_at)
        ORDER BY date ASC`
      : `SELECT 
          DATE(created_at) as date,
          COUNT(*) as views,
          COUNT(DISTINCT user_id) as unique_views
        FROM event_analytics_events
        WHERE event_type = 'view'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
        LIMIT 365`;
    
    const [viewsTrend] = await pool.execute(
      viewsTrendQuery,
      startDate && endDate ? [startDate, endDate] : []
    );

    // Bookings/tickets trends
    const bookingsTrendQuery = startDate && endDate
      ? `SELECT 
          DATE(created_at) as date,
          COUNT(*) as bookings,
          COALESCE(SUM(quantity), 0) as tickets_sold,
          COALESCE(SUM(total_amount), 0) as revenue
        FROM ticket_purchases
        WHERE status = 'paid' AND DATE(created_at) BETWEEN ? AND ?
        GROUP BY DATE(created_at)
        ORDER BY date ASC`
      : `SELECT 
          DATE(created_at) as date,
          COUNT(*) as bookings,
          COALESCE(SUM(quantity), 0) as tickets_sold,
          COALESCE(SUM(total_amount), 0) as revenue
        FROM ticket_purchases
        WHERE status = 'paid'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
        LIMIT 365`;
    
    const [bookingsTrend] = await pool.execute(
      bookingsTrendQuery,
      startDate && endDate ? [startDate, endDate] : []
    );

    // Average booking value
    const [avgBookingValue] = await pool.execute(
      `SELECT 
        COALESCE(AVG(total_amount), 0) as avg_value,
        COALESCE(MIN(total_amount), 0) as min_value,
        COALESCE(MAX(total_amount), 0) as max_value
      FROM ticket_purchases
      WHERE status = 'paid'`
    );
    const bookingValueData = (avgBookingValue as any[])[0] || {};

    // ===== 6. GEOGRAPHIC ANALYTICS =====
    
    // Events by city/state
    const [eventsByLocation] = await pool.execute(
      `SELECT 
        location_city,
        location_state,
        location_country,
        COUNT(*) as event_count
      FROM events
      GROUP BY location_city, location_state, location_country
      ORDER BY event_count DESC
      LIMIT 20`
    );

    // User distribution by location
    const [usersByLocation] = await pool.execute(
      `SELECT 
        COALESCE(country, 'Unknown') as country,
        COALESCE(state, 'Unknown') as state,
        COUNT(*) as user_count
      FROM users
      GROUP BY country, state
      ORDER BY user_count DESC
      LIMIT 20`
    );

    // Popular locations (events + users)
    const [popularLocations] = await pool.execute(
      `SELECT 
        e.location_city,
        e.location_state,
        COUNT(DISTINCT e.id) as event_count,
        COUNT(DISTINCT u.id) as user_count
      FROM events e
      LEFT JOIN users u ON e.location_city = u.town OR e.location_state = u.state
      GROUP BY e.location_city, e.location_state
      HAVING event_count > 0
      ORDER BY event_count DESC, user_count DESC
      LIMIT 15`
    );

    // ===== 7. CONVERSION ANALYTICS =====
    
    // Funnel metrics
    const [funnelMetrics] = await pool.execute(
      `SELECT 
        (SELECT COUNT(*) FROM event_analytics_events WHERE event_type = 'view') as total_views,
        (SELECT COUNT(*) FROM event_analytics_events WHERE event_type = 'ticket_view') as ticket_views,
        (SELECT COUNT(*) FROM ticket_purchases WHERE status = 'paid') as purchases
      `
    );
    const funnelData = (funnelMetrics as any[])[0] || {};
    
    const views = parseFloat(funnelData.total_views || 0);
    const ticketViews = parseFloat(funnelData.ticket_views || 0);
    const purchases = parseFloat(funnelData.purchases || 0);
    
    const viewToTicketViewRate = views > 0 ? (ticketViews / views) * 100 : 0;
    const ticketViewToPurchaseRate = ticketViews > 0 ? (purchases / ticketViews) * 100 : 0;
    const overallConversionRate = views > 0 ? (purchases / views) * 100 : 0;

    // Event conversion rates (top performers)
    const [topConversionEvents] = await pool.execute(
      `SELECT 
        e.id,
        e.title,
        e.total_views,
        COUNT(tp.id) as bookings,
        CASE 
          WHEN e.total_views > 0 THEN (COUNT(tp.id) / e.total_views) * 100
          ELSE 0
        END as conversion_rate,
        COALESCE(SUM(tp.total_amount), 0) as revenue
      FROM events e
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
      WHERE e.total_views > 0
      GROUP BY e.id, e.title, e.total_views
      HAVING bookings > 0
      ORDER BY conversion_rate DESC
      LIMIT 10`
    );

    // Category conversion rates
    const [categoryConversion] = await pool.execute(
      `SELECT 
        c.name as category_name,
        COALESCE(SUM(e.total_views), 0) as total_views,
        COUNT(DISTINCT tp.id) as bookings,
        CASE 
          WHEN SUM(e.total_views) > 0 THEN (COUNT(DISTINCT tp.id) / SUM(e.total_views)) * 100
          ELSE 0
        END as conversion_rate
      FROM categories c
      LEFT JOIN events e ON c.id = e.category_id
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
      GROUP BY c.id, c.name
      HAVING total_views > 0
      ORDER BY conversion_rate DESC`
    );

    // ===== 8. COMPARATIVE ANALYTICS =====
    
    // Period over period comparison (if date range provided)
    let periodComparison = null;
    if (startDate && endDate) {
      const start = new Date(startDate as string);
      const end = new Date(endDate as string);
      const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      
      const prevStart = new Date(start);
      prevStart.setDate(prevStart.getDate() - daysDiff - 1);
      const prevEnd = new Date(start);
      prevEnd.setDate(prevEnd.getDate() - 1);
      
      const prevStartStr = prevStart.toISOString().split('T')[0];
      const prevEndStr = prevEnd.toISOString().split('T')[0];
      
      const [currentPeriod] = await pool.execute(
        `SELECT 
          COUNT(DISTINCT tp.id) as bookings,
          COALESCE(SUM(tp.total_amount), 0) as revenue,
          COUNT(DISTINCT u.id) as new_users
        FROM ticket_purchases tp
        LEFT JOIN users u ON DATE(u.created_at) BETWEEN ? AND ?
        WHERE DATE(tp.created_at) BETWEEN ? AND ? AND tp.status = 'paid'`,
        [startDate, endDate, startDate, endDate]
      );
      
      const [previousPeriod] = await pool.execute(
        `SELECT 
          COUNT(DISTINCT tp.id) as bookings,
          COALESCE(SUM(tp.total_amount), 0) as revenue,
          COUNT(DISTINCT u.id) as new_users
        FROM ticket_purchases tp
        LEFT JOIN users u ON DATE(u.created_at) BETWEEN ? AND ?
        WHERE DATE(tp.created_at) BETWEEN ? AND ? AND tp.status = 'paid'`,
        [prevStartStr, prevEndStr, prevStartStr, prevEndStr]
      );
      
      const current = (currentPeriod as any[])[0] || {};
      const previous = (previousPeriod as any[])[0] || {};
      
      periodComparison = {
        current: {
          bookings: parseFloat(current.bookings || 0),
          revenue: parseFloat(current.revenue || 0),
          newUsers: parseFloat(current.new_users || 0),
        },
        previous: {
          bookings: parseFloat(previous.bookings || 0),
          revenue: parseFloat(previous.revenue || 0),
          newUsers: parseFloat(previous.new_users || 0),
        },
      };
      
      // Calculate percentage changes
      periodComparison.bookingsChange = periodComparison.previous.bookings > 0
        ? ((periodComparison.current.bookings - periodComparison.previous.bookings) / periodComparison.previous.bookings) * 100
        : 0;
      periodComparison.revenueChange = periodComparison.previous.revenue > 0
        ? ((periodComparison.current.revenue - periodComparison.previous.revenue) / periodComparison.previous.revenue) * 100
        : 0;
      periodComparison.usersChange = periodComparison.previous.newUsers > 0
        ? ((periodComparison.current.newUsers - periodComparison.previous.newUsers) / periodComparison.previous.newUsers) * 100
        : 0;
    }

    // Organizer performance ranking
    const [organizerPerformance] = await pool.execute(
      `SELECT 
        u.id,
        u.name,
        u.email,
        COUNT(DISTINCT e.id) as events_created,
        COUNT(DISTINCT tp.id) as total_bookings,
        COALESCE(SUM(tp.total_amount), 0) as total_revenue
      FROM users u
      LEFT JOIN events e ON u.id = e.organizer_id
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
      WHERE u.role = 'organizer'
      GROUP BY u.id, u.name, u.email
      HAVING events_created > 0
      ORDER BY total_revenue DESC
      LIMIT 10`
    );

    res.json({
      success: true,
      data: {
        dateRange: startDate && endDate ? { start: startDate, end: endDate } : { start: null, end: null },
        
        // 1. Overview Stats
        overview: {
          users: {
            total: Number(userData.total_users || 0),
            attendees: Number(userData.total_attendees || 0),
            organizers: Number(userData.total_organizers || 0),
            admins: Number(userData.total_admins || 0),
            newToday: Number(userData.new_users_today || 0),
            newThisWeek: Number(userData.new_users_week || 0),
            newThisMonth: Number(userData.new_users_month || 0),
            activeToday: Number(userData.active_users_today || 0),
            activeThisWeek: Number(userData.active_users_week || 0),
            activeThisMonth: Number(userData.active_users_month || 0),
          },
          events: {
            total: Number(eventData.total_events || 0),
            published: Number(eventData.published_events || 0),
            draft: Number(eventData.draft_events || 0),
            cancelled: Number(eventData.cancelled_events || 0),
            completed: Number(eventData.completed_events || 0),
            newToday: Number(eventData.new_events_today || 0),
            newThisWeek: Number(eventData.new_events_week || 0),
            upcoming: Number(eventData.upcoming_events || 0),
            past: Number(eventData.past_events || 0),
          },
          engagement: {
            totalEventViews: Number(engagementData.total_event_views || 0),
            totalBookings: Number(engagementData.total_bookings || 0),
            totalRevenue: parseFloat(engagementData.total_revenue || 0),
            avgRevenuePerEvent: parseFloat(engagementData.avg_revenue_per_event || 0),
            conversionRate: parseFloat(conversionRate.toFixed(2)),
          },
        },
        
        // 2. Revenue Analytics
        revenue: {
          trend: (revenueTrend as any[]).map((item) => ({
            date: item.date,
            revenue: parseFloat(item.revenue || 0),
          })),
          byCategory: (revenueByCategory as any[]).map((item) => ({
            category: item.category_name,
            revenue: parseFloat(item.revenue || 0),
            bookings: Number(item.bookings || 0),
          })),
          byLocation: (revenueByLocation as any[]).map((item) => ({
            city: item.location_city,
            state: item.location_state,
            revenue: parseFloat(item.revenue || 0),
            bookings: Number(item.bookings || 0),
            eventCount: Number(item.event_count || 0),
          })),
          topEarningEvents: (topEarningEvents as any[]).map((item) => ({
            id: item.id,
            title: item.title,
            startDate: item.start_date,
            city: item.location_city,
            revenue: parseFloat(item.revenue || 0),
            bookings: Number(item.bookings || 0),
          })),
        },
        
        // 3. User Analytics
        users: {
          growthTrend: (userGrowth as any[]).map((item) => ({
            month: item.month,
            newUsers: Number(item.new_users || 0),
          })),
          distribution: (userDistribution as any[]).map((item) => ({
            role: item.role,
            count: Number(item.count || 0),
          })),
          activityTrend: (userActivityTrend as any[]).map((item) => ({
            date: item.date,
            activeUsers: Number(item.active_users || 0),
          })),
          geography: (userGeography as any[]).map((item) => ({
            country: item.country,
            state: item.state,
            userCount: Number(item.user_count || 0),
          })),
        },
        
        // 4. Event Analytics
        events: {
          mostViewed: (mostViewedEvents as any[]).map((item) => ({
            id: item.id,
            title: item.title,
            startDate: item.start_date,
            city: item.location_city,
            views: Number(item.total_views || 0),
            sales: Number(item.total_ticket_sales || 0),
            revenue: parseFloat(item.total_revenue || 0),
          })),
          mostBooked: (mostBookedEvents as any[]).map((item) => ({
            id: item.id,
            title: item.title,
            startDate: item.start_date,
            city: item.location_city,
            bookings: Number(item.bookings || 0),
            revenue: parseFloat(item.revenue || 0),
          })),
          byCategory: (categoryPopularity as any[]).map((item) => ({
            category: item.category_name,
            eventCount: Number(item.event_count || 0),
            totalViews: Number(item.total_views || 0),
            bookings: Number(item.bookings || 0),
          })),
          createdTrend: (eventsCreatedTrend as any[]).map((item) => ({
            month: item.month,
            eventsCreated: Number(item.events_created || 0),
          })),
          statusDistribution: (eventStatusDistribution as any[]).map((item) => ({
            status: item.status,
            count: Number(item.count || 0),
          })),
        },
        
        // 5. Engagement Analytics
        engagement: {
          viewsTrend: (viewsTrend as any[]).map((item) => ({
            date: item.date,
            views: Number(item.views || 0),
            uniqueViews: Number(item.unique_views || 0),
          })),
          bookingsTrend: (bookingsTrend as any[]).map((item) => ({
            date: item.date,
            bookings: Number(item.bookings || 0),
            ticketsSold: Number(item.tickets_sold || 0),
            revenue: parseFloat(item.revenue || 0),
          })),
          avgBookingValue: {
            average: parseFloat(bookingValueData.avg_value || 0),
            min: parseFloat(bookingValueData.min_value || 0),
            max: parseFloat(bookingValueData.max_value || 0),
          },
        },
        
        // 6. Geographic Analytics
        geography: {
          eventsByLocation: (eventsByLocation as any[]).map((item) => ({
            city: item.location_city,
            state: item.location_state,
            country: item.location_country,
            eventCount: Number(item.event_count || 0),
          })),
          usersByLocation: (usersByLocation as any[]).map((item) => ({
            country: item.country,
            state: item.state,
            userCount: Number(item.user_count || 0),
          })),
          popularLocations: (popularLocations as any[]).map((item) => ({
            city: item.location_city,
            state: item.location_state,
            eventCount: Number(item.event_count || 0),
            userCount: Number(item.user_count || 0),
          })),
        },
        
        // 7. Conversion Analytics
        conversion: {
          funnel: {
            totalViews: Number(views),
            ticketViews: Number(ticketViews),
            purchases: Number(purchases),
            viewToTicketViewRate: parseFloat(viewToTicketViewRate.toFixed(2)),
            ticketViewToPurchaseRate: parseFloat(ticketViewToPurchaseRate.toFixed(2)),
            overallConversionRate: parseFloat(overallConversionRate.toFixed(2)),
          },
          topEvents: (topConversionEvents as any[]).map((item) => ({
            id: item.id,
            title: item.title,
            views: Number(item.total_views || 0),
            bookings: Number(item.bookings || 0),
            conversionRate: parseFloat(item.conversion_rate || 0),
            revenue: parseFloat(item.revenue || 0),
          })),
          byCategory: (categoryConversion as any[]).map((item) => ({
            category: item.category_name,
            views: Number(item.total_views || 0),
            bookings: Number(item.bookings || 0),
            conversionRate: parseFloat(item.conversion_rate || 0),
          })),
        },
        
        // 8. Comparative Analytics
        comparison: {
          periodOverPeriod: periodComparison,
          organizerPerformance: (organizerPerformance as any[]).map((item) => ({
            id: item.id,
            name: item.name,
            email: item.email,
            eventsCreated: Number(item.events_created || 0),
            totalBookings: Number(item.total_bookings || 0),
            totalRevenue: parseFloat(item.total_revenue || 0),
          })),
        },
      },
    });
  } catch (error: any) {
    console.error('Get admin analytics error:', error);
    res.status(500).json({ success: false, message: 'Failed to get analytics', error: error.message });
  }
};

