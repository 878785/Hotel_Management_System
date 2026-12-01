// CLI: npm run db:migrate  (create if missing + seed if empty)
//      npm run db:setup    (DROP all + recreate + seed — fresh local dev)
const { migrate } = require('./migrate');

const reset = process.argv.includes('--reset');

migrate({ reset })
  .then(() => { console.log('✔ Done'); process.exit(0); })
  .catch((e) => { console.error('DB migrate failed:', e.message); process.exit(1); });
