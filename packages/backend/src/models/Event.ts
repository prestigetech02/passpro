import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface Event {
  id: string;
  organizer_id: string;
  title: string;
  description: string;
  venue: string;
  location_latitude: number;
  location_longitude: number;
  location_address: string;
  location_city: string;
  location_state: string;
  location_country: string;
  start_date: Date;
  end_date: Date;
  cover_image_url?: string;
  category_id: string;
  tags?: string[];
  is_featured: boolean;
  commission_paid_by: 'attendee' | 'organizer';
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  created_at: Date;
  updated_at: Date;
}

export interface CreateEventData {
  organizer_id: string;
  title: string;
  description: string;
  venue: string;
  location: {
    latitude: number;
    longitude: number;
    address: string;
    city: string;
    state: string;
    country: string;
  };
  start_date: Date;
  end_date: Date;
  cover_image_url?: string;
  category_id: string;
  tags?: string[];
  commission_paid_by: 'attendee' | 'organizer';
  status?: 'draft' | 'published';
}

export interface UpdateEventData {
  title?: string;
  description?: string;
  venue?: string;
  location?: {
    latitude: number;
    longitude: number;
    address: string;
    city: string;
    state: string;
    country: string;
  };
  start_date?: Date;
  end_date?: Date;
  cover_image_url?: string;
  category_id?: string;
  tags?: string[];
  commission_paid_by?: 'attendee' | 'organizer';
  status?: 'draft' | 'published' | 'cancelled' | 'completed';
}

