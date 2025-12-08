import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface ChatRoom {
  id: string;
  event_id: string;
  name: string;
  type: 'public' | 'private';
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export class ChatRoomModel {
  static async create(data: {
    event_id: string;
    name: string;
    type?: 'public' | 'private';
    created_by: string;
  }): Promise<ChatRoom> {
    const id = uuidv4();
    const type = data.type || 'public';
    await pool.execute(
      `INSERT INTO chat_rooms (id, event_id, name, type, created_by) VALUES (?, ?, ?, ?, ?)`,
      [id, data.event_id, data.name, type, data.created_by]
    );
    return this.findById(id) as Promise<ChatRoom>;
  }

  static async findById(id: string): Promise<ChatRoom | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM chat_rooms WHERE id = ?`,
      [id]
    );
    const rooms = rows as ChatRoom[];
    return rooms.length > 0 ? rooms[0] : null;
  }

  static async findByEventId(eventId: string): Promise<ChatRoom | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM chat_rooms WHERE event_id = ? LIMIT 1`,
      [eventId]
    );
    const rooms = rows as ChatRoom[];
    return rooms.length > 0 ? rooms[0] : null;
  }

  static async findOrCreateForEvent(eventId: string, eventTitle: string, organizerId: string): Promise<ChatRoom> {
    // Try to find existing chat room for this event
    let chatRoom = await this.findByEventId(eventId);
    
    if (!chatRoom) {
      // Create a new chat room for this event
      chatRoom = await this.create({
        event_id: eventId,
        name: `${eventTitle} Community`,
        type: 'public',
        created_by: organizerId,
      });
    }
    
    return chatRoom;
  }
}

