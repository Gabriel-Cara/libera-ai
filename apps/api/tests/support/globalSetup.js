const { execSync } = require('node:child_process');

module.exports = async () => {
  require('./env');
  execSync('pnpm exec prisma migrate deploy', { stdio: 'inherit', env: process.env });
};
