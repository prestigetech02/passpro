import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface Follow {
  id: string;
  follower_id: string;
  following_id: string;
  type: 'organizer' | 'attendee';
  created_at: Date;
}

export class FollowModel {
  static async create(followerId: string, followingId: string, type: 'organizer' | 'attendee' = 'organizer'): Promise<Follow> {
    const id = uuidv4();
    await pool.execute(
      `INSERT INTO follows (id, follower_id, following_id, type) VALUES (?, ?, ?, ?)`,
      [id, followerId, followingId, type]
    );
    return this.findById(id) as Promise<Follow>;
  }

  static async findById(id: string): Promise<Follow | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM follows WHERE id = ?`,
      [id]
    );
    const follows = rows as Follow[];
    return follows.length > 0 ? follows[0] : null;
  }

  static async findByFollowerAndFollowing(followerId: string, followingId: string): Promise<Follow | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM follows WHERE follower_id = ? AND following_id = ?`,
      [followerId, followingId]
    );
    const follows = rows as Follow[];
    return follows.length > 0 ? follows[0] : null;
  }

  static async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const follow = await this.findByFollowerAndFollowing(followerId, followingId);
    return follow !== null;
  }

  static async delete(followerId: string, followingId: string): Promise<boolean> {
    const [result] = await pool.execute(
      `DELETE FROM follows WHERE follower_id = ? AND following_id = ?`,
      [followerId, followingId]
    );
    return (result as any).affectedRows > 0;
  }

  static async countFollowers(followingId: string): Promise<number> {
    const [rows] = await pool.execute(
      `SELECT COUNT(*) as count FROM follows WHERE following_id = ?`,
      [followingId]
    );
    const result = rows as any[];
    return result[0]?.count || 0;
  }

  static async countFollowing(followerId: string): Promise<number> {
    const [rows] = await pool.execute(
      `SELECT COUNT(*) as count FROM follows WHERE follower_id = ?`,
      [followerId]
    );
    const result = rows as any[];
    return result[0]?.count || 0;
  }
}

