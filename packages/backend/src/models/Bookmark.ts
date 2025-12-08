import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface Bookmark {
  id: string;
  user_id: string;
  event_id: string;
  created_at: Date;
  updated_at: Date;
}

export class BookmarkModel {
  /**
   * Create a new bookmark
   */
  static async create(userId: string, eventId: string): Promise<Bookmark> {
    const id = uuidv4();
    const [result] = await pool.execute(
      'INSERT INTO event_bookmarks (id, user_id, event_id) VALUES (?, ?, ?)',
      [id, userId, eventId]
    );

    const bookmark = await this.findById(id);
    if (!bookmark) {
      throw new Error('Failed to create bookmark');
    }

    return bookmark;
  }

  /**
   * Find bookmark by ID
   */
  static async findById(id: string): Promise<Bookmark | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM event_bookmarks WHERE id = ?',
      [id]
    ) as [Bookmark[], any];

    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Find bookmark by user and event
   */
  static async findByUserAndEvent(userId: string, eventId: string): Promise<Bookmark | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM event_bookmarks WHERE user_id = ? AND event_id = ?',
      [userId, eventId]
    ) as [Bookmark[], any];

    return rows.length > 0 ? rows[0] : null;
  }

  /**
   * Check if user has bookmarked an event
   */
  static async isBookmarked(userId: string, eventId: string): Promise<boolean> {
    const bookmark = await this.findByUserAndEvent(userId, eventId);
    return bookmark !== null;
  }

  /**
   * Get all bookmarks for a user
   */
  static async findByUserId(userId: string): Promise<Bookmark[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM event_bookmarks WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    ) as [Bookmark[], any];

    return rows;
  }

  /**
   * Get all bookmarks for an event
   */
  static async findByEventId(eventId: string): Promise<Bookmark[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM event_bookmarks WHERE event_id = ? ORDER BY created_at DESC',
      [eventId]
    ) as [Bookmark[], any];

    return rows;
  }

  /**
   * Delete a bookmark
   */
  static async delete(userId: string, eventId: string): Promise<boolean> {
    const [result] = await pool.execute(
      'DELETE FROM event_bookmarks WHERE user_id = ? AND event_id = ?',
      [userId, eventId]
    );

    return (result as any).affectedRows > 0;
  }

  /**
   * Delete bookmark by ID
   */
  static async deleteById(id: string): Promise<boolean> {
    const [result] = await pool.execute(
      'DELETE FROM event_bookmarks WHERE id = ?',
      [id]
    );

    return (result as any).affectedRows > 0;
  }

  /**
   * Get bookmark count for an event
   */
  static async getCountByEventId(eventId: string): Promise<number> {
    const [rows] = await pool.execute(
      'SELECT COUNT(*) as count FROM event_bookmarks WHERE event_id = ?',
      [eventId]
    ) as [{ count: number }[], any];

    return rows.length > 0 ? rows[0].count : 0;
  }
}

