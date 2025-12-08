import pool from '../config/database';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

export interface User {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  role: 'attendee' | 'organizer' | 'admin';
  avatar?: string;
  fcm_token?: string;
  email_verified: boolean;
  two_factor_enabled?: boolean;
  two_factor_secret?: string;
  phone?: string;
  street?: string;
  town?: string;
  country?: string;
  state?: string;
  interests?: string[];
  login_alerts_enabled?: boolean;
  location_latitude?: number;
  location_longitude?: number;
  location_updated_at?: Date;
  location_sharing_enabled?: boolean;
  contacts_sync_enabled?: boolean;
  is_active?: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserData {
  email: string;
  password: string;
  name: string;
  role?: 'attendee' | 'organizer' | 'admin';
}

export interface UpdateUserData {
  name?: string;
  avatar?: string;
  fcm_token?: string;
  email_verified?: boolean;
  two_factor_enabled?: boolean;
  two_factor_secret?: string;
  phone?: string;
  street?: string;
  town?: string;
  country?: string;
  state?: string;
  interests?: string[];
  login_alerts_enabled?: boolean;
  location_latitude?: number;
  location_longitude?: number;
  location_sharing_enabled?: boolean;
  contacts_sync_enabled?: boolean;
  is_active?: boolean;
}

export class UserModel {
  /**
   * Create a new user
   */
  static async create(data: CreateUserData): Promise<User> {
    const id = uuidv4();
    const passwordHash = await bcrypt.hash(data.password, 10);
    const role = data.role || 'attendee';

    const [result] = await pool.execute(
      `INSERT INTO users (id, email, password_hash, name, role, email_verified)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, data.email, passwordHash, data.name, role, false]
    );

    return this.findById(id) as Promise<User>;
  }

  /**
   * Find user by ID
   */
  static async findById(id: string): Promise<User | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE id = ?',
      [id]
    );

    const users = rows as any[];
    if (users.length === 0) return null;
    
    const user = users[0];
    // Parse JSON fields
    if (user.interests && typeof user.interests === 'string') {
      try {
        user.interests = JSON.parse(user.interests);
      } catch {
        user.interests = [];
      }
    }
    
    return user as User;
  }

  /**
   * Find user by email
   */
  static async findByEmail(email: string): Promise<User | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    const users = rows as any[];
    if (users.length === 0) return null;
    
    const user = users[0];
    // Parse JSON fields
    if (user.interests && typeof user.interests === 'string') {
      try {
        user.interests = JSON.parse(user.interests);
      } catch {
        user.interests = [];
      }
    }
    
    return user as User;
  }

  /**
   * Update user
   */
  static async update(id: string, data: UpdateUserData): Promise<User | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      values.push(data.name);
    }
    if (data.avatar !== undefined) {
      updates.push('avatar = ?');
      values.push(data.avatar);
    }
    if (data.fcm_token !== undefined) {
      updates.push('fcm_token = ?');
      values.push(data.fcm_token);
    }
    if (data.email_verified !== undefined) {
      updates.push('email_verified = ?');
      values.push(data.email_verified);
    }
    if (data.two_factor_enabled !== undefined) {
      updates.push('two_factor_enabled = ?');
      values.push(data.two_factor_enabled);
    }
    if (data.two_factor_secret !== undefined) {
      updates.push('two_factor_secret = ?');
      values.push(data.two_factor_secret);
    }
    if (data.phone !== undefined) {
      updates.push('phone = ?');
      values.push(data.phone);
    }
    if (data.street !== undefined) {
      updates.push('street = ?');
      values.push(data.street);
    }
    if (data.town !== undefined) {
      updates.push('town = ?');
      values.push(data.town);
    }
    if (data.country !== undefined) {
      updates.push('country = ?');
      values.push(data.country);
    }
    if (data.state !== undefined) {
      updates.push('state = ?');
      values.push(data.state);
    }
    if (data.interests !== undefined) {
      updates.push('interests = ?');
      values.push(JSON.stringify(data.interests));
    }
    if (data.login_alerts_enabled !== undefined) {
      updates.push('login_alerts_enabled = ?');
      values.push(data.login_alerts_enabled);
    }
    if (data.location_latitude !== undefined) {
      updates.push('location_latitude = ?');
      values.push(data.location_latitude);
    }
    if (data.location_longitude !== undefined) {
      updates.push('location_longitude = ?');
      values.push(data.location_longitude);
    }
    if (data.location_sharing_enabled !== undefined) {
      updates.push('location_sharing_enabled = ?');
      values.push(data.location_sharing_enabled);
    }
    if (data.contacts_sync_enabled !== undefined) {
      updates.push('contacts_sync_enabled = ?');
      values.push(data.contacts_sync_enabled);
    }
    if (data.is_active !== undefined) {
      updates.push('is_active = ?');
      values.push(data.is_active);
    }
    // Update location_updated_at when location is updated
    if (data.location_latitude !== undefined || data.location_longitude !== undefined) {
      updates.push('location_updated_at = CURRENT_TIMESTAMP');
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    await pool.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  /**
   * Verify password
   */
  static async verifyPassword(user: User, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.password_hash);
  }

  /**
   * Update password
   */
  static async updatePassword(id: string, newPassword: string): Promise<void> {
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await pool.execute(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [passwordHash, id]
    );
  }

  /**
   * Check if email exists
   */
  static async emailExists(email: string): Promise<boolean> {
    const user = await this.findByEmail(email);
    return user !== null;
  }
}

