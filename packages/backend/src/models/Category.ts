import pool from '../config/database';
import { v4 as uuidv4 } from 'uuid';

export interface Category {
  id: string;
  name: string;
  description?: string;
  image_url?: string;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCategoryData {
  name: string;
  description?: string;
  image_url?: string;
  created_by?: string;
}

export interface UpdateCategoryData {
  name?: string;
  description?: string;
  image_url?: string;
}

export class CategoryModel {
  /**
   * Create a new category (Admin only)
   */
  static async create(data: CreateCategoryData): Promise<Category> {
    const id = uuidv4();

    const [result] = await pool.execute(
      `INSERT INTO categories (id, name, description, image_url, created_by)
       VALUES (?, ?, ?, ?, ?)`,
      [id, data.name, data.description || null, data.image_url || null, data.created_by || null]
    );

    return this.findById(id) as Promise<Category>;
  }

  /**
   * Find category by ID
   */
  static async findById(id: string): Promise<Category | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM categories WHERE id = ?',
      [id]
    );

    const categories = rows as Category[];
    return categories.length > 0 ? categories[0] : null;
  }

  /**
   * Find category by name
   */
  static async findByName(name: string): Promise<Category | null> {
    const [rows] = await pool.execute(
      'SELECT * FROM categories WHERE name = ?',
      [name]
    );

    const categories = rows as Category[];
    return categories.length > 0 ? categories[0] : null;
  }

  /**
   * Get all categories
   */
  static async findAll(): Promise<Category[]> {
    const [rows] = await pool.execute(
      'SELECT * FROM categories ORDER BY name ASC'
    );

    return rows as Category[];
  }

  /**
   * Update category
   */
  static async update(id: string, data: UpdateCategoryData): Promise<Category | null> {
    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) {
      updates.push('name = ?');
      values.push(data.name);
    }
    if (data.description !== undefined) {
      updates.push('description = ?');
      values.push(data.description);
    }
    if (data.image_url !== undefined) {
      updates.push('image_url = ?');
      values.push(data.image_url);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    await pool.execute(
      `UPDATE categories SET ${updates.join(', ')} WHERE id = ?`,
      values
    );

    return this.findById(id);
  }

  /**
   * Delete category
   */
  static async delete(id: string): Promise<boolean> {
    try {
      const [result] = await pool.execute(
        'DELETE FROM categories WHERE id = ?',
        [id]
      );
      return true;
    } catch (error) {
      return false;
    }
  }
}

