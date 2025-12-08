import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { ChatRoomModel } from '../models/ChatRoom';
import { ChatRoomMemberModel } from '../models/ChatRoomMember';
import { EventModel } from '../models/Event';
import pool from '../config/database';

// Join event community
export const joinCommunity = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Get event details
    const event = await EventModel.findById(eventId);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    // Check if user has a paid ticket for this event
    const { TicketPurchaseModel } = await import('../models/TicketPurchase');
    const purchases = await TicketPurchaseModel.findByUserIdAndEventId(userId, eventId);
    const hasPaidTicket = purchases.some(p => p.status === 'paid');

    if (!hasPaidTicket) {
      return res.status(403).json({ 
        success: false, 
        message: 'You need to purchase a ticket to join the community' 
      });
    }

    // Find or create chat room for this event
    const chatRoom = await ChatRoomModel.findOrCreateForEvent(
      eventId,
      event.title,
      event.organizer_id
    );

    // Check if user is already a member
    const isMember = await ChatRoomMemberModel.isMember(chatRoom.id, userId);
    if (isMember) {
      return res.json({ 
        success: true, 
        message: 'Already a member of this community',
        data: { chatRoomId: chatRoom.id, isMember: true }
      });
    }

    // Add user to chat room
    await ChatRoomMemberModel.create(chatRoom.id, userId);

    // Get updated member count
    const memberCount = await ChatRoomMemberModel.countByChatRoomId(chatRoom.id);

    res.status(201).json({ 
      success: true, 
      message: 'Successfully joined community',
      data: { 
        chatRoomId: chatRoom.id, 
        isMember: true,
        memberCount 
      }
    });
  } catch (error: any) {
    console.error('Join community error:', error);
    res.status(500).json({ success: false, message: 'Failed to join community', error: error.message });
  }
};

// Check if user is a member of event community
export const checkMembership = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Find chat room for this event
    const chatRoom = await ChatRoomModel.findByEventId(eventId);
    if (!chatRoom) {
      return res.json({ 
        success: true, 
        data: { isMember: false, memberCount: 0, hasTicket: false }
      });
    }

    // Check if user is a member
    const isMember = await ChatRoomMemberModel.isMember(chatRoom.id, userId);

    // Get member count
    const memberCount = await ChatRoomMemberModel.countByChatRoomId(chatRoom.id);

    // Check if user has a paid ticket
    const { TicketPurchaseModel } = await import('../models/TicketPurchase');
    const purchases = await TicketPurchaseModel.findByUserIdAndEventId(userId, eventId);
    const hasPaidTicket = purchases.some(p => p.status === 'paid');

    res.json({ 
      success: true, 
      data: { 
        isMember, 
        memberCount,
        hasTicket: hasPaidTicket,
        chatRoomId: chatRoom.id
      }
    });
  } catch (error: any) {
    console.error('Check membership error:', error);
    res.status(500).json({ success: false, message: 'Failed to check membership', error: error.message });
  }
};

// Get community member count
export const getMemberCount = async (req: Request, res: Response) => {
  try {
    const { eventId } = req.params;

    // Find chat room for this event
    const chatRoom = await ChatRoomModel.findByEventId(eventId);
    if (!chatRoom) {
      return res.json({ 
        success: true, 
        data: { memberCount: 0 }
      });
    }

    // Get member count
    const memberCount = await ChatRoomMemberModel.countByChatRoomId(chatRoom.id);

    res.json({ 
      success: true, 
      data: { memberCount }
    });
  } catch (error: any) {
    console.error('Get member count error:', error);
    res.status(500).json({ success: false, message: 'Failed to get member count', error: error.message });
  }
};