export class EventModel {
  /**
   * Create a new event
   */
  static async create(data: CreateEventData): Promise<Event> {
    const id = uuidv4();
    const status = data.status || 'draft';
    const tags = data.tags ? JSON.stringify(data.tags) : null;

    const [result] = await pool.execute(
      `INSERT INTO events (
        id, organizer_id, title, description, venue,
        location_latitude, location_longitude, location_address,
        location_city, location_state, location_country,
        start_date, end_date, cover_image_url, category_id,
        tags, commission_paid_by, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.organizer_id,
        data.title,
        data.description,
        data.venue,
        data.location.latitude,
        data.location.longitude,
        data.location.address,
        data.location.city,
        data.location.state,
        data.location.country,
        data.start_date,
        data.end_date,
        data.cover_image_url || null,
        data.category_id,
        tags,
        data.commission_paid_by,
        status,
      ]
    );

    return this.findById(id) as Promise<Event>;
  }

  /**
   * Find event by ID
   */
  static async findById(id: string): Promise<Event | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM events WHERE id = ?',
      [id]
    );

    const events = rows as Event[];
    if (events.length === 0) return null;

    const event = events[0];
    // Parse tags JSON
    if (event.tags && typeof event.tags === 'string') {
      event.tags = JSON.parse(event.tags);
    }
    return event;
  }

  /**
   * Find event by ID with full details (organizer, attendees, category)
   */
  static async findByIdWithDetails(id: string, userId?: string): Promise<any | null> {
    // Get event with organizer and category info
    const [eventRows] = await pool.execute(
      `SELECT 
        e.*,
        u.name as organizer_name,
        u.avatar as organizer_avatar,
        u.email as organizer_email,
        c.name as category_name
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      LEFT JOIN categories c ON e.category_id = c.id
      WHERE e.id = ?`,
      [id]
    );

    const events = eventRows as any[];
    if (events.length === 0) return null;

    const event = events[0];

    // Parse tags JSON
    if (event.tags && typeof event.tags === 'string') {
      event.tags = JSON.parse(event.tags);
    }

    // Calculate attendee count
    const [attendeeCountRows] = await pool.execute(
      `SELECT COUNT(DISTINCT user_id) as attendee_count
       FROM ticket_purchases
       WHERE event_id = ? AND status = 'paid'`,
      [id]
    );
    const attendeeCount = (attendeeCountRows as any[])[0]?.attendee_count || 0;

    // Get attendee avatars (top 5)
    const [attendeeAvatarsRows] = await pool.execute(
      `SELECT DISTINCT u.avatar
       FROM ticket_purchases tp
       JOIN users u ON tp.user_id = u.id
       WHERE tp.event_id = ? AND tp.status = 'paid' AND u.avatar IS NOT NULL
       LIMIT 5`,
      [id]
    );
    const attendeeAvatars = (attendeeAvatarsRows as any[])
      .map((row: any) => row.avatar)
      .filter((avatar: string) => avatar != null);

    // Check if user has bookmarked (if userId provided)
    let isBookmarked = false;
    if (userId) {
      const { BookmarkModel } = require('./Bookmark');
      isBookmarked = await BookmarkModel.isBookmarked(userId, event.id);
    }

    // Return enriched event data
    return {
      ...event,
      attendee_count: Number(attendeeCount),
      attendee_avatars: attendeeAvatars,
      is_bookmarked: isBookmarked,
    };
  }

  /**
   * Find events by organizer
   */
  static async findByOrganizer(organizerId: string): Promise<any[]> {
    const [rows] = await pool.execute(
      `SELECT 
        e.*,
        COALESCE(MIN(t.price), 0) as min_price
      FROM events e
      LEFT JOIN tickets t ON e.id = t.event_id
      WHERE e.organizer_id = ?
      GROUP BY e.id
      ORDER BY e.created_at DESC`,
      [organizerId]
    );

    const events = rows as any[];
    return events.map((event) => {
      if (event.tags && typeof event.tags === 'string') {
        event.tags = JSON.parse(event.tags);
      }
      // Determine if event is free (min_price is 0 or null, and has no paid tickets)
      event.is_free = event.min_price == null || event.min_price === 0;
      return event;
    });
  }

  /**
   * Get published events
   */
  static async findPublished(filters?: {
    category_id?: string;
    city?: string;
    featured?: boolean;
    upcoming?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Event[]> {
    let query = 'SELECT * FROM events WHERE status = "published"';
    const values: any[] = [];

    if (filters?.category_id) {
      query += ' AND category_id = ?';
      values.push(filters.category_id);
    }

    if (filters?.city) {
      query += ' AND location_city = ?';
      values.push(filters.city);
    }

    if (filters?.featured === true) {
      query += ' AND is_featured = TRUE';
    }

    if (filters?.upcoming === true) {
      query += ' AND start_date > NOW()';
    }

    // Prioritize featured events first, then order by start_date
    query += ' ORDER BY is_featured DESC, start_date ASC';

    if (filters?.limit) {
      query += ' LIMIT ?';
      const limitVal = typeof filters.limit === 'number' ? filters.limit : parseInt(String(filters.limit), 10) || 20;
      values.push(limitVal);
      if (filters?.offset) {
        query += ' OFFSET ?';
        const offsetVal = typeof filters.offset === 'number' ? filters.offset : parseInt(String(filters.offset), 10) || 0;
        values.push(offsetVal);
      }
    }

    const [rows] = await pool.execute(query, values);

    const events = rows as Event[];
    return events.map((event) => {
      if (event.tags && typeof event.tags === 'string') {
        event.tags = JSON.parse(event.tags);
      }
      return event;
    });
  }

  /**
   * Get published events with organizer info
   */
  static async findPublishedWithOrganizer(filters?: {
    category_id?: string;
    city?: string;
    featured?: boolean;
    upcoming?: boolean;
    limit?: number;
    offset?: number;
    userId?: string; // Optional userId for bookmark status
  }): Promise<any[]> {
    let query = `SELECT 
      e.*,
      u.name as organizer_name,
      u.avatar as organizer_avatar
    FROM events e
    LEFT JOIN users u ON e.organizer_id = u.id
    WHERE e.status = "published"`;
    const values: any[] = [];

    if (filters?.category_id) {
      query += ' AND e.category_id = ?';
      values.push(filters.category_id);
    }

    if (filters?.city) {
      query += ' AND e.location_city = ?';
      values.push(filters.city);
    }

    if (filters?.featured === true) {
      query += ' AND e.is_featured = TRUE';
    }

    if (filters?.upcoming === true) {
      query += ' AND e.start_date > NOW()';
    }

    // Prioritize featured events first, then order by start_date
    query += ' ORDER BY e.is_featured DESC, e.start_date ASC';

    if (filters?.limit) {
      query += ' LIMIT ?';
      const limitVal = typeof filters.limit === 'number' ? filters.limit : parseInt(String(filters.limit), 10) || 20;
      values.push(limitVal);
      if (filters?.offset) {
        query += ' OFFSET ?';
        const offsetVal = typeof filters.offset === 'number' ? filters.offset : parseInt(String(filters.offset), 10) || 0;
        values.push(offsetVal);
      }
    }

    const [rows] = await pool.execute(query, values);

    const events = rows as any[];
    const enrichedEvents = await Promise.all(
      events.map(async (event) => {
        if (event.tags && typeof event.tags === 'string') {
          event.tags = JSON.parse(event.tags);
        }
        
        // Add bookmark status if userId is provided
        if (filters?.userId) {
          const { BookmarkModel } = require('./Bookmark');
          event.is_bookmarked = await BookmarkModel.isBookmarked(filters.userId, event.id);
        } else {
          event.is_bookmarked = false;
        }
        
        return event;
      })
    );
    
    return enrichedEvents;
  }

  /**
   * Get popular events (by ticket sales)
   */
  static async findPopular(limit: number = 20, userId?: string): Promise<Event[]> {
    const query = `
      SELECT 
        e.*,
        u.name as organizer_name,
        u.avatar as organizer_avatar,
        COUNT(tp.id) as ticket_count,
        SUM(CASE WHEN tp.status = 'paid' THEN tp.quantity ELSE 0 END) as tickets_sold
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      LEFT JOIN ticket_purchases tp ON e.id = tp.event_id AND tp.status = 'paid'
      WHERE e.status = 'published' AND e.start_date > NOW()
      GROUP BY e.id, u.name, u.avatar
      ORDER BY e.is_featured DESC, tickets_sold DESC, ticket_count DESC
      LIMIT ?
    `;

    // Ensure limit is always an integer
    const limitVal = typeof limit === 'number' ? limit : parseInt(String(limit), 10) || 20;
    const [rows] = await pool.execute(query, [limitVal]);

    const events = rows as any[];
    const enrichedEvents = await Promise.all(
      events.map(async (event) => {
        if (event.tags && typeof event.tags === 'string') {
          event.tags = JSON.parse(event.tags);
        }
        // Remove aggregated fields from the event object
        const { ticket_count, tickets_sold, ...eventData } = event;
        
        // Add bookmark status if userId is provided
        if (userId) {
          const { BookmarkModel } = require('./Bookmark');
          eventData.is_bookmarked = await BookmarkModel.isBookmarked(userId, eventData.id);
        } else {
          eventData.is_bookmarked = false;
        }
        
        return eventData;
      })
    );
    
    return enrichedEvents;
  }

  /**
   * Find events near location
   */
  static async findNearby(
    latitude: number,
    longitude: number,
    radiusKm: number = 10,
    limit: number = 20
  ): Promise<Event[]> {
    // Using Haversine formula for distance calculation
    const [rows] = await pool.execute(
      `SELECT 
        e.*,
        u.name as organizer_name,
        u.avatar as organizer_avatar,
        (6371 * acos(
          cos(radians(?)) * cos(radians(e.location_latitude)) *
          cos(radians(e.location_longitude) - radians(?)) +
          sin(radians(?)) * sin(radians(e.location_latitude))
        )) AS distance
       FROM events e
       LEFT JOIN users u ON e.organizer_id = u.id
       WHERE e.status = 'published'
       HAVING distance < ?
       ORDER BY e.is_featured DESC, distance ASC
       LIMIT ?`,
      [latitude, longitude, latitude, radiusKm, limit]
    );

    const events = rows as any[];
    return events.map((event) => {
      if (event.tags && typeof event.tags === 'string') {
        event.tags = JSON.parse(event.tags);
      }
      // Remove distance field
      const { distance, ...eventData } = event;
      return eventData;
    });
  }

  /**
   * Update event
   */
  static async update(id: string, data: UpdateEventData): Promise<Event | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.title !== undefined) {
      updates.push('title = ?');
      values.push(data.title);
    }
    if (data.description !== undefined) {
      updates.push('description = ?');
      values.push(data.description);
    }
    if (data.venue !== undefined) {
      updates.push('venue = ?');
      values.push(data.venue);
    }
    if (data.location !== undefined) {
      updates.push('location_latitude = ?');
      values.push(data.location.latitude);
      updates.push('location_longitude = ?');
      values.push(data.location.longitude);
      updates.push('location_address = ?');
      values.push(data.location.address);
      updates.push('location_city = ?');
      values.push(data.location.city);
      updates.push('location_state = ?');
      values.push(data.location.state);
      updates.push('location_country = ?');
      values.push(data.location.country);
    }
    if (data.start_date !== undefined) {
      updates.push('start_date = ?');
      values.push(data.start_date);
    }
    if (data.end_date !== undefined) {
      updates.push('end_date = ?');
      values.push(data.end_date);
    }
    if (data.cover_image_url !== undefined) {
      updates.push('cover_image_url = ?');
      values.push(data.cover_image_url);
    }
    if (data.category_id !== undefined) {
      updates.push('category_id = ?');
      values.push(data.category_id);
    }
    if (data.tags !== undefined) {
      updates.push('tags = ?');
      values.push(data.tags ? JSON.stringify(data.tags) : null);
    }
    if (data.commission_paid_by !== undefined) {
      updates.push('commission_paid_by = ?');
      values.push(data.commission_paid_by);
    }
    if (data.status !== undefined) {
      updates.push('status = ?');
      values.push(data.status);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    await pool.execute(
      `UPDATE events SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  /**
   * Delete event
   */
  static async delete(id: string): Promise<boolean> {
    try {
      await pool.execute('DELETE FROM events WHERE id = ?', [id]);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Check if event belongs to organizer
   */
  static async belongsToOrganizer(eventId: string, organizerId: string): Promise<boolean> {
    const event = await this.findById(eventId);
    return event?.organizer_id === organizerId;
  }
}

