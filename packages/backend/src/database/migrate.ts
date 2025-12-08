import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { config } from '../config';

/**
 * Run database migrations
 * Reads and executes the schema.sql file
 */
async function migrate() {
  let connection: mysql.Connection | null = null;

  try {
    // Create connection without database first
    connection = await mysql.createConnection({
      host: config.database.host,
      port: config.database.port,
      user: config.database.user,
      password: config.database.password,
    });

    // Create database if it doesn't exist
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${config.database.name}\``);
    console.log(`✅ Database '${config.database.name}' ready`);

    // Switch to the database
    await connection.query(`USE \`${config.database.name}\``);

    // Read schema file
    const schemaPath = path.join(__dirname, 'migrations', 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf-8');

    // Split by semicolon and execute each statement
    const statements = schema
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('--'));

    console.log(`📝 Executing ${statements.length} SQL statements...`);

    for (const statement of statements) {
      if (statement.trim()) {
        try {
          await connection.query(statement);
        } catch (error: any) {
          // Ignore "table already exists" errors
          if (error.code !== 'ER_TABLE_EXISTS_ERROR') {
            console.error(`❌ Error executing statement:`, error.message);
            console.error(`Statement: ${statement.substring(0, 100)}...`);
          }
        }
      }
    }

    console.log('✅ Migration completed successfully!');
  } catch (error: any) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

// Run migration if called directly
if (require.main === module) {
  migrate();
}

export default migrate;