// Leave community
export const leaveCommunity = async (req: AuthRequest, res: Response) => {
  try {
    const { eventId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Find chat room for this event
    const chatRoom = await ChatRoomModel.findByEventId(eventId);
    if (!chatRoom) {
      return res.status(404).json({ success: false, message: 'Community not found' });
    }

    // Remove user from chat room
    const deleted = await ChatRoomMemberModel.delete(chatRoom.id, userId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Not a member of this community' });
    }

    // Get updated member count
    const memberCount = await ChatRoomMemberModel.countByChatRoomId(chatRoom.id);

    res.json({ 
      success: true, 
      message: 'Successfully left community',
      data: { 
        isMember: false,
        memberCount 
      }
    });
  } catch (error: any) {
    console.error('Leave community error:', error);
    res.status(500).json({ success: false, message: 'Failed to leave community', error: error.message });
  }
};

// Get user's communities (events they have tickets for OR events they created as organizer)
export const getUserCommunities = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Get events where user has paid tickets
    const { TicketPurchaseModel } = await import('../models/TicketPurchase');
    const purchases = await TicketPurchaseModel.findByUserId(userId);
    const paidPurchases = purchases.filter(p => p.status === 'paid');
    const eventIdsFromTickets = [...new Set(paidPurchases.map(p => p.event_id))];

    // If user is an organizer, also get events they created
    let eventIdsFromOrganizer: string[] = [];
    if (userRole === 'organizer' || userRole === 'admin') {
      const { EventModel } = await import('../models/Event');
      const organizerEvents = await EventModel.findByOrganizer(userId);
      eventIdsFromOrganizer = organizerEvents.map(e => e.id);
    }

    // Combine both sets of event IDs
    const allEventIds = [...new Set([...eventIdsFromTickets, ...eventIdsFromOrganizer])];
    
    if (allEventIds.length === 0) {
      return res.json({
        success: true,
        data: [],
        total: 0,
      });
    }

    // Get chat rooms and event details for these events
    const placeholders = allEventIds.map(() => '?').join(',');
    const query = `
      SELECT 
        cr.id as chat_room_id,
        cr.event_id,
        cr.name as community_name,
        cr.type,
        cr.created_at as community_created_at,
        e.id as event_id,
        e.title as event_title,
        e.cover_image_url as event_image,
        e.start_date as event_start_date,
        e.status as event_status,
        e.organizer_id,
        COUNT(DISTINCT crm.user_id) as member_count,
        (
          SELECT m.content 
          FROM messages m 
          WHERE m.chat_room_id = cr.id 
          ORDER BY m.created_at DESC 
          LIMIT 1
        ) as last_message,
        (
          SELECT m.created_at 
          FROM messages m 
          WHERE m.chat_room_id = cr.id 
          ORDER BY m.created_at DESC 
          LIMIT 1
        ) as last_message_time,
        0 as unread_count,
        CASE 
          WHEN e.organizer_id = ? THEN true 
          ELSE false 
        END as is_organizer
      FROM chat_rooms cr
      INNER JOIN events e ON cr.event_id = e.id
      LEFT JOIN chat_room_members crm ON cr.id = crm.chat_room_id
      WHERE cr.event_id IN (${placeholders})
      GROUP BY cr.id, cr.event_id, cr.name, cr.type, cr.created_at, e.id, e.title, e.cover_image_url, e.start_date, e.status, e.organizer_id
      ORDER BY last_message_time DESC, cr.created_at DESC
    `;

    const values = [userId, ...allEventIds];
    const [rows] = await pool.execute(query, values);
    const communities = rows as any[];

    res.json({
      success: true,
      data: communities,
      total: communities.length,
    });
  } catch (error: any) {
    console.error('Get user communities error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get user communities', 
      error: error.message 
    });
  }
};

