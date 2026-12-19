import bcrypt from 'bcrypt';
// Generate a fresh bcrypt hash for 'Password123!' with 12 rounds
const hash = await bcrypt.hash('Password123!', 12);
process.stdout.write('HASH=' + hash + '\n');
process.stdout.write('LEN=' + hash.length + '\n');

// Self-verify
const ok = await bcrypt.compare('Password123!', hash);
process.stdout.write('VERIFY=' + ok + '\n');

