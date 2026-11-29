import {execFileSync} from 'node:child_process';
// This check must run before npm ci and before any deployment.
let paths;
try {paths=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);}
catch(error){console.error('Cannot verify tracked files:',error.message);process.exit(1)}
const risky=paths.filter(file=>{
  const normalized=file.replaceAll('\\','/');
  return /(^|\/)(?:\.env(?:\..+)?|data|uploads|media|receipts|backups|logs)(?:\/|$)/i.test(normalized)
    || /(^|\/)(?:secure|secret|credentials)(?:[-_.]|\/)/i.test(normalized)
    || /\.(?:pem|key|p12|pfx|sqlite|db)$/i.test(normalized);
});
if(risky.length){console.error('Refusing deployment: tracked private/runtime files found:');for(const path of risky)console.error(' -',path);process.exit(1)}
console.log('Repository safety check passed: no tracked private/runtime paths.');