// Get chat room members with their locations
export const getChatRoomMembers = async (req: AuthRequest, res: Response) => {
  try {
    const { chatRoomId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Check if user is a member of the chat room
    const isMember = await ChatRoomMemberModel.isMember(chatRoomId, userId);
    if (!isMember) {
      return res.status(403).json({ 
        success: false, 
        message: 'You must be a member to view members' 
      });
    }

    // Get all members of the chat room
    const members = await ChatRoomMemberModel.findByChatRoomId(chatRoomId);
    
    // Get user details for each member
    const { UserModel } = await import('../models/User');
    const membersWithDetails = await Promise.all(
      members.map(async (member) => {
        const user = await UserModel.findById(member.user_id);
        if (!user) return null;
        
        // Build location string from available fields
        let location = '';
        const locationParts: string[] = [];
        if (user.town) locationParts.push(user.town);
        if (user.state) locationParts.push(user.state);
        if (user.country) locationParts.push(user.country);
        location = locationParts.join(', ');
        
        // If no location from address fields, use coordinates if available and sharing is enabled
        if (location.length === 0 && user.location_sharing_enabled && 
            user.location_latitude && user.location_longitude) {
          location = `${user.location_latitude.toFixed(4)}, ${user.location_longitude.toFixed(4)}`;
        }
        
        return {
          id: member.id,
          userId: user.id,
          name: user.name,
          email: user.email,
          avatar: user.avatar || '',
          location: location || 'Location not available',
          joinedAt: member.joined_at,
          locationSharingEnabled: user.location_sharing_enabled || false,
        };
      })
    );

    // Filter out null values
    const validMembers = membersWithDetails.filter(m => m !== null);

    res.json({
      success: true,
      data: {
        members: validMembers,
        count: validMembers.length,
      },
    });
  } catch (error: any) {
    console.error('Get chat room members error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get members', 
      error: error.message 
    });
  }
};

// Get all communities (Admin only)
export const getAllCommunities = async (req: AuthRequest, res: Response) => {
  try {
    const { search, event_id, limit, offset } = req.query;
    
    let query = `
      SELECT 
        cr.id,
        cr.event_id,
        cr.name,
        cr.type,
        cr.created_by,
        cr.created_at,
        cr.updated_at,
        e.title as event_title,
        e.status as event_status,
        e.start_date as event_start_date,
        e.cover_image_url as event_cover_image,
        u.name as organizer_name,
        u.email as organizer_email,
        u.avatar as organizer_avatar,
        COUNT(DISTINCT crm.user_id) as member_count
      FROM chat_rooms cr
      LEFT JOIN events e ON cr.event_id = e.id
      LEFT JOIN users u ON cr.created_by = u.id
      LEFT JOIN chat_room_members crm ON cr.id = crm.chat_room_id
      WHERE 1=1
    `;
    
    const values: any[] = [];
    
    if (search) {
      query += ` AND (cr.name LIKE ? OR e.title LIKE ?)`;
      const searchTerm = `%${search}%`;
      values.push(searchTerm, searchTerm);
    }
    
    if (event_id) {
      query += ` AND cr.event_id = ?`;
      values.push(event_id);
    }
    
    query += ` GROUP BY cr.id, cr.event_id, cr.name, cr.type, cr.created_by, cr.created_at, cr.updated_at, e.title, e.status, e.start_date, e.cover_image_url, u.name, u.email, u.avatar`;
    query += ` ORDER BY cr.created_at DESC`;
    
    if (limit) {
      query += ` LIMIT ?`;
      values.push(parseInt(limit as string));
      if (offset) {
        query += ` OFFSET ?`;
        values.push(parseInt(offset as string));
      }
    }
    
    const [rows] = await pool.execute(query, values);
    const communities = rows as any[];
    
    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(DISTINCT cr.id) as total
      FROM chat_rooms cr
      LEFT JOIN events e ON cr.event_id = e.id
      WHERE 1=1
    `;
    const countValues: any[] = [];
    
    if (search) {
      countQuery += ` AND (cr.name LIKE ? OR e.title LIKE ?)`;
      const searchTerm = `%${search}%`;
      countValues.push(searchTerm, searchTerm);
    }
    
    if (event_id) {
      countQuery += ` AND cr.event_id = ?`;
      countValues.push(event_id);
    }
    
    const [countRows] = await pool.execute(countQuery, countValues);
    const total = (countRows as any[])[0]?.total || 0;
    
    res.json({
      success: true,
      data: communities,
      total,
      count: communities.length,
    });
  } catch (error: any) {
    console.error('Get all communities error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get communities', 
      error: error.message 
    });
  }
};

