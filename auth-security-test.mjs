/**
 * ReliefNet Auth Security Test Script (ESM)
 * Tests the auth endpoints for injection, loopholes, and foreign-keyword misuse.
 * Run: node auth-security-test.mjs
 * Target: http://localhost:4000/api/auth
 */

import http from 'node:http';

const BASE = 'http://localhost:4000/api/auth/';
const results = [];
let passed = 0, failed = 0;

function req(method, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const opts = {
      hostname: url.hostname,
      port: url.port || 4000,
      path: url.pathname + url.search,
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
    };
    if (body) opts.headers['Content-Length'] = Buffer.byteLength(body);
    const r = http.request(opts, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, headers: res.headers, body: data }); }
      });
    });
    r.on('error', reject);
    if (body) r.write(body);
    r.end();
  });
}

function log(test, ok, detail) {
  results.push({ test, ok, detail });
  if (ok) { passed++; console.log(`PASS: ${test}`); }
  else { failed++; console.log(`FAIL: ${test} — ${detail}`); }
}

async function main() {
  console.log('=== ReliefNet Auth Security Testing ===\n');

  /* ---------- 1. LOGIN INJECTION / FOREIGN KEYWORDS ---------- */
  const injectionEmails = [
    "admin@reliefnet.org' OR '1'='1'--",
    "admin@reliefnet.org'); DROP TABLE users;--",
    "admin@reliefnet.org' UNION SELECT * FROM users--",
    "{{7*7}}",
    "${7*7}",
    "<script>alert(1)</script>",
    "admin@reliefnet.org",
    "ADMIN@RELIEFNET.ORG",
    "admin@reliefnet.org ",
    " admin@reliefnet.org",
  ];
  for (const email of injectionEmails) {
    try {
      const r = await req('POST', 'login', JSON.stringify({ email, password: 'anything' }));
      const ok = r.status === 401 && r.body.message === 'Invalid credentials';
      log(`Login injection: ${JSON.stringify(email)}`, ok, `status=${r.status} body=${JSON.stringify(r.body)}`);
    } catch (e) {
      log(`Login injection: ${JSON.stringify(email)}`, false, `exception: ${e.message}`);
    }
  }

  /* ---------- 2. LOGIN PASSWORD INJECTION ---------- */
  const injectionPasswords = [
    "' OR '1'='1",
    "';--",
    "admin123' OR '1'='1'--",
    "{{7*7}}",
  ];
  for (const pw of injectionPasswords) {
    try {
      const r = await req('POST', 'login', JSON.stringify({ email: 'admin@reliefnet.org', password: pw }));
      const ok = r.status === 401;
      log(`Login password injection: ${JSON.stringify(pw)}`, ok, `status=${r.status}`);
    } catch (e) {
      log(`Login password injection: ${JSON.stringify(pw)}`, false, `exception: ${e.message}`);
    }
  }

  /* ---------- 3. MISSING FIELDS ---------- */
  for (const [label, body] of [
    ['empty body', {}],
    ['missing email', { password: 'x' }],
    ['missing password', { email: 'a@b.c' }],
    ['null email', { email: null, password: 'x' }],
    ['null password', { email: 'a@b.c', password: null }],
  ]) {
    try {
      const r = await req('POST', 'login', JSON.stringify(body));
      const ok = r.status === 400;
      log(`Login ${label}`, ok, `status=${r.status} body=${JSON.stringify(r.body)}`);
    } catch (e) {
      log(`Login ${label}`, false, `exception: ${e.message}`);
    }
  }

  /* ---------- 4. EMAIL ENUMERATION (message difference) ---------- */
  try {
    const r1 = await req('POST', 'login', JSON.stringify({ email: 'nonexistent@reliefnet.org', password: 'x' }));
    const r2 = await req('POST', 'login', JSON.stringify({ email: 'admin@reliefnet.org', password: 'wrongpassword' }));
    const enumLeak = r1.body.message !== r2.body.message;
    log('Email enumeration resistance (same message)', !enumLeak, `nonexistent=${r1.body.message} wrongpw=${r2.body.message}`);
  } catch (e) {
    log('Email enumeration resistance', false, `exception: ${e.message}`);
  }

  /* ---------- 5. REGISTRATION ROLE ESCALATION ---------- */
  const roles = ['admin', 'dispatcher', 'coordinator', 'superadmin', 'root', 'guest', ''];
  for (const role of roles) {
    try {
      const r = await req('POST', 'register', JSON.stringify({
        name: 'Security Test',
        email: `sec${Date.now()}${role}@reliefnet.org`,
        password: 'SecurePass123!',
        role,
      }));
      const ok = r.status === 201 || r.status === 400;
      log(`Register role=${JSON.stringify(role)}`, ok, `status=${r.status} body=${JSON.stringify(r.body).slice(0, 120)}`);
    } catch (e) {
      log(`Register role=${JSON.stringify(role)}`, false, `exception: ${e.message}`);
    }
  }

  /* ---------- 6. REGISTRATION XSS NAME ---------- */
  try {
    const r = await req('POST', 'register', JSON.stringify({
      name: "<script>alert('xss')</script>",
      email: `xss${Date.now()}@reliefnet.org`,
      password: 'SecurePass123!',
      role: 'coordinator',
    }));
    log('Register XSS name', r.status === 201 || r.status === 400, `status=${r.status}`);
  } catch (e) {
    log('Register XSS name', false, `exception: ${e.message}`);
  }

  /* ---------- 7. PASSWORD COMPLEXITY BYPASS ---------- */
  const weakPws = ['12345678', 'password', 'Password123', 'Pass123!', 'admin123'];
  for (const pw of weakPws) {
    try {
      const r = await req('POST', 'register', JSON.stringify({
        name: 'Weak PW',
        email: `weak${Date.now()}@reliefnet.org`,
        password: pw,
        role: 'coordinator',
      }));
      const ok = r.status === 400;
      log(`Register weak password ${JSON.stringify(pw)}`, ok, `status=${r.status}`);
    } catch (e) {
      log(`Register weak password ${JSON.stringify(pw)}`, false, `exception: ${e.message}`);
    }
  }

  /* ---------- 8. RATE LIMITING ON LOGIN ---------- */
  const statuses = [];
  for (let i = 0; i < 7; i++) {
    try {
      const r = await req('POST', 'login', JSON.stringify({ email: 'ratelimit@reliefnet.org', password: 'wrong' }));
      statuses.push(r.status);
    } catch (e) { statuses.push('ERR'); }
  }
  const hit429 = statuses.includes(429);
  log('Rate limiting on login (7 rapid failures)', hit429, `statuses=${JSON.stringify(statuses)}`);

  /* ---------- 9. REFRESH TOKEN ENDPOINT WITHOUT COOKIE ---------- */
  try {
    const r = await req('POST', 'refresh', JSON.stringify({}));
    log('Refresh without cookie returns 401', r.status === 401, `status=${r.status} body=${JSON.stringify(r.body)}`);
  } catch (e) {
    log('Refresh without cookie', false, `exception: ${e.message}`);
  }

  /* ---------- 10. FORGOT PASSWORD EMAIL ENUMERATION ---------- */
  try {
    const r1 = await req('POST', 'forgot-password', JSON.stringify({ email: 'nonexistent@reliefnet.org' }));
    const r2 = await req('POST', 'forgot-password', JSON.stringify({ email: 'admin@reliefnet.org' }));
    const same = r1.body.message === r2.body.message;
    log('Forgot password no enumeration', same && r1.status === 200, `nonexistent=${JSON.stringify(r1.body)} exists=${JSON.stringify(r2.body)}`);
  } catch (e) {
    log('Forgot password enumeration', false, `exception: ${e.message}`);
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => { console.error('Fatal:', e.message); process.exit(2); });
