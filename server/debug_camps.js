import { sequelize } from './src/config/db.js';
import Camp from './src/models/Camp.js';
import User from './src/models/User.js';

async function main() {
  await sequelize.authenticate();
  const count = await Camp.count({ where: {} });
  console.log('count:', count);

  const plain = await Camp.findAll({ where: {}, limit: 2, raw: true });
  console.log('plain findAll rows:', plain.length, plain.map(p => p.id));

  const withInc = await Camp.findAll({
    where: {},
    limit: 2,
    include: [{ model: User, as: 'manager', attributes: ['name', 'email'] }]
  });
  console.log('with-include findAll rows:', withInc.length);
  withInc.forEach(c => console.log('  camp:', c.id, c.name, 'manager:', c.manager));

  await sequelize.close();
}
main().catch(e => { console.error('FATAL', e); process.exit(1); });
