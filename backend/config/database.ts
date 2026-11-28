import 'dotenv/config';
import pg from 'pg';
export const pool=new pg.Pool(process.env.DATABASE_URL?{connectionString:process.env.DATABASE_URL}:{host:process.env.PGHOST||'127.0.0.1',port:Number(process.env.PGPORT||5432),database:process.env.PGDATABASE||'nexo_qx',user:process.env.PGUSER||'postgres',password:process.env.PGPASSWORD});
class Statement {
 constructor(public sql:string,public params:unknown[]=[]){ }
 bind(...params:unknown[]){return new Statement(this.sql,params)}
 async execute(client:any=pool){let n=0;return client.query(this.sql.replace(/\?/g,()=>'$'+(++n)),this.params)}
 async all<T=any>():Promise<{results:T[]}>{const r=await this.execute();return {results:r.rows}}
 async first<T=any>():Promise<T|null>{return (await this.all<T>()).results[0]||null}
 async run(){const r=await this.execute();return {success:true,meta:{changes:r.rowCount}}}
}
export const env={DB:{prepare:(sql:string)=>new Statement(sql),async batch(statements:Statement[]){const c=await pool.connect();try{await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(710122)');const results=[];for(const s of statements)results.push(await s.execute(c));await c.query('COMMIT');return results}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}}};
