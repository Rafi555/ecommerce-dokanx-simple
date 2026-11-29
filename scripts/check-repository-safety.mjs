import {execFileSync} from 'node:child_process';
// Protect real private/runtime content, not similarly named application source routes.
let tracked;
try {
  tracked = execFileSync('git', ['ls-files', '-z'], {encoding: 'utf8'}).split('\0').filter(Boolean);
} catch (error) {
  console.error('Cannot verify tracked files:', error.message);
  process.exit(1);
}
const sensitive = tracked.filter(name => {
  const file = name.replaceAll('\\', '/');
  const parts = file.split('/');
  if (parts.some(p => p === '.zymerce-backups')) return true;
  if (/^(?:data|uploads|media|receipts|backups|logs)\//i.test(file)) return true;
  if (/^public\/(?:uploads|receipts|backups|logs)\//i.test(file)) return true;
  if (parts.some(p => /^\.env(?:\..+)?$/i.test(p) && p !== '.env.example')) return true;
  if (parts.some(p => /^(?:secure|secret|credentials)(?:[-_.]|$)/i.test(p))) return true;
  if (/\.(?:pem|key|p12|pfx|sqlite|db)$/i.test(file)) return true;
  return false;
});
if (sensitive.length) {
  console.error('Refusing deployment: tracked private/runtime files found:');
  for (const file of sensitive) console.error(' -', file);
  process.exit(1);
}
console.log('Repository safety check passed.');
