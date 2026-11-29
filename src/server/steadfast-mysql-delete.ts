import 'server-only';
import {createPool} from 'mysql2/promise';
export async function deleteSteadfastDocument(id:string){if(!process.env.MYSQL_URL)throw Error('MYSQL_URL not configured');const pool=createPool(process.env.MYSQL_URL);try{await pool.execute('DELETE FROM app_documents WHERE id=?',[id])}finally{await pool.end()}}
