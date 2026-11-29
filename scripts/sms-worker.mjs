/** Explicit opt-in LOCAL SMS campaign worker.
 * This is for local/sandbox testing only. Production scheduling will be migrated to a
 * durable authenticated queue in M5; do not use multiple worker instances with JSON.
 */
const base=process.env.M4_WORKER_URL||'http://127.0.0.1:3000';
if(process.env.M4_SMS_AUTOMATION!=='enabled'){console.error('Worker disabled. Set M4_SMS_AUTOMATION=enabled explicitly.');process.exit(1)}
const u=new URL(base);if(!['localhost','127.0.0.1'].includes(u.hostname)){console.error('Only local app is permitted for JSON SMS worker');process.exit(1)}
let busy=false;
async function tick(){if(busy)return;busy=true;try{const r=await fetch(new URL('/api/integration-workflows',base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'sms.sendDue',data:{}})});const body=await r.json();console.log(new Date().toISOString(),body.ok?`Processed ${body.processed}`:`Not sent: ${body.error}`)}catch(e){console.error('Worker request failed:',e.message)}finally{busy=false}}
console.log('Local SMS worker started; Ctrl+C to stop.');await tick();setInterval(tick,60000);
