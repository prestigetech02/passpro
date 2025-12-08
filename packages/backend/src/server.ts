import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { initializeFCM } from './services/fcmService';
import authRoutes from './routes/authRoutes';
import eventRoutes from './routes/eventRoutes';
import ticketRoutes from './routes/ticketRoutes';
import categoryRoutes from './routes/categoryRoutes';
import paymentRoutes from './routes/paymentRoutes';
import profileRoutes from './routes/profileRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import userRoutes from './routes/userRoutes';
import organizerRoutes from './routes/organizerRoutes';
import bookingRoutes from './routes/bookingRoutes';
import notificationRoutes from './routes/notificationRoutes';
import bookmarkRoutes from './routes/bookmarkRoutes';
import communityRoutes from './routes/communityRoutes';
import messageRoutes from './routes/messageRoutes';
import followRoutes from './routes/followRoutes';
import contactRoutes from './routes/contactRoutes';
import pointsRoutes from './routes/pointsRoutes';
import promotionPlanRoutes from './routes/promotionPlanRoutes';
import subscriptionPlanRoutes from './routes/subscriptionPlanRoutes';
import adminNotificationRoutes from './routes/adminNotificationRoutes';
import adminPaymentRoutes from './routes/adminPaymentRoutes';
import adminAnalyticsRoutes from './routes/adminAnalyticsRoutes';
import adminBookingRoutes from './routes/adminBookingRoutes';
import adminPointsRoutes from './routes/adminPointsRoutes';
import adminSettingsRoutes from './routes/adminSettingsRoutes';
import analyticsRoutes from './routes/analyticsRoutes';
import smsRoutes from './routes/smsRoutes';
import airtimeDataRoutes from './routes/airtimeDataRoutes';
import supportTicketRoutes from './routes/supportTicketRoutes';
import walletRoutes from './routes/walletRoutes';
import settingsRoutes from './routes/settingsRoutes';
import verifierRoutes from './routes/verifierRoutes';
import { authenticateSocket, AuthenticatedSocket } from './middleware/socketAuth';

// Load environment variables
dotenv.config();

// Initialize FCM
initializeFCM();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.SOCKET_CORS_ORIGIN?.split(',') || '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Socket.io authentication middleware
io.use(authenticateSocket);

