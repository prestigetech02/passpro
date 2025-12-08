import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export interface Contact {
  id: string;
  user_id: string;
  hashed_phone_number: string;
  contact_name?: string;
  is_matched: boolean;
  matched_user_id?: string;
  synced_at: Date;
  last_matched_at?: Date;
}

export interface ContactWithUser extends Contact {
  matched_user?: {
    id: string;
    name: string;
    avatar?: string;
    phone?: string;
  };
}

export class ContactModel {
  /**
   * Hash a phone number for privacy
   */
  static hashPhoneNumber(phoneNumber: string): string {
    // Normalize phone number (remove spaces, dashes, etc.)
    const normalized = phoneNumber.replace(/[\s\-\(\)]/g, '');
    // Hash using SHA-256
    return crypto.createHash('sha256').update(normalized).digest('hex');
  }

  /**
   * Create a new contact entry
   */
  static async create(
    userId: string,
    hashedPhoneNumber: string,
    contactName?: string
  ): Promise<Contact> {
    const id = uuidv4();
    await pool.execute(
      `INSERT INTO user_contacts (id, user_id, hashed_phone_number, contact_name)
       VALUES (?, ?, ?, ?)`,
      [id, userId, hashedPhoneNumber, contactName || null]
    );
    return this.findById(id) as Promise<Contact>;
  }

  /**
   * Find contact by ID
   */
  static async findById(id: string): Promise<Contact | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM user_contacts WHERE id = ?`,
      [id]
    );
    const contacts = rows as Contact[];
    return contacts.length > 0 ? contacts[0] : null;
  }

  /**
   * Find contact by user ID and hashed phone number
   */
  static async findByUserAndPhone(
    userId: string,
    hashedPhoneNumber: string
  ): Promise<Contact | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM user_contacts 
       WHERE user_id = ? AND hashed_phone_number = ?`,
      [userId, hashedPhoneNumber]
    );
    const contacts = rows as Contact[];
    return contacts.length > 0 ? contacts[0] : null;
  }

  /**
   * Get all contacts for a user
   */
  static async findByUserId(userId: string): Promise<Contact[]> {
    const [rows] = await pool.execute(
      `SELECT * FROM user_contacts WHERE user_id = ? ORDER BY synced_at DESC`,
      [userId]
    );
    return rows as Contact[];
  }

  /**
   * Get matched contacts for a user (contacts that are registered users)
   */
  static async findMatchedContacts(userId: string): Promise<ContactWithUser[]> {
    const [rows] = await pool.execute(
      `SELECT 
        uc.*,
        u.id as matched_user_id,
        u.name as matched_user_name,
        u.avatar as matched_user_avatar,
        u.phone as matched_user_phone
       FROM user_contacts uc
       LEFT JOIN users u ON uc.matched_user_id = u.id
       WHERE uc.user_id = ? AND uc.is_matched = TRUE
       ORDER BY uc.last_matched_at DESC`,
      [userId]
    );
    
    const contacts = rows as any[];
    return contacts.map(contact => ({
      id: contact.id,
      user_id: contact.user_id,
      hashed_phone_number: contact.hashed_phone_number,
      contact_name: contact.contact_name,
      is_matched: contact.is_matched,
      matched_user_id: contact.matched_user_id,
      synced_at: contact.synced_at,
      last_matched_at: contact.last_matched_at,
      matched_user: contact.matched_user_id ? {
        id: contact.matched_user_id,
        name: contact.matched_user_name,
        avatar: contact.matched_user_avatar,
        phone: contact.matched_user_phone,
      } : undefined,
    }));
  }

  /**
   * Mark contact as matched with a user
   */
  static async markAsMatched(
    contactId: string,
    matchedUserId: string
  ): Promise<boolean> {
    const [result] = await pool.execute(
      `UPDATE user_contacts 
       SET is_matched = TRUE, matched_user_id = ?, last_matched_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [matchedUserId, contactId]
    );
    return (result as any).affectedRows > 0;
  }

  /**
   * Find user by hashed phone number
   */
  static async findUserByHashedPhone(hashedPhoneNumber: string): Promise<{ id: string; name: string; avatar?: string; phone?: string } | null> {
    // First, we need to get all users and hash their phone numbers to find a match
    // This is not efficient for large databases, but necessary for privacy
    // In production, consider using a separate table with hashed phone numbers indexed
    
    const [rows] = await pool.execute(
      `SELECT id, name, avatar, phone FROM users WHERE phone IS NOT NULL AND phone != ''`
    );
    
    const users = rows as any[];
    for (const user of users) {
      const userHashedPhone = this.hashPhoneNumber(user.phone);
      if (userHashedPhone === hashedPhoneNumber) {
        return {
          id: user.id,
          name: user.name,
          avatar: user.avatar,
          phone: user.phone,
        };
      }
    }
    
    return null;
  }

  /**
   * Batch create contacts
   */
  static async batchCreate(
    userId: string,
    contacts: Array<{ hashedPhoneNumber: string; contactName?: string }>
  ): Promise<Contact[]> {
    const createdContacts: Contact[] = [];
    
    for (const contact of contacts) {
      // Check if contact already exists
      const existing = await this.findByUserAndPhone(userId, contact.hashedPhoneNumber);
      if (!existing) {
        const newContact = await this.create(userId, contact.hashedPhoneNumber, contact.contactName);
        createdContacts.push(newContact);
      } else {
        createdContacts.push(existing);
      }
    }
    
    return createdContacts;
  }

  /**
   * Delete contact
   */
  static async delete(contactId: string): Promise<boolean> {
    const [result] = await pool.execute(
      `DELETE FROM user_contacts WHERE id = ?`,
      [contactId]
    );
    return (result as any).affectedRows > 0;
  }

  /**
   * Delete all contacts for a user
   */
  static async deleteByUserId(userId: string): Promise<boolean> {
    const [result] = await pool.execute(
      `DELETE FROM user_contacts WHERE user_id = ?`,
      [userId]
    );
    return (result as any).affectedRows > 0;
  }
}

