import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { EventModel } from '../models/Event';
import { AuthRequest } from '../middleware/auth';
import { uploadFile } from '../services/cloudinaryService';
import { trackEventView } from '../services/analyticsService';
import pool from '../config/database';

/**
 * Get event by ID
 */
export const getEvent = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id;
    const referrer = req.get('referer') || req.get('referrer') || '';
    const userAgent = req.get('user-agent') || '';

    // Get event with full details
    const event = await EventModel.findByIdWithDetails(id, userId);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    // Track event view in analytics
    trackEventView(id, userId, {
      referrer,
      user_agent: userAgent,
    }).catch((err) => console.error('Error tracking event view:', err));

    res.json({
      success: true,
      data: event,
    });
  } catch (error: any) {
    console.error('Get event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get event',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get all events (with filters)
 */
export const getEvents = async (req: Request, res: Response) => {
  try {
    const { category_id, city, featured, upcoming, limit, offset, organizer_id } = req.query;
    // Get userId from auth if available (for bookmark status)
    const userId = (req as any).user?.id;

    // If organizer_id is provided, require admin authentication
    if (organizer_id && typeof organizer_id === 'string') {
      if (!(req as any).user || (req as any).user?.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Admin access required to filter by organizer',
        });
      }
      const events = await EventModel.findByOrganizer(organizer_id);
      return res.json({
        success: true,
        data: events,
        count: events.length,
      });
    }

    // Use findPublishedWithOrganizer to include organizer info
    const limitVal = typeof limit === 'string' ? parseInt(limit, 10) : 20;
    const offsetVal = typeof offset === 'string' ? parseInt(offset, 10) : 0;
    const events = await EventModel.findPublishedWithOrganizer({
      category_id: typeof category_id === 'string' ? category_id : undefined,
      city: typeof city === 'string' ? city : undefined,
      featured: featured === 'true' ? true : undefined,
      upcoming: upcoming === 'true' ? true : undefined,
      limit: limitVal,
      offset: offsetVal,
      userId: userId, // Pass userId for bookmark status
    });

    res.json({
      success: true,
      data: events,
      count: events.length,
    });
  } catch (error: any) {
    console.error('Get events error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get events',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Search events by query string
 */
export const searchEvents = async (req: Request, res: Response) => {
  try {
    const { q, limit, offset } = req.query;
    const userId = (req as any).user?.id;

    if (!q || (q as string).trim().length === 0) {
      return res.json({
        success: true,
        data: [],
        count: 0,
      });
    }

    const searchQuery = `%${(q as string).trim()}%`;
    const queryLimit = typeof limit === 'string' ? parseInt(limit, 10) : 50;
    const queryOffset = typeof offset === 'string' ? parseInt(offset, 10) : 0;

    // Search in title, description, venue, tags, and location
    // Prioritize featured events first, then by relevance
    const [rows] = await pool.execute(
      `SELECT 
        e.*,
        u.name as organizer_name,
        u.avatar as organizer_avatar
      FROM events e
      LEFT JOIN users u ON e.organizer_id = u.id
      WHERE e.status = 'published'
        AND (
          e.title LIKE ?
          OR e.description LIKE ?
          OR e.venue LIKE ?
          OR e.location_city LIKE ?
          OR e.location_state LIKE ?
          OR e.tags LIKE ?
        )
      ORDER BY 
        e.is_featured DESC,
        CASE 
          WHEN e.title LIKE ? THEN 1
          WHEN e.venue LIKE ? THEN 2
          WHEN e.location_city LIKE ? THEN 3
          ELSE 4
        END,
        e.start_date ASC
      LIMIT ? OFFSET ?`,
      [
        searchQuery, searchQuery, searchQuery, searchQuery, searchQuery, searchQuery,
        searchQuery, searchQuery, searchQuery,
        queryLimit, queryOffset
      ]
    );

    const events = rows as any[];
    const enrichedEvents = await Promise.all(
      events.map(async (event) => {
        if (event.tags && typeof event.tags === 'string') {
          event.tags = JSON.parse(event.tags);
        }
        
        // Add bookmark status if userId is provided
        if (userId) {
          const { BookmarkModel } = require('../models/Bookmark');
          event.is_bookmarked = await BookmarkModel.isBookmarked(userId, event.id);
        } else {
          event.is_bookmarked = false;
        }
        
        return event;
      })
    );

    res.json({
      success: true,
      data: enrichedEvents,
      count: enrichedEvents.length,
    });
  } catch (error: any) {
    console.error('Search events error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search events',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get popular events (by ticket sales)
 */
export const getPopularEvents = async (req: Request, res: Response) => {
  try {
    const { limit } = req.query;
    // Get userId from auth if available (for bookmark status)
    const userId = (req as any).user?.id;
    const limitVal = typeof limit === 'string' ? parseInt(limit, 10) : 20;
    const events = await EventModel.findPopular(limitVal, userId);

    res.json({
      success: true,
      data: events,
      count: events.length,
    });
  } catch (error: any) {
    console.error('Get popular events error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get popular events',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get events near location
 */
export const getEventsNearby = async (req: Request, res: Response) => {
  try {
    const { latitude, longitude, radius } = req.query;

    if (!latitude || !longitude) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required',
      });
    }

    const events = await EventModel.findNearby(
      parseFloat(latitude as string),
      parseFloat(longitude as string),
      radius ? parseFloat(radius as string) : 10,
      20
    );

    res.json({
      success: true,
      data: events,
      count: events.length,
    });
  } catch (error: any) {
    console.error('Get nearby events error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get nearby events',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get organizer's events
 */
export const getMyEvents = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const events = await EventModel.findByOrganizer(req.user.id);

    res.json({
      success: true,
      data: events,
      count: events.length,
    });
  } catch (error: any) {
    console.error('Get my events error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get events',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Create new event
 */
export const createEvent = async (req: AuthRequest, res: Response) => {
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
      title,
      description,
      venue,
      location,
      start_date,
      end_date,
      category_id,
      tags,
      commission_paid_by,
      status,
      promotion_plan,
    } = req.body;

    // Upload cover image if provided
    // Event images should maintain 1:1 aspect ratio without cropping
    let coverImageUrl: string | undefined;
    if (req.file) {
      try {
        const uploadResult = await uploadFile(req.file, 'events', 5, false, '1:1');
        coverImageUrl = uploadResult.secure_url;
      } catch (error: any) {
        return res.status(400).json({
          success: false,
          message: 'Image upload failed',
          error: error.message,
        });
      }
    }

    // Create event
    const event = await EventModel.create({
      organizer_id: req.user.id,
      title,
      description,
      venue,
      location: {
        latitude: parseFloat(location.latitude),
        longitude: parseFloat(location.longitude),
        address: location.address,
        city: location.city,
        state: location.state,
        country: location.country,
      },
      start_date: new Date(start_date),
      end_date: new Date(end_date),
      cover_image_url: coverImageUrl,
      category_id,
      tags: tags || [],
      commission_paid_by: commission_paid_by || 'attendee',
      status: status || 'draft',
    });

    // Automatically create a community (chat room) for this event
    try {
      const { ChatRoomModel } = await import('../models/ChatRoom');
      await ChatRoomModel.findOrCreateForEvent(
        event.id,
        event.title,
        req.user.id
      );
    } catch (error: any) {
      // Log error but don't fail event creation if community creation fails
      console.error('Failed to create community for event:', error);
    }

    // Handle promotion plan if provided (this would be handled by a promotion service)
    if (promotion_plan) {
      // TODO: Apply promotion plan logic
      // This would set is_featured based on the promotion plan
    }

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: event,
    });
  } catch (error: any) {
    console.error('Create event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create event',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Update event
 */
export const updateEvent = async (req: AuthRequest, res: Response) => {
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

    // Check if event belongs to organizer (unless admin)
    const belongsToOrganizer = await EventModel.belongsToOrganizer(id, req.user.id);
    if (!belongsToOrganizer && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to update this event',
      });
    }

    const {
      title,
      description,
      venue,
      location,
      start_date,
      end_date,
      category_id,
      tags,
      commission_paid_by,
      status,
      is_featured,
    } = req.body;

    // Upload new cover image if provided
    let coverImageUrl: string | undefined;
    if (req.file) {
      try {
        const uploadResult = await uploadFile(req.file, 'events', 5, false, '1:1');
        coverImageUrl = uploadResult.secure_url;
      } catch (error: any) {
        return res.status(400).json({
          success: false,
          message: 'Image upload failed',
          error: error.message,
        });
      }
    }

    // Build update data
    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (venue !== undefined) updateData.venue = venue;
    if (location !== undefined) {
      updateData.location = {
        latitude: parseFloat(location.latitude),
        longitude: parseFloat(location.longitude),
        address: location.address,
        city: location.city,
        state: location.state,
        country: location.country,
      };
    }
    if (start_date !== undefined) updateData.start_date = new Date(start_date);
    if (end_date !== undefined) updateData.end_date = new Date(end_date);
    if (coverImageUrl !== undefined) updateData.cover_image_url = coverImageUrl;
    if (category_id !== undefined) updateData.category_id = category_id;
    if (tags !== undefined) updateData.tags = tags;
    if (commission_paid_by !== undefined) updateData.commission_paid_by = commission_paid_by;
    if (status !== undefined) updateData.status = status;

    // Only admins can update is_featured
    if (is_featured !== undefined && req.user.role === 'admin') {
      await pool.execute(
        'UPDATE events SET is_featured = ? WHERE id = ?',
        [is_featured ? 1 : 0, id]
      );
    }

    // Update event
    const updatedEvent = await EventModel.update(id, updateData);

    if (!updatedEvent) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    res.json({
      success: true,
      message: 'Event updated successfully',
      data: updatedEvent,
    });
  } catch (error: any) {
    console.error('Update event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update event',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Delete event
 */
export const deleteEvent = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Check if event belongs to organizer (unless admin)
    const belongsToOrganizer = await EventModel.belongsToOrganizer(id, req.user.id);
    if (!belongsToOrganizer && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this event',
      });
    }

    // Get event to delete cover image from Cloudinary if needed
    const event = await EventModel.findById(id);
    if (event?.cover_image_url) {
      // Extract public_id from Cloudinary URL if needed
      // TODO: Implement Cloudinary image deletion if needed
    }

    const deleted = await EventModel.delete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    res.json({
      success: true,
      message: 'Event deleted successfully',
    });
  } catch (error: any) {
    console.error('Delete event error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete event',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};


