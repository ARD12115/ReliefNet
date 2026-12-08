const { Client } = require('pg');
const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
c.connect()
  .then(() => console.log('PG OK'))
  .catch(e => console.log('FAIL:', JSON.stringify({
    message: e.message,
    code: e.code,
    errno: e.errno,
    address: e.address,
    port: e.port,
    length: e.length,
    severity: e.severity
  })));
