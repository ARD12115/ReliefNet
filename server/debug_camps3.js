import './src/models/associations.js';
import { sequelize } from './src/config/db.js';
import Camp from './src/models/Camp.js';
import User from './src/models/User.js';

async function main() {
  await sequelize.authenticate();
  console.log('Camp.associations keys:', Object.keys(Camp.associations));
  const count = await Camp.count({ where: {} });
  console.log('count:', count);
  const rows = await Camp.findAll({
    where: {},
    limit: 3,
    include: [{ model: User, as: 'manager', attributes: ['name', 'email'], required: false }]
  });
  console.log('findAll-with-include required:false rows:', rows.length);
  await sequelize.close();
}
main().catch(e => { console.error('FATAL', e.message); process.exit(1); });
