import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { config } from '../config';

/**
 * Add image_url column to categories table
 */
async function addCategoryImageUrl() {
  let connection: mysql.Connection | null = null;

  try {
    // Create connection
    connection = await mysql.createConnection({
      host: config.database.host,
      port: config.database.port,
      user: config.database.user,
      password: config.database.password,
      database: config.database.name,
    });

    console.log('📝 Checking if image_url column exists...');

    // Check if column already exists
    const [columns] = await connection.query(
      `SELECT COUNT(*) as count FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'categories' AND COLUMN_NAME = 'image_url'`,
      [config.database.name]
    );

    const columnExists = (columns as any[])[0].count > 0;

    if (columnExists) {
      console.log('✅ Column image_url already exists in categories table.');
      return;
    }

    // Add the column
    console.log('📝 Adding image_url column to categories table...');
    await connection.query(
      `ALTER TABLE categories ADD COLUMN image_url VARCHAR(500) NULL AFTER description`
    );

    console.log('✅ Successfully added image_url column to categories table!');
  } catch (error: any) {
    if (error.code === 'ER_DUP_FIELDNAME') {
      console.log('✅ Column image_url already exists in categories table.');
    } else {
      console.error('❌ Migration failed:', error.message);
      process.exit(1);
    }
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Run migration if called directly
if (require.main === module) {
  addCategoryImageUrl();
}

export default addCategoryImageUrl;



