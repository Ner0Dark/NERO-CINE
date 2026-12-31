import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../supabase/', import.meta.url))
const sql=s=>db.exec(s),one=async s=>(await db.query('select '+s+' as v')).rows[0].v

await sql(`create role anon; create role authenticated;create role service_role;create schema auth;create schema storage;
create table storage.objects(bucket_id text);create table public.profiles(id uuid,avatar_path text,banner_path text,banner_type text,display_name text);
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
create table auth.sessions(id uuid,user_id uuid,not_after timestamptz);
create function auth.uid() returns uuid language sql as $$select '11111111-1111-1111-1111-111111111111'::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('session_id',auth.uid())$$;
insert into auth.users values(auth.uid(),'qa@example.com',now());insert into auth.sessions values(auth.uid(),auth.uid());`)
for(const f of ['20261221_access','20261227_manager_plans','20261231_checkout'])await sql(fs.readFileSync(root+f+'.sql','utf8'))
await assert.rejects(one("nero_checkout('Prata')"))
await sql("update nero_private.sales_config set enabled=true,enforced=true")
import http from 'node:http'
import {pathToFileURL} from 'node:url'
const {preference,settlement}=await import(pathToFileURL(root+'functions/nero-mp/payment.js'))
const host='127.0.0.1:48737', origin='http://'+host
let seller,token,collector,order,link,message='',busy=false
async function api(t,path,body){
 const res=await fetch('https://api.mercadopago.com'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(10000),body:body?JSON.stringify(body):undefined})
 if(!res.ok)throw Error('MP '+res.status)
 return res.json()
}
async function action(data){
 if(!token){
 const t=data.get('token')?.trim()
 if(!t) return
 const me=await api(t,'/users/me')
 if(!me.tags?.includes('test_user')||me.site_id!=='MLB'||!me.id){message='Vendedor de teste brasileiro não confirmado. Operação bloqueada.';return}
 seller=me;token=t;collector=String(me.id);message='Vendedor de teste confirmado.';return
 }
 const plan=data.get('plan')
 if(['Prata','Ouro','Ultimate'].includes(plan)){
 const o=(await db.query('select nero_checkout($1) as v',[plan])).rows[0].v
 const {items,external_reference}=preference(o,origin)
 const result=await api(token,'/checkout/preferences',{items,external_reference})
 const target=new URL(result.init_point)
 assert.equal(target.origin,'https://www.mercadopago.com.br')
 assert.equal(String(result.collector_id),collector)
 assert.equal(result.external_reference,o.reference)
 order=o;link=target.href;message='Preferência criada no Mercado Pago.';return
 }
 if(!order)return
 const search=await api(token,'/v1/payments/search?external_reference='+order.reference)
 message='Aguardando pagamento de teste.'
 for(const p of search.results){
 if(!/^\d+$/.test(String(p.id)))continue
 const payment=await api(token,'/v1/payments/'+p.id)
 const args=settlement(payment,String(p.id),collector,false,seller)
 if(!args||args.ref!==order.reference){message='Pagamento sem confirmação válida para teste.';continue}
 await db.query('select nero_payment($1,$2,$3,$4)',[args.ref,args.receipt_id,args.cents_paid,args.reversed])
 message=args.reversed?'Estorno confirmado.':'Pagamento aprovado e registrado localmente.'
 }
}
setInterval(async()=>{
 if(!order||busy||message.startsWith('Pagamento aprovado')||message.startsWith('Estorno'))return
 busy=true
 try{await action(new URLSearchParams())}catch{message='Falha na consulta. Tentando novamente.'}finally{busy=false}
},12000)
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'")
 res.setHeader('Referrer-Policy','same-origin')
 if(req.headers.host!==host||req.url!=='/'||!['POST','GET'].includes(req.method))return res.writeHead(404).end()
 if(req.method==='POST'){
 if(req.headers.origin!==origin||busy||!(Number(req.headers['content-length'])<2048))return res.writeHead(403).end()
 busy=true
 try{let s='';for await(const chunk of req)s+=chunk;await action(new URLSearchParams(s))}
 catch(e){message=/^MP \d+$/.test(e.message)?'Erro do Mercado Pago '+e.message.slice(3):'Não foi possível validar a operação.'}
 finally{busy=false}
 return res.writeHead(303,{Location:'/'}).end()
 }
 const m=await one('nero_membership()')
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.end(`<!doctype html><html lang=pt-BR><meta name=viewport content="width=device-width, initial-scale=1">${link&&!m.access?'<meta http-equiv="refresh" content="15">':''}<title>Nero Cine · Testes</title><style>body{background:#090811;color:#faf7ff;font:17px/1.5 system-ui;margin:10vh auto;max-width:740px;padding:22px}b{color:#be9aff;letter-spacing:3px}section{background:#171425;border:1px solid #38304c;padding:26px;border-radius:22px}button,a,input{display:inline-block;padding:14px 18px;border:0;border-radius:12px;background:#7440cd;color:white;margin:5px;font:inherit;cursor:pointer}input{background:#302941}p{color:#cdc5df}</style><b>NERO CINE　/　TESTES</b><h1>Pagamento de teste</h1><p>Banco local temporário · Sem acesso à produção</p><section><form method=post autocomplete=off>${token?m.plans.map(p=>'<button name=plan value="'+p.code+'">'+p.code+' · '+(p.cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+'</button>').join(''):'<label>Access Token de teste <input type=password name=token autocomplete=off required></label><button>Validar vendedor</button>'}</form><p>${message}</p>${link?'<h2>'+order.plan+'</h2>Use apenas comprador e cartão de teste em janela anônima.<br><a href="'+link.replaceAll('"','&quot;')+'" target=_blank rel=noopener>Abrir checkout de teste</a><form method=post><button>Consultar pagamento</button></form>':''}</section><p>Acesso local · ${m.access?'Liberado até '+new Date(m.paidUntil).toLocaleString('pt-BR'):'Bloqueado'}</p></html>`)
}).listen(48737,'127.0.0.1',()=>console.log(origin))
setTimeout(()=>process.exit(),3600000)
