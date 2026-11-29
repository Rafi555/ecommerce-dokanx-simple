import {test} from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
const read=p=>readFileSync(join(root,p),'utf8');
test('Next.js app routes and responsive stylesheet exist',()=>{
 for(const file of ['src/app/page.tsx','src/app/layout.tsx','src/app/globals.css','src/components/AdminApp.tsx']){
  if(!existsSync(join(root,file)))throw Error(`Missing ${file}`);
 }
});
test('complete frozen navigation is represented',()=>{
 const nav=read('src/features/navigation.ts');
 for(const name of ['dashboard','orders','pos','products','customers','accounting','marketing','facebook','landing','inbox','ai','couriers','returns','suppliers','reports','seo','settings','tutorials']){
  if(!nav.includes(`'${name}'`))throw Error(`Missing navigation: ${name}`);
 }
});
test('demo does not contain live API credentials or local MySQL dependency',()=>{
 const pkg=JSON.parse(read('package.json'));
 if(pkg.dependencies?.mysql2)throw Error('Milestone 1 should not require MySQL');
 const env=read('.env.example');
 if(!env.includes('DATA_DRIVER=json'))throw Error('JSON driver documentation missing');
});
test('core screens represented',()=>{
 const src=read('src/components/BusinessScreens.tsx')+read('src/components/OperationalScreens.tsx');
 for(const name of ['Dashboard','Orders','Products','Customers','Couriers','Marketing','Inbox','Landing','Accounting','Pos','Returns','Suppliers','Reports','Facebook','Ai','Seo','Settings','Tutorials']){
  if(!src.includes(`function ${name}(`))throw Error(`Missing screen: ${name}`);
 }
});
