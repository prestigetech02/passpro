import express from 'express';
import { authenticate } from '../middleware/auth';
import {
  getEventAnalyticsData,
  getEventRealTimeStats,
  getEventTrafficSources,
  getEventTrendsData,
  exportEventAnalytics,
} from '../controllers/analyticsController';

const router = express.Router();

/**
 * @route   GET /api/v1/analytics/events/:eventId
 * @desc    Get event analytics for a date range
 * @access  Private (Organizer only)
 */
router.get('/events/:eventId', authenticate, getEventAnalyticsData);

/**
 * @route   GET /api/v1/analytics/events/:eventId/realtime
 * @desc    Get real-time statistics for an event
 * @access  Private (Organizer only)
 */
router.get('/events/:eventId/realtime', authenticate, getEventRealTimeStats);

/**
 * @route   GET /api/v1/analytics/events/:eventId/traffic-sources
 * @desc    Get traffic sources for an event
 * @access  Private (Organizer only)
 */
router.get('/events/:eventId/traffic-sources', authenticate, getEventTrafficSources);

/**
 * @route   GET /api/v1/analytics/events/:eventId/trends
 * @desc    Get trend data for a specific metric
 * @access  Private (Organizer only)
 */
router.get('/events/:eventId/trends', authenticate, getEventTrendsData);

/**
 * @route   GET /api/v1/analytics/events/:eventId/export
 * @desc    Export analytics data (CSV or JSON)
 * @access  Private (Organizer only)
 */
router.get('/events/:eventId/export', authenticate, exportEventAnalytics);

export default router;


