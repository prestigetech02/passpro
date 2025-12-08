import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface Message {
  id: string;
  chat_room_id: string;
  user_id: string;
  content: string;
  type: 'text' | 'image' | 'file';
  file_url: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateMessageData {
  chat_room_id: string;
  user_id: string;
  content: string;
  type?: 'text' | 'image' | 'file';
  file_url?: string | null;
}

export class MessageModel {
  static async create(data: CreateMessageData): Promise<Message> {
    const id = uuidv4();
    const type = data.type || 'text';
    
    await pool.execute(
      `INSERT INTO messages (id, chat_room_id, user_id, content, type, file_url) VALUES (?, ?, ?, ?, ?, ?)`,
      [id, data.chat_room_id, data.user_id, data.content, type, data.file_url || null]
    );
    
    return this.findById(id) as Promise<Message>;
  }

  static async findById(id: string): Promise<Message | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM messages WHERE id = ?`,
      [id]
    );
    const messages = rows as Message[];
    return messages.length > 0 ? this.mapRow(messages[0]) : null;
  }

  static async findByChatRoomId(chatRoomId: string, limit: number = 50, offset: number = 0): Promise<Message[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM messages WHERE chat_room_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [chatRoomId, limit, offset]
    );
    const messages = rows as Message[];
    return messages.map(m => this.mapRow(m)).reverse(); // Reverse to get chronological order
  }

  static async findLatestByChatRoomId(chatRoomId: string, limit: number = 20): Promise<Message[]> {
    return this.findByChatRoomId(chatRoomId, limit, 0);
  }

  static async countByChatRoomId(chatRoomId: string): Promise<number> {
    const [rows] = await pool.execute(
      `SELECT COUNT(*) as count FROM messages WHERE chat_room_id = ?`,
      [chatRoomId]
    );
    const result = rows as any[];
    return result[0]?.count || 0;
  }

  static async delete(id: string): Promise<boolean> {
    const [result] = await pool.execute(
      `DELETE FROM messages WHERE id = ?`,
      [id]
    );
    return (result as any).affectedRows > 0;
  }

  private static mapRow(row: any): Message {
    return {
      ...row,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

