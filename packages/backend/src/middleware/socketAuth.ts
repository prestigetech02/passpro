import jwt from 'jsonwebtoken';
import { config } from '../config';
import { Socket } from 'socket.io';

export interface AuthenticatedSocket extends Socket {
  userId?: string;
  userEmail?: string;
  userRole?: string;
}

export const authenticateSocket = (socket: AuthenticatedSocket, next: any) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];

    if (!token) {
      return next(new Error('Authentication error: No token provided'));
    }

    const decoded = jwt.verify(token, config.jwt.secret) as any;
    socket.userId = decoded.id;
    socket.userEmail = decoded.email;
    socket.userRole = decoded.role;

    next();
  } catch (error) {
    next(new Error('Authentication error: Invalid token'));
  }
};

