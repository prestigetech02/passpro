import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export interface Otp {
  id: string;
  email: string;
  code: string;
  purpose: 'forgot-password' | 'verify-email';
  expires_at: Date;
  verified: boolean;
  created_at: Date;
}

export interface CreateOtpData {
  email: string;
  purpose: 'forgot-password' | 'verify-email';
}

export class OtpModel {
  /**
   * Generate a 6-digit OTP code
   */
  private static generateOtpCode(): string {
    return crypto.randomInt(100000, 999999).toString();
  }

  /**
   * Create a new OTP
   */
  static async create(data: CreateOtpData): Promise<Otp> {
    const id = uuidv4();
    const code = this.generateOtpCode();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    // Invalidate any existing OTPs for this email and purpose
    await pool.execute(
      `UPDATE otps SET verified = true WHERE email = ? AND purpose = ? AND verified = false`,
      [data.email, data.purpose]
    );

    // Create new OTP
    await pool.execute(
      `INSERT INTO otps (id, email, code, purpose, expires_at, verified)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, data.email, code, data.purpose, expiresAt, false]
    );

    return this.findById(id) as Promise<Otp>;
  }

  /**
   * Find OTP by ID
   */
  static async findById(id: string): Promise<Otp | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM otps WHERE id = ?`,
      [id]
    );

    const results = rows as Otp[];
    return results.length > 0 ? results[0] : null;
  }

  /**
   * Find active OTP by email and purpose
   */
  static async findActiveOtp(
    email: string,
    purpose: 'forgot-password' | 'verify-email'
  ): Promise<Otp | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM otps 
       WHERE email = ? AND purpose = ? AND verified = false AND expires_at > NOW()
       ORDER BY created_at DESC
       LIMIT 1`,
      [email, purpose]
    );

    const results = rows as Otp[];
    return results.length > 0 ? results[0] : null;
  }

  /**
   * Get the most recent OTP (including verified ones) for cooldown check
   */
  static async getLastOtp(
    email: string,
    purpose: 'forgot-password' | 'verify-email'
  ): Promise<Otp | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM otps 
       WHERE email = ? AND purpose = ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [email, purpose]
    );

    const results = rows as Otp[];
    return results.length > 0 ? results[0] : null;
  }

  /**
   * Check if enough time has passed since last OTP (cooldown period)
   * Returns remaining cooldown time in seconds, or 0 if cooldown has passed
   */
  static async getCooldownRemaining(
    email: string,
    purpose: 'forgot-password' | 'verify-email',
    cooldownSeconds: number = 60
  ): Promise<number> {
    const lastOtp = await this.getLastOtp(email, purpose);
    
    if (!lastOtp) {
      return 0; // No previous OTP, can send immediately
    }

    const now = new Date();
    const lastOtpTime = new Date(lastOtp.created_at);
    const timeSinceLastOtp = Math.floor((now.getTime() - lastOtpTime.getTime()) / 1000);
    const remaining = cooldownSeconds - timeSinceLastOtp;

    return remaining > 0 ? remaining : 0;
  }

  /**
   * Verify OTP code
   */
  static async verifyOtp(
    email: string,
    code: string,
    purpose: 'forgot-password' | 'verify-email'
  ): Promise<boolean> {
    const otp = await this.findActiveOtp(email, purpose);

    if (!otp) {
      return false;
    }

    if (otp.code !== code) {
      return false;
    }

    // Mark OTP as verified
    await pool.execute(
      `UPDATE otps SET verified = true WHERE id = ?`,
      [otp.id]
    );

    return true;
  }

  /**
   * Delete expired OTPs (cleanup)
   */
  static async deleteExpired(): Promise<void> {
    await pool.execute(
      `DELETE FROM otps WHERE expires_at < NOW() OR verified = true`
    );
  }
}

