#!/usr/bin/env node
/**
 * Backfill routingSource for existing transfers.
 * Transfers created before this field existed default to 'haversine'.
 * Any transfer with a non-null routeGeometry was computed by OSRM — mark those as 'osrm'.
 * Run with: node scripts/backfill-routing-source.js
 */
import dotenv from 'dotenv';
import { sequelize } from '../src/config/db.js';
import Transfer from '../src/models/Transfer.js';

dotenv.config();

async function backfill() {
  await sequelize.authenticate();

  const [updated] = await Transfer.update(
    { routingSource: 'osrm' },
    {
      where: {
        [sequelize.Op.or]: [
          { routingSource: null },
          { routingSource: 'haversine' },
        ],
        routeGeometry: { [sequelize.Op.ne]: null },
        routeDistanceKm: { [sequelize.Op.gt]: 0 },
      },
    }
  );

  const total = await Transfer.count();
  const osrmCount = await Transfer.count({ where: { routingSource: 'osrm' } });
  const haversineCount = await Transfer.count({ where: { routingSource: 'haversine' } });

  console.log(`Backfill complete.`);
  console.log(`  Total transfers: ${total}`);
  console.log(`  Updated to 'osrm': ${updated}`);
  console.log(`  Current 'osrm': ${osrmCount}`);
  console.log(`  Current 'haversine': ${haversineCount}`);

  await sequelize.close();
}

backfill().catch((err) => {
  console.error('Backfill failed:', err.message);
  process.exit(1);
});
