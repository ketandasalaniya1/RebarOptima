/**
 * Runs the whole app on this computer with its own private database:  npm run local
 *
 * The database lives in the .local-data folder and is kept between runs. Settings below are
 * passed directly to the app, so any .env file pointing at the real database is ignored.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API_PORT = 3000;
const WEB_PORT = 5173;
const DB_PORT = 27018;

const fail = (message) => {
  console.error(`\n❌ ${message}\n`);
  process.exit(1);
};

const portIsFree = (port) =>
  new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.listen(port, () => server.close(() => resolve(true)));
  });

for (const port of [API_PORT, WEB_PORT, DB_PORT]) {
  if (!(await portIsFree(port))) fail(`Port ${port} is already in use. Is the app already running in another window? Close it and try again.`);
}

console.log('1/3  Building the server...');
if (spawnSync('npm run build:backend', { cwd: root, shell: true, stdio: 'inherit' }).status !== 0) {
  fail('The server did not build. Run "npm install" first, then try again.');
}

console.log('2/3  Starting the local database (the first time it is downloaded, which can take a few minutes)...');
const dbPath = path.join(root, '.local-data');
mkdirSync(dbPath, { recursive: true });
const database = await MongoMemoryReplSet.create({
  binary: { version: '7.0.14' },
  replSet: { name: 'local', dbName: 'rebaroptima_local', storageEngine: 'wiredTiger', configSettings: { electionTimeoutMillis: 5000 } },
  instanceOpts: [{ port: DB_PORT, dbPath, storageEngine: 'wiredTiger' }],
}).catch((err) => fail(`The local database could not start: ${err.message}`));
const databaseUrl = database.getUri('rebaroptima_local');

console.log('3/3  Starting the app...');
const children = [];
let stopping = false;
const stop = async (code = 0) => {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  await database.stop({ doCleanup: false });
  process.exit(code);
};
const start = (args, cwd, env) => {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  child.on('exit', () => stop(1));
  children.push(child);
};
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

start(['dist/main.js'], path.join(root, 'backend'), {
  PORT: String(API_PORT),
  MONGODB_URI: databaseUrl,
  DATABASE_URL: databaseUrl,
  JWT_ACCESS_SECRET: 'local-only-access-secret',
  JWT_REFRESH_SECRET: 'local-only-refresh-secret',
});
const vite = createRequire(path.join(root, 'frontend', 'package.json')).resolve('vite/package.json');
start([path.join(path.dirname(vite), 'bin', 'vite.js'), '--port', String(WEB_PORT), '--strictPort'], path.join(root, 'frontend'), {
  VITE_API_URL: `http://localhost:${API_PORT}/api`,
});

for (let i = 0; i < 60 && !stopping; i++) {
  const ready = await fetch(`http://localhost:${API_PORT}/api/health`).then((r) => r.ok, () => false);
  if (ready) {
    console.log(`\n✅ RebarOptima is running. Open  http://localhost:${WEB_PORT}  in your browser.`);
    console.log('   Data here is separate from your real database. Press Ctrl+C in this window to stop.\n');
    break;
  }
  await new Promise((r) => setTimeout(r, 1000));
}
