// Run in an isolated Node project with @electric-sql/pglite, passing the migration path as argv[2].
import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
const db=new PGlite()
const sql=fs.readFileSync(process.argv[2],'utf8').trim()
await db.exec(`create role anon;create role authenticated;create schema auth;create schema nero_private;
create table auth.users(id uuid primary key,email text);create table nero_private.managers(user_id uuid);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('uid.id',true),'')::uuid$$;
create function nero_private.email() returns text language sql as $$select 'test'::text$$;
set request.headers='{"x-forwarded-for":"192.0.2.1"}';`)
await db.exec(sql.split('create extension')[0]+'commit;')
const id='11111111-1111-4111-8111-111111111111'
const call=async(op,p={})=>(await db.query("select public.nero_stats($1,$2) as res",[op,p])).rows[0].res
await db.exec('set role anon')
try{await call('read');throw Error('leak')}catch(e){if(e.code!=='42501')throw e}
let data={id,consent:'yes',device:'TV',title:'Test'}
await call('visit',data);await call('open',data)
await db.exec(`reset role;insert into nero_private.managers values('${id}');set uid.id='${id}';set role authenticated;set request.headers='{"x-forwarded-for":"192.0.2.2"}';`)
let r=await call('block',{ip:'192.0.2.1'})
if(r.day!==1||r.chart[29]!==1||r.titles[0].hits!==1||r.blocks.length!==1)throw Error('counts')
await db.exec(`set uid.id='';set request.headers='{"x-forwarded-for":"192.0.2.1"}';`)
if(!(await call('check')).blocked)throw Error('block')
await db.exec(`set uid.id='${id}';set request.headers='{"x-forwarded-for":"192.0.2.2"}';`)
if((await call('unblock',{ip:'192.0.2.1'})).blocks.length)throw Error('unblock')
console.log('OK');await db.close()
