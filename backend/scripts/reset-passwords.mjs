/**
 * reset-passwords.mjs
 * Updates all seed user passwords in the database to 'Password123!'
 * Run with: node scripts/reset-passwords.mjs
 */
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const SEED_PASSWORD = 'Password123!';
const SEED_USER_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

async function main() {
  console.log('Generating bcrypt hash for seed password...');
  const hash = await bcrypt.hash(SEED_PASSWORD, 12);
  console.log(`Hash generated (length=${hash.length})`);

  // Self-verify
  const verified = await bcrypt.compare(SEED_PASSWORD, hash);
  if (!verified) throw new Error('Hash self-verification failed — aborting');
  console.log('Hash self-verified OK');

  const pool = mysql.createPool({
    host:     process.env.DB_HOST     || 'localhost',
    port:     parseInt(process.env.DB_PORT || '3306'),
    user:     process.env.DB_USER     || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME     || 'projectory',
  });

  // Update passwords and status for all seed users
  const placeholders = SEED_USER_IDS.map(() => '?').join(',');
  const [result] = await pool.execute(
    `UPDATE users SET password_hash = ?, status = 'active' WHERE id IN (${placeholders})`,
    [hash, ...SEED_USER_IDS]
  );
  console.log(`Updated ${result.affectedRows} user rows`);

  // Verify each key account
  const testAccounts = [
    { email: 'coordinator@university.edu', expectedRole: 'coordinator' },
    { email: 'faculty1@university.edu',    expectedRole: 'faculty'      },
    { email: 'student1@university.edu',    expectedRole: 'student'      },
  ];

  console.log('\nVerification:');
  for (const acc of testAccounts) {
    const [rows] = await pool.execute(
      'SELECT id, email, role, status, password_hash FROM users WHERE email = ?',
      [acc.email]
    );
    if (!rows.length) {
      console.log(`  MISSING  ${acc.email}`);
      continue;
    }
    const u = rows[0];
    const bcryptOk = await bcrypt.compare(SEED_PASSWORD, u.password_hash);
    const pass = bcryptOk && u.role === acc.expectedRole && u.status === 'active';
    console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${u.email}  role=${u.role}  status=${u.status}  hash_len=${u.password_hash?.length}  bcrypt=${bcryptOk}`);
  }

  await pool.end();
  console.log('\nDone.');
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});