const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`📥 ${req.method} ${req.url} from ${req.ip}`);
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/events', eventRoutes);
app.use('/api/v1/tickets', ticketRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/profile', profileRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/organizers', organizerRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/bookmarks', bookmarkRoutes);
app.use('/api/v1/communities', communityRoutes);
app.use('/api/v1/messages', messageRoutes);
app.use('/api/v1/follows', followRoutes);
app.use('/api/v1/contacts', contactRoutes);
app.use('/api/v1/points', pointsRoutes);
app.use('/api/v1/promotion-plans', promotionPlanRoutes);
app.use('/api/v1/subscription-plans', subscriptionPlanRoutes);
app.use('/api/v1/admin/notifications', adminNotificationRoutes);
app.use('/api/v1/admin/payments', adminPaymentRoutes);
app.use('/api/v1/admin/analytics', adminAnalyticsRoutes);
app.use('/api/v1/admin/settings', adminSettingsRoutes);
app.use('/api/v1/admin/bookings', adminBookingRoutes);
app.use('/api/v1/admin/points', adminPointsRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/sms', smsRoutes);
app.use('/api/v1/airtime-data', airtimeDataRoutes);
app.use('/api/v1/support-tickets', supportTicketRoutes);
app.use('/api/v1/wallet', walletRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/verifier', verifierRoutes);
// app.use('/api/v1/chat', chatRoutes);
// app.use('/api/v1/verification', verificationRoutes);

// Socket.io connection handling
io.on('connection', async (socket: AuthenticatedSocket) => {
  const userId = socket.userId;
  console.log(`User connected: ${socket.id} (User ID: ${userId})`);

  // Join user's personal room for notifications
  if (userId) {
    socket.join(`user:${userId}`);
    console.log(`User ${userId} joined personal room: user:${userId}`);
  }

  // Join admin room for dashboard updates
  socket.on('join:admin', () => {
    if (socket.userRole === 'admin') {
      socket.join('admin');
      console.log(`User ${socket.id} joined admin room`);
    }
  });

  // Leave admin room
  socket.on('leave:admin', () => {
    socket.leave('admin');
    console.log(`User ${socket.id} left admin room`);
  });

  // Chat room events
  socket.on('chat:join', async (data: { chatRoomId: string }) => {
    try {
      const { chatRoomId } = data;
      if (!chatRoomId || !userId) return;

      // Verify user is a member of the chat room
      const { ChatRoomMemberModel } = await import('./models/ChatRoomMember');
      const isMember = await ChatRoomMemberModel.isMember(chatRoomId, userId);
      
      if (!isMember) {
        socket.emit('chat:error', { message: 'You must be a member of this community to join the chat' });
        return;
      }

      // Join the chat room
      socket.join(`chat:${chatRoomId}`);
      console.log(`User ${userId} joined chat room: ${chatRoomId}`);

      // Notify others in the room (optional - user joined notification)
      socket.to(`chat:${chatRoomId}`).emit('chat:user-joined', {
        userId,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error joining chat room:', error);
      socket.emit('chat:error', { message: 'Failed to join chat room' });
    }
  });

  socket.on('chat:leave', (data: { chatRoomId: string }) => {
    const { chatRoomId } = data;
    if (chatRoomId) {
      socket.leave(`chat:${chatRoomId}`);
      console.log(`User ${userId} left chat room: ${chatRoomId}`);
      
      // Notify others in the room
      socket.to(`chat:${chatRoomId}`).emit('chat:user-left', {
        userId,
        timestamp: new Date().toISOString(),
      });
    }
  });

  socket.on('chat:message', async (data: { chatRoomId: string; content: string; type?: string }) => {
    try {
      const { chatRoomId, content, type } = data;
      if (!chatRoomId || !content || !userId) return;

      // Verify user is a member
      const { ChatRoomMemberModel } = await import('./models/ChatRoomMember');
      const isMember = await ChatRoomMemberModel.isMember(chatRoomId, userId);
      
      if (!isMember) {
        socket.emit('chat:error', { message: 'You must be a member to send messages' });
        return;
      }

      // Save message to database
      const { MessageModel } = await import('./models/Message');
      const message = await MessageModel.create({
        chat_room_id: chatRoomId,
        user_id: userId,
        content: content.trim(),
        type: (type as any) || 'text',
      });

      // Get user details
      const { UserModel } = await import('./models/User');
      const user = await UserModel.findById(userId);

      // Broadcast message to all users in the chat room
      const messageData = {
        id: message.id,
        chatRoomId: message.chat_room_id,
        userId: message.user_id,
        userName: user?.name || 'Unknown',
        userAvatar: user?.avatar || null,
        content: message.content,
        type: message.type,
        fileUrl: message.file_url,
        timestamp: message.created_at.toISOString(),
      };

      io.to(`chat:${chatRoomId}`).emit('chat:message', messageData);
      console.log(`Message sent in chat room ${chatRoomId} by user ${userId}`);

      // Track chat message in analytics if event_id is available
      if (message.chat_room_id) {
        const { ChatRoomModel } = await import('./models/ChatRoom');
        const chatRoom = await ChatRoomModel.findById(message.chat_room_id);
        if (chatRoom?.event_id) {
          const { trackChatMessage } = await import('./services/analyticsService');
          trackChatMessage(chatRoom.event_id, userId).catch((err) =>
            console.error('Error tracking chat message:', err)
          );
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('chat:error', { message: 'Failed to send message' });
    }
  });

  socket.on('chat:typing', (data: { chatRoomId: string; isTyping: boolean }) => {
    const { chatRoomId, isTyping } = data;
    if (!chatRoomId || !userId) return;

    // Get user details
    import('./models/User').then(({ UserModel }) => {
      UserModel.findById(userId).then((user) => {
        socket.to(`chat:${chatRoomId}`).emit('chat:typing', {
          userId,
          userName: user?.name || 'Unknown',
          isTyping,
          timestamp: new Date().toISOString(),
        });
      });
    });
  });

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id} (User ID: ${userId})`);
  });
});

// Helper function to emit dashboard updates to admin clients
export const emitDashboardUpdate = (event: string, data: any) => {
  io.to('admin').emit(`dashboard:${event}`, {
    timestamp: new Date().toISOString(),
    data,
  });
};

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Socket.io server ready`);
  console.log(`🌐 Server accessible at http://0.0.0.0:${PORT} and http://localhost:${PORT}`);
});

export { app, io };

