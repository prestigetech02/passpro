import { Router } from 'express';
import {
  createEvent,
  getEvent,
  getEvents,
  getEventsNearby,
  getMyEvents,
  getPopularEvents,
  searchEvents,
  updateEvent,
  deleteEvent,
} from '../controllers/eventController';
import { createEventValidator, updateEventValidator } from '../validators/eventValidator';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth';
import { uploadSingle } from '../middleware/upload';
import { parseFormData } from '../middleware/parseFormData';

const router = Router();

/**
 * @route   GET /api/v1/events
 * @desc    Get all published events (with filters)
 * @access  Public (requires auth if organizer_id filter is used)
 */
router.get('/', optionalAuthenticate, getEvents);

/**
 * @route   GET /api/v1/events/nearby
 * @desc    Get events near location
 * @access  Public
 */
router.get('/nearby', getEventsNearby);

/**
 * @route   GET /api/v1/events/popular
 * @desc    Get popular events (by ticket sales)
 * @access  Public
 */
router.get('/popular', getPopularEvents);

/**
 * @route   GET /api/v1/events/search
 * @desc    Search events by query string
 * @access  Public
 */
router.get('/search', searchEvents);

/**
 * @route   GET /api/v1/events/my-events
 * @desc    Get organizer's events
 * @access  Private (Organizer/Admin)
 */
router.get('/my-events', authenticate, authorize('organizer', 'admin'), getMyEvents);

/**
 * @route   GET /api/v1/events/popular
 * @desc    Get popular events (by ticket sales)
 * @access  Public
 */
router.get('/popular', getPopularEvents);

/**
 * @route   GET /api/v1/events/:id
 * @desc    Get event by ID
 * @access  Public
 */
router.get('/:id', getEvent);

/**
 * @route   POST /api/v1/events
 * @desc    Create new event
 * @access  Private (Organizer/Admin)
 */
router.post('/', authenticate, authorize('organizer', 'admin'), uploadSingle, parseFormData, createEventValidator, createEvent);

/**
 * @route   PUT /api/v1/events/:id
 * @desc    Update event
 * @access  Private (Organizer/Admin - own events only)
 */
router.put('/:id', authenticate, authorize('organizer', 'admin'), uploadSingle, parseFormData, updateEventValidator, updateEvent);

/**
 * @route   DELETE /api/v1/events/:id
 * @desc    Delete event
 * @access  Private (Organizer/Admin - own events only)
 */
router.delete('/:id', authenticate, authorize('organizer', 'admin'), deleteEvent);

export default router;

