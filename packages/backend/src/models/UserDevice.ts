import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface UserDevice {
  id: string;
  user_id: string;
  device_id: string;
  device_name: string | null;
  device_type: string | null;
  fcm_token: string | null;
  last_login_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserDeviceData {
  user_id: string;
  device_id: string;
  device_name?: string | null;
  device_type?: string | null;
  fcm_token?: string | null;
}

export interface UpdateUserDeviceData {
  device_name?: string | null;
  device_type?: string | null;
  fcm_token?: string | null;
}

export class UserDeviceModel {
  /**
   * Create or update a user device
   */
  static async upsert(data: CreateUserDeviceData): Promise<UserDevice> {
    // Check if device exists
    const existing = await this.findByUserAndDeviceId(data.user_id, data.device_id);
    
    if (existing) {
      // Update existing device
      const updates: string[] = [];
      const values: any[] = [];
      
      if (data.device_name !== undefined) {
        updates.push('device_name = ?');
        values.push(data.device_name);
      }
      if (data.device_type !== undefined) {
        updates.push('device_type = ?');
        values.push(data.device_type);
      }
      if (data.fcm_token !== undefined) {
        updates.push('fcm_token = ?');
        values.push(data.fcm_token);
      }
      
      updates.push('last_login_at = CURRENT_TIMESTAMP');
      values.push(existing.id);
      
      await pool.execute(
        `UPDATE user_devices SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        values
      );
      
      return this.findById(existing.id) as Promise<UserDevice>;
    } else {
      // Create new device
      const id = uuidv4();
      await pool.execute(
        `INSERT INTO user_devices (id, user_id, device_id, device_name, device_type, fcm_token)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          id,
          data.user_id,
          data.device_id,
          data.device_name || null,
          data.device_type || null,
          data.fcm_token || null,
        ]
      );
      
      return this.findById(id) as Promise<UserDevice>;
    }
  }

  /**
   * Find device by ID
   */
  static async findById(id: string): Promise<UserDevice | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM user_devices WHERE id = ?',
      [id]
    );

    const devices = rows as UserDevice[];
    return devices.length > 0 ? this.mapRow(devices[0]) : null;
  }

  /**
   * Find device by user ID and device ID
   */
  static async findByUserAndDeviceId(userId: string, deviceId: string): Promise<UserDevice | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM user_devices WHERE user_id = ? AND device_id = ?',
      [userId, deviceId]
    );

    const devices = rows as UserDevice[];
    return devices.length > 0 ? this.mapRow(devices[0]) : null;
  }

  /**
   * Get all devices for a user
   */
  static async findByUserId(userId: string): Promise<UserDevice[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM user_devices WHERE user_id = ? ORDER BY last_login_at DESC',
      [userId]
    );

    return (rows as UserDevice[]).map(row => this.mapRow(row));
  }

  /**
   * Get all FCM tokens for a user (excluding a specific device)
   */
  static async getFcmTokensForUser(userId: string, excludeDeviceId?: string): Promise<string[]> {
    let query = 'SELECT fcm_token FROM user_devices WHERE user_id = ? AND fcm_token IS NOT NULL';
    const params: any[] = [userId];
    
    if (excludeDeviceId) {
      query += ' AND device_id != ?';
      params.push(excludeDeviceId);
    }
    
    const [rows] = await pool.execute(query, params);
    return (rows as any[]).map(row => row.fcm_token).filter(token => token);
  }

  /**
   * Delete a device
   */
  static async delete(id: string): Promise<boolean> {
    const [result] = await pool.execute(
      'DELETE FROM user_devices WHERE id = ?',
      [id]
    );
    
    return (result as any).affectedRows > 0;
  }

  /**
   * Delete all devices for a user
   */
  static async deleteByUserId(userId: string): Promise<boolean> {
    const [result] = await pool.execute(
      'DELETE FROM user_devices WHERE user_id = ?',
      [userId]
    );
    
    return (result as any).affectedRows > 0;
  }

  /**
   * Map database row to UserDevice object
   */
  private static mapRow(row: any): UserDevice {
    return {
      ...row,
      last_login_at: new Date(row.last_login_at),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

