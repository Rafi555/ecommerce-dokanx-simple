import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Small FTPS artifact. cPanel's Run NPM Install supplies Linux runtime dependencies.
// GitHub Actions still performs npm ci, tests, typecheck and next build.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const standalone = path.join(root, '.next', 'standalone');
const output = path.join(root, '.cpanel-deploy');
const verifyOnly = process.argv.includes('--verify-only');
const fail = message => { console.error('Deployment packaging failed:', message); process.exit(1); };
const exists = p => fs.existsSync(p);

const allowedTopLevel = new Set(['server.js', 'package.json', 'package-lock.json', '.next', 'public']);
const forbiddenSegments = new Set(['node_modules', '.git', '.zymerce-backups', '.zymerce-patch-backups', 'backups', 'uploads', 'receipts', 'logs']);
function validateSegment(name) {
  if (forbiddenSegments.has(name) || /^\.env(?:\..*)?$/i.test(name)) return false;
  if (name.startsWith('.zymerce')) return false;
  return true;
}
function safeRelative(relative) {
  const segments = relative.split(path.sep).filter(Boolean);
  return segments.every(validateSegment);
}
function copyChecked(src, dst, { skipCache = false } = {}) {
  if (!exists(src)) return;
  fs.cpSync(src, dst, {
    recursive: true,
    dereference: false,
    filter: current => {
      const rel = path.relative(src, current);
      if (!rel) return true;
      if (!safeRelative(rel)) return false;
      if (skipCache && rel.split(path.sep).includes('cache')) return false;
      if (fs.lstatSync(current).isSymbolicLink()) fail('Symlink found in bundle: ' + current);
      return true;
    }
  });
}
function walk(directory, callback) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    const rel = path.relative(output, full);
    if (!safeRelative(rel)) fail('Forbidden path in payload: ' + rel);
    if (entry.isSymbolicLink()) fail('Symlink in payload: ' + rel);
    if (entry.isDirectory()) walk(full, callback);
    else if (entry.isFile()) callback(full, rel);
    else fail('Unsupported entry in payload: ' + rel);
  }
}
function verify() {
  if (!exists(output)) fail('No payload; generate it first');
  const rootEntries = fs.readdirSync(output);
  for (const name of rootEntries) if (!allowedTopLevel.has(name)) fail('Unexpected top-level entry: ' + name);
  for (const name of ['server.js', 'package.json', 'package-lock.json', '.next/BUILD_ID', '.next/server', '.next/static']) {
    if (!exists(path.join(output, name))) fail('Missing required runtime entry: ' + name);
  }
  const server = fs.readFileSync(path.join(output, 'server.js'), 'utf8');
  if (!server.includes('PORT')) fail('Standalone server does not appear to honor PORT');
  const packageData = JSON.parse(fs.readFileSync(path.join(output, 'package.json'), 'utf8'));
  const lockData = JSON.parse(fs.readFileSync(path.join(output, 'package-lock.json'), 'utf8'));
  if (!packageData.dependencies?.next || !lockData.packages?.['']?.dependencies?.next) fail('Next.js missing from runtime dependencies/lockfile');
  if (packageData.dependencies.next !== lockData.packages[''].dependencies.next) fail('Package and lockfile next versions differ');
  let count = 0, bytes = 0;
  walk(output, (file, relative) => {
    count += 1;
    bytes += fs.statSync(file).size;
    if (/\.(?:pem|key|sqlite|db)$/i.test(relative)) fail('Sensitive file extension: ' + relative);
  });
  if (count === 0) fail('Payload empty');
  console.log(`Verified cPanel runtime payload: ${count} files, ${(bytes / 1048576).toFixed(1)} MiB, no node_modules`);
}
if (verifyOnly) {
  verify();
} else {
  if (!exists(path.join(standalone, 'server.js'))) fail('Next standalone server.js missing; build on Linux first');
  if (!exists(path.join(standalone, '.next', 'BUILD_ID'))) fail('Standalone .next/BUILD_ID missing');
  if (!exists(path.join(root, '.next', 'static'))) fail('Next static assets missing');
  if (!exists(path.join(root, 'package-lock.json'))) fail('package-lock.json missing');
  if (exists(output)) fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output, { recursive: true });
  for (const name of ['server.js']) fs.copyFileSync(path.join(standalone, name), path.join(output, name));
  // Root package+lockfile are needed by cPanel Run NPM Install. Avoid the
  // standalone package.json: it may not express full npm dependencies.
  for (const name of ['package.json', 'package-lock.json']) fs.copyFileSync(path.join(root, name), path.join(output, name));
  copyChecked(path.join(standalone, '.next'), path.join(output, '.next'), { skipCache: true });
  copyChecked(path.join(root, '.next', 'static'), path.join(output, '.next', 'static'));
  // Only publicly versioned assets; never copy uploaded customer media.
  copyChecked(path.join(root, 'public'), path.join(output, 'public'));
  verify();
}
