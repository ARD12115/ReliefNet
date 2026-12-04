const API = 'http://127.0.0.1:4000/api';

async function login(email, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const j = await res.json();
  if (!j.success) throw new Error(`login ${email} failed: ${j.message}`);
  return { token: j.data.accessToken, user: j.data.user };
}

async function get(path, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${API}${path}`, { headers });
  return { status: res.status, json: await res.json() };
}

async function main() {
  const c = await login('coordinator@reliefnet.org', 'coordinator123');
  console.log('COORDINATOR campId:', c.user.campId, 'role:', c.user.role);

  const rc = await get('/camps?limit=5', c.token);
  const jc = rc.json;
  console.log('GET /camps (coordinator) status:', rc.status, 'total:', jc.data?.pagination?.total, 'returned:', jc.data?.camps?.length);

  const d = await login('dispatcher@reliefnet.org', 'dispatcher123');
  console.log('DISPATCHER role:', d.user.role);

  const rd = await get('/auth/dispatchers', d.token);
  console.log('GET /auth/dispatchers (dispatcher) status:', rd.status, rd.json.message || rd.json.data.dispatchers.length + ' dispatchers');

  const a = await login('admin@reliefnet.org', 'admin123');
  console.log('ADMIN role:', a.user.role);
  const ra = await get('/camps?limit=3', a.token);
  const ja = ra.json;
  console.log('GET /camps (admin) status:', ra.status, 'total:', ja.data?.pagination?.total, 'returned:', ja.data?.camps?.length);
  ja.data?.camps?.slice(0, 3).forEach(x => console.log('  ', x.id, '|', x.name));
}

main().catch(e => { console.error('FATAL', e.message); process.exit(1); });
