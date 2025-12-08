import { Response, Request } from 'express';
import { AuthRequest } from '../middleware/auth';
import pool from '../config/database';
import { generateTicketQRCode } from '../services/qrCodeService';
import { sendTicketPDF } from '../services/emailService';
import puppeteer from 'puppeteer';

/**
 * Get all bookings with filters (Admin only)
 * @route GET /api/v1/admin/bookings
 */
export const getAllBookings = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const {
      status,
      eventId,
      userId,
      search,
      startDate,
      endDate,
      limit = 50,
      offset = 0,
    } = req.query;

    let query = `
      SELECT 
        tp.*,
        u.id as user_id,
        u.name as user_name,
        u.email as user_email,
        u.avatar as user_avatar,
        e.id as event_id,
        e.title as event_title,
        e.start_date as event_start_date,
        e.end_date as event_end_date,
        e.venue as event_venue,
        e.cover_image_url as event_cover_image,
        t.id as ticket_id,
        t.type_name as ticket_type_name,
        t.price as ticket_price,
        tr.id as transaction_id,
        tr.reference as transaction_reference,
        tr.status as transaction_status,
        tr.amount as transaction_amount,
        tr.provider as payment_provider,
        (SELECT COUNT(*) FROM ticket_scans ts WHERE ts.purchase_id = tp.id) as scan_count,
        (SELECT MAX(ts.scanned_at) FROM ticket_scans ts WHERE ts.purchase_id = tp.id) as last_scan_at,
        CASE 
          WHEN tr.status = 'success' THEN 'paid'
          WHEN tr.status = 'failed' THEN 'cancelled'
          WHEN tr.status = 'cancelled' THEN 'cancelled'
          ELSE tp.status
        END as status
      FROM ticket_purchases tp
      LEFT JOIN users u ON tp.user_id = u.id
      LEFT JOIN events e ON tp.event_id = e.id
      LEFT JOIN tickets t ON tp.ticket_id = t.id
      LEFT JOIN transactions tr ON tp.transaction_id = tr.id
      WHERE 1=1
    `;

    const params: any[] = [];

    if (status) {
      // Filter by computed status (transaction status takes precedence)
      if (status === 'paid') {
        query += ` AND (tr.status = 'success' OR (tp.status = 'paid' AND (tr.status IS NULL OR tr.status != 'failed')))`;
      } else if (status === 'pending') {
        query += ` AND tp.status = 'pending' AND (tr.status IS NULL OR tr.status = 'pending')`;
      } else if (status === 'cancelled') {
        query += ` AND (tr.status = 'failed' OR tr.status = 'cancelled' OR tp.status = 'cancelled')`;
      } else {
        query += ` AND tp.status = ?`;
        params.push(status);
      }
    }

    if (eventId) {
      query += ` AND tp.event_id = ?`;
      params.push(eventId);
    }

    if (userId) {
      query += ` AND tp.user_id = ?`;
      params.push(userId);
    }

    if (startDate) {
      query += ` AND DATE(tp.created_at) >= ?`;
      params.push(startDate);
    }

    if (endDate) {
      query += ` AND DATE(tp.created_at) <= ?`;
      params.push(endDate);
    }

    if (search) {
      query += ` AND (
        u.name LIKE ? OR 
        u.email LIKE ? OR 
        e.title LIKE ? OR 
        t.type_name LIKE ? OR
        tr.reference LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }

    query += ` ORDER BY tp.created_at DESC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit as string, 10), parseInt(offset as string, 10));

    const [bookings] = await pool.execute(query, params);

    // Map the results to ensure status is correctly set
    const mappedBookings = (bookings as any[]).map((booking: any) => {
      // If transaction is successful, ensure status is 'paid'
      if (booking.transaction_status === 'success' && booking.status !== 'paid') {
        booking.status = 'paid';
      }
      // If transaction is failed or cancelled, ensure status reflects that
      if (booking.transaction_status === 'failed' && booking.status === 'pending') {
        booking.status = 'cancelled';
      }
      if (booking.transaction_status === 'cancelled' && booking.status === 'pending') {
        booking.status = 'cancelled';
      }
      return booking;
    });

    // Get total count
    let countQuery = `
      SELECT COUNT(*) as total
      FROM ticket_purchases tp
      LEFT JOIN users u ON tp.user_id = u.id
      LEFT JOIN events e ON tp.event_id = e.id
      LEFT JOIN tickets t ON tp.ticket_id = t.id
      LEFT JOIN transactions tr ON tp.transaction_id = tr.id
      WHERE 1=1
    `;
    const countParams: any[] = [];

    if (status) {
      // Filter by computed status (transaction status takes precedence)
      if (status === 'paid') {
        countQuery += ` AND (tr.status = 'success' OR (tp.status = 'paid' AND (tr.status IS NULL OR tr.status != 'failed')))`;
      } else if (status === 'pending') {
        countQuery += ` AND tp.status = 'pending' AND (tr.status IS NULL OR tr.status = 'pending')`;
      } else if (status === 'cancelled') {
        countQuery += ` AND (tr.status = 'failed' OR tr.status = 'cancelled' OR tp.status = 'cancelled')`;
      } else {
        countQuery += ` AND tp.status = ?`;
        countParams.push(status);
      }
    }

    if (eventId) {
      countQuery += ` AND tp.event_id = ?`;
      countParams.push(eventId);
    }

    if (userId) {
      countQuery += ` AND tp.user_id = ?`;
      countParams.push(userId);
    }

    if (startDate) {
      countQuery += ` AND DATE(tp.created_at) >= ?`;
      countParams.push(startDate);
    }

    if (endDate) {
      countQuery += ` AND DATE(tp.created_at) <= ?`;
      countParams.push(endDate);
    }

    if (search) {
      countQuery += ` AND (
        u.name LIKE ? OR 
        u.email LIKE ? OR 
        e.title LIKE ? OR 
        t.type_name LIKE ? OR
        tr.reference LIKE ?
      )`;
      const searchTerm = `%${search}%`;
      countParams.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
    }

    const [countResult] = await pool.execute(countQuery, countParams);
    const total = (countResult as any[])[0]?.total || 0;

    res.json({
      success: true,
      data: mappedBookings,
      total,
      limit: parseInt(limit as string, 10),
      offset: parseInt(offset as string, 10),
    });
  } catch (error: any) {
    console.error('Get all bookings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get bookings',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get booking statistics (Admin only)
 * @route GET /api/v1/admin/bookings/stats
 */
export const getBookingStats = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { startDate, endDate } = req.query;

    let dateFilter = '';
    const params: any[] = [];

    if (startDate && endDate) {
      dateFilter = `AND DATE(tp.created_at) BETWEEN ? AND ?`;
      params.push(startDate, endDate);
    }

    // Total bookings
    const [totalBookings] = await pool.execute(
      `SELECT COUNT(*) as total FROM ticket_purchases tp WHERE 1=1 ${dateFilter}`,
      params
    );

    // Bookings by status
    const [bookingsByStatus] = await pool.execute(
      `SELECT 
        status,
        COUNT(*) as count,
        SUM(total_amount) as total_revenue
      FROM ticket_purchases tp
      WHERE 1=1 ${dateFilter}
      GROUP BY status`,
      params
    );

    // Total revenue (paid bookings only)
    const [totalRevenue] = await pool.execute(
      `SELECT 
        COALESCE(SUM(total_amount), 0) as total,
        COUNT(*) as count
      FROM ticket_purchases tp
      WHERE status = 'paid' ${dateFilter.replace('AND', 'AND')}`,
      params
    );

    // Bookings by event
    const [topEvents] = await pool.execute(
      `SELECT 
        e.id,
        e.title,
        COUNT(tp.id) as booking_count,
        SUM(tp.total_amount) as total_revenue,
        SUM(tp.quantity) as total_tickets
      FROM ticket_purchases tp
      LEFT JOIN events e ON tp.event_id = e.id
      WHERE tp.status = 'paid' ${dateFilter.replace('AND', 'AND')}
      GROUP BY e.id, e.title
      ORDER BY booking_count DESC
      LIMIT 10`,
      params
    );

    // Recent bookings (last 7 days)
    const [recentBookings] = await pool.execute(
      `SELECT 
        DATE(created_at) as date,
        COUNT(*) as count,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as revenue
      FROM ticket_purchases
      WHERE DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
      GROUP BY DATE(created_at)
      ORDER BY date DESC`
    );

    // QR code verification stats
    const [verificationStats] = await pool.execute(
      `SELECT 
        COUNT(DISTINCT tp.id) as total_purchases,
        COUNT(DISTINCT ts.purchase_id) as verified_purchases,
        COUNT(ts.id) as total_scans
      FROM ticket_purchases tp
      LEFT JOIN ticket_scans ts ON tp.id = ts.purchase_id
      WHERE tp.status = 'paid' ${dateFilter.replace('AND', 'AND')}`,
      params
    );

    res.json({
      success: true,
      data: {
        totalBookings: (totalBookings as any[])[0]?.total || 0,
        bookingsByStatus: bookingsByStatus as any[],
        totalRevenue: (totalRevenue as any[])[0] || {},
        topEvents: topEvents as any[],
        recentBookings: recentBookings as any[],
        verificationStats: (verificationStats as any[])[0] || {},
      },
    });
  } catch (error: any) {
    console.error('Get booking stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get booking statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get booking by ID (Admin only)
 * @route GET /api/v1/admin/bookings/:id
 */
export const getBookingById = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { id } = req.params;

    const [bookings] = await pool.execute(
      `SELECT 
        tp.*,
        u.id as user_id,
        u.name as user_name,
        u.email as user_email,
        u.avatar as user_avatar,
        u.phone as user_phone,
        e.id as event_id,
        e.title as event_title,
        e.description as event_description,
        e.start_date as event_start_date,
        e.end_date as event_end_date,
        e.venue as event_venue,
        e.location_address as event_location_address,
        e.location_city as event_location_city,
        e.cover_image_url as event_cover_image,
        t.id as ticket_id,
        t.type_name as ticket_type_name,
        t.price as ticket_price,
        t.description as ticket_description,
        tr.id as transaction_id,
        tr.reference as transaction_reference,
        tr.status as transaction_status,
        tr.amount as transaction_amount,
        tr.provider as payment_provider,
        tr.created_at as transaction_created_at
      FROM ticket_purchases tp
      LEFT JOIN users u ON tp.user_id = u.id
      LEFT JOIN events e ON tp.event_id = e.id
      LEFT JOIN tickets t ON tp.ticket_id = t.id
      LEFT JOIN transactions tr ON tp.transaction_id = tr.id
      WHERE tp.id = ?`,
      [id]
    );

    if ((bookings as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    const booking = (bookings as any[])[0];

    // Get scan history
    const [scans] = await pool.execute(
      `SELECT 
        ts.*,
        u.name as scanner_name,
        u.email as scanner_email
      FROM ticket_scans ts
      LEFT JOIN users u ON ts.scanner_id = u.id
      WHERE ts.purchase_id = ?
      ORDER BY ts.scanned_at DESC`,
      [id]
    );

    res.json({
      success: true,
      data: {
        ...booking,
        scans: scans as any[],
      },
    });
  } catch (error: any) {
    console.error('Get booking by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get booking',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Resend ticket to user (Admin only)
 * @route POST /api/v1/admin/bookings/:id/resend
 */
export const resendTicket = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { id } = req.params;
    const { recipientEmail, recipientName } = req.body;

    // Find purchase
    const [purchases] = await pool.execute(
      `SELECT * FROM ticket_purchases WHERE id = ?`,
      [id]
    );
    
    if ((purchases as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }
    
    const purchase = (purchases as any[])[0];

    // Get event and ticket details
    const [events] = await pool.execute(
      `SELECT * FROM events WHERE id = ?`,
      [purchase.event_id]
    );
    
    const [tickets] = await pool.execute(
      `SELECT * FROM tickets WHERE id = ?`,
      [purchase.ticket_id]
    );
    
    if ((events as any[]).length === 0 || (tickets as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Event or ticket not found',
      });
    }
    
    const event = (events as any[])[0];
    const ticket = (tickets as any[])[0];

    // Get original purchaser
    const [users] = await pool.execute(
      `SELECT * FROM users WHERE id = ?`,
      [purchase.user_id]
    );
    
    if ((users as any[]).length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }
    
    const user = (users as any[])[0];

    // Determine recipient - use provided details or original purchaser
    const finalRecipientEmail = recipientEmail || user.email;
    const finalRecipientName = recipientName || user.name;

    if (!finalRecipientEmail || !finalRecipientName) {
      return res.status(400).json({
        success: false,
        message: 'Recipient email and name are required',
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(finalRecipientEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email format',
      });
    }

    // Get or generate QR code
    let qrCodeDataUrl = purchase.qr_code;
    if (!qrCodeDataUrl) {
      const { qrCodeDataUrl: generatedQR } = await generateTicketQRCode({
        ticketId: purchase.ticket_id,
        purchaseId: purchase.id,
        eventId: purchase.event_id,
        userId: purchase.user_id,
      });
      qrCodeDataUrl = generatedQR;
    }

    // Format dates
    const formatDate = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    const formatTime = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    };

    const formatDateTime = (date: Date | string) => {
      const d = typeof date === 'string' ? new Date(date) : date;
      const dateStr = formatDate(d);
      const timeStr = formatTime(d);
      return `${dateStr} • ${timeStr}`;
    };

    // Escape HTML to prevent XSS
    const escapeHtml = (text: string) => {
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    };

    // Format number with commas for thousands
    const formatAmount = (amount: number | string): string => {
      const num = typeof amount === 'string' ? parseFloat(amount) : amount;
      return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    };

    // Generate simple 10-digit ticket ID (deterministic based on purchase ID)
    const generateTicketId = (purchaseId: string): string => {
      let hash = 0;
      for (let i = 0; i < purchaseId.length; i++) {
        const char = purchaseId.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
      }
      const num = Math.abs(hash) % 9000000000 + 1000000000;
      return num.toString();
    };
    const ticketNumber = generateTicketId(purchase.id);

    // Get logo URL from environment
    const logoUrl = process.env.LOGO_URL || process.env.APP_LOGO_URL || '';

    // Create HTML template (same as shareTicket)
    const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ticket - ${escapeHtml(event.title)}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Raleway:wght@400;600;700&display=swap');
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Raleway', sans-serif;
            background: #FFFFFF;
            color: #212121;
            padding: 40px;
            line-height: 1.6;
        }
        
        .ticket-container {
            max-width: 800px;
            margin: 0 auto;
            background: #FFFFFF;
            border: 2px solid #E0E0E0;
            border-radius: 16px;
            overflow: hidden;
        }
        
        .ticket-header {
            background: linear-gradient(135deg, #FF8200 0%, #FF8200 100%);
            color: #FFFFFF;
            padding: 40px;
            text-align: center;
        }
        
        .logo-container {
            margin-bottom: 20px;
        }
        
        .logo-container img {
            max-width: 120px;
            max-height: 60px;
            object-fit: contain;
        }
        
        .ticket-header h1 {
            font-size: 32px;
            font-weight: 700;
            margin-bottom: 8px;
        }
        
        .ticket-header .ticket-type {
            font-size: 18px;
            font-weight: 700;
            margin-bottom: 10px;
            opacity: 0.95;
        }
        
        .ticket-body {
            padding: 40px;
        }
        
        .event-section {
            margin-bottom: 30px;
        }
        
        .event-title {
            font-size: 28px;
            font-weight: 700;
            color: #212121;
            margin-bottom: 20px;
            border-bottom: 2px solid #FF8200;
            padding-bottom: 15px;
        }
        
        .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 30px;
        }
        
        .info-item {
            background: #F5F5F5;
            padding: 15px;
            border-radius: 8px;
        }
        
        .info-label {
            font-size: 12px;
            color: #757575;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 5px;
        }
        
        .info-value {
            font-size: 16px;
            font-weight: 600;
            color: #212121;
        }
        
        .info-detail {
            margin-bottom: 12px;
        }
        
        .info-detail:last-child {
            margin-bottom: 0;
        }
        
        .combined-section {
            background: #164473;
            color: #FFFFFF;
            padding: 25px;
            border-radius: 12px;
            margin-bottom: 30px;
        }
        
        .combined-section-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
        }
        
        .combined-section h3 {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 15px;
            grid-column: 1 / -1;
        }
        
        .combined-details {
            font-size: 14px;
            line-height: 1.8;
        }
        
        .combined-amount {
            text-align: center;
            display: flex;
            flex-direction: column;
            justify-content: center;
        }
        
        .combined-amount-label {
            font-size: 12px;
            color: rgba(255, 255, 255, 0.8);
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-bottom: 8px;
        }
        
        .combined-amount-value {
            font-size: 28px;
            font-weight: 700;
            color: #FF8200;
        }
        
        .qr-section {
            text-align: center;
            margin: 40px 0;
            padding: 30px;
            background: #F5F5F5;
            border-radius: 12px;
        }
        
        .qr-code {
            display: inline-block;
            padding: 20px;
            background: #FFFFFF;
            border-radius: 8px;
            margin-bottom: 15px;
        }
        
        .qr-code img {
            width: 200px;
            height: 200px;
        }
        
        .ticket-number {
            font-size: 14px;
            color: #757575;
            font-family: monospace;
            margin-top: 10px;
        }
        
        .footer {
            text-align: center;
            padding: 20px;
            border-top: 1px solid #E0E0E0;
            color: #757575;
            font-size: 12px;
        }
        
        .ticket-id {
            font-family: monospace;
            font-size: 12px;
            color: #757575;
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div class="ticket-container">
        <div class="ticket-header">
            ${logoUrl ? `
            <div class="logo-container">
                <img src="${logoUrl}" alt="PassPro Logo" />
            </div>
            ` : ''}
            <h1>PassPro</h1>
            <div class="ticket-type">${escapeHtml(ticket.type_name)} Ticket</div>
        </div>
        
        <div class="ticket-body">
            <div class="event-section">
                <h2 class="event-title">${escapeHtml(event.title)}</h2>
                
                <div class="info-grid">
                    <div class="info-item">
                        <div class="info-detail">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                                <div>
                                    <div class="info-label">Event Date</div>
                                    <div class="info-value">${formatDate(event.start_date)}</div>
                                </div>
                                <div style="text-align: right;">
                                    <div class="info-label">Time</div>
                                    <div class="info-value">${formatTime(event.start_date)}</div>
                                </div>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <div>
                                    <div class="info-label">Purchase Date</div>
                                    <div class="info-value">${formatDate(purchase.created_at)}</div>
                                </div>
                                <div style="text-align: right;">
                                    <div class="info-label">Time</div>
                                    <div class="info-value">${formatTime(purchase.created_at)}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="info-item">
                        <div class="info-detail">
                            <div class="info-label">Venue</div>
                            <div class="info-value">${escapeHtml(event.venue || 'TBA')}</div>
                        </div>
                        <div class="info-detail">
                            <div class="info-label">Location</div>
                            <div class="info-value">${event.location_city ? `${escapeHtml(event.location_city)}, ${escapeHtml(event.location_country || '')}` : 'TBA'}</div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="combined-section">
                <h3>Ticket Holder & Amount</h3>
                <div class="combined-section-grid">
                    <div class="combined-details">
                        <div><strong>Name:</strong> ${escapeHtml(finalRecipientName)}</div>
                        <div><strong>Email:</strong> ${escapeHtml(finalRecipientEmail)}</div>
                        <div><strong>Ticket ID:</strong> <span style="font-family: monospace;">${ticketNumber}</span></div>
                    </div>
                    <div class="combined-amount">
                        <div class="combined-amount-label">Total Amount</div>
                        <div class="combined-amount-value">₦${formatAmount(purchase.total_amount)}</div>
                    </div>
                </div>
            </div>
            
            <div class="qr-section">
                <div class="qr-code">
                    <img src="${qrCodeDataUrl}" alt="QR Code" />
                </div>
                <div class="ticket-number">Ticket Number: ${ticketNumber}</div>
            </div>
        </div>
        
        <div class="footer">
            <p>This is your official event ticket. Please present this ticket at the venue.</p>
            <div class="ticket-id">Booking ID: ${purchase.id} • Ticket: ${ticketNumber}</div>
        </div>
    </div>
</body>
</html>
    `;

    // Generate PDF using Puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    
    const page = await browser.newPage();
    await page.setContent(htmlTemplate, { waitUntil: 'networkidle0' });
    
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '0',
        right: '0',
        bottom: '0',
        left: '0',
      },
    });
    
    await browser.close();

    // Send PDF via email
    const emailResult = await sendTicketPDF(
      finalRecipientEmail,
      finalRecipientName,
      event.title,
      pdfBuffer
    );

    if (!emailResult.success) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send email',
        error: emailResult.error,
      });
    }

    res.json({
      success: true,
      message: 'Ticket resent successfully',
    });
  } catch (error: any) {
    console.error('Resend ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to resend ticket',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};


