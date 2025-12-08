import { Router, Request, Response, NextFunction } from 'express';
import { getTopOrganizers, getOrganizerById } from '../controllers/organizerController';
import { authenticate, AuthRequest } from '../middleware/auth';
import jwt from 'jsonwebtoken';
import { config } from '../config';

const router = Router();

// Optional authentication middleware - tries to authenticate but doesn't fail if no token
const optionalAuth = (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (token) {
      try {
        const decoded = jwt.verify(token, config.jwt.secret) as any;
        (req as AuthRequest).user = {
          id: decoded.id,
          email: decoded.email,
          role: decoded.role,
        };
      } catch (error) {
        // Invalid token, but continue without user info
      }
    }
    next();
  } catch (error) {
    next();
  }
};

/**
 * @route   GET /api/v1/organizers/top
 * @desc    Get top organizers (by event count and ticket sales)
 * @access  Public
 */
router.get('/top', getTopOrganizers);

/**
 * @route   GET /api/v1/organizers/:id
 * @desc    Get organizer by ID with details and events
 * @access  Public (but can include follow status if authenticated)
 */
router.get('/:id', optionalAuth, getOrganizerById);

export default router;

