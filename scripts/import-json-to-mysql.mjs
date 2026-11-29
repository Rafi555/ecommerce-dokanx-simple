import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createPool} from 'mysql2/promise';
if(process.env.NODE_ENV!=='production'||!process.env.MYSQL_URL)throw Error('NODE_ENV=production and MYSQL_URL are required');
const pool=createPool(process.env.MYSQL_URL);
const dir=process.env.DATA_DIRECTORY||'./data';
const docs=[['commerce','commerce.json'],['appearance','storefront-appearance.json'],['draft','storefront-draft.json']];
const connection=await pool.getConnection();
try{
  const importable=[];
  for(const [id,filename] of docs){
    let text;try{text=await readFile(join(dir,filename),'utf8')}catch(e){if(e.code==='ENOENT'&&id!=='commerce')continue;throw e}
    const value=JSON.parse(text);
    if(id==='commerce'&&(!Array.isArray(value.products)||!Array.isArray(value.orders)))throw Error('Commerce JSON snapshot is invalid');
    importable.push([id,JSON.stringify(value)]);
  }
  await connection.beginTransaction();
  for(const [id] of importable){const [rows]=await connection.execute('SELECT id FROM app_documents WHERE id=? FOR UPDATE',[id]);if(rows.length)throw Error('Existing '+id+' record; refusing to overwrite');}
  for(const [id,text] of importable)await connection.execute('INSERT INTO app_documents(id,payload) VALUES(?,?)',[id,text]);
  await connection.commit();
  console.log('Imported documents:',importable.map(([id])=>id).join(', '));
}catch(e){await connection.rollback();throw e}finally{connection.release();await pool.end()}
