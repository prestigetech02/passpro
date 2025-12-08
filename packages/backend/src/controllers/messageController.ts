import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { MessageModel } from '../models/Message';
import { ChatRoomModel } from '../models/ChatRoom';
import { ChatRoomMemberModel } from '../models/ChatRoomMember';

// Get messages for a chat room
export const getMessages = async (req: AuthRequest, res: Response) => {
  try {
    const { chatRoomId } = req.params;
    const userId = req.user?.id;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Check if user is a member of the chat room
    const isMember = await ChatRoomMemberModel.isMember(chatRoomId, userId);
    if (!isMember) {
      return res.status(403).json({ 
        success: false, 
        message: 'You must be a member of this community to view messages' 
      });
    }

    // Get messages with user details
    const messages = await MessageModel.findByChatRoomId(chatRoomId, limit, offset);
    
    // Get user details for each message
    const { UserModel } = await import('../models/User');
    const messagesWithUsers = await Promise.all(
      messages.map(async (msg) => {
        const user = await UserModel.findById(msg.user_id);
        return {
          ...msg,
          user: user ? {
            id: user.id,
            name: user.name,
            avatar: user.avatar,
          } : null,
        };
      })
    );

    res.json({ 
      success: true, 
      data: messagesWithUsers,
      count: messagesWithUsers.length
    });
  } catch (error: any) {
    console.error('Get messages error:', error);
    res.status(500).json({ success: false, message: 'Failed to get messages', error: error.message });
  }
};

// Create a new message
export const createMessage = async (req: AuthRequest, res: Response) => {
  try {
    const { chatRoomId } = req.params;
    const { content, type, file_url } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Message content is required' });
    }

    // Check if user is a member of the chat room
    const isMember = await ChatRoomMemberModel.isMember(chatRoomId, userId);
    if (!isMember) {
      return res.status(403).json({ 
        success: false, 
        message: 'You must be a member of this community to send messages' 
      });
    }

    // Create message
    const message = await MessageModel.create({
      chat_room_id: chatRoomId,
      user_id: userId,
      content: content.trim(),
      type: type || 'text',
      file_url: file_url || null,
    });

    // Get user details for the response
    const { UserModel } = await import('../models/User');
    const user = await UserModel.findById(userId);

    res.status(201).json({ 
      success: true, 
      message: 'Message sent successfully',
      data: {
        ...message,
        user: user ? {
          id: user.id,
          name: user.name,
          avatar: user.avatar,
        } : null,
      }
    });
  } catch (error: any) {
    console.error('Create message error:', error);
    res.status(500).json({ success: false, message: 'Failed to send message', error: error.message });
  }
};

// Get chat room ID by event ID
export const getChatRoomByEventId = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Get event details
    const { EventModel } = await import('../models/Event');
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    // Find or create chat room for this event
    const chatRoom = await ChatRoomModel.findOrCreateForEvent(
      eventId,
      event.title,
      event.organizer_id
    );

    // Check if user is a member, and add them if they have a paid ticket
    let isMember = await ChatRoomMemberModel.isMember(chatRoom.id, userId);
    
    if (!isMember) {
      // Check if user has a paid ticket for this event
      const { TicketPurchaseModel } = await import('../models/TicketPurchase');
      const purchases = await TicketPurchaseModel.findByUserIdAndEventId(userId, eventId);
      const hasPaidTicket = purchases.some(p => p.status === 'paid');
      
      if (hasPaidTicket) {
        // Automatically add user to chat room
        await ChatRoomMemberModel.create(chatRoom.id, userId);
        isMember = true;
      }
    }

    res.json({ 
      success: true, 
      data: {
        chatRoomId: chatRoom.id,
        eventId: chatRoom.event_id,
        name: chatRoom.name,
        isMember,
      }
    });
  } catch (error: any) {
    console.error('Get chat room error:', error);
    res.status(500).json({ success: false, message: 'Failed to get chat room', error: error.message });
  }
};

