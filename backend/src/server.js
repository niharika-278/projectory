import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import pool from './config/db.js';

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    // Test DB connection
    const conn = await pool.getConnection();
    console.log('✅ MySQL connected successfully');
    conn.release();

    app.listen(PORT, () => {
      console.log(`🚀 Projectory API running on http://localhost:${PORT}`);
      console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

start();

