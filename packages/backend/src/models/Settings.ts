import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface Setting {
  id: string;
  key: string;
  value: string;
  description?: string;
  type: 'string' | 'number' | 'boolean' | 'json';
  category?: string;
  created_at: Date;
  updated_at: Date;
}

export interface UpdateSettingData {
  value: string;
  description?: string;
}

export class SettingsModel {
  /**
   * Get setting by key
   */
  static async findByKey(key: string): Promise<Setting | null> {
    const [rows] = await pool.execute(
      `SELECT * FROM settings WHERE \`key\` = ?`,
      [key]
    );
    const settings = rows as Setting[];
    return settings.length > 0 ? settings[0] : null;
  }

  /**
   * Get all settings, optionally filtered by category
   */
  static async findAll(category?: string): Promise<Setting[]> {
    let query = 'SELECT * FROM settings';
    const values: any[] = [];

    if (category) {
      query += ' WHERE category = ?';
      values.push(category);
    }

    query += ' ORDER BY category, `key`';

    const [rows] = await pool.execute(query, values);
    return rows as Setting[];
  }

  /**
   * Create a new setting
   */
  static async create(data: {
    key: string;
    value: string;
    description?: string;
    type: 'string' | 'number' | 'boolean' | 'json';
    category?: string;
  }): Promise<Setting> {
    const id = uuidv4();
    await pool.execute(
      `INSERT INTO settings (id, \`key\`, value, description, type, category)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.key,
        data.value,
        data.description || null,
        data.type,
        data.category || null,
      ]
    );
    return this.findByKey(data.key) as Promise<Setting>;
  }

  /**
   * Update setting by key
   */
  static async updateByKey(
    key: string,
    data: UpdateSettingData
  ): Promise<Setting | null> {
    const updateFields: string[] = [];
    const values: any[] = [];

    if (data.value !== undefined) {
      updateFields.push('value = ?');
      values.push(data.value);
    }

    if (data.description !== undefined) {
      updateFields.push('description = ?');
      values.push(data.description);
    }

    if (updateFields.length === 0) {
      return this.findByKey(key);
    }

    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(key);

    await pool.execute(
      `UPDATE settings SET ${updateFields.join(', ')} WHERE \`key\` = ?`,
      values
    );

    return this.findByKey(key);
  }

  /**
   * Get setting value as typed value
   */
  static async getValue<T = string>(
    key: string,
    defaultValue?: T
  ): Promise<T> {
    const setting = await this.findByKey(key);
    if (!setting) {
      if (defaultValue !== undefined) {
        return defaultValue;
      }
      throw new Error(`Setting with key "${key}" not found`);
    }

    switch (setting.type) {
      case 'boolean':
        return (setting.value === 'true' || setting.value === '1') as T;
      case 'number':
        return parseFloat(setting.value) as T;
      case 'json':
        return JSON.parse(setting.value) as T;
      default:
        return setting.value as T;
    }
  }

  /**
   * Set setting value (creates if doesn't exist)
   */
  static async setValue(
    key: string,
    value: string | number | boolean | object,
    options?: {
      description?: string;
      type?: 'string' | 'number' | 'boolean' | 'json';
      category?: string;
    }
  ): Promise<Setting> {
    let stringValue: string;
    let type: 'string' | 'number' | 'boolean' | 'json' = options?.type || 'string';

    if (typeof value === 'boolean') {
      stringValue = value ? 'true' : 'false';
      type = 'boolean';
    } else if (typeof value === 'number') {
      stringValue = value.toString();
      type = 'number';
    } else if (typeof value === 'object') {
      stringValue = JSON.stringify(value);
      type = 'json';
    } else {
      stringValue = value;
    }

    const existing = await this.findByKey(key);
    if (existing) {
      await this.updateByKey(key, { value: stringValue });
      return this.findByKey(key) as Promise<Setting>;
    } else {
      return this.create({
        key,
        value: stringValue,
        description: options?.description,
        type,
        category: options?.category,
      });
    }
  }
}

