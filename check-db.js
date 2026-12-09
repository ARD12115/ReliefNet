import dotenv from 'dotenv';
dotenv.config({ path: 'server/.env' });

import { Pool } from 'pg';

async function check() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    const tables = ['Camps', 'Users', 'InventoryItems', 'Requests', 'Transfers'];
    for (const t of tables) {
      const r = await client.query(`SELECT COUNT(*) as cnt FROM "${t}"`);
      console.log(`${t}: ${r.rows[0].cnt}`);
    }

    // Show a few sample requests
    const req = await client.query("SELECT id, campId, category, itemName, status, urgency, createdAt FROM \"Requests\" LIMIT 5");
    console.log('\nSample requests:');
    for (const row of req.rows) console.log(' ', row.id, row.category, row.itemName, row.status, row.urgency, row.createdAt);

    // Show users
    const usr = await client.query("SELECT id, name, email, role, campId FROM \"Users\"");
    console.log('\nUsers:');
    for (const row of usr.rows) console.log(' ', row.name, row.email, row.role, row.campId);
  } finally {
    client.release();
    await pool.end();
  }
}

check().catch((err) => {
  console.error(err);
  process.exit(1);
});
