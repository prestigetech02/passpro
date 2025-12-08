import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface ChatRoomMember {
  id: string;
  chat_room_id: string;
  user_id: string;
  joined_at: Date;
}

export class ChatRoomMemberModel {
  static async create(chatRoomId: string, userId: string): Promise<ChatRoomMember> {
    const id = uuidv4();
    await pool.execute(
      `INSERT INTO chat_room_members (id, chat_room_id, user_id) VALUES (?, ?, ?)`,
      [id, chatRoomId, userId]
    );
    return this.findById(id) as Promise<ChatRoomMember>;
  }

  static async findById(id: string): Promise<ChatRoomMember | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM chat_room_members WHERE id = ?`,
      [id]
    );
    const members = rows as ChatRoomMember[];
    return members.length > 0 ? members[0] : null;
  }

  static async findByChatRoomAndUser(chatRoomId: string, userId: string): Promise<ChatRoomMember | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM chat_room_members WHERE chat_room_id = ? AND user_id = ?`,
      [chatRoomId, userId]
    );
    const members = rows as ChatRoomMember[];
    return members.length > 0 ? members[0] : null;
  }

  static async findByChatRoomId(chatRoomId: string): Promise<ChatRoomMember[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM chat_room_members WHERE chat_room_id = ? ORDER BY joined_at DESC`,
      [chatRoomId]
    );
    return rows as ChatRoomMember[];
  }

  static async findByUserId(userId: string): Promise<ChatRoomMember[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM chat_room_members WHERE user_id = ? ORDER BY joined_at DESC`,
      [userId]
    );
    return rows as ChatRoomMember[];
  }

  static async delete(chatRoomId: string, userId: string): Promise<boolean> {
    const [result] = await pool.execute(
      `DELETE FROM chat_room_members WHERE chat_room_id = ? AND user_id = ?`,
      [chatRoomId, userId]
    );
    return (result as any).affectedRows > 0;
  }

  static async countByChatRoomId(chatRoomId: string): Promise<number> {
    const [rows] = await pool.execute(
      `SELECT COUNT(*) as count FROM chat_room_members WHERE chat_room_id = ?`,
      [chatRoomId]
    );
    const result = rows as any[];
    return result[0]?.count || 0;
  }

  static async isMember(chatRoomId: string, userId: string): Promise<boolean> {
    const member = await this.findByChatRoomAndUser(chatRoomId, userId);
    return member !== null;
  }
}

