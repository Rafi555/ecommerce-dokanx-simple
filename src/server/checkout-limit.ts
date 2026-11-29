import 'server-only';
import {createHash} from 'node:crypto';
import {createPool,type Pool} from 'mysql2/promise';
import type {RowDataPacket} from 'mysql2';
let pool:Pool|undefined;
// Distributed rate limit keyed by normalized phone and hour. Reverse proxy must ALSO throttle by IP.
export async function limitCheckout(phone:string){if(process.env.NODE_ENV!=='production')return;
 if(!process.env.MYSQL_URL)throw Error('MYSQL_URL required');
 pool??=createPool(process.env.MYSQL_URL);
 const hour=Math.floor(Date.now()/3_600_000);const hashed=createHash('sha256').update(`${process.env.SESSION_SECRET}:${phone}:${hour}`).digest('hex');
 await pool.execute('INSERT INTO checkout_limits(key_hash,count,expires_at) VALUES(?,1,DATE_ADD(NOW(), INTERVAL 2 HOUR)) ON DUPLICATE KEY UPDATE count=count+1',[hashed]);
 const [rows]=await pool.query<(RowDataPacket&{count:number})[]>('SELECT count FROM checkout_limits WHERE key_hash=?',[hashed]);
 if(Number(rows[0]?.count)>5)throw Object.assign(Error('Too many checkout attempts. Please try again later.'),{status:429});
}
