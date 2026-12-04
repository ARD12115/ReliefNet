import { createClient } from 'redis';

const API = 'http://127.0.0.1:4000/api';

async function login(email, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const j = await res.json();
  return j.data?.accessToken;
}

async function get(path, token) {
  const res = await fetch(`${API}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
  return res;
}

async function main() {
  const ct = await login('coordinator@reliefnet.org', 'coordinator123');
  console.log('COORDINATOR token:', ct ? `${ct.length} chars` : 'MISSING');

  const r1 = await get('/camps?limit=5', ct);
  const j1 = await r1.json();
  console.log('GET /camps (coordinator) status:', r1.status);
  console.log('  total:', j1.data?.pagination?.total, 'camps returned:', j1.data?.camps?.length);

  const dt = await login('dispatcher@reliefnet.org', 'dispatcher123');
  console.log('DISPATCHER token:', dt ? `${dt.length} chars` : 'MISSING');

  const r2 = await get('/auth/dispatchers', dt);
  const j2 = await r2.json();
  console.log('GET /auth/dispatchers (dispatcher) status:', r2.status);
  console.log('  dispatchers:', j2.data?.dispatchers?.length || j2.message);

  // Coordinator joins first available camp
  const r3 = await get('/camps?limit=1', ct);
  const j3 = await r3.json();
  const camp = j3.data?.camps?.[0];
  if (camp) {
    const r4 = await fetch(`${API}/auth/join-camp`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ct}` },
      body: JSON.stringify({ campId: camp.id })
    });
    const j4 = await r4.json();
    console.log('PATCH /auth/join-camp status:', r4.status, j4.message || j4.error);
  } else {
    console.log('No camp to join');
  }
}

main().catch(e => { console.error('FATAL', e); process.exit(1); });
