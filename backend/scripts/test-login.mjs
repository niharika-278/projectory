import http from 'http';

function testLogin(email, password) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ email, password });
    const req = http.request({
      hostname: 'localhost', port: 5000,
      path: '/api/auth/login', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    }, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const p = JSON.parse(data);
          resolve({ status: res.statusCode, success: p.success, role: p.user?.role, name: (p.user?.first_name || '') + ' ' + (p.user?.last_name || ''), hasToken: !!p.token, msg: p.message });
        } catch(e) { resolve({ status: res.statusCode, parseError: true, raw: data.substring(0, 120) }); }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

const tests = [
  { label: 'coordinator login', email: 'coordinator@university.edu', pass: 'Password123!', expectedRole: 'coordinator', shouldSucceed: true },
  { label: 'faculty login',     email: 'faculty1@university.edu',    pass: 'Password123!', expectedRole: 'faculty',      shouldSucceed: true },
  { label: 'student login',     email: 'student1@university.edu',    pass: 'Password123!', expectedRole: 'student',      shouldSucceed: true },
  { label: 'wrong password',    email: 'coordinator@university.edu', pass: 'WrongPassword!', expectedRole: null,         shouldSucceed: false },
];

for (const t of tests) {
  const r = await testLogin(t.email, t.pass);
  let ok;
  if (t.shouldSucceed) {
    ok = r.status === 200 && r.success === true && r.role === t.expectedRole && r.hasToken === true;
  } else {
    ok = r.status === 401 && r.success !== true;
  }
  const tag = ok ? 'PASS' : 'FAIL';
  if (t.shouldSucceed) {
    console.log(`${tag}  [${t.label}]  HTTP=${r.status}  role=${r.role}  token=${r.hasToken}  name="${r.name.trim()}"`);
  } else {
    console.log(`${tag}  [${t.label}]  HTTP=${r.status}  msg="${r.msg}"`);
  }
}

