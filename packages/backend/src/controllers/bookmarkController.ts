import { Request, Response } from 'express';
import { BookmarkModel } from '../models/Bookmark';
import { EventModel } from '../models/Event';
import { AuthRequest } from '../middleware/auth';
import { trackBookmark } from '../services/analyticsService';

/**
 * Add event to favorites/bookmarks
 */
export const addBookmark = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // Check if event exists
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    // Check if already bookmarked
    const existingBookmark = await BookmarkModel.findByUserAndEvent(userId, eventId);
    if (existingBookmark) {
      return res.status(400).json({
        success: false,
        message: 'Event is already bookmarked',
      });
    }

    // Create bookmark
    const bookmark = await BookmarkModel.create(userId, eventId);

    // Track bookmark in analytics
    trackBookmark(eventId, userId, 'add').catch((err) =>
      console.error('Error tracking bookmark:', err)
    );

    res.status(201).json({
      success: true,
      message: 'Event bookmarked successfully',
      data: bookmark,
    });
  } catch (error: any) {
    console.error('Add bookmark error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to bookmark event',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Remove event from favorites/bookmarks
 */
export const removeBookmark = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // Check if bookmark exists
    const bookmark = await BookmarkModel.findByUserAndEvent(userId, eventId);
    if (!bookmark) {
      return res.status(404).json({
        success: false,
        message: 'Bookmark not found',
      });
    }

    // Delete bookmark
    const deleted = await BookmarkModel.delete(userId, eventId);

    if (deleted) {
      // Track bookmark removal in analytics
      trackBookmark(eventId, userId, 'remove').catch((err) =>
        console.error('Error tracking bookmark removal:', err)
      );

      res.json({
        success: true,
        message: 'Bookmark removed successfully',
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to remove bookmark',
      });
    }
  } catch (error: any) {
    console.error('Remove bookmark error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove bookmark',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Toggle bookmark (add if not exists, remove if exists)
 */
export const toggleBookmark = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // Check if event exists
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found',
      });
    }

    // Check if already bookmarked
    const existingBookmark = await BookmarkModel.findByUserAndEvent(userId, eventId);
    
    if (existingBookmark) {
      // Remove bookmark
      const deleted = await BookmarkModel.delete(userId, eventId);
      
      // Track bookmark removal in analytics
      trackBookmark(eventId, userId, 'remove').catch((err) =>
        console.error('Error tracking bookmark removal:', err)
      );

      res.json({
        success: true,
        message: 'Bookmark removed successfully',
        data: {
          isBookmarked: false,
        },
      });
    } else {
      // Add bookmark
      const bookmark = await BookmarkModel.create(userId, eventId);
      
      // Track bookmark in analytics
      trackBookmark(eventId, userId, 'add').catch((err) =>
        console.error('Error tracking bookmark:', err)
      );

      res.json({
        success: true,
        message: 'Event bookmarked successfully',
        data: {
          isBookmarked: true,
          bookmark,
        },
      });
    }
  } catch (error: any) {
    console.error('Toggle bookmark error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to toggle bookmark',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get all bookmarked events for the authenticated user
 */
export const getBookmarkedEvents = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    // Get all bookmarks for user
    const bookmarks = await BookmarkModel.findByUserId(userId);

    // Get event details for each bookmark
    const events = await Promise.all(
      bookmarks.map(async (bookmark) => {
        const event = await EventModel.findById(bookmark.event_id);
        return event;
      })
    );

    // Filter out null events (in case event was deleted)
    const validEvents = events.filter((event) => event !== null);

    res.json({
      success: true,
      data: validEvents,
      count: validEvents.length,
    });
  } catch (error: any) {
    console.error('Get bookmarked events error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get bookmarked events',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Check if an event is bookmarked by the authenticated user
 */
export const checkBookmarkStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
    }

    const isBookmarked = await BookmarkModel.isBookmarked(userId, eventId);

    res.json({
      success: true,
      data: {
        isBookmarked,
      },
    });
  } catch (error: any) {
    console.error('Check bookmark status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check bookmark status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

