import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const decoded = jwt.verify(token, config.jwt.secret) as any;
    
    // Check if user is active
    const { UserModel } = await import('../models/User');
    const user = await UserModel.findById(decoded.id);
    
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }
    
    // Check if user is active (default to true if is_active is null/undefined for backward compatibility)
    if (user.is_active === false) {
      return res.status(403).json({ message: 'Account is disabled' });
    }
    
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    next();
  };
};

/**
 * Optional authentication middleware
 * Sets req.user if token is present and valid, but doesn't fail if token is missing
 */
export const optionalAuthenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      // No token provided, continue without setting req.user
      return next();
    }

    const decoded = jwt.verify(token, config.jwt.secret) as any;
    
    // Check if user is active
    const { UserModel } = await import('../models/User');
    const user = await UserModel.findById(decoded.id);
    
    if (!user) {
      // User not found, continue without setting req.user
      return next();
    }
    
    // Check if user is active (default to true if is_active is null/undefined for backward compatibility)
    if (user.is_active === false) {
      // User is disabled, continue without setting req.user
      return next();
    }
    
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (error) {
    // Invalid token, continue without setting req.user
    next();
  }
};

