import 'server-only';
import type {CommerceDB,Command} from '@/commerce/model';
import {sampleCommerce} from '@/commerce/seed';
import {execute} from '@/commerce/engine';
import {createPool,type Pool} from 'mysql2/promise';
import type {RowDataPacket} from 'mysql2';
let pool:Pool|undefined;
function db(){if(!process.env.MYSQL_URL)throw Error('MYSQL_URL not configured');return pool??(pool=createPool(process.env.MYSQL_URL));}
// V1 single-merchant transactional document. A normalized ledger schema is a subsequent hardening task.
export async function mysqlGetCommerce():Promise<CommerceDB>{const [rows]=await db().query<(RowDataPacket&{payload:string|CommerceDB})[]>('SELECT payload FROM app_documents WHERE id=?',['commerce']);if(!rows.length)throw Error('Commerce DB not initialized; run migration/import');const x=rows[0].payload;return typeof x==='string'?JSON.parse(x) as CommerceDB:x as CommerceDB;}
export async function mysqlMutateCommerce(cmd:Command){const con=await db().getConnection();try{await con.beginTransaction();const [rows]=await con.query<(RowDataPacket&{payload:string|CommerceDB})[]>('SELECT payload FROM app_documents WHERE id=? FOR UPDATE',['commerce']);if(!rows.length)throw Error('Database is not initialized');const raw=rows[0].payload;const before=typeof raw==='string'?JSON.parse(raw) as CommerceDB:raw as CommerceDB;const next=execute(before,cmd);if(next.db!==before)await con.execute('UPDATE app_documents SET payload=? WHERE id=?',[JSON.stringify(next.db),'commerce']);await con.commit();return {result:next.result,db:next.db};}catch(e){await con.rollback();throw e}finally{con.release()}}
export async function mysqlGetDocument<T>(id:string):Promise<T|null>{const [rows]=await db().query<(RowDataPacket&{payload:string|T})[]>('SELECT payload FROM app_documents WHERE id=?',[id]);if(!rows.length)return null;const raw=rows[0].payload;return typeof raw==='string'?JSON.parse(raw) as T:raw as T;}
export async function mysqlPutDocument<T>(id:string,doc:T){await db().execute('INSERT INTO app_documents(id,payload) VALUES(?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload)',[id,JSON.stringify(doc)]);}
