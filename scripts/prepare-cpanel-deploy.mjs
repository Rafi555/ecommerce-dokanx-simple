import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const standalone=path.join(root,'.next','standalone');
const payload=path.join(root,'.cpanel-deploy');
const verifyOnly=process.argv.includes('--verify-only');
const failed=message=>{console.error('Deployment packaging failed:',message);process.exit(1)};
const exists=file=>fs.existsSync(file);
const privatePath=rel=>{
  const normalized=rel.replaceAll('\\','/');
  const segments=normalized.split('/');
  return segments.some(x=>/^\.env(?:\..+)?$/i.test(x)&&x!=='.env.example')
    || /^(?:data|uploads|media|receipts|backups|logs)\//i.test(normalized)
    || /^public\/(?:uploads|receipts|backups|logs)\//i.test(normalized)
    || segments.includes('.zymerce-backups');
};
function inspectTree(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const full=path.join(dir,entry.name);
    if(privatePath(path.relative(payload,full)))failed('Private path inside deployment: '+full);
    if(entry.isDirectory())inspectTree(full);
    else if(entry.isSymbolicLink())failed('Symlink inside FTP payload: '+full);
  }
}
function verify(){
  for(const rel of ['server.js','package.json','.next/BUILD_ID','.next/server','.next/static']){
    if(!exists(path.join(payload,rel)))failed('Missing '+rel);
  }
  const server=fs.readFileSync(path.join(payload,'server.js'),'utf8');
  if(!server.includes('PORT'))console.warn('Startup file has no obvious PORT marker; inspect Passenger port binding.');
  inspectTree(payload);
  const files=[];
  function walk(folder){for(const x of fs.readdirSync(folder,{withFileTypes:true})){const name=path.join(folder,x.name);if(x.isDirectory())walk(name);else files.push(name)}}
  walk(payload);
  console.log('cPanel deploy payload verified:',files.length,'files');
}
if(verifyOnly){if(!exists(payload))failed('Payload missing. Run without --verify-only first.');verify();process.exit(0)}
if(!exists(path.join(standalone,'server.js')))failed('Run npm run build on Linux first (.next/standalone/server.js missing).');
if(!exists(path.join(root,'.next','static')))failed('Static build assets missing.');
if(exists(payload))fs.rmSync(payload,{recursive:true,force:true});
fs.cpSync(standalone,payload,{recursive:true,dereference:true,filter:source=>!privatePath(path.relative(standalone,source))});
fs.mkdirSync(path.join(payload,'.next'),{recursive:true});
fs.cpSync(path.join(root,'.next','static'),path.join(payload,'.next','static'),{recursive:true,dereference:true});
if(exists(path.join(root,'public')))fs.cpSync(path.join(root,'public'),path.join(payload,'public'),{recursive:true,dereference:true});
// Never include runtime data, env files, credentials, or SQL dumps in FTP payload.
verify();
